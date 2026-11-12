'use strict';

const path = require('path');
const manifest = require('../package.json');
const { bundledClaudePaths } = require('./update-validation');

const PACKAGE_NAME = '@agentclientprotocol/claude-agent-acp';
const RELEASE_VERSION = manifest.dependencies[PACKAGE_NAME];
const SDK_VERSION = manifest.dependencies['@anthropic-ai/claude-agent-sdk'];
const EXACT_VERSION = /^\d+\.\d+\.\d+$/;

function selection(prefs = {}) {
  const override = prefs.settings?.devMode === true && prefs.claudeCodeAdapterDeveloperVersion;
  if (override && !EXACT_VERSION.test(override)) throw new Error('Ungültige Claude-Entwicklerversion');
  return { version: override || RELEASE_VERSION, developerOverride: Boolean(override && override !== RELEASE_VERSION) };
}

function bundledPaths({ appPath = path.join(__dirname, '..'), platform = process.platform, arch = process.arch } = {}) {
  return bundledClaudePaths({ appPath, platform, arch, manifest });
}

function localOptions(prefs, options = {}) {
  const chosen = selection(prefs);
  const common = {
    localCommandStdout: true, useConfigOptions: true, mcpServers: [],
    stripEnv: ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_EXECUTABLE'],
  };
  if (chosen.developerOverride) {
    return { ...common, command: 'npx', baseArgs: ['-y', `${PACKAGE_NAME}@${chosen.version}`], shell: true };
  }
  const { entry } = bundledPaths(options);
  return {
    ...common, command: options.execPath || process.execPath, baseArgs: [entry], shell: false,
    env: { ELECTRON_RUN_AS_NODE: '1', DISABLE_AUTOUPDATER: '1' },
  };
}

module.exports = { PACKAGE_NAME, RELEASE_VERSION, SDK_VERSION, EXACT_VERSION, selection, bundledPaths, localOptions };
