'use strict';

// Real-git-repo tests for the self-updater's ahead/behind detection and the
// apply (pull) flow. This replaced a release-tag comparison that silently
// went stale — package.json's version was bumped on every commit without a
// matching tag ever being created, so "no newer tag" kept reporting "up to
// date" even with plenty of newer commits sitting on origin/main. These
// tests exercise real `origin`/local checkouts (temp dirs) precisely to
// cover that "newer commits, no tag" scenario, which a mocked-fs test
// wouldn't meaningfully exercise.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { checkForUpdate, applyUpdate, readHelperJSON, checkPrerequisites } = require('../src/updater');
const { EventEmitter } = require('events');

function sh(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf-8', windowsHide: true });
}

function mkTmp() {
  return fs.mkdtempSync(path.join(__dirname, '.updater-fixture-'));
}

function commitVersion(dir, version, message) {
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version }));
  sh(dir, ['add', '.']);
  sh(dir, ['commit', '--quiet', '-m', message]);
}

function initRepoWithVersion(dir, version) {
  fs.mkdirSync(dir, { recursive: true });
  sh(dir, ['init', '--quiet', '-b', 'main']);
  sh(dir, ['config', 'user.email', 'test@test.local']);
  sh(dir, ['config', 'user.name', 'Test']);
  commitVersion(dir, version, 'init');
}

