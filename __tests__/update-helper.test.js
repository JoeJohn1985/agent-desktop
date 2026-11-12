'use strict';

// Real Windows PowerShell, Git against local fixture origins, fake npm and a
// harmless node.exe "app". Never uses or signals the running user installation.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const { validateRuntimeFiles } = require('../src/update-validation');

const windows = process.platform === 'win32' ? describe : describe.skip;
const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });

async function until(fn, timeout = 30000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = fn();
    if (result) return result;
    await delay(100);
  }
  throw new Error('Fixture wait timeout');
}

windows('external update helper: isolated Windows fixtures', () => {
  let root, repo, origin, external, tools, env, children;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(process.env.UPDATE_FIXTURE_ROOT || __dirname, '.external-helper-'));
    repo = path.join(root, "App Leer ä & ' $ (space)");
    origin = path.join(root, 'origin');
    external = path.join(root, 'external');
    tools = path.join(root, 'system tools');
    children = [];
    fs.mkdirSync(repo);
    fs.mkdirSync(external);
    fs.mkdirSync(path.join(tools, 'node_modules', 'npm', 'bin'), { recursive: true });
    fs.linkSync(process.execPath, path.join(tools, 'node.exe'));
    fs.writeFileSync(path.join(tools, 'npm.cmd'), '@echo off\r\nexit /b 99\r\n');
    fs.writeFileSync(path.join(tools, 'node_modules', 'npm', 'bin', 'npm-cli.js'), `
      const fs = require('fs'), path = require('path');
      const command = process.argv[2], repo = process.cwd();
      if (command === '--version') { console.log('11.0.0'); process.exit(0); }
      const events = path.join(process.env.FIXTURE_ROOT, 'events.jsonl');
      fs.appendFileSync(events, JSON.stringify({command, args: process.argv.slice(2), at: Date.now()}) + '\\n');
      if (command === 'ci') {
        if (process.env.FIXTURE_FAIL) { console.error('fixture install failure'); process.exit(42); }
        fs.mkdirSync(path.join(repo, 'node_modules/electron/dist'), {recursive:true});
        fs.copyFileSync(process.execPath, path.join(repo, 'node_modules/electron/dist/electron.exe'));
        if (process.env.FIXTURE_BAD_EXE) fs.writeFileSync(path.join(repo, 'node_modules/electron/dist/electron.exe'), 'not an executable');
        if (process.env.FIXTURE_INVALID) fs.unlinkSync(path.join(repo, 'preload.js'));
      }
      console.log('{}');
    `);
    fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'agent-desktop', main: 'main.js', version: '1' }));
    fs.writeFileSync(path.join(repo, 'package-lock.json'), '{}');
    fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules/\n');
    fs.writeFileSync(path.join(repo, 'main.js'), `
      require('fs').appendFileSync(require('path').join(process.env.FIXTURE_ROOT, 'started.jsonl'),
        JSON.stringify({argv:process.argv, cwd:process.cwd()}) + '\\n');
      setTimeout(() => {}, 2500);
    `);
    fs.writeFileSync(path.join(repo, 'preload.js'), '');
    fs.writeFileSync(path.join(repo, 'preload.bundle.js'), '');
    fs.mkdirSync(path.join(repo, 'renderer'));
    fs.writeFileSync(path.join(repo, 'renderer', 'index.html'), '');
    fs.mkdirSync(path.join(repo, 'src'));
    fs.copyFileSync(path.join(__dirname, '..', 'src', 'update-validation.js'), path.join(repo, 'src', 'update-validation.js'));
    git(repo, 'init', '--quiet', '-b', 'main');
    git(repo, 'config', 'user.email', 'fixture@local.test');
    git(repo, 'config', 'user.name', 'Fixture');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'fixture');
    git(root, 'clone', '--quiet', '--bare', repo, origin);
    git(repo, 'remote', 'add', 'origin', origin);
    for (const file of ['update.ps1', 'update-process.cs']) {
      fs.copyFileSync(path.join(__dirname, '..', 'scripts', file), path.join(external, file));
    }
    fs.copyFileSync(path.join(__dirname, '..', 'src', 'update-validation.js'), path.join(external, 'update-validation.js'));
    env = { ...process.env, PATH: tools + path.delimiter + process.env.PATH,
      LOCALAPPDATA: path.join(root, 'local data'), FIXTURE_ROOT: root, AGENT_DESKTOP_UPDATE_HIDDEN: '1' };
    fs.mkdirSync(env.LOCALAPPDATA);
    env.PSModuleAnalysisCachePath = path.join(root, 'module-analysis-cache');
    delete env.ELECTRON_RUN_AS_NODE;
  });

  afterEach(async () => {
    fs.writeFileSync(path.join(root, 'exit-parent'), '');
    for (const child of children) {
      if (child.exitCode === null) await new Promise(resolve => child.once('exit', resolve));
    }
    // The harmless relaunch fixture exits itself; no process termination.
    await delay(1000);
    fs.rmSync(root, { force: true, recursive: true, maxRetries: 20, retryDelay: 100 });
  }, 30000);

  function worker(dir = external, parentPid = 0, waitSeconds = 12) {
    const token = crypto.randomBytes(24).toString('hex');
    fs.writeFileSync(path.join(dir, 'request.json'), JSON.stringify({ schema: 1, repo, parentPid, token }));
    const child = spawn(ps, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(dir, 'update.ps1'),
      '-Worker', '-NoPause', '-RequestFile', path.join(dir, 'request.json'), '-WaitSeconds', String(waitSeconds)],
    { env, cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.output = '';
    child.stdout.on('data', data => { child.output += data; });
    child.stderr.on('data', data => { child.output += data; });
    children.push(child);
    return { child, token, dir };
  }

  function state(dir = external) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, 'status.json'), 'utf8')); } catch { return null; }
  }

  async function finished(run) {
    if (run.child.exitCode === null) await new Promise(resolve => run.child.once('exit', resolve));
    const result = state(run.dir);
    if (!result) throw new Error(run.child.output);
    if (!['failed', 'started'].includes(result.state)) throw new Error(run.child.output);
    if (result.state === 'failed') result.diagnostics = run.child.output;
    return result;
  }

  it('repairs same HEAD/missing deps, validates and starts once with literal space/Unicode/shell paths', async () => {
    const head = git(repo, 'rev-parse', 'HEAD');
    // A leftover file is not a stale lock: the OS file handle is authoritative.
    const key = crypto.createHash('sha256').update(repo.toLowerCase()).digest('hex');
    const lockDir = path.join(env.LOCALAPPDATA, 'AgentDesktop', 'updates', key);
    fs.mkdirSync(lockDir, { recursive: true });
    fs.writeFileSync(path.join(lockDir, 'update.lock'), 'stale');
    const result = await finished(worker());
    expect(result).toMatchObject({ state: 'started' });
    expect(git(repo, 'rev-parse', 'HEAD')).toBe(head);
    const events = fs.readFileSync(path.join(root, 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
    expect(events.map(event => event.command)).toEqual(['ci', 'ls']);
    expect(events[0].args).toEqual(['ci', '--include=dev', '--include=optional', '--no-audit', '--no-fund']);
    const starts = fs.readFileSync(path.join(root, 'started.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
    expect(starts).toHaveLength(1);
    expect(starts[0].cwd).toBe(repo);
    expect(starts[0].argv[1]).toBe(repo);
    expect(validateRuntimeFiles(repo)).toEqual({ ok: true });
  }, 40000);

  it('waits for ack, fixture parent AND its background child; rejects parallel updates', async () => {
    const parentScript = path.join(root, 'parent.js');
    fs.writeFileSync(parentScript, `
      const fs = require('fs'), path = require('path'), {spawn} = require('child_process');
      const child = spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 10000)'], {stdio:'ignore', windowsHide: true});
      fs.writeFileSync(path.join(process.env.FIXTURE_ROOT, 'child-pid'), String(child.pid));
      const timer = setInterval(() => {
        if (fs.existsSync(path.join(process.env.FIXTURE_ROOT, 'exit-parent'))) { clearInterval(timer); process.exit(0); }
      }, 50);
      setTimeout(() => process.exit(0), 30000).unref();
    `);
    const parent = spawn(process.execPath, [parentScript], { env, stdio: 'ignore', windowsHide: true });
    children.push(parent);
    await until(() => fs.existsSync(path.join(root, 'child-pid')));
    const run = worker(external, parent.pid, 25);
    await until(() => {
      if (state()?.state === 'failed') throw new Error(state().error);
      return state()?.state === 'ready';
    });
    expect(run.child.output).not.toContain('> git.exe');
    expect(run.child.output).not.toContain('> node.exe');
    expect(fs.existsSync(path.join(root, 'events.jsonl'))).toBe(false);
    const other = path.join(root, 'second helper');
    fs.mkdirSync(other);
    for (const file of ['update.ps1', 'update-process.cs', 'update-validation.js']) fs.copyFileSync(path.join(external, file), path.join(other, file));
    expect(await finished(worker(other, parent.pid))).toMatchObject({ state: 'failed', error: expect.stringContaining('Another update') });
    fs.writeFileSync(path.join(external, 'go.json'), JSON.stringify({ schema: 1, token: run.token }));
    await until(() => state()?.state === 'armed');
    fs.writeFileSync(path.join(root, 'exit-parent'), '');
    await delay(250);
    expect(fs.existsSync(path.join(root, 'events.jsonl'))).toBe(false);
    expect(await finished(run)).toMatchObject({ state: 'started' });
  }, 50000);

  it('persists install failure and output, never starts the app', async () => {
    env.FIXTURE_FAIL = '1';
    const result = await finished(worker());
    expect(result).toMatchObject({ state: 'failed', error: expect.stringContaining('fixture install failure') });
    expect(fs.readFileSync(path.join(external, 'update.log'), 'utf8')).toContain('fixture install failure');
    expect(fs.existsSync(path.join(root, 'started.jsonl'))).toBe(false);
  }, 30000);

  it('does not relaunch when dependency validation fails after installation', async () => {
    env.FIXTURE_INVALID = '1';
    const result = await finished(worker());
    expect(result).toMatchObject({ state: 'failed', error: expect.stringContaining('preload.js') });
    expect(fs.existsSync(path.join(root, 'started.jsonl'))).toBe(false);
  }, 30000);

  it('persists launch failure after validated state and does not retry', async () => {
    env.FIXTURE_BAD_EXE = '1';
    const result = await finished(worker());
    expect(result.state).toBe('failed');
    expect(JSON.parse(fs.readFileSync(path.join(external, 'status.previous'), 'utf8')).state).toBe('validated');
    expect(fs.existsSync(path.join(root, 'started.jsonl'))).toBe(false);
  }, 30000);

  it('bounds command timeout to its own job including a harmless child process', async () => {
    const marker = path.join(root, 'job-child');
    const command = `
      $ProgressPreference = 'SilentlyContinue';
      Add-Type -Path '${path.join(external, 'update-process.cs').replaceAll("'", "''")}';
      $arguments = '-e "require(''fs'').writeFileSync(process.env.FIXTURE_ROOT + ''\\\\job-child'', String(require(''child_process'').spawn(process.execPath, [''-e'', ''setTimeout(()=>{},30000)''], {stdio:''ignore''}).pid)); setTimeout(()=>{},30000)"';
      try { [UpdateCommand]::Run('${path.join(tools, 'node.exe').replaceAll("'", "''")}', $arguments, '${repo.replaceAll("'", "''")}', '${path.join(root, 'job-output').replaceAll("'", "''")}', 1000); exit 2 }
      catch { Write-Output $_.Exception.Message; exit 0 }
    `;
    const result = execFileSync(ps, ['-NoProfile', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64')],
      { env, windowsHide: true, encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] });
    expect(result).toContain('timeout');
    await until(() => fs.existsSync(marker));
    const pid = Number(fs.readFileSync(marker, 'utf8'));
    await until(() => {
      try { process.kill(pid, 0); return false; } catch { return true; }
    }, 5000);
  }, 30000);

  it('distinguishes reused PIDs by creation time instead of waiting for or claiming unrelated processes', () => {
    const command = `
      $ProgressPreference = 'SilentlyContinue';
      $source = Get-Content -LiteralPath '${path.join(external, 'update.ps1').replaceAll("'", "''")}' -Raw;
      $ast = [System.Management.Automation.Language.Parser]::ParseInput($source, [ref]$null, [ref]$null);
      $ast.FindAll({param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -in @('Identity', 'Capture-Processes')}, $true) | ForEach-Object { Invoke-Expression $_.Extent.Text };
      $script:request = @{repo='C:\\fixture-install'};
      $script:ownIds = New-Object 'System.Collections.Generic.HashSet[string]';
      $t = [datetime]'2026-01-01T00:00:00Z';
      $old = [pscustomobject]@{ProcessId=41001;ParentProcessId=0;CreationDate=$t;ExecutablePath='C:\\system\\node.exe'};
      $child = [pscustomobject]@{ProcessId=41002;ParentProcessId=41001;CreationDate=$t.AddSeconds(1);ExecutablePath='C:\\system\\node.exe'};
      $script:observed = @{}; $observed[(Identity $old)] = $true;
      Capture-Processes @($old, $child);
      if (-not $observed.ContainsKey((Identity $child))) { throw 'Child not captured' };
      $reused = [pscustomobject]@{ProcessId=41002;ParentProcessId=0;CreationDate=$t.AddSeconds(2);ExecutablePath='C:\\system\\node.exe'};
      if ($observed.ContainsKey((Identity $reused))) { throw 'Reused PID treated as old child' };
      $newParent = [pscustomobject]@{ProcessId=41001;ParentProcessId=0;CreationDate=$t.AddSeconds(3);ExecutablePath='C:\\system\\node.exe'};
      $newChild = [pscustomobject]@{ProcessId=41003;ParentProcessId=41001;CreationDate=$t.AddSeconds(4);ExecutablePath='C:\\system\\node.exe'};
      Capture-Processes @($newParent, $newChild);
      if ($observed.ContainsKey((Identity $newChild))) { throw 'Unrelated reused-parent child claimed' };
      Write-Output 'identity checks passed';
    `;
    expect(execFileSync(ps, ['-NoProfile', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64')],
      { env, windowsHide: true, encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] })).toContain('identity checks passed');
  });

  it('standalone bootstrap fast-forwards and repairs without loading main.js or existing dependencies', async () => {
    const before = git(repo, 'rev-parse', 'HEAD');
    const remoteWork = path.join(root, 'remote source');
    git(root, 'clone', '--quiet', origin, remoteWork);
    git(remoteWork, 'config', 'user.email', 'fixture@local.test');
    git(remoteWork, 'config', 'user.name', 'Fixture');
    fs.writeFileSync(path.join(remoteWork, 'new-source.txt'), 'new remote source');
    git(remoteWork, 'add', '.');
    git(remoteWork, 'commit', '--quiet', '-m', 'remote source update');
    git(remoteWork, 'push', '--quiet', 'origin', 'main');
    const bootstrap = spawn(ps, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
      path.join(__dirname, '..', 'scripts', 'update.ps1'), '-Repo', repo, '-NoPause'],
    { env, cwd: root, windowsHide: true, stdio: 'ignore' });
    children.push(bootstrap);
    const key = crypto.createHash('sha256').update(repo.toLowerCase()).digest('hex');
    const stateRoot = path.join(env.LOCALAPPDATA, 'AgentDesktop', 'updates', key);
    const result = await until(() => {
      if (!fs.existsSync(stateRoot)) return null;
      for (const dir of fs.readdirSync(stateRoot, { withFileTypes: true }).filter(dir => dir.isDirectory())) {
        const status = state(path.join(stateRoot, dir.name));
        if (status?.state === 'failed' || status?.state === 'started') return status;
      }
      return null;
    });
    expect(result).toMatchObject({ state: 'started' });
    expect(git(repo, 'rev-parse', 'HEAD')).not.toBe(before);
    expect(fs.readFileSync(path.join(repo, 'new-source.txt'), 'utf8')).toBe('new remote source');
    expect(fs.readFileSync(path.join(root, 'started.jsonl'), 'utf8').trim().split('\n')).toHaveLength(1);
  }, 40000);

  it('refuses non-fast-forward without installing or resetting local commits', async () => {
    fs.writeFileSync(path.join(repo, 'local.txt'), 'local commit');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'local');
    const remoteWork = path.join(root, 'remote work');
    git(root, 'clone', '--quiet', origin, remoteWork);
    git(remoteWork, 'config', 'user.email', 'fixture@local.test');
    git(remoteWork, 'config', 'user.name', 'Fixture');
    fs.writeFileSync(path.join(remoteWork, 'remote.txt'), 'remote');
    git(remoteWork, 'add', '.');
    git(remoteWork, 'commit', '--quiet', '-m', 'remote');
    git(remoteWork, 'push', '--quiet', 'origin', 'main');
    const head = git(repo, 'rev-parse', 'HEAD');
    const result = await finished(worker());
    expect(result.state).toBe('failed');
    expect(git(repo, 'rev-parse', 'HEAD')).toBe(head);
    expect(fs.readFileSync(path.join(repo, 'local.txt'), 'utf8')).toBe('local commit');
    expect(fs.existsSync(path.join(root, 'events.jsonl'))).toBe(false);
  }, 30000);

  it('refuses dirty trees before mutation without changing HEAD or local files', async () => {
    fs.writeFileSync(path.join(repo, 'private.txt'), 'preserve');
    const head = git(repo, 'rev-parse', 'HEAD');
    expect(await finished(worker())).toMatchObject({ state: 'failed', error: expect.stringContaining('Local changes') });
    expect(git(repo, 'rev-parse', 'HEAD')).toBe(head);
    expect(fs.readFileSync(path.join(repo, 'private.txt'), 'utf8')).toBe('preserve');
    expect(fs.existsSync(path.join(root, 'events.jsonl'))).toBe(false);
  }, 30000);

  it('restores a package-lock.json that is the only local change and continues', async () => {
    fs.writeFileSync(path.join(repo, 'package-lock.json'), '{"npm":"rewritten"}');
    expect(await finished(worker())).toMatchObject({ state: 'started' });
    expect(fs.readFileSync(path.join(repo, 'package-lock.json'), 'utf8')).toBe('{}');
    expect(git(repo, 'status', '--porcelain')).toBe('');
  }, 30000);

  it('does not pull/install if parent exits without a committed handoff', async () => {
    const parent = spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 6000)'], { env, stdio: 'ignore', windowsHide: true });
    children.push(parent);
    const run = worker(external, parent.pid, 4);
    const result = await finished(run);
    expect(result.state).toBe('failed');
    expect(fs.existsSync(path.join(root, 'events.jsonl'))).toBe(false);
  }, 30000);
});

it('validator does not skip missing required files', () => {
  const root = fs.mkdtempSync(path.join(__dirname, '.update-validation-'));
  try {
    expect(validateRuntimeFiles(root)).toMatchObject({ ok: false });
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
