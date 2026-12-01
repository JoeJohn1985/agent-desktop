'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const source = name => fs.readFileSync(path.join(root, 'renderer', 'modules', name + '.js'), 'utf8');

function harness() {
  const elements = Object.fromEntries(['chatInfoCwd'].map(id => [id, { textContent: '' }]));
  const tab = cwd => ({ cwd, provider: 'copilot', context: {}, statusEl: { style: {} } });
  let onEvent;
  const context = vm.createContext({
    document: { getElementById: id => elements[id] || null },
    tabs: new Map([['a', tab('C:\\Work\\A')], ['b', tab('D:\\Work\\B')]]),
    activeTabId: 'a', activeSessionId: null,
    globalMcpServers: [], mcpServers: [], _liveMcpStatus: new Map(),
    console: { warn: jest.fn() },
    desktop: { chat: { onEvent: fn => { onEvent = fn; }, onDone: () => {} } },
    getTabProvider: tab => tab.provider,
    loadTodos: jest.fn(), loadProjectMcpServers: jest.fn(), renderMcpServers: jest.fn(),
    trackRunningAgent: jest.fn(), clearRunningAgents: jest.fn(),
    mergeMcpByName: (...lists) => lists.flat(),
    saveSessionModelConfiguration: jest.fn(), saveSessionCwd: jest.fn(),
    saveSessionProvider: jest.fn(), saveOpenTabs: jest.fn(),
    bindSessionResult: jest.fn(), renderTabs: jest.fn(), saveSessionApproval: jest.fn(),
    tabSessionRef: tab => tab.sessionId ? { sessionId: tab.sessionId, providerId: tab.provider } : null,
  });
  vm.runInContext(source('chat-info'), context);
  vm.runInContext(source('agent-ipc'), context);
  context.initAgentIPC();
  const event = (id, type, data) => onEvent(id, { type, data });
  return {
    context, elements, event, raw: (id, e) => onEvent(id, e),
    loaded: (id, servers) => event(id, 'session.mcp_servers_loaded', { servers }),
    status: (id, serverName, status) => event(id, 'session.mcp_server_status_changed', { serverName, status }),
    result: (id, cwd) => onEvent(id, { type: 'result', sessionId: 'session-' + id, cwd }),
    render: () => context.renderChatInfo(),
  };
}

