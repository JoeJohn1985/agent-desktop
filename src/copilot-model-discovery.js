'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { AcpClient } = require('./acp-client');

const CACHE_MS = 60_000;

function createCopilotModelDiscovery({
  binary = 'copilot',
  home = process.env.COPILOT_HOME || path.join(os.homedir(), '.copilot'),
  fsImpl = fs,
  now = Date.now,
  createClient = options => new AcpClient('model-discovery', () => {}, options),
} = {}) {
  let pending = null;
  let client = null;
  let cached = null;
  let cachedAt = 0;
  let disposed = false;

  async function discover() {
    const cwd = fsImpl.mkdtempSync(path.join(os.tmpdir(), 'agent-desktop-models-'));
    const sessionsDir = path.join(home, 'session-state');
    let existing;
    let probe;
    try {
      existing = new Set(fsImpl.existsSync(sessionsDir) ? fsImpl.readdirSync(sessionsDir) : []);
      const args = ['--acp', '--no-auto-update', '--no-custom-instructions',
        '--disable-builtin-mcps', '--sync-session=off', '--log-level', 'error'];
      const configPath = path.join(home, 'mcp-config.json');
      if (fsImpl.existsSync(configPath)) {
        const config = JSON.parse(fsImpl.readFileSync(configPath, 'utf8'));
        for (const name of Object.keys(config.mcpServers || {})) args.push('--disable-mcp-server', name);
      }
      probe = createClient({
        command: binary,
        cwd,
        baseArgs: args,
        autoRestart: false,
        env: { COPILOT_ALLOW_ALL: 'false', USE_TGREP: 'false' },
      });
      client = probe;
      await probe.start();
      const result = await probe.newSession();
      const seen = new Set();
      const models = (result?.models?.availableModels || [])
        .filter(m => {
          if (!m || typeof m.modelId !== 'string' || !m.modelId.trim() || seen.has(m.modelId)) return false;
          seen.add(m.modelId);
          return true;
        })
        .map(m => ({ id: m.modelId, name: m.name || m.modelId }));
      if (!models.length) throw new Error('Die Copilot-CLI hat keinen Modellkatalog geliefert.');
      return models;
    } finally {
      if (probe) await probe.destroy();
      client = null;
      // Only remove this probe's newly created, empty session, never a resumed one.
      const id = probe?.sessionId;
      const cleanup = [cwd];
      if (existing && typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id) && !existing.has(id)) {
        cleanup.push(path.join(sessionsDir, id));
      }
      for (const target of cleanup) {
        try { fsImpl.rmSync(target, { recursive: true, force: true }); }
        catch (error) { console.warn('[copilot-models] Temporaere Discovery-Daten nicht entfernt:', error.message); }
      }
    }
  }

  return {
    listModels() {
      if (disposed) return Promise.reject(new Error('Die Anwendung wird beendet.'));
      if (pending) return pending;
      if (cached && now() - cachedAt < CACHE_MS) return Promise.resolve(cached);
      pending = discover().then(models => {
        cached = models;
        cachedAt = now();
        return models;
      }).finally(() => { pending = null; });
      return pending;
    },
    async dispose() {
      disposed = true;
      await client?.stop();
      if (pending) await pending.catch(error => console.warn('[copilot-models] Discovery beendet:', error.message));
    },
  };
}

module.exports = { createCopilotModelDiscovery, CACHE_MS };