describe('updater: checkForUpdate (echte Git-Repos)', () => {
  let root, originDir, localDir;

  beforeEach(() => {
    root = mkTmp();
    originDir = path.join(root, 'origin');
    localDir = path.join(root, 'local');
    initRepoWithVersion(originDir, '1.0.0');
    sh(root, ['clone', '--quiet', originDir, localDir]);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('meldet kein Update, wenn lokal und origin/main gleichauf sind', async () => {
    const result = await checkForUpdate(localDir);
    expect(result.ok).toBe(true);
    expect(result.updateAvailable).toBe(false);
    expect(result.currentVersion).toBe('1.0.0');
    expect(result.latestVersion).toBe('1.0.0');
  });

  it('meldet ein Update bei neuen Commits auf origin/main — auch ganz ohne Tag', () => {
    commitVersion(originDir, '1.1.0', 'bump');
    return checkForUpdate(localDir).then((result) => {
      expect(result.ok).toBe(true);
      expect(result.updateAvailable).toBe(true);
      expect(result.currentVersion).toBe('1.0.0');
      expect(result.latestVersion).toBe('1.1.0');
    });
  });

  it('meldet kein Update, wenn der lokale Checkout einen eigenen, noch nicht gepushten Commit hat', async () => {
    fs.writeFileSync(path.join(localDir, 'extra.txt'), 'x');
    sh(localDir, ['add', '.']);
    sh(localDir, ['commit', '--quiet', '-m', 'lokale Änderung']);

    const result = await checkForUpdate(localDir);
    expect(result.ok).toBe(true);
    expect(result.updateAvailable).toBe(false);
  });

  it('ist kein Git-Checkout bei nicht vorhandenem Arbeitsverzeichnis', async () => {
    const outside = mkTmp();
    try {
      const result = await checkForUpdate(path.join(outside, 'missing'));
      expect(result.ok).toBe(false);
      expect(result.reason).toBe('not-a-git-checkout');
    } finally {
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });
});

describe('updater: external handoff (echte Git-Repos, kein Installieren)', () => {
  let root, originDir, localDir;
  let stateRoot, launch;

  beforeEach(() => {
    root = mkTmp();
    originDir = path.join(root, 'origin');
    localDir = path.join(root, 'local');
    initRepoWithVersion(originDir, '1.0.0');
    sh(root, ['clone', '--quiet', originDir, localDir]);
    stateRoot = path.join(root, 'external state');
    for (const [from, to] of [['scripts/update.ps1', 'scripts/update.ps1'],
      ['scripts/update-process.cs', 'scripts/update-process.cs'], ['src/update-validation.js', 'src/update-validation.js']]) {
      fs.mkdirSync(path.dirname(path.join(localDir, to)), { recursive: true });
      fs.copyFileSync(path.join(__dirname, '..', from), path.join(localDir, to));
    }
    sh(localDir, ['add', '.']);
    sh(localDir, ['commit', '--quiet', '-m', 'helper']);
    launch = jest.fn((_exe, args) => {
      const requestFile = args[args.length - 1];
      const dir = path.dirname(requestFile);
      const request = readHelperJSON(requestFile);
      fs.writeFileSync(path.join(dir, 'status.json'), JSON.stringify({ schema: 1, token: request.token, state: 'ready' }));
      const timer = setInterval(() => {
        if (fs.existsSync(path.join(dir, 'go.json'))) {
          clearInterval(timer);
          fs.writeFileSync(path.join(dir, 'status.json'), JSON.stringify({ schema: 1, token: request.token, state: 'armed' }));
        }
      }, 10);
      return new EventEmitter();
    });
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('kopiert Helfer/Assets extern und bestätigt readiness plus armed vor dem Schließen', async () => {
    const head = sh(localDir, ['rev-parse', 'HEAD']);
    const result = await applyUpdate(localDir, { platform: 'win32', stateRoot, launch });
    expect(result).toMatchObject({ ok: true, handoff: true });
    expect(result.stateDir.startsWith(stateRoot)).toBe(true);
    expect(readHelperJSON(path.join(result.stateDir, 'go.json')).schema).toBe(1);
    expect(fs.existsSync(path.join(result.stateDir, 'update-process.cs'))).toBe(true);
    expect(launch.mock.calls[0][2]).toMatchObject({ shell: false, windowsHide: true });
    expect(sh(localDir, ['rev-parse', 'HEAD'])).toBe(head);
  });

  it('bleibt bei Startfehler, fehlendem Ack und paralleler Vorbereitung non-ok', async () => {
    const failLaunch = () => {
      const child = new EventEmitter();
      process.nextTick(() => child.emit('error', new Error('spawn failed')));
      return child;
    };
    expect(await applyUpdate(localDir, { platform: 'win32', stateRoot, launch: failLaunch })).toMatchObject({ ok: false, reason: 'helper-not-ready' });
    const pending = applyUpdate(localDir, { platform: 'win32', stateRoot, launch: () => new EventEmitter(), readyTimeoutMs: 200 });
    expect(await applyUpdate(localDir, { platform: 'win32', stateRoot, launch })).toMatchObject({ ok: false, reason: 'update-in-progress' });
    expect(await pending).toMatchObject({ ok: false, reason: 'helper-not-ready' });
  });

  it('verweigert andere Plattformen und paketierte Installationen', async () => {
    expect(await applyUpdate(localDir, { platform: 'linux', launch })).toMatchObject({ ok: false, reason: 'unsupported-platform' });
    expect(await applyUpdate(localDir, { platform: 'win32', packaged: true, launch })).toMatchObject({ ok: false });
    expect(launch).not.toHaveBeenCalled();
  });

  it('akzeptiert weder falsche Tokens noch ready ohne armed und nimmt Freigabe zurück', async () => {
    let dir;
    const reply = state => (_exe, args) => {
      dir = path.dirname(args[args.length - 1]);
      const request = readHelperJSON(path.join(dir, 'request.json'));
      fs.writeFileSync(path.join(dir, 'status.json'), JSON.stringify({
        schema: 1, token: state === 'ready' ? request.token : 'wrong-token', state,
      }));
      return new EventEmitter();
    };
    expect(await applyUpdate(localDir, { platform: 'win32', stateRoot, launch: reply('forged'), readyTimeoutMs: 200 })).toMatchObject({ ok: false });
    expect(fs.existsSync(path.join(dir, 'go.json'))).toBe(false);
    expect(await applyUpdate(localDir, { platform: 'win32', stateRoot, launch: reply('ready'), readyTimeoutMs: 200 })).toMatchObject({ ok: false });
    expect(fs.existsSync(path.join(dir, 'go.json'))).toBe(false);
    expect(fs.existsSync(path.join(dir, 'cancel.json'))).toBe(true);
  });

  it('bricht bei unsauberem Arbeitsverzeichnis ab', async () => {
    fs.writeFileSync(path.join(localDir, 'dirty.txt'), 'x');
    const result = await applyUpdate(localDir, { platform: 'win32', stateRoot, launch });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('dirty-working-tree');
    expect(launch).not.toHaveBeenCalled();
  });

  it('stellt eine allein veränderte package-lock.json wieder her und startet den Handoff', async () => {
    fs.writeFileSync(path.join(localDir, 'package-lock.json'), '{"lockfileVersion":3}\n');
    sh(localDir, ['add', 'package-lock.json']);
    sh(localDir, ['commit', '--quiet', '-m', 'lock']);
    fs.writeFileSync(path.join(localDir, 'package-lock.json'), '{"lockfileVersion":3,"npm":"rewritten"}\n');
    const result = await applyUpdate(localDir, { platform: 'win32', stateRoot, launch });
    expect(result).toMatchObject({ ok: true, handoff: true });
    expect(sh(localDir, ['status', '--porcelain'])).toBe('');
  });

  it('verwirft die package-lock.json nicht, wenn weitere Dateien geändert sind', async () => {
    fs.writeFileSync(path.join(localDir, 'package-lock.json'), '{"lockfileVersion":3}\n');
    sh(localDir, ['add', 'package-lock.json']);
    sh(localDir, ['commit', '--quiet', '-m', 'lock']);
    fs.writeFileSync(path.join(localDir, 'package-lock.json'), 'changed\n');
    fs.writeFileSync(path.join(localDir, 'dirty.txt'), 'x');
    const result = await applyUpdate(localDir, { platform: 'win32', stateRoot, launch });
    expect(result).toMatchObject({ ok: false, reason: 'dirty-working-tree' });
    expect(fs.readFileSync(path.join(localDir, 'package-lock.json'), 'utf8')).toBe('changed\n');
  });

  it('weist übergroße oder ungültige Statusdateien zurück', () => {
    const file = path.join(root, 'status.json');
    fs.writeFileSync(file, 'x'.repeat(65537));
    expect(() => readHelperJSON(file)).toThrow('Ungültige');
    fs.writeFileSync(file, '{');
    expect(() => readHelperJSON(file)).toThrow();
  });

  it('prüft System-Node/npm vor dem Handoff ohne Shell oder Installation', async () => {
    const tools = path.join(root, 'system tools');
    const npm = path.join(tools, 'node_modules', 'npm', 'bin', 'npm-cli.js');
    fs.mkdirSync(path.dirname(npm), { recursive: true });
    const node = path.join(tools, 'node.exe');
    fs.writeFileSync(node, '');
    fs.writeFileSync(npm, '');
    const execute = jest.fn()
      .mockResolvedValueOnce({ ok: true, stdout: JSON.stringify({ node, npm: path.join(tools, 'npm.cmd') }) })
      .mockResolvedValueOnce({ ok: true, stdout: 'v24.14.1' })
      .mockResolvedValueOnce({ ok: true, stdout: '11.0.0' });
    expect(await checkPrerequisites(localDir, { execute, platform: 'win32' })).toEqual({ ok: true });
    expect(execute.mock.calls[1]).toEqual([node, ['--version']]);
    expect(execute.mock.calls[2]).toEqual([node, [npm, '--version']]);
    const fail = jest.fn().mockResolvedValue({ ok: false, stderr: 'missing node' });
    expect(await checkPrerequisites(localDir, { execute: fail, platform: 'win32' })).toMatchObject({ ok: false, reason: 'tools-unavailable' });
  });
});
