'use strict';

// Reads Claude Code's own conversation transcripts — an undocumented, internal
// storage format of the Claude Agent SDK/CLI (not part of the ACP protocol),
// used here only to restore history when reopening a tab. If the file or
// format is ever missing/different (e.g. a future Claude Code version), every
// function here fails soft to [] — never throws, never blocks the tab.
//
// Location: ~/.claude/projects/<sanitized-cwd>/<sessionId>.jsonl
// where <sanitized-cwd> replaces every ':', '\', '/', ' ' in the session's
// cwd with '-' (e.g. "C:\DEV\My App" → "C--DEV-My-App").

const fs = require('fs');
const path = require('path');
const { extractMessageContent } = require('./sessions');

// Session IDs are UUIDs. Enforced strictly (unlike cwd, which is neutralized
// by sanitizeCwdForClaudeProjects() below) because sessionId is joined into
// the path as-is — without this, a sessionId containing '..' or a path
// separator could escape ~/.claude/projects/<cwd>/ (path traversal).
const SAFE_SESSION_ID = /^[a-zA-Z0-9-]+$/;

/** Encodes a cwd the way Claude Code names its ~/.claude/projects/<...> folder. */
function sanitizeCwdForClaudeProjects(cwd) {
  return String(cwd || '').replace(/[:\\/ ]/g, '-');
}

/**
 * Absolute path to a Claude Code session's own JSONL transcript file, or null
 * if sessionId isn't a safe, UUID-shaped identifier.
 */
function claudeCodeTranscriptPath(homeDir, cwd, sessionId) {
  if (!SAFE_SESSION_ID.test(String(sessionId || ''))) return null;
  return path.join(homeDir, '.claude', 'projects', sanitizeCwdForClaudeProjects(cwd), `${sessionId}.jsonl`);
}

/**
 * Reads the full user/assistant message history from a Claude Code session's
 * own transcript (its native JSONL format, one full API turn per line).
 * Skips non-message lines (queue-operation, attachment, summary, …), subagent
 * side-chains (isSidechain), and turns with no plain-text content (pure
 * tool_use/tool_result turns) — mirroring the same simplified "text-only
 * history preview" readAllMessages() already provides for Copilot sessions.
 *
 * @param {string} homeDir - os.homedir()
 * @param {string} cwd - The session's original working directory
 * @param {string} sessionId
 * @param {number} [limit=1000] - Upper bound (keeps most recent), 0 = unbounded
 * @returns {Array<{role: string, content: string, timestamp: string}>}
 */
function readClaudeCodeTranscript(homeDir, cwd, sessionId, limit = 1000) {
  const result = readClaudeCodeTranscriptResult(homeDir, cwd, sessionId, limit);
  return result.ok ? result.messages : [];
}

/**
 * Wie readClaudeCodeTranscript, unterscheidet aber fehlenden, unlesbaren und
 * beschädigten Verlauf (gleiche Fehlerform wie sessions.readAllMessagesResult),
 * damit ein Fehler nie als leerer Verlauf erscheint. Einzelne defekte Zeilen
 * werden übersprungen und gezählt (`skipped`); "corrupt" gilt nur, wenn keine
 * einzige Zeile lesbar ist.
 * @returns {{ok:true, messages:Array, skipped:number}|{ok:false, error:{code:'not_found'|'unreadable'|'corrupt', message:string}}}
 */
function readClaudeCodeTranscriptResult(homeDir, cwd, sessionId, limit = 1000) {
  const notFound = { ok: false, error: { code: 'not_found', message: 'Für diese Session gibt es keinen gespeicherten Verlauf.' } };
  if (!homeDir || !cwd || !sessionId) return notFound;
  const filePath = claudeCodeTranscriptPath(homeDir, cwd, sessionId);
  if (!filePath) return notFound;
  let content;
  try {
    content = fs.readFileSync(filePath, 'utf-8');
  } catch (e) {
    if (e.code === 'ENOENT') return notFound;
    console.warn('[claude-code-transcript] Fehler:', e.message || e);
    return { ok: false, error: { code: 'unreadable', message: 'Der Verlauf konnte nicht gelesen werden: ' + (e.message || e) } };
  }
  const messages = [];
  let parsed = 0;
  let skipped = 0;
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let event;
    try { event = JSON.parse(trimmed); parsed++; } catch (_) { skipped++; continue; }
    if (event.isSidechain) continue;
    if (event.type !== 'user' && event.type !== 'assistant') continue;
    const text = extractMessageContent(event.message && event.message.content);
    if (!text) continue;
    messages.push({ role: event.type, content: text, timestamp: event.timestamp || '' });
  }
  if (parsed === 0 && skipped > 0) {
    return { ok: false, error: { code: 'corrupt', message: 'Der gespeicherte Verlauf ist beschädigt und konnte nicht gelesen werden.' } };
  }
  return { ok: true, messages: limit > 0 && messages.length > limit ? messages.slice(-limit) : messages, skipped };
}

module.exports = { sanitizeCwdForClaudeProjects, claudeCodeTranscriptPath, readClaudeCodeTranscript, readClaudeCodeTranscriptResult };
