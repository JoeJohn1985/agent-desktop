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
  const els = { agentList: element('agentList'), mcpList: element('mcpList'), connectionsContext: element('connectionsContext') };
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
    expect(els.agentList.innerHTML).toContain('agent-card--project');
    expect(els.agentList.innerHTML).toContain('Projekt');
    expect(els.agentList.innerHTML).toContain('Global');
    expect(els.agentList.innerHTML).not.toContain('toggle');
  });

  test('Agents-Sektion bleibt bei Providern ohne Agent-Unterstützung ausgeblendet', () => {
    const { els, run } = harness();
    run('providerSupports = () => false');
    run("agents = [{ id: 'a1', name: 'A', description: '', source: 'project' }]; renderAgents();");
    expect(els.agentList.section.style.display).toBe('none');
    expect(els.agentList.innerHTML).toBe('');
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
