'use strict';

// Vertrag: Provider werden an mehreren Stellen gepflegt (Main-Prozess und
// Renderer). Diese Prüfung stellt sicher, dass keine Liste einen Provider
// vergisst. Transportimplementierungen bleiben bewusst getrennte Adapter.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const source = file => fs.readFileSync(path.join(root, file), 'utf8');
const sorted = values => [...values].sort();

const { PROVIDERS } = require('../src/auto-compaction');

// Reine Deklarationen aus einem Rendererskript auswerten, ohne es zu starten.
function declared(file, name) {
  const text = source(file);
  const start = text.indexOf(`const ${name} =`);
  if (start < 0) throw new Error(`${name} nicht in ${file}`);
  let depth = 0;
  let end = text.indexOf('=', start) + 1;
  for (; end < text.length; end++) {
    const ch = text[end];
    if ('{['.includes(ch)) depth++;
    if ('}]'.includes(ch)) { depth--; if (depth === 0) break; }
  }
  return vm.runInNewContext(`(${text.slice(text.indexOf('=', start) + 1, end + 1)})`);
}

describe('Provider-Registrierungen sind vollständig und konsistent', () => {
  test('Komprimierungsliste und Kontextliste (Main-Prozess) kennen dieselben Provider', () => {
    const contextList = source('src/context-list.js').match(/const ALL_PROVIDERS = (\[[^\]]+\])/)[1];
    expect(sorted(vm.runInNewContext(contextList))).toEqual(sorted(PROVIDERS));
  });

  test('Renderer: Kurzname und Standardtarif existieren für jeden Provider', () => {
    expect(sorted(Object.keys(declared('renderer/modules/model-catalog.js', 'PROVIDER_SHORT')))).toEqual(sorted(PROVIDERS));
    expect(sorted(Object.keys(declared('renderer/modules/model-catalog.js', 'PROVIDER_DEFAULT_TIER')))).toEqual(sorted(PROVIDERS));
  });

  test('Renderer: jeder Provider hat einen Eintrag in den Provider-Einstellungen', () => {
    const ids = [...source('renderer/modules/provider-settings.js').matchAll(/^\s*id: '([a-z-]+)', active:/gm)].map(m => m[1]);
    expect(sorted(ids)).toEqual(sorted(PROVIDERS));
  });
});
