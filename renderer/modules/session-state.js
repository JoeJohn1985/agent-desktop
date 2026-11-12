'use strict';

let _sessionRepository;
let _sessionRenameQueue = Promise.resolve();
let _restoringSessions = 0;
let _unrestoredTabs = [];
let activeSessionId = null;

function sessionRepository() {
  if (!_sessionRepository) {
    _sessionRepository = window.SessionMetadata.createRepository(() => _prefs, setPref);
  }
  return _sessionRepository;
}

function sessionRef(id, provider) { return sessionRepository().resolve(id, provider); }
function tabSessionRef(tab) {
  const id = tab.sessionId || tab._draftSessionId;
  return id ? sessionRef(id, getTabProvider(tab)) : null;
}
function sameSession(tab, ref) {
  const own = tabSessionRef(tab);
  return own && own.sessionId === ref.sessionId && own.providerId === ref.providerId;
}
function getNamedSessions() { return sessionRepository().named(); }
function getSessionEntry(id, provider) { return sessionRepository().read(id, provider); }
function getSessionName(id, provider) { return getSessionEntry(id, provider)?.name || null; }
function setSessionName(id, name, provider) { return sessionRepository().update(id, { name }, provider); }
function removeSessionName(id) { return sessionRepository().update(id, { name: null }); }
function touchSession(id, provider) { return sessionRepository().update(id, { lastUsed: new Date().toISOString() }, provider); }
function getSessionModel(id, provider) { return getSessionEntry(id, provider)?.model || null; }
function saveSessionModel(id, model, provider) { return sessionRepository().update(id, { model }, provider); }
function getSessionReasoningByModel(id, provider) {
  return normalizeReasoningByModel(getSessionEntry(id, provider)?.reasoningByModel);
}
function saveSessionReasoningByModel(id, reasoningByModel, provider) {
  if (id) sessionRepository().update(id, { reasoningByModel: normalizeReasoningByModel(reasoningByModel) }, provider);
}
function saveSessionModelConfiguration(id, tab) {
  if (id && tab) sessionRepository().update(id, {
    model: tab.selectedModel || null,
    reasoningByModel: normalizeReasoningByModel(tab.reasoningByModel),
  }, getTabProvider(tab));
}
function saveSessionCwd(id, cwd, provider) { return sessionRepository().update(id, { cwd }, provider); }
function getSessionCwd(id, provider) { return getSessionEntry(id, provider)?.cwd ?? null; }
function saveSessionProvider(id, provider) { return sessionRepository().update(id, {}, provider); }
function getSessionProvider(id) { return sessionRef(id).providerId; }
function saveSessionApproval(id, manualApproval, provider) {
  return sessionRepository().update(id, { manualApproval: manualApproval === true }, provider);
}
function getSessionApproval(id, provider) {
  const value = getSessionEntry(id, provider)?.manualApproval;
  return typeof value === 'boolean' ? value : null;
}

function sessionTabConfiguration(tab) {
  const config = {
    model: tab.selectedModel || null,
    reasoningByModel: normalizeReasoningByModel(tab.reasoningByModel),
    manualApproval: tab.manualApproval === true,
  };
  if (tab.cwd != null) config.cwd = tab.cwd;
  if (getTabProvider(tab) === 'claude-code-ssh') config.sshHost = tab.sshHost || getClaudeCodeSshHost();
  return config;
}

function saveOpenTabs() {
  if (_restoringSessions) return;
  const openTabs = [..._unrestoredTabs];
  for (const tab of tabs.values()) {
    const ref = tabSessionRef(tab);
    if (ref) sessionRepository().update(ref, sessionTabConfiguration(tab));
    const provider = getTabProvider(tab);
    if (!ref && !tab.cwd && provider === getDefaultProvider()
      && tab.selectedModel === getDefaultModelId()
      && tab.manualApproval === (getSettings().manualApproval === true)
      && !Object.keys(tab.reasoningByModel || {}).length) continue;
    openTabs.push({
      sessionId: tab.sessionId || null, draftId: tab._draftSessionId || null,
      label: tab.label, name: tab._sessionName || null, provider,
      cwd: tab.cwd ?? null, selectedModel: tab.selectedModel || null,
      reasoningByModel: normalizeReasoningByModel(tab.reasoningByModel),
      manualApproval: tab.manualApproval === true, sshHost: tab.sshHost || null,
    });
  }
  setPref('openTabs', openTabs);
}

async function renameSession(id, name) {
  const operation = async () => {
    const ref = sessionRef(id);
    const trimmed = name.trim();
    if (!trimmed) return false;
    sessionRepository().initialize();
    const saved = await _flushPrefs(prefs => {
      const doc = prefs.sessionMetadata;
      const entryKey = window.SessionMetadata.key(ref);
      return { ...prefs, sessionMetadata: { ...doc, entries: {
        ...doc.entries, [entryKey]: { ...doc.entries[entryKey], ...ref, name: trimmed, hidden: false },
      } } };
    }, () => sessionRepository().update(ref, { name: trimmed, hidden: false }));
    if (!saved) return false;
    for (const tab of tabs.values()) {
      if (!sameSession(tab, ref)) continue;
      tab._sessionName = trimmed;
      tab.label = '🤖 ' + trimmed;
      if (tab._renameOnNextSession) tab._renameOnNextSession = trimmed;
    }
    renderTabs();
    await loadSessions();
    document.dispatchEvent(new CustomEvent('tab:renamed'));
    return true;
  };
  const result = _sessionRenameQueue.then(operation);
  _sessionRenameQueue = result.catch(error => {
    console.warn('[sessions] Umbenennen fehlgeschlagen:', error.message);
  });
  return result;
}

