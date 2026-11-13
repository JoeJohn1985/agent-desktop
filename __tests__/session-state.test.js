'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const espree = require('espree');
const SessionMetadata = require('../src/session-metadata');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function harness(prefs = {}) {
  const elements = new Map();
  const element = () => ({
    style: {}, value: '', handlers: {},
    addEventListener(name, fn) { this.handlers[name] = fn; },
    focus: jest.fn(), select: jest.fn(), remove: jest.fn(), insertAdjacentElement: jest.fn(),
  });
  const inputs = [];
  const document = {
    createElement: () => { const el = element(); inputs.push(el); return el; },
    getElementById: id => elements.get(id) || null,
    dispatchEvent: jest.fn(),
  };
  const context = vm.createContext({
    _prefs: structuredClone(prefs), _prefsLoadFailed: false, _prefsSaveTimer: null, _prefsWriteQueue: Promise.resolve(),
    window: { SessionMetadata }, document, crypto: { randomUUID: () => 'draft-unique' },
    CustomEvent: class { constructor(type) { this.type = type; } },
    tabs: new Map(), activeTabId: 'a', console: { warn: jest.fn() },
    desktop: { preferences: { write: jest.fn().mockResolvedValue(true) },
      sessions: { readMetadata: jest.fn().mockResolvedValue({ ok: true, data: { cwd: 'D:\\Native' } }) } },
    clearTimeout, setTimeout: jest.fn().mockReturnValue(1),
    getPref: (name, fallback) => context._prefs[name] ?? fallback,
    getTabProvider: tab => tab.provider,
    getSettings: () => ({ manualApproval: true }),
    getDefaultProvider: () => 'copilot', getDefaultModelId: () => 'auto',
    getClaudeCodeSshHost: () => 'configured-host',
    normalizeReasoningByModel: value => value || {},
    showNotification: jest.fn(), renderTabs: jest.fn(), loadSessions: jest.fn(),
    displaySessionContext: jest.fn(), refreshUsageDisplay: jest.fn(), renderChatInfo: jest.fn(),
    isClaudeCodeProvider: provider => provider.startsWith('claude-code'),
  });
  const app = read('renderer\\app.js');
  const ast = espree.parse(app, { ecmaVersion: 'latest', sourceType: 'script', range: true });
  for (const name of ['setPref', '_flushPrefs', 'sendMessage']) {
    const node = ast.body.find(item => item.type === 'FunctionDeclaration' && item.id.name === name);
    vm.runInContext(app.slice(...node.range), context);
  }
  const utils = read('renderer\\modules\\utils.js');
  const utilsAst = espree.parse(utils, { ecmaVersion: 'latest', sourceType: 'script', range: true });
  for (const name of ['chatNameFromLabel', 'startInlineRename']) {
    const node = utilsAst.body.find(item => item.type === 'FunctionDeclaration' && item.id.name === name);
    vm.runInContext(utils.slice(...node.range), context);
  }
  vm.runInContext(read('renderer\\modules\\session-state.js'), context);
  vm.runInContext(read('renderer\\modules\\tabs.js'), context);
  vm.runInContext(read('renderer\\modules\\sessions-sidebar.js'), context);
  context.renderTabs = jest.fn();
  context.loadSessions = jest.fn();
  context.displaySessionContext = jest.fn();
  context.escapeHtml = value => String(value);
  context.createTab = jest.fn(async (label, model, provider, reasoning, background, initial) => {
    const id = 'restored-' + context.tabs.size;
    context.tabs.set(id, { label, selectedModel: model, provider, reasoningByModel: reasoning, ...initial });
    context.activeTabId = id;
    return id;
  });
  function tab(provider = 'copilot', sessionId = 'one') {
    return { sessionId, provider, label: '🤖 Old', _sessionName: 'Old', cwd: 'D:\\Chosen',
      selectedModel: 'auto', reasoningByModel: { auto: 'high' }, manualApproval: false };
  }
  return { context, inputs, element, tab };
}

