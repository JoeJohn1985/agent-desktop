(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SessionMetadata = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const PROVIDERS = new Set((typeof module === 'object' && module.exports ? require('./provider-registry') : globalThis.ProviderRegistry).ALL);
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const copy = value => JSON.parse(JSON.stringify(value));

  function validate(entry) {
    for (const field of ['name', 'cwd', 'model', 'sshHost', 'lastUsed']) {
      if (entry[field] != null && typeof entry[field] !== 'string') throw new Error(`Ungueltige Sessionmetadaten: ${field}`);
    }
    for (const field of ['manualApproval', 'draft', 'retired', 'hidden']) {
      if (entry[field] != null && typeof entry[field] !== 'boolean') throw new Error(`Ungueltige Sessionmetadaten: ${field}`);
    }
    if (entry.reasoningByModel !== undefined && !object(entry.reasoningByModel)) {
      throw new Error('Ungueltige Sessionmetadaten: reasoningByModel');
    }
    return entry;
  }

  function reference(sessionId, providerId) {
    if (!PROVIDERS.has(providerId) || typeof sessionId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(sessionId)) {
      throw new Error('Ungueltige Sessionreferenz');
    }
    return { sessionId, providerId };
  }

  function key(ref) {
    reference(ref.sessionId, ref.providerId);
    return `${ref.providerId}::${ref.sessionId}`;
  }

  function migrate(prefs) {
    if (prefs.sessionMetadata !== undefined) {
      const doc = prefs.sessionMetadata;
      if (!object(doc) || doc.version !== 1 || !object(doc.entries)) throw new Error('Unbekanntes Sessionmetadatenformat');
      for (const [id, entry] of Object.entries(doc.entries)) {
        if (!object(entry) || key(entry) !== id) throw new Error('Beschaedigte Sessionmetadaten');
        validate(entry);
      }
      return doc;
    }
    const entries = {};
    const unresolvedLegacySessions = [];
    const named = object(prefs.namedSessions) ? prefs.namedSessions : {};
    const models = object(prefs.sessionModels) ? prefs.sessionModels : {};
    const reasoning = object(prefs.sessionReasoningByModel) ? prefs.sessionReasoningByModel : {};
    const snapshots = Array.isArray(prefs.openTabs) ? prefs.openTabs : [];
    const ids = new Set([...Object.keys(named), ...Object.keys(models), ...Object.keys(reasoning),
      ...snapshots.map(tab => tab.sessionId).filter(Boolean)]);
    for (const id of ids) {
      const legacy = named[id] || {};
      const tabs = snapshots.filter(tab => tab.sessionId === id);
      const providers = new Set([legacy.provider, ...tabs.map(tab => tab.provider)].filter(Boolean));
      if (providers.size > 1 || (!providers.size && id.startsWith('api-'))) {
        unresolvedLegacySessions.push({
          sessionId: id, message: `Widerspruechlicher oder fehlender Provider fuer Session ${id}`,
        });
        continue;
      }
      const ref = reference(id, [...providers][0] || 'copilot');
      const snapshot = tabs[tabs.length - 1] || {};
      const entry = { ...legacy, ...ref };
      if (!entry.cwd && snapshot.cwd) entry.cwd = snapshot.cwd;
      if (entry.sshHost == null && snapshot.sshHost != null) entry.sshHost = snapshot.sshHost;
      if (typeof entry.manualApproval !== 'boolean' && typeof snapshot.manualApproval === 'boolean') {
        entry.manualApproval = snapshot.manualApproval;
      }
      if (models[id] || snapshot.selectedModel) entry.model = models[id] || snapshot.selectedModel;
      entry.reasoningByModel = { ...(entry.reasoningByModel || {}), ...(reasoning[id] || {}), ...(snapshot.reasoningByModel || {}) };
      entries[key(ref)] = validate(entry);
    }
    return { version: 1, entries, unresolvedLegacySessions };
  }

  function createRepository(getPrefs, setPreference) {
    function document() {
      const prefs = getPrefs();
      const doc = migrate(prefs);
      if (prefs.sessionMetadata !== doc) setPreference('sessionMetadata', doc);
      return doc;
    }
    function resolve(value, providerId) {
      if (object(value)) return reference(value.sessionId, value.providerId || value.provider);
      if (typeof value !== 'string') throw new Error('Session-ID fehlt');
      const separator = value.indexOf('::');
      if (separator >= 0) return reference(value.slice(separator + 2), value.slice(0, separator));
      if (providerId) return reference(value, providerId);
      const doc = document();
      const matches = Object.values(doc.entries).filter(entry => entry.sessionId === value);
      if (matches.length > 1) throw new Error(`Mehrdeutige Session-ID: ${value}`);
      if (matches.length) return reference(value, matches[0].providerId);
      const unresolved = doc.unresolvedLegacySessions?.find(entry => entry.sessionId === value);
      if (unresolved) throw new Error(unresolved.message);
      if (value.startsWith('api-')) throw new Error('API-Session benoetigt eine explizite Providerreferenz');
      return reference(value, 'copilot');
    }
    function read(value, providerId) {
      if (typeof value === 'string' && value.startsWith('api-') && !providerId) {
        const doc = document();
        if (!Object.values(doc.entries).some(entry => entry.sessionId === value)
          && !doc.unresolvedLegacySessions?.some(entry => entry.sessionId === value)) return null;
      }
      const ref = resolve(value, providerId);
      const entry = document().entries[key(ref)];
      return entry ? copy(entry) : null;
    }
    function update(value, patch, providerId) {
      const ref = resolve(value, providerId);
      const doc = document();
      const old = doc.entries[key(ref)] || { ...ref, lastUsed: new Date().toISOString() };
      const entry = validate({ ...old, ...copy(patch), ...ref });
      setPreference('sessionMetadata', { ...doc, entries: { ...doc.entries, [key(ref)]: entry } });
      return copy(entry);
    }
    function named() {
      return Object.fromEntries(Object.entries(document().entries)
        .filter(([, entry]) => entry.name && !entry.hidden && !entry.retired)
        .map(([id, entry]) => [id, copy(entry)]));
    }
    function sorted() {
      return Object.entries(named()).map(([id, entry]) => ({
        ...entry, id: entry.sessionId, key: id, provider: entry.providerId,
        cwd: entry.cwd ?? null, lastUsed: entry.lastUsed || '',
      })).sort((a, b) => b.lastUsed.localeCompare(a.lastUsed));
    }
    return { initialize: document, resolve, read, update, named, sorted };
  }

  function isSessionIdLike(str) {
    return typeof str === 'string' && str.length >= 8 && /^[a-z0-9_-]+$/i.test(str);
  }

  function createNamedSessionsManager(store) {
    const repository = createRepository(() => store, (name, value) => { store[name] = value; });
    return {
      getAll: repository.named,
      getEntry: repository.read,
      getName: id => repository.read(id)?.name || null,
      setName: (id, name) => repository.update(id, { name }),
      remove: id => repository.read(id) && repository.update(id, { name: null }),
      touch: id => repository.read(id) && repository.update(id, { lastUsed: new Date().toISOString() }),
      saveSessionCwd: (id, cwd) => repository.update(id, { cwd }),
      getSessionCwd: id => repository.read(id)?.cwd ?? null,
      saveSessionProvider: (id, provider) => repository.update(id, {}, provider),
      getSessionProvider: id => repository.read(id)?.providerId || null,
      getSortedList: repository.sorted,
    };
  }

  return { createRepository, migrate, key, reference, isSessionIdLike, createNamedSessionsManager };
});
