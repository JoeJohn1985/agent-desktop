'use strict';

// Persists direct-API conversation history per session so a tab can resume
// with full context after a restart. One JSON file per session, stored
// alongside the app's other config under ~/.agent-desktop/api-sessions/.

const fs = require('fs');
const path = require('path');
const { apiSessionsDir } = require('../data-dir');

let _dir = null;

function dir() {
  if (_dir) return _dir;
  _dir = apiSessionsDir();
  try { fs.mkdirSync(_dir, { recursive: true }); } catch (_) { /* ignore */ }
  return _dir;
}

function fileFor(sessionId) {
  // sessionIds are 'api-<uuid>' — safe as a filename, but sanitize defensively.
  const safe = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(dir(), `${safe}.json`);
}

/**
 * @param {string} sessionId
 * @param {Object} data - { messages, tokens, lastContextTokens, model }
 * @param {Object} [options] - strict propagates storage errors (compaction).
 */
function save(sessionId, data, { strict = false } = {}) {
  try {
    fs.writeFileSync(fileFor(sessionId), JSON.stringify(data), { mode: 0o600 });
  } catch (e) {
    console.warn('[session-store] save failed:', e?.message);
    if (strict) throw e;
  }
}

/**
 * @param {string} sessionId
 * @returns {Object|null}
 */
function load(sessionId, { strict = false } = {}) {
  try {
    return JSON.parse(fs.readFileSync(fileFor(sessionId), 'utf-8'));
  } catch (error) {
    if (strict) throw error;
    return null;
  }
}

function remove(sessionId) {
  try {
    fs.unlinkSync(fileFor(sessionId));
    return { ok: true, removed: true };
  } catch (e) {
    if (e.code === 'ENOENT') return { ok: true, removed: false };
    return { ok: false, error: e.message || String(e) };
  }
}

/**
 * Wie load, unterscheidet aber fehlend, unlesbar und beschädigt. Eine
 * beschädigte Datei wird vor jedem späteren Speichern unter derselben ID als
 * `.corrupt-<zeit>` gesichert, damit sie nicht stillschweigend überschrieben wird.
 * @returns {{ok:true, data:Object}|{ok:false, error:{code:'not_found'|'unreadable'|'corrupt', message:string}}}
 */
function loadResult(sessionId) {
  const file = fileFor(sessionId);
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf-8');
  } catch (e) {
    if (e.code === 'ENOENT') return { ok: false, error: { code: 'not_found', message: 'Für diese Session gibt es keinen gespeicherten Verlauf.' } };
    return { ok: false, error: { code: 'unreadable', message: 'Der Verlauf konnte nicht gelesen werden: ' + (e.message || e) } };
  }
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new SyntaxError('kein Objekt');
    return { ok: true, data };
  } catch (_) {
    try { fs.copyFileSync(file, `${file}.corrupt-${Date.now()}`); } catch (_e) { /* best effort */ }
    return { ok: false, error: { code: 'corrupt', message: 'Der gespeicherte Verlauf ist beschädigt. Eine Kopie der Datei wurde gesichert.' } };
  }
}

module.exports = { save, load, loadResult, remove };