async function renameChat(tabId, name) {
  const tab = tabs.get(tabId);
  if (!tab) throw new Error('Chat ist nicht mehr geoeffnet');
  if (!tab.sessionId && !tab._draftSessionId) {
    tab._draftSessionId = 'draft-' + crypto.randomUUID();
    sessionRepository().update(tabSessionRef(tab), { ...sessionTabConfiguration(tab), draft: true });
  }
  return renameSession(tabSessionRef(tab), name);
}

function bindSessionResult(tab, sessionId) {
  const provider = getTabProvider(tab);
  const ref = sessionRef(sessionId, provider);
  const saved = getSessionEntry(ref);
  const name = saved ? saved.name || null : tab._renameOnNextSession || tab._sessionName;
  if (name) {
    tab._sessionName = name;
    tab.label = '🤖 ' + name;
  }
  else tab._sessionName = null;
  sessionRepository().update(ref, { ...sessionTabConfiguration(tab), ...(name ? { name } : {}), draft: false });
  if (tab._draftSessionId) {
    sessionRepository().update(sessionRef(tab._draftSessionId, provider), { name: null, retired: true });
    tab._draftSessionId = null;
  }
  tab._renameOnNextSession = null;
}

async function restoreSessionIntoTab(id, snapshot = {}) {
  const ref = id ? sessionRef(id, snapshot.provider) : null;
  let meta = ref ? (getSessionEntry(ref) || {}) : {};
  const provider = ref?.providerId || snapshot.provider || 'copilot';
  if (provider === 'claude-code-ssh' && (meta.sshHost || snapshot.sshHost)
    && (meta.sshHost || snapshot.sshHost) !== getClaudeCodeSshHost()) {
    throw new Error('Gespeichertes SSH-Ziel stimmt nicht mit der aktuellen Anbindung ueberein');
  }
  if (ref && !meta.draft && !meta.cwd) {
    const result = await desktop.sessions.readMetadata(ref);
    if (result.ok) {
      if (result.data.cwd != null) {
        meta = sessionRepository().update(ref, { cwd: result.data.cwd });
      }
    } else {
      console.warn('[sessions] Metadaten nicht verfuegbar:', result.error.message);
      showNotification(result.error.message, result.error.code === 'unsupported' ? 'info' : 'error');
    }
  }
  const name = meta.name || snapshot.name || null;
  const reasoning = normalizeReasoningByModel(meta.reasoningByModel || snapshot.reasoningByModel);
  const initial = {
    sessionId: ref && !meta.draft ? ref.sessionId : null,
    _draftSessionId: meta.draft ? ref.sessionId : snapshot.draftId || null,
    _sessionName: name,
    cwd: meta.cwd ?? snapshot.cwd ?? null,
    manualApproval: typeof meta.manualApproval === 'boolean' ? meta.manualApproval
      : typeof snapshot.manualApproval === 'boolean' ? snapshot.manualApproval : getSettings().manualApproval === true,
    _usageBaselinePending: !!ref && !meta.draft,
    sshHost: meta.sshHost || snapshot.sshHost || null,
  };
  _restoringSessions++;
  try {
    const tabId = await createTab(name ? '🤖 ' + name : snapshot.label || '🤖 Chat',
      meta.model || snapshot.selectedModel || undefined, provider, reasoning, undefined, initial);
    const tab = tabs.get(tabId);
    if (!tab) throw new Error('Chat konnte nicht wiederhergestellt werden');
    if (ref) touchSession(ref);
    if (tabId === activeTabId) {
      activeSessionId = tab.sessionId;
      renderChatInfo();
    }
    if (tab.sessionId) {
      await displaySessionContext(tab, tab.sessionId, tabId);
      if (provider === 'copilot') await refreshUsageDisplay(tabId);
    }
    return tabId;
  } finally {
    _restoringSessions--;
  }
}

async function restoreOpenTabs() {
  const snapshots = [...getPref('openTabs', [])];
  _unrestoredTabs = [];
  let restored = false;
  _restoringSessions++;
  try {
    for (const snapshot of snapshots) {
      try {
        await restoreSessionIntoTab(snapshot.sessionId || snapshot.draftId || null, snapshot);
        restored = true;
      } catch (error) {
        _unrestoredTabs.push(snapshot);
        console.warn('[sessions] Wiederherstellung fehlgeschlagen:', error.message);
        showNotification('Chat nicht wiederhergestellt: ' + error.message, 'error');
      }
    }
  } finally {
    _restoringSessions--;
  }
  saveOpenTabs();
  return restored;
}