describe('production session commands and both actual UI entrypoints', () => {
  it('opening a known raw ID keeps its existing name and uses the shared rename command', async () => {
    const h = harness({ namedSessions: { one: { name: 'Existing Name' } } });
    h.context.resumeSession = jest.fn();
    h.context.renderSessions = jest.fn();
    await h.context.resumeSessionById('one');
    expect(h.context.getSessionName('one')).toBe('Existing Name');
    expect(h.context.desktop.preferences.write).toHaveBeenCalled();
    expect(h.context.resumeSession).toHaveBeenCalledWith({ providerId: 'copilot', sessionId: 'one' });
  });

  it.each(['header', 'sidebar'])('renames through %s and synchronizes every view', async origin => {
    const h = harness({ namedSessions: { one: { name: 'Old' } } });
    h.context.tabs.set('a', h.tab());
    h.context.tabs.set('b', h.tab());
    const label = { textContent: 'Old', style: {} };
    if (origin === 'header') h.context.startTabRename('a', {}, { ...label, insertAdjacentElement: jest.fn() });
    else h.context.startSessionRename('copilot::one', { querySelector: () => ({
      ...label, insertAdjacentElement: jest.fn(),
    }) });
    h.inputs[0].value = 'New';
    await h.inputs[0].handlers.blur();
    expect(h.context.getSessionName('one')).toBe('New');
    for (const tab of h.context.tabs.values()) {
      expect(tab.label).toBe('🤖 New');
      expect(tab._sessionName).toBe('New');
    }
    expect(h.context.desktop.preferences.write).toHaveBeenCalled();
  });

  it('prefills the same name in both entrypoints, also for provider-prefixed tab labels', () => {
    const h = harness({ namedSessions: { one: { name: 'Old' } } });
    h.context.tabs.set('a', { ...h.tab('claude-code'), label: '🔌 Claude Code', _sessionName: undefined });
    h.context.startTabRename('a', {}, { style: {}, insertAdjacentElement: jest.fn() });
    expect(h.inputs[0].value).toBe('Claude Code');
  });

  it('does not report rename success on false or rejected persistence; input is retryable', async () => {
    const h = harness({ namedSessions: { one: { name: 'Old' } } });
    const tab = h.tab();
    h.context.tabs.set('a', tab);
    h.context.desktop.preferences.write.mockResolvedValueOnce(false);
    h.context.startTabRename('a', {}, { style: {}, insertAdjacentElement: jest.fn() });
    h.inputs[0].value = 'New';
    await h.inputs[0].handlers.blur();
    expect(tab.label).toBe('🤖 Old');
    expect(h.context.getSessionName('one')).toBe('Old');
    expect(h.inputs[0].remove).not.toHaveBeenCalled();
    expect(h.context.showNotification).toHaveBeenCalledWith(expect.stringContaining('Speichern'), 'error');
    h.context.desktop.preferences.write.mockRejectedValueOnce(new Error('disk'));
    await h.inputs[0].handlers.blur();
    expect(tab._sessionName).toBe('Old');
    await h.inputs[0].handlers.blur();
    expect(tab._sessionName).toBe('New');
  });

  it('does not expose a proposed name before persistence and preserves concurrent configuration', async () => {
    const h = harness({ namedSessions: { one: { name: 'Old' } } });
    h.context.tabs.set('a', h.tab());
    let finish;
    h.context.desktop.preferences.write.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const pending = h.context.renameSession('copilot::one', 'New');
    await Promise.resolve();
    await Promise.resolve();
    expect(h.context.getSessionName('one')).toBe('Old');
    h.context.tabs.get('a').cwd = 'E:\\Concurrent';
    h.context.saveOpenTabs();
    finish(true);
    await pending;
    expect(h.context.getSessionName('one')).toBe('New');
    expect(h.context.getSessionCwd('one')).toBe('E:\\Concurrent');
    expect(h.context.tabs.get('a')._sessionName).toBe('New');
  });

  it('round-trips a named draft after the tab was closed, without native lookup', async () => {
    const h = harness();
    const tab = h.tab('claude-code', null);
    tab._sessionName = null;
    h.context.tabs.set('a', tab);
    await h.context.renameChat('a', 'Draft');
    h.context.saveOpenTabs();
    const saved = structuredClone(h.context._prefs);
    const reopened = harness(saved);
    await reopened.context.resumeSession('claude-code::' + tab._draftSessionId);
    expect([...reopened.context.tabs.values()][0]).toMatchObject({
      sessionId: null, _draftSessionId: tab._draftSessionId, _sessionName: 'Draft', cwd: 'D:\\Chosen',
    });
    expect(reopened.context.desktop.sessions.readMetadata).not.toHaveBeenCalled();
  });

  it('saves a named draft without creating any provider session, then promotes its name', async () => {
    const h = harness();
    const tab = h.tab('anthropic', null);
    h.context.tabs.set('a', tab);
    await h.context.renameChat('a', 'Draft');
    expect(tab.sessionId).toBeNull();
    expect(tab._draftSessionId).toBeTruthy();
    const snapshot = h.context._prefs.openTabs;
    h.context.saveOpenTabs();
    expect(h.context._prefs.openTabs[0]).toMatchObject({
      sessionId: null, draftId: tab._draftSessionId, provider: 'anthropic', name: 'Draft',
    });
    expect(snapshot).toBeUndefined();
    tab.sessionId = 'api-new';
    h.context.bindSessionResult(tab, 'api-new');
    expect(h.context.getSessionEntry('api-new', 'anthropic')).toMatchObject({ name: 'Draft', cwd: 'D:\\Chosen' });
    expect(Object.values(h.context.getNamedSessions())).toHaveLength(1);
  });

  it('round-trips an unnamed chat with CWD, provider, reasoning, approval and usage baseline', async () => {
    const h = harness();
    h.context.tabs.set('a', h.tab('openai', 'api-one'));
    h.context.tabs.get('a')._sessionName = null;
    h.context.saveOpenTabs();
    const restored = harness(h.context._prefs);
    expect(await restored.context.restoreOpenTabs()).toBe(true);
    expect([...restored.context.tabs.values()][0]).toMatchObject({
      sessionId: 'api-one', provider: 'openai', cwd: 'D:\\Chosen',
      manualApproval: false, reasoningByModel: { auto: 'high' }, _usageBaselinePending: true,
    });
  });

  it('uses the same hydration from sidebar, reads native CWD and keeps provider identity', async () => {
    const h = harness({ namedSessions: { one: { name: 'Old', provider: 'claude-code', manualApproval: false } } });
    await h.context.resumeSession('claude-code::one');
    expect(h.context.desktop.sessions.readMetadata).toHaveBeenCalledWith({ providerId: 'claude-code', sessionId: 'one' });
    expect([...h.context.tabs.values()][0]).toMatchObject({
      _sessionName: 'Old', cwd: 'D:\\Native', manualApproval: false, provider: 'claude-code',
    });
    await h.context.renameSession('claude-code::one', 'Latest');
    h.context.desktop.chat = { resetBackend: jest.fn().mockResolvedValue(undefined) };
    h.context.clearTabStream = jest.fn();
    h.context.loadTodos = jest.fn(); h.context.loadContextForTab = jest.fn(); h.context.loadProjectMcpServers = jest.fn();
    const tab = [...h.context.tabs.values()][0];
    tab.streamEl = { insertBefore: jest.fn() };
    await h.context.changeTabCwd('restored-0', tab, 'E:\\New');
    expect(tab._renameOnNextSession).toBe('Latest');
    expect(tab.sessionId).toBeNull();
    expect(h.context.getSessionName('claude-code::one')).toBe('Latest');
    expect(h.context.getSessionEntry('claude-code::one').hidden).toBe(true);
    expect(Object.values(h.context.getNamedSessions())).toHaveLength(1);
  });

  it('rejects a changed SSH host and retains failed snapshots for a later retry', async () => {
    const h = harness({ openTabs: [{ sessionId: 'remote', provider: 'claude-code-ssh', sshHost: 'old-host', cwd: '/remote' }] });
    expect(await h.context.restoreOpenTabs()).toBe(false);
    expect(h.context.createTab).not.toHaveBeenCalled();
    expect(h.context._prefs.openTabs).toHaveLength(1);
    expect(h.context.desktop.sessions.readMetadata).not.toHaveBeenCalled();
    expect(h.context.showNotification).toHaveBeenCalledWith(expect.stringContaining('SSH'), 'error');
  });

  it('restores a saved SSH CWD and host without a local metadata query', async () => {
    const h = harness({ openTabs: [{
      sessionId: 'remote', provider: 'claude-code-ssh', sshHost: 'configured-host',
      cwd: '/remote/saved', manualApproval: false,
    }] });
    expect(await h.context.restoreOpenTabs()).toBe(true);
    expect([...h.context.tabs.values()][0]).toMatchObject({
      sessionId: 'remote', provider: 'claude-code-ssh', sshHost: 'configured-host', cwd: '/remote/saved',
    });

    expect(h.context.getSessionEntry('claude-code-ssh::remote').sshHost).toBe('configured-host');
    expect(h.context.desktop.sessions.readMetadata).not.toHaveBeenCalled();
  });

  it('refuses to send from an open SSH chat after changing the global host', async () => {
    const h = harness();
    h.context.tabs.set('a', { ...h.tab('claude-code-ssh', 'remote'), sshHost: 'old-host' });
    h.context.richTextMode = false;
    h.context.inputHistory = [];
    h.context.historyIndex = -1;
    h.context.historySavedInput = '';
    h.context.document.getElementById = () => ({ value: 'message' });
    h.context.desktop.chat = { send: jest.fn() };
    await h.context.sendMessage();
    expect(h.context.desktop.chat.send).not.toHaveBeenCalled();
    expect(h.context.showNotification).toHaveBeenCalledWith(expect.stringContaining('SSH'), 'error');
  });
});
