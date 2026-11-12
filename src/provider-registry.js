(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProviderRegistry = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // Einzige Quelle für Provider-Stammdaten (IDs, Kurznamen, Tarif, Reifegrad
  // und Fähigkeiten). Transportimplementierungen bleiben getrennte Adapter.
  const DESCRIPTORS = Object.freeze([
    { id: 'copilot', short: 'Copilot', tier: 'aic', stage: null, acp: true, storesKey: false, keyless: false, lazyContext: false, instructions: false, contextScan: true, denylist: true },
    { id: 'claude-code', short: 'Claude Code', tier: 'sub', stage: null, acp: true, storesKey: false, keyless: false, lazyContext: true, instructions: false, contextScan: true, denylist: false },
    { id: 'claude-code-ssh', short: 'CC (SSH)', tier: 'sub', stage: 'alpha', acp: true, storesKey: false, keyless: false, lazyContext: false, instructions: false, contextScan: false, denylist: false },
    { id: 'anthropic', short: 'Anthropic', tier: 'paid', stage: 'alpha', acp: false, storesKey: true, keyless: false, lazyContext: true, instructions: true, contextScan: true, denylist: true },
    { id: 'openai', short: 'OpenAI', tier: 'paid', stage: 'alpha', acp: false, storesKey: true, keyless: false, lazyContext: true, instructions: true, contextScan: true, denylist: true },
    { id: 'gemini', short: 'Gemini', tier: 'paid', stage: 'beta', acp: false, storesKey: true, keyless: false, lazyContext: false, instructions: false, contextScan: false, denylist: false },
    { id: 'glm', short: 'GLM', tier: 'paid', stage: 'alpha', acp: false, storesKey: true, keyless: false, lazyContext: true, instructions: true, contextScan: true, denylist: true },
    { id: 'ollama', short: 'Ollama', tier: 'free', stage: 'alpha', acp: false, storesKey: true, keyless: true, lazyContext: true, instructions: true, contextScan: true, denylist: true },
  ].map(Object.freeze));

  const ids = filter => DESCRIPTORS.filter(filter || (() => true)).map(d => d.id);
  const byId = new Map(DESCRIPTORS.map(d => [d.id, d]));
  const pick = key => Object.fromEntries(DESCRIPTORS.map(d => [d.id, d[key]]));

  return {
    DESCRIPTORS,
    ALL: ids(),
    ACP: ids(d => d.acp),
    KEY_STORING: ids(d => d.storesKey),
    KEYLESS: ids(d => d.keyless),
    LAZY_CONTEXT: ids(d => d.lazyContext),
    INSTRUCTIONS: ids(d => d.instructions),
    CONTEXT_UNSUPPORTED: ids(d => !d.contextScan),
    DENYLIST: ids(d => d.denylist),
    SHORT: pick('short'),
    DEFAULT_TIER: pick('tier'),
    BETA: ids(d => d.stage === 'beta'),
    ALPHA: ids(d => d.stage === 'alpha'),
    get: id => byId.get(id) || null,
    isKnown: id => byId.has(id),
  };
});
