'use strict';

// Testet die echten Renderfunktionen aus renderer/modules/skills-mcp.js
// (Agents-Sektion ausblenden/anzeigen, MCP-Leerzustand und Serverliste).

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { escapeHtml, escapeAttr } = require('../src/renderer-logic');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'renderer', 'modules', file), 'utf8');

function element(id) {
  return { id, innerHTML: '', textContent: '', style: { display: '' }, section: null, closest() { return this.section; } };
}

function harness() {
  const els = { agentList: element('agentList'), mcpList: element('mcpList'), connectionsContext: element('connectionsContext'),
    mcpSidebarList: element('mcpSidebarList'), mcpSection: element('mcpSection'), mcpSidebarCount: element('mcpSidebarCount') };
  els.agentList.section = element('agentsSection');
  const context = vm.createContext({
    document: { getElementById: id => els[id] || null },
    window: { addEventListener: jest.fn() },
    escapeHtml, escapeAttr,
    emptyStateHtml: (icon, text) => `<empty>${text}</empty>`,
    mcpMenuButtonHtml: () => '',
    MCP_STATUS_LABELS: { connected: 'verbunden', configured: 'konfiguriert', failed: 'getrennt' },
    tabs: new Map(), activeTabId: null, getTabProvider: () => 'copilot', providerSupports: () => true,
    saveSetting: jest.fn(),
    desktop: {},
    console,
  });
  vm.runInContext(read('skills-mcp.js'), context);
  return { els, run: code => vm.runInContext(code, context) };
}

