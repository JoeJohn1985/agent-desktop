'use strict';

function renderChatInfo() {
  const cwd = document.getElementById('chatInfoCwd');
  const mcp = document.getElementById('chatInfoMcp');
  if (!cwd || !mcp) return;
  const tab = tabs.get(activeTabId);
  if (!tab) {
    cwd.textContent = mcp.textContent = 'Kein Chat ausgewählt';
    return;
  }
  cwd.textContent = tab.cwd || 'Noch nicht bekannt';
  const state = tab._chatMcp;
  if (!state?.known) {
    mcp.textContent = 'Noch nicht bekannt';
    return;
  }
  const managedServers = getTabProvider(tab) === 'copilot' ? globalMcpServers.filter(s => s.managed) : [];
  const aliases = state.aliases ??= new Map();
  for (const server of managedServers) {
    aliases.set(server.bridgeName, server.id);
  }
  const available = new Set();
  for (const [name, status] of state.servers) {
    if (status !== 'connected') continue;
    const managedId = aliases.get(name);
    const managed = managedServers.find(s => s.id === managedId);
    if (managedId && (!managed || managed.enabled === false
      || ['disabled', 'disconnected', 'error', 'auth-required', 'connecting', 'authenticating'].includes(managed.status))) continue;
    available.add(managed ? `app:${managed.id}` : `native:${name}`);
  }
  mcp.textContent = `${available.size} verfügbar`;
}

const MCP_SESSION_EVENTS = new Set(['session.mcp_servers_reset', 'session.mcp_servers_loaded', 'session.mcp_server_status_changed']);

/**
 * Ereignisse einer älteren Laufzeitgeneration (z. B. verspätete Meldungen
 * eines beendeten Prozesses) dürfen den Sitzungsstatus nicht überschreiben.
 * Ereignisse ohne Herkunftsangabe werden nicht verworfen.
 */
function isStaleMcpEvent(tab, event) {
  if (!MCP_SESSION_EVENTS.has(event?.type)) return false;
  const generation = event.runtime?.generation;
  return Number.isInteger(generation) && generation < (tab._mcpGeneration ?? 0);
}

// Configuration lists can overwrite tab.context.mcpServers; retain live
// evidence separately, and never infer chat availability from global probes.
function updateChatMcpInfo(tabId, event) {
  const tab = tabs.get(tabId);
  if (!tab) return;
  const generation = event.runtime?.generation;
  if (MCP_SESSION_EVENTS.has(event.type) && Number.isInteger(generation)) {
    tab._mcpGeneration = Math.max(tab._mcpGeneration ?? 0, generation);
  }
  if (event.type === 'session.mcp_servers_reset') {
    tab._chatMcp = null;
  } else if (event.type === 'session.mcp_servers_loaded') {
    if (!Array.isArray(event.data?.servers)) {
      console.warn('[chat-info] Ungültige MCP-Sitzungsliste:', tabId);
      return;
    }
    tab._chatMcp = {
      known: true,
      runtime: event.runtime || null,
      servers: new Map(event.data.servers.filter(s => s?.name).map(s => [s.name, s.status])),
      aliases: tab._chatMcp?.aliases || new Map(),
    };
  } else if (event.type === 'session.mcp_server_status_changed') {
    const { serverName, status } = event.data || {};
    if (!serverName || !status) return;
    tab._chatMcp ??= { known: false, servers: new Map() };
    tab._chatMcp.servers.set(serverName, status);
    if (getTabProvider(tab) === 'copilot') {
      const managed = globalMcpServers.find(s => s.managed && s.bridgeName === serverName);
      const managedId = managed?.id || tab._chatMcp.aliases?.get(serverName);
      if (managedId) {
        for (const name of tab._chatMcp.servers.keys()) {
          if (name === managed?.bridgeName || tab._chatMcp.aliases?.get(name) === managedId) {
            tab._chatMcp.servers.set(name, status);
          }
        }
      }
    }
  } else {
    return;
  }
  if (tab._chatMcp && getTabProvider(tab) === 'copilot') {
    tab._chatMcp.aliases ??= new Map();
    for (const server of globalMcpServers.filter(s => s.managed)) {
      tab._chatMcp.aliases.set(server.bridgeName, server.id);
    }
  }
  if (tabId === activeTabId) renderChatInfo();
}
