'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const yaml = require('yaml');
const { reference } = require('./session-metadata');

async function cwdFromEvents(file, claude = false) {
  const stream = fs.createReadStream(file, { encoding: 'utf8' });
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let cwd = null;
  try {
    for await (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      const value = claude ? event.cwd
        : ['session.start', 'session.resume'].includes(event.type) ? event.data?.context?.cwd : null;
      if (typeof value === 'string' && value.trim()) cwd = value;
    }
  } finally {
    lines.close();
    stream.destroy();
  }
  return cwd;
}

async function readSessionMetadata(ref, { sessionDir, homeDir, apiStore }) {
  reference(ref.sessionId, ref.providerId);
  if (ref.providerId === 'claude-code-ssh') {
    return { ok: false, error: { code: 'unsupported', message: 'Remote-CWD ist ohne gespeicherte Metadaten noch nicht bekannt.' } };
  }
  let cwd = null;
  let source;
  if (ref.providerId === 'copilot') {
    source = 'copilot-workspace';
    const workspace = path.join(sessionDir, 'workspace.yaml');
    try {
      const data = yaml.parse(await fs.promises.readFile(workspace, 'utf8'));
      if (typeof data?.cwd === 'string' && data.cwd.trim()) cwd = data.cwd;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (!cwd) {
      source = 'copilot-events';
      cwd = await cwdFromEvents(path.join(sessionDir, 'events.jsonl'));
    }
  } else if (ref.providerId === 'claude-code') {
    source = 'claude-transcript';
    const projects = path.join(homeDir, '.claude', 'projects');
    const dirs = await fs.promises.readdir(projects, { withFileTypes: true });
    const matches = [];
    for (const dir of dirs) {
      if (!dir.isDirectory() || dir.isSymbolicLink()) continue;
      const file = path.join(projects, dir.name, ref.sessionId + '.jsonl');
      try {
        const info = await fs.promises.lstat(file);
        if (info.isFile() && !info.isSymbolicLink()) matches.push(file);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    if (matches.length > 1) throw new Error('Claude-Session wurde in mehreren Projektverzeichnissen gefunden');
    if (matches.length) cwd = await cwdFromEvents(matches[0], true);
  } else {
    source = 'api-session';
    const data = apiStore.load(ref.sessionId, { strict: true });
    if (data.provider && data.provider !== ref.providerId) throw new Error('Provider des API-Verlaufs stimmt nicht mit der Sessionreferenz ueberein');
    if (typeof data.cwd === 'string' && data.cwd.trim()) cwd = data.cwd;
  }
  if (!cwd) return { ok: false, error: { code: 'not_found', message: 'Arbeitsverzeichnis dieser Session ist in den gespeicherten Metadaten nicht vorhanden.' } };
  return { ok: true, data: { ...ref, cwd, source } };
}

module.exports = { readSessionMetadata };