describe('chat sidebar information with real IPC handlers', () => {
  it('shows the full CWD as text, and distinguishes unknown from no chat', () => {
    const h = harness();
    const longPath = 'C:\\' + 'Long folder\\'.repeat(60) + '<img src=x>';
    h.context.tabs.get('a').cwd = longPath;
    h.render();
    expect(h.elements.chatInfoCwd.textContent).toBe(longPath);
    h.context.tabs.get('a').cwd = null;
    h.render();
    expect(h.elements.chatInfoCwd.textContent).toBe('Noch nicht bekannt');
    h.context.activeTabId = null;
    h.render();
    expect(h.elements.chatInfoCwd.textContent).toBe('Kein Chat ausgewählt');
  });

  it('keeps confirmed session MCP status per tab, including a confirmed empty list', () => {
    const h = harness();
    const state = id => h.context.tabs.get(id)._chatMcp;
    h.status('a', 'partial', 'connected');
    expect(state('a').known).toBe(false);
    h.loaded('a', [{ name: 'one', status: 'connected' }, { name: 'failed', status: 'error' }]);
    expect(state('a').known).toBe(true);
    expect([...state('a').servers]).toEqual([['one', 'connected'], ['failed', 'error']]);
    h.loaded('a', []);
    expect(state('a').known).toBe(true);
    expect(state('a').servers.size).toBe(0);
  });

  it('updates status per tab and isolates background events and CWD corrections', () => {
    const h = harness();
    h.loaded('a', [{ name: 'shared', status: 'connected' }]);
    h.loaded('b', [{ name: 'shared', status: 'error' }]);
    h.status('b', 'shared', 'connected');
    h.result('b', '/remote/corrected');
    expect(h.elements.chatInfoCwd.textContent).toBe('C:\\Work\\A');
    expect(h.context.loadTodos).not.toHaveBeenCalled();
    h.context.activeTabId = 'b';
    h.render();
    expect(h.elements.chatInfoCwd.textContent).toBe('/remote/corrected');
    h.status('b', 'shared', 'error');
    expect(h.context.tabs.get('b')._chatMcp.servers.get('shared')).toBe('error');
    expect(h.context.tabs.get('a')._chatMcp.servers.get('shared')).toBe('connected');
  });

  it('adopts CWD events for the active chat without losing MCP evidence', () => {
    const h = harness();
    h.context.tabs.get('a').cwd = null;
    h.event('a', 'user.message', { transformedContent: 'Current working directory: C:\\Actual\\Chat' });
    expect(h.elements.chatInfoCwd.textContent).toBe('C:\\Actual\\Chat');
    h.result('a', 'D:\\Resolved');
    expect(h.elements.chatInfoCwd.textContent).toBe('D:\\Resolved');
  });

  it('verwirft verspätete Nachweise einer älteren Laufzeitgeneration', () => {
    const h = harness();
    const runtime = generation => ({ provider: 'copilot', sessionId: 's', generation, source: 'acp-session-update' });
    h.raw('a', { type: 'session.mcp_servers_reset', runtime: runtime(2) });
    h.raw('a', { type: 'session.mcp_servers_loaded', data: { servers: [{ name: 'wiki', status: 'connected' }] }, runtime: runtime(1) });
    expect(h.context.tabs.get('a')._chatMcp).toBeFalsy();
    h.raw('a', { type: 'session.mcp_servers_loaded', data: { servers: [{ name: 'wiki', status: 'connected' }] }, runtime: runtime(2) });
    expect(h.context.tabs.get('a')._chatMcp.servers.get('wiki')).toBe('connected');
    expect(h.context.tabs.get('a')._chatMcp.runtime.source).toBe('acp-session-update');
  });

  it('schreibt Sitzungsstatus nie in die globale Konfigurations-/Probeliste', () => {
    const h = harness();
    h.context.globalMcpServers = [{ name: 'wiki', status: 'configured' }];
    h.context.mcpServers = [{ name: 'wiki', status: 'configured' }];
    h.loaded('a', [{ name: 'wiki', status: 'connected' }]);
    h.status('a', 'wiki', 'error');
    expect(h.context.globalMcpServers[0].status).toBe('configured');
  });

  it('setzt die Serverliste beim Reset auf Konfiguration zurück statt alten Status zu behalten', () => {
    const h = harness();
    h.context.globalMcpServers = [{ name: 'wiki', status: 'configured' }];
    h.loaded('a', [{ name: 'wiki', status: 'connected' }]);
    h.event('a', 'session.mcp_servers_reset');
    expect(h.context.mcpServers).toEqual([{ name: 'wiki', status: 'configured' }]);
    expect(h.context.tabs.get('a').context.mcpServers).toEqual([]);
  });

  it('keeps an independent native server separate from an app bridge of the same display name', () => {
    const h = harness();
    h.context.globalMcpServers = [
      { id: 'app-1', managed: true, enabled: true, name: 'Wiki', bridgeName: 'agent-desktop-Wiki', status: 'connected' },
    ];
    h.loaded('a', [
      { name: 'Wiki', status: 'connected' },
      { name: 'agent-desktop-Wiki', status: 'connected' },
    ]);
    h.status('a', 'agent-desktop-Wiki', 'error');
    const servers = h.context.tabs.get('a')._chatMcp.servers;
    expect(servers.get('agent-desktop-Wiki')).toBe('error');
    expect(servers.get('Wiki')).toBe('connected');
  });

  it('resets session evidence when the backend or session is replaced', () => {
    const h = harness();
    h.loaded('a', [{ name: 'server', status: 'connected' }]);
    h.event('a', 'session.mcp_servers_reset');
    expect(h.context.tabs.get('a')._chatMcp).toBeFalsy();
  });

  it('logs malformed inventories without pretending an empty list was confirmed', () => {
    const h = harness();
    h.context.updateChatMcpInfo('a', { type: 'session.mcp_servers_loaded', data: {} });
    expect(h.context.console.warn).toHaveBeenCalled();
    expect(h.context.tabs.get('a')._chatMcp).toBeFalsy();
  });

  it('updates on real tab switches, not just direct render calls', () => {
    const h = harness();
    const mockElement = () => ({
      value: '', innerHTML: '', style: {}, classList: { toggle: jest.fn() },
      focus: jest.fn(), remove: jest.fn(), setAttribute: jest.fn(),
    });
    const ui = Object.fromEntries(['chatInput', 'chatInputRich', 'btnToggleRichText', 'btnSend'].map(id => [id, mockElement()]));
    h.context.document = {
      getElementById: id => h.elements[id] || ui[id] || null,
      querySelector: () => null,
    };
    Object.assign(h.context, {
      console: { log: jest.fn() }, performance: { now: () => 0 }, richTextMode: false,
      switchToChatView: jest.fn(), loadContextForTab: jest.fn(), renderSkills: jest.fn(),
      updateModeSelectBtn: jest.fn(), updateModelSelectBtn: jest.fn(), updateContextButtonPct: jest.fn(),
      isSubscriptionProvider: () => false, updateUsageDisplay: jest.fn(),
    });
    for (const tab of h.context.tabs.values()) tab.streamEl = mockElement();
    vm.runInContext(source('tabs'), h.context);
    vm.runInContext('renderTabs = () => {};', h.context);
    h.loaded('a', [{ name: 'one', status: 'connected' }]);
    h.loaded('b', []);
    h.context.switchTab('b');
    expect(h.elements.chatInfoCwd.textContent).toBe('D:\\Work\\B');
    h.context.switchTab('a');
    expect(h.elements.chatInfoCwd.textContent).toBe('C:\\Work\\A');
  });

  it('updates when the folder is changed through the existing session action', async () => {
    const h = harness();
    Object.assign(h.context, {
      isClaudeCodeProvider: () => false, loadContextForTab: jest.fn(),
    });
    vm.runInContext(source('sessions-sidebar'), h.context);
    await h.context.changeTabCwd('a', h.context.tabs.get('a'), 'D:\\New project');
    expect(h.elements.chatInfoCwd.textContent).toBe('D:\\New project');
    await h.context.changeTabCwd('b', h.context.tabs.get('b'), 'D:\\Background');
    expect(h.elements.chatInfoCwd.textContent).toBe('D:\\New project');
  });
});
