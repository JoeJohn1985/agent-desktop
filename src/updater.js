'use strict';

// Git-based self-update for the source-checkout distribution model.
//
// The app is run from a Git checkout (not a packaged installer), so "updating"
// means pulling the latest code from `main`. Whether a newer version exists is
// detected via plain git ahead/behind detection against `origin/main` — using
// each user's own credentials, so no token has to be embedded in the app.
//
// This used to compare against the newest release *tag* instead, but that
// silently went stale: package.json's version gets bumped on every commit
// without a matching tag ever being created, so "no newer tag" kept reporting
// "up to date" even when origin/main had plenty of newer commits to pull.
// Comparing HEAD against origin/main directly can't go stale the same way —
// it's exactly the same condition `applyUpdate`'s `pull --ff-only` needs.

const { execFile, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { validateRuntimeFiles } = require('./update-validation');

const UPDATE_BRANCH = 'main';
const GIT_TIMEOUT_MS = 30_000;
const NPM_TIMEOUT_MS = 300_000;

// ── git/npm execution (main process) ─────────────────────────

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: GIT_TIMEOUT_MS, windowsHide: true, ...opts }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err ? (err.code ?? 1) : 0, stdout: (stdout || '').toString(), stderr: (stderr || '').toString(), error: err });
    });
  });
}

const git = (repoDir, args, opts) => run('git', args, { cwd: repoDir, ...opts });

function commandError(result) {
  return [result.stdout, result.stderr, result.error?.message].filter(Boolean).join('\n').trim();
}

async function validateDependencies(repoDir, npmRun = run) {
  const tree = await npmRun(process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['ls', '--all', '--include=dev', '--omit=optional', '--json'],
    { cwd: repoDir, timeout: NPM_TIMEOUT_MS, shell: process.platform === 'win32' });
  if (!tree.ok) return { ok: false, error: commandError(tree) };
  return validateRuntimeFiles(repoDir);
}

/** True if repoDir is inside a Git working tree. */
async function isGitRepo(repoDir) {
  const r = await git(repoDir, ['rev-parse', '--is-inside-work-tree']);
  return r.ok && r.stdout.trim() === 'true';
}

/** True if the working tree has no uncommitted changes. */
async function isWorkingTreeClean(repoDir) {
  const r = await git(repoDir, ['status', '--porcelain']);
  return r.ok && r.stdout.trim() === '';
}

/**
 * npm 9/10 rewrites the versioned package-lock.json during `npm install`. If that
 * is the ONLY local change, restore it so the update is not blocked. Any other
 * change (or additional dirty file) is left untouched.
 */
async function restoreGeneratedLockfile(repoDir) {
  const r = await git(repoDir, ['status', '--porcelain']);
  if (!r.ok || r.stdout.trim().replace(/\s+/g, ' ') !== 'M package-lock.json') return false;
  return (await git(repoDir, ['checkout', '--', 'package-lock.json'])).ok;
}

function readLocalVersion(repoDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(repoDir, 'package.json'), 'utf-8')).version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * Check whether `origin/main` has commits not yet in the local checkout.
 * `latestVersion` is read from the remote's package.json purely for display —
 * it plays no part in the updateAvailable decision, which is pure git ancestry
 * (does HEAD..origin/main have anything, and is HEAD still fast-forwardable).
 * @param {string} repoDir
 * @returns {Promise<{ok:boolean, currentVersion:string, latestVersion:string|null, updateAvailable:boolean, reason?:string, error?:string}>}
 */
