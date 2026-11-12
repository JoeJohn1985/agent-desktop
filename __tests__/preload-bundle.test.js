const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const bundle = fs.readFileSync(path.join(root, 'preload.bundle.js'), 'utf8');

let esbuildAvailable = true;
try { require.resolve('esbuild'); } catch (_) { esbuildAvailable = false; }

describe('gebündeltes Preload (Sandbox)', () => {
  test('lädt per require ausschließlich electron', () => {
    const modules = [...bundle.matchAll(/\b__?require\(\s*["']([^"']+)["']\s*\)/g)].map(m => m[1]);
    expect(modules.length).toBeGreaterThan(0);
    expect(new Set(modules)).toEqual(new Set(['electron']));
  });

  test('stellt alle Brücken bereit', () => {
    for (const name of ['desktop', 'markdown', 'scheduled']) {
      expect(bundle).toContain(`exposeInMainWorld("${name}"`);
    }
  });

  (esbuildAvailable ? test : test.skip)('ist aktuell zu preload.js und den Abhängigkeiten', () => {
    const { build } = require('../scripts/build-preload');
    expect(bundle.replace(/\r\n/g, '\n')).toBe(build());
  });
});
