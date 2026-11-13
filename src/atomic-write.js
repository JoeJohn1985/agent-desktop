'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Schreibt eine Datei atomar: erst in `<datei>.tmp`, dann umbenennen. Ein Absturz
 * mitten im Schreiben hinterlässt so nie eine halbe Zieldatei.
 * @param {string} file - Zieldatei.
 * @param {string} content - Textinhalt (UTF-8).
 * @param {{ mode?: number }} [options] - Optionale Dateirechte (z. B. 0o600).
 */
function writeFileAtomic(file, content, options = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, content, options.mode === undefined ? 'utf-8' : { mode: options.mode });
  fs.renameSync(tmp, file);
}

module.exports = { writeFileAtomic };