async function checkForUpdate(repoDir) {
  const currentVersion = readLocalVersion(repoDir);
  if (!(await isGitRepo(repoDir))) {
    return { ok: false, currentVersion, latestVersion: null, updateAvailable: false, reason: 'not-a-git-checkout' };
  }

  const fetch = await git(repoDir, ['fetch', '--quiet', 'origin', UPDATE_BRANCH]);
  if (!fetch.ok) {
    return { ok: false, currentVersion, latestVersion: null, updateAvailable: false, reason: 'git-failed', error: (fetch.stderr || fetch.error?.message || '').trim() };
  }

  const localHead = await git(repoDir, ['rev-parse', 'HEAD']);
  const remoteHead = await git(repoDir, ['rev-parse', `origin/${UPDATE_BRANCH}`]);
  if (!localHead.ok || !remoteHead.ok) {
    return { ok: false, currentVersion, latestVersion: null, updateAvailable: false, reason: 'git-failed', error: (localHead.stderr || remoteHead.stderr || '').trim() };
  }

  let latestVersion = currentVersion;
  const show = await git(repoDir, ['show', `origin/${UPDATE_BRANCH}:package.json`]);
  if (show.ok) {
    try { latestVersion = JSON.parse(show.stdout).version || currentVersion; } catch { /* keep currentVersion */ }
  }

  if (localHead.stdout.trim() === remoteHead.stdout.trim()) {
    return { ok: true, currentVersion, latestVersion, updateAvailable: false };
  }

  // Exit code 0 = HEAD is an ancestor of origin/main → purely behind, a
  // fast-forward pull will work. Anything else (diverged, or local ahead)
  // reports no update — `applyUpdate`'s --ff-only pull couldn't apply it anyway.
  const ancestor = await git(repoDir, ['merge-base', '--is-ancestor', 'HEAD', `origin/${UPDATE_BRANCH}`]);
  return { ok: true, currentVersion, latestVersion, updateAvailable: ancestor.ok };
}

function readHelperJSON(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 65536) throw new Error('Ungültige Helferdatei.');
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

let updatePreparing = false;

/** Runs read-only system-tool probes in the app, before handing off or quitting. */
async function checkPrerequisites(repoDir, { execute = run, platform = process.platform } = {}) {
  if (platform !== 'win32') return { ok: false, reason: 'unsupported-platform' };
  try {
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const script = "[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false); " +
      "@{node=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source; " +
      "npm=(Get-Command npm.cmd -CommandType Application | Select-Object -First 1).Source} | ConvertTo-Json -Compress";
    const found = await execute(ps, ['-NoProfile', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')]);
    if (!found.ok) throw new Error(commandError(found));
    const tools = JSON.parse(found.stdout.replace(/^\uFEFF/, ''));
    if (typeof tools.node !== 'string' || typeof tools.npm !== 'string') throw new Error('System-Node/npm nicht im PATH gefunden.');
    const repo = fs.realpathSync(repoDir);
    const node = fs.realpathSync(tools.node);
    const npm = fs.realpathSync(path.join(path.dirname(tools.npm), 'node_modules', 'npm', 'bin', 'npm-cli.js'));
    for (const file of [node, npm]) {
      const relative = path.relative(repo, file);
      if (!fs.statSync(file).isFile() || !relative || (!relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))) {
        throw new Error('System-Node/npm außerhalb der Installation benötigt.');
      }
    }
    const nodeVersion = await execute(node, ['--version']);
    const version = /^v(\d+)\.(\d+)\./.exec(nodeVersion.stdout.trim());
    if (!nodeVersion.ok || !version || Number(version[1]) < 22 || (Number(version[1]) === 22 && Number(version[2]) < 12)) {
      throw new Error('System-Node >= 22.12 benötigt.');
    }
    const npmVersion = await execute(node, [npm, '--version']);
    if (!npmVersion.ok || !/^\d+\.\d+\.\d+/.test(npmVersion.stdout.trim())) throw new Error('System-npm ist nicht ausführbar.');
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'tools-unavailable', error: error.message };
  }
}

