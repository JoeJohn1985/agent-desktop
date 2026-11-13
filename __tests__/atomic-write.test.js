'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { writeFileAtomic } = require('../src/atomic-write');

describe('writeFileAtomic', () => {
  let dir;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atomic-')); });
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });

  it('legt fehlende Ordner an und hinterlässt keine .tmp-Datei', () => {
    const file = path.join(dir, 'a', 'b.json');
    writeFileAtomic(file, '{"x":1}', { mode: 0o600 });
    expect(fs.readFileSync(file, 'utf-8')).toBe('{"x":1}');
    expect(fs.existsSync(`${file}.tmp`)).toBe(false);
  });

  it('ersetzt eine bestehende Datei vollständig', () => {
    const file = path.join(dir, 'c.json');
    fs.writeFileSync(file, 'alt-und-sehr-lang');
    writeFileAtomic(file, 'neu');
    expect(fs.readFileSync(file, 'utf-8')).toBe('neu');
  });

  it('lässt die Zieldatei unberührt, wenn das Schreiben scheitert', () => {
    const file = path.join(dir, 'd.json');
    fs.writeFileSync(file, 'bleibt');
    fs.mkdirSync(`${file}.tmp`);
    expect(() => writeFileAtomic(file, 'neu')).toThrow();
    expect(fs.readFileSync(file, 'utf-8')).toBe('bleibt');
  });
});
