'use strict';

// Copied beside the external helper: only Node builtins, never loads main.js.
const fs = require('fs');
const path = require('path');
const { createRequire, isBuiltin } = require('module');

function bundledClaudePaths({ appPath, manifest, platform = process.platform, arch = process.arch }) {
  const root = appPath.endsWith('.asar') ? `${appPath}.unpacked` : appPath;
  const modules = path.join(root, 'node_modules');
  const packageName = '@agentclientprotocol/claude-agent-acp';
  const sdkVersion = manifest.dependencies['@anthropic-ai/claude-agent-sdk'];
  const entry = path.join(modules, packageName, 'dist', 'index.js');
  const nativeName = `@anthropic-ai/claude-agent-sdk-${platform}-${arch}`;
  const native = path.join(modules, nativeName, platform === 'win32' ? 'claude.exe' : 'claude');
  for (const [file, version] of [
    [path.join(modules, packageName, 'package.json'), manifest.dependencies[packageName]],
    [path.join(modules, '@anthropic-ai/claude-agent-sdk', 'package.json'), sdkVersion],
    [path.join(modules, nativeName, 'package.json'), sdkVersion],
  ]) {
    if (JSON.parse(fs.readFileSync(file, 'utf8')).version !== version) {
      throw new Error(`Claude-Release-Runtime unvollständig oder abweichend: ${file}`);
    }
  }
  for (const file of [entry, native]) {
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`Claude-Release-Datei fehlt: ${file}. App neu installieren (optionale Dependencies benötigt).`);
  }
  return { entry, native };
}

function validateRuntimeFiles(repoDir) {
  try {
    const required = ['package.json', 'package-lock.json', 'main.js', 'preload.js', 'preload.bundle.js', 'renderer/index.html',
      'node_modules/electron/dist/electron.exe'];
    for (const file of required) {
      const target = path.join(repoDir, file);
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) throw new Error(`Pflichtdatei fehlt: ${file}`);
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(repoDir, 'package.json'), 'utf8'));
    if (manifest.name !== 'agent-desktop' || manifest.main !== 'main.js') throw new Error('Unbekannte App-Installation.');
    if (manifest.dependencies?.['@agentclientprotocol/claude-agent-acp']) {
      bundledClaudePaths({ appPath: repoDir, manifest });
    }
    const files = ['main.js', 'preload.js'].map(file => path.join(repoDir, file));
    function collect(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isSymbolicLink()) throw new Error(`Unerwarteter Source-Link: ${file}`);
        if (entry.isDirectory()) collect(file);
        else if (entry.name.endsWith('.js')) files.push(file);
      }
    }
    collect(path.join(repoDir, 'src'));
    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      const imports = source.matchAll(/(?:\brequire\s*\(\s*|\bimport\s*\(\s*|\bfrom\s*)['"]([^'"]+)['"]/g);
      for (const [, specifier] of imports) {
        if (isBuiltin(specifier)) continue;
        const resolved = createRequire(file).resolve(specifier);
        if (!fs.statSync(resolved).isFile()) throw new Error(`Runtime-Import ist keine Datei: ${specifier}`);
      }
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

if (require.main === module) {
  const result = validateRuntimeFiles(process.argv[2]);
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
}

module.exports = { validateRuntimeFiles, bundledClaudePaths };