/** Only hands off to an independently running helper; never installs in Electron. */
async function applyUpdate(repoDir, {
  platform = process.platform, packaged = false, launch = spawn,
  stateRoot = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'AgentDesktop', 'updates'),
  parentPid = process.pid, readyTimeoutMs = 20000,
} = {}) {
  if (platform !== 'win32') return { ok: false, reason: 'unsupported-platform' };
  if (packaged) return { ok: false, reason: 'not-a-git-checkout' };
  if (updatePreparing) return { ok: false, reason: 'update-in-progress' };
  updatePreparing = true;
  let runDir;
  try {
    if (!(await isGitRepo(repoDir))) return { ok: false, reason: 'not-a-git-checkout' };
    await restoreGeneratedLockfile(repoDir);
    if (!(await isWorkingTreeClean(repoDir))) return { ok: false, reason: 'dirty-working-tree' };
    if (!stateRoot || !path.isAbsolute(stateRoot)) throw new Error('LOCALAPPDATA fehlt.');
    const repo = fs.realpathSync(repoDir);
    const key = crypto.createHash('sha256').update(repo.toLowerCase()).digest('hex');
    const token = crypto.randomBytes(24).toString('hex');
    runDir = path.join(stateRoot, key, token);
    fs.mkdirSync(runDir, { recursive: true });
    runDir = fs.realpathSync(runDir);
    const relative = path.relative(repo, runDir);
    if (!relative || (!relative.startsWith('..' + path.sep) && !path.isAbsolute(relative))) {
      throw new Error('Updatehelfer muss außerhalb der Installation liegen.');
    }
    fs.copyFileSync(path.join(repo, 'scripts', 'update.ps1'), path.join(runDir, 'update.ps1'));
    fs.copyFileSync(path.join(repo, 'scripts', 'update-process.cs'), path.join(runDir, 'update-process.cs'));
    fs.copyFileSync(path.join(repo, 'src', 'update-validation.js'), path.join(runDir, 'update-validation.js'));
    fs.writeFileSync(path.join(runDir, 'request.json'), JSON.stringify({ schema: 1, repo, parentPid, token }), { flag: 'wx' });
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const child = launch(ps, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
      path.join(runDir, 'update.ps1'), '-RequestFile', path.join(runDir, 'request.json')],
    { windowsHide: true, stdio: 'ignore', shell: false });
    let launchError;
    child.once('error', error => { launchError = error; });
    const deadline = Date.now() + readyTimeoutMs;
    let committed = false;
    while (Date.now() < deadline) {
      if (launchError) throw launchError;
      const statusFile = path.join(runDir, 'status.json');
      if (fs.existsSync(statusFile)) {
        const status = readHelperJSON(statusFile);
        if (status.schema !== 1 || status.token !== token) throw new Error('Ungültige Helferbestätigung.');
        if (status.state === 'failed') throw new Error(String(status.error || 'Helfer fehlgeschlagen.'));
        if (status.state === 'ready' && !committed) {
          // A separate commit file prevents a late ack after a timeout from updating.
          fs.writeFileSync(path.join(runDir, 'go.json'), JSON.stringify({ schema: 1, token }), { flag: 'wx' });
          committed = true;
        }
        if (status.state === 'armed' && committed) {
          return { ok: true, handoff: true, stateDir: runDir };
        }
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Updatehelfer hat seine Bereitschaft nicht bestätigt. App bleibt geöffnet.');
  } catch (error) {
    if (runDir) {
      try {
        fs.rmSync(path.join(runDir, 'go.json'), { force: true });
        fs.writeFileSync(path.join(runDir, 'cancel.json'), '{}');
      } catch (_) { /* No quit: the helper still requires this app to exit. */ }
    }
    return { ok: false, reason: 'helper-not-ready', error: error.message, stateDir: runDir };
  } finally {
    updatePreparing = false;
  }
}

module.exports = {
  isGitRepo,
  isWorkingTreeClean,
  readLocalVersion,
  checkForUpdate,
  applyUpdate,
  validateDependencies,
  UPDATE_BRANCH,
  readHelperJSON,
  checkPrerequisites,
};