describe('Sidebar-Sektionen (echte Renderfunktionen)', () => {
  test('Agents-Sektion ist ohne Agents versteckt und mit Agents sichtbar', () => {
    const { els, run } = harness();
    els.agentList.section.style.display = 'block';
    run('agents = []; renderAgents();');
    expect(els.agentList.section.style.display).toBe('none');

    run("agents = [{ id: 'a1', name: 'Test Agent', description: 'd', icon: '🤖', source: 'global' }]; renderAgents();");
    expect(els.agentList.section.style.display).toBe('block');
    expect(els.agentList.innerHTML).toContain('Test Agent');
  });

  test('Agents werden als reine Anzeige mit Herkunft gekennzeichnet', () => {
    const { els, run } = harness();
    run("agents = [{ id: 'a1', name: 'P', description: '', source: 'project' }, { id: 'a2', name: 'G', description: '', source: 'global' }]; renderAgents();");
    expect(els.agentList.innerHTML).toContain('Projekt');
    expect(els.agentList.innerHTML).toContain('Global');
    expect(els.agentList.innerHTML).not.toContain('toggle');
  });

  test('laufende delegierte Agents werden hervorgehoben und nach Ende wieder normal', () => {
    const { els, run } = harness();
    run("tabs.set('t1', {}); activeTabId = 't1';");
    run("agents = [{ id: 'a1', name: 'Planner', description: '', source: 'project' }, { id: 'a2', name: 'tester', description: '', source: 'global' }]; renderAgents();");
    expect(els.agentList.innerHTML).not.toContain('agent-card--running');

    run("trackRunningAgent('t1', { type: 'tool.execution_start', data: { toolCallId: 'c1', arguments: { agent_type: 'planner' } } });");
    expect(els.agentList.innerHTML.match(/agent-card--running/g)).toHaveLength(1);
    expect(els.agentList.innerHTML).toMatch(/agent-card--running[\s\S]*Planner/);

    run("trackRunningAgent('t1', { type: 'tool.execution_start', data: { toolCallId: 'c2', arguments: { pattern: 'x' } } });");
    expect(els.agentList.innerHTML.match(/agent-card--running/g)).toHaveLength(1);

    run("trackRunningAgent('t1', { type: 'tool.execution_complete', data: { toolCallId: 'c1' } });");
    expect(els.agentList.innerHTML).not.toContain('agent-card--running');
  });

  test('Hintergrund-Agents bleiben nach dem Tool-Ende markiert; eingebaute erscheinen zusätzlich', () => {
    const { els, run } = harness();
    run("tabs.set('t1', {}); activeTabId = 't1';");
    run("agents = []; renderAgents();");
    run("trackRunningAgent('t1', { type: 'tool.execution_start', data: { toolCallId: 'c1', arguments: {} } });");
    run("trackRunningAgent('t1', { type: 'tool.execution_update', data: { toolCallId: 'c1', arguments: { agent_type: 'explore', mode: 'background' } } });");
    expect(els.agentList.innerHTML).toContain('explore');
    expect(els.agentList.innerHTML).toContain('Eingebaut');
    run("trackRunningAgent('t1', { type: 'tool.execution_complete', data: { toolCallId: 'c1', result: { content: 'Agent started in background with agent_id: abc-1. You will be notified' } } });");
    expect(els.agentList.innerHTML).toContain('agent-card--running');
    run("clearRunningAgents('t1', { keepBackground: true });");
    expect(els.agentList.innerHTML).toContain('agent-card--running');
    run("trackRunningAgent('t1', { type: 'tool.execution_complete', data: { toolCallId: 'r1', result: { content: 'Agent is idle. agent_id: abc-1, agent_type: explore, status: idle' } } });");
    expect(els.agentList.innerHTML).toBe('');
    run("trackRunningAgent('t1', { type: 'tool.execution_start', data: { toolCallId: 'c2', arguments: { agent_type: 'explore', mode: 'background' } } });");
    run("clearRunningAgents('t1');");
    expect(els.agentList.innerHTML).toBe('');
  });

  test('clearRunningAgents beendet alle Markierungen (Abbruch/Fertig)', () => {
    const { els, run } = harness();
    run("tabs.set('t1', {}); activeTabId = 't1';");
    run("agents = [{ id: 'a1', name: 'planner', description: '', source: 'project' }]; renderAgents();");
    run("trackRunningAgent('t1', { type: 'tool.execution_start', data: { toolCallId: 'c1', arguments: { agent_type: 'planner' } } });");
    expect(els.agentList.innerHTML).toContain('agent-card--running');
    run("clearRunningAgents('t1');");
    expect(els.agentList.innerHTML).not.toContain('agent-card--running');
  });

  test('Agents-Sektion bleibt bei Providern ohne Agent-Unterstützung ausgeblendet', () => {
    const { els, run } = harness();
    run('providerSupports = () => false');
    run("agents = [{ id: 'a1', name: 'A', description: '', source: 'project' }]; renderAgents();");
    expect(els.agentList.section.style.display).toBe('none');
    expect(els.agentList.innerHTML).toBe('');
  });

  test('MCP-Bereich der rechten Sidebar zeigt nur verbundene Server, sonst ist er ausgeblendet', () => {
    const { els, run } = harness();
    run('mcpServers = []; globalMcpServers = []; renderMcpServers();');
    expect(els.mcpSection.style.display).toBe('none');

    run("mcpServers = [{ name: 'A', status: 'connected' }, { name: 'B', status: 'failed' }, { name: 'C', status: 'configured' }]; renderMcpServers();");
    expect(els.mcpSection.style.display).toBe('block');
    expect(els.mcpSidebarCount.textContent).toBe('(1)');
    expect(els.mcpSidebarList.innerHTML).toContain('A');
    expect(els.mcpSidebarList.innerHTML).not.toContain('>B<');
    expect(els.mcpSidebarList.innerHTML).not.toContain('>C<');

    run("mcpServers = [{ name: 'B', status: 'failed' }]; renderMcpServers();");
    expect(els.mcpSection.style.display).toBe('none');
  });

  test('MCP-Liste zeigt Leerzustand ohne Server und bei Servern Name und Status', () => {
    const { els, run } = harness();
    run('mcpServers = []; globalMcpServers = []; renderMcpServers();');
    expect(els.mcpList.innerHTML).toContain('<empty>');

    run("mcpServers = [{ name: 'Test MCP', status: 'connected' }]; renderMcpServers();");
    expect(els.mcpList.innerHTML).toContain('Test MCP');
    expect(els.mcpList.innerHTML).toContain('mcp-card--connected');
    expect(els.mcpList.innerHTML).toContain('verbunden');
  });
});
