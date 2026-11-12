'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { readSessionMetadata } = require('../src/session-metadata-reader');
const vm = require('vm');
const espree = require('espree');

describe('native session metadata without inference or user files', () => {
  let directory;
  beforeEach(() => { directory = fs.mkdtempSync(path.join(os.tmpdir(), 'session-meta-')); });
  afterEach(() => { fs.rmSync(directory, { recursive: true, force: true }); });
  const ref = providerId => ({ sessionId: 'one', providerId });

  it('reads Copilot workspace and falls back to actual start/resume context events', async () => {
    fs.writeFileSync(path.join(directory, 'workspace.yaml'), 'cwd: D:\\Chosen\n');
    const options = { sessionDir: directory };
    expect(await readSessionMetadata(ref('copilot'), options)).toMatchObject({
      ok: true, data: { cwd: 'D:\\Chosen', source: 'copilot-workspace' },
    });

    fs.unlinkSync(path.join(directory, 'workspace.yaml'));
    fs.writeFileSync(path.join(directory, 'events.jsonl'), [
      { type: 'session.start', data: { context: { cwd: '/first' } } },
      { type: 'session.resume', data: { context: { cwd: '/latest' } } },
    ].map(JSON.stringify).join('\n'));
    expect(await readSessionMetadata(ref('copilot'), options)).toMatchObject({ ok: true, data: { cwd: '/latest' } });
  });

  it('finds local Claude CWD without guessing its sanitized directory', async () => {
    const project = path.join(directory, '.claude', 'projects', 'encoded');
    fs.mkdirSync(project, { recursive: true });
    fs.writeFileSync(path.join(project, 'one.jsonl'), JSON.stringify({ type: 'user', cwd: '/actual' }) + '\n');
    expect(await readSessionMetadata(ref('claude-code'), { homeDir: directory }))
      .toMatchObject({ ok: true, data: { cwd: '/actual' } });
    const duplicate = path.join(directory, '.claude', 'projects', 'other');
    fs.mkdirSync(duplicate);
    fs.writeFileSync(path.join(duplicate, 'one.jsonl'), '{}');
    await expect(readSessionMetadata(ref('claude-code'), { homeDir: directory })).rejects.toThrow('mehreren');
  });

  it('does not scan local disk or infer CWD for SSH', async () => {
    expect(await readSessionMetadata(ref('claude-code-ssh'), {}))
      .toMatchObject({ ok: false, error: { code: 'unsupported' } });
  });

  it('uses API session metadata, rejects provider mismatch and surfaces corrupt input', async () => {
    const apiStore = { load: jest.fn().mockReturnValue({ cwd: '/api', provider: 'openai' }) };
    expect(await readSessionMetadata(ref('openai'), { apiStore })).toMatchObject({ ok: true, data: { cwd: '/api' } });
    expect(apiStore.load).toHaveBeenCalledWith('one', { strict: true });
    await expect(readSessionMetadata(ref('anthropic'), { apiStore })).rejects.toThrow('Provider');
    fs.writeFileSync(path.join(directory, 'workspace.yaml'), 'cwd: [not valid');
    await expect(readSessionMetadata(ref('copilot'), { sessionDir: directory })).rejects.toThrow();
  });
});

test('Main passes explicit provider identity into the API backend options', async () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const ast = espree.parse(source, { ecmaVersion: 'latest', sourceType: 'script', range: true });
  const node = ast.body.find(item => item.type === 'FunctionDeclaration' && item.id.name === 'sendApiPrompt');
  const client = { state: 'ready', sessionId: 'api-one', prompt: jest.fn().mockResolvedValue(undefined) };
  const createApiBackend = jest.fn().mockReturnValue(client);
  const context = vm.createContext({
    require: () => ({}), ProviderRegistry: require('../src/provider-registry'), secureStore: { getKey: () => 'test-key' },
    needsContextInjection: () => false, backends: new Map(), createApiBackend,
    sendToRenderer: jest.fn(), console,
  });
  vm.runInContext(source.slice(...node.range), context);
  await context.sendApiPrompt('tab', 'fixture', { provider: 'openai', cwd: '/chosen', model: 'sol' }, jest.fn());
  expect(createApiBackend).toHaveBeenCalledWith('openai', 'tab', expect.any(Function),
    expect.objectContaining({ provider: 'openai', cwd: '/chosen', model: 'sol' }));
});
