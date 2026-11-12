'use strict';

const os = require('os');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { createCopilotModelDiscovery, CACHE_MS } = require('../src/copilot-model-discovery');

const ID = '12345678-1234-1234-1234-123456789abc';

function harness({ existing = [], models, error } = {}) {
  const home = path.join(os.tmpdir(), 'copilot-fixture');
  const cwd = path.join(os.tmpdir(), 'agent-desktop-models-fixture');
  const probe = {
    sessionId: ID,
    start: jest.fn().mockResolvedValue(),
    newSession: jest.fn().mockImplementation(async () => {
      if (error) throw error;
      return { models: { availableModels: models || [
        { modelId: 'auto', name: 'Auto' },
        { modelId: 'auto', name: 'Auto' },
        { modelId: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' },
      ] } };
    }),
    prompt: jest.fn(),
    stop: jest.fn().mockResolvedValue(),
    destroy: jest.fn().mockResolvedValue(),
  };
  const fsImpl = {
    mkdtempSync: jest.fn().mockReturnValue(cwd),
    existsSync: jest.fn().mockReturnValue(true),
    readdirSync: jest.fn().mockReturnValue(existing),
    readFileSync: jest.fn().mockReturnValue(JSON.stringify({ mcpServers: { 'private-server': {} } })),
    rmSync: jest.fn(),
  };
  let time = 0;
  const createClient = jest.fn().mockReturnValue(probe);
  const discovery = createCopilotModelDiscovery({ home, createClient, fsImpl, now: () => time });
  return { discovery, probe, createClient, fsImpl, cwd, home, advance: ms => { time += ms; } };
}

it('discovers Terra without prompting, updating the CLI or reusing a chat', async () => {
  const h = harness();
  await expect(h.discovery.listModels()).resolves.toEqual([
    { id: 'auto', name: 'Auto' }, { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' },
  ]);
  expect(h.probe.prompt).not.toHaveBeenCalled();
  expect(h.probe.destroy).toHaveBeenCalledTimes(1);
  const options = h.createClient.mock.calls[0][0];
  expect(options.autoRestart).toBe(false);
  expect(options.cwd).toBe(h.cwd);
  expect(options.baseArgs).toEqual(expect.arrayContaining([
    '--no-auto-update', '--no-custom-instructions', '--disable-builtin-mcps',
    '--sync-session=off', '--disable-mcp-server', 'private-server',
  ]));
  expect(options.env.COPILOT_ALLOW_ALL).toBe('false');
  expect(h.fsImpl.rmSync.mock.calls.map(call => call[0])).toEqual([h.cwd, path.join(h.home, 'session-state', ID)]);
});

it('shares concurrent queries and caches only for one minute', async () => {
  const h = harness();
  const first = h.discovery.listModels();
  const concurrent = h.discovery.listModels();
  expect(first).toBe(concurrent);
  await first;
  h.advance(CACHE_MS - 1);
  await h.discovery.listModels();
  expect(h.createClient).toHaveBeenCalledTimes(1);
  h.advance(1);
  await h.discovery.listModels();
  expect(h.createClient).toHaveBeenCalledTimes(2);
});

it('reports failure, cleans up and allows a retry instead of returning stale success', async () => {
  const h = harness({ error: new Error('offline') });
  await expect(h.discovery.listModels()).rejects.toThrow('offline');
  expect(h.probe.destroy).toHaveBeenCalledTimes(1);
  h.probe.newSession.mockResolvedValue({ models: { availableModels: [{ modelId: 'gpt-6.1-terra' }] } });
  await expect(h.discovery.listModels()).resolves.toHaveLength(1);
  expect(h.createClient).toHaveBeenCalledTimes(2);
});

it('never removes a pre-existing native session', async () => {
  const h = harness({ existing: [ID] });
  await h.discovery.listModels();
  expect(h.fsImpl.rmSync).toHaveBeenCalledTimes(1);
  expect(h.fsImpl.rmSync.mock.calls[0][0]).toBe(h.cwd);
});

it('rejects empty catalogs', async () => {
  const h = harness({ models: [] });
  await expect(h.discovery.listModels()).rejects.toThrow('keinen Modellkatalog');
});

it('stops in-flight discovery when the app shuts down', async () => {
  const h = harness();
  let rejectStart;
  h.probe.start.mockImplementation(() => new Promise((_resolve, reject) => { rejectStart = reject; }));
  h.probe.stop.mockImplementation(async () => { rejectStart(new Error('Client stopped')); });
  const pending = h.discovery.listModels();
  const failure = expect(pending).rejects.toThrow('Client stopped');
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await h.discovery.dispose();
  await failure;
  expect(h.probe.stop).toHaveBeenCalledTimes(1);
  expect(h.probe.destroy).toHaveBeenCalledTimes(1);
  await expect(h.discovery.listModels()).rejects.toThrow('beendet');
  warn.mockRestore();
});

it('routes the actual IPC handler to CLI discovery before looking for an API key', async () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const start = source.indexOf("ipcMain.handle('providers:listModels'");
  const handlerSource = source.slice(start, source.indexOf('\n});', start) + 4);
  let handler;
  const models = [{ id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' }];
  const getKey = jest.fn();
  vm.runInNewContext(handlerSource, {
    ipcMain: { handle: (_channel, fn) => { handler = fn; } },
    copilotModelDiscovery: { listModels: jest.fn().mockResolvedValue(models) },
    secureStore: { getKey },
    console,
  });
  await expect(handler({}, 'copilot')).resolves.toEqual({ ok: true, models });
  expect(getKey).not.toHaveBeenCalled();
});
