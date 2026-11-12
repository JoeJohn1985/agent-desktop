'use strict';

// Vertrag: src/provider-registry.js ist die einzige Quelle der Provider-
// Stammdaten. Main-Prozess und Renderer leiten ihre Listen davon ab; nur die
// Transportadapter bleiben bewusst getrennte Adapter.

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = file => fs.readFileSync(path.join(root, file), 'utf8');
const sorted = values => [...values].sort();

const Registry = require('../src/provider-registry');
const { PROVIDERS } = require('../src/auto-compaction');
const { ALL_PROVIDERS } = require('../src/context-list');
const secureStore = require('../src/secure-store');
const { UNSUPPORTED_PROVIDERS } = require('../src/context-paths');

describe('Provider-Registry ist die einzige Quelle', () => {
  test('IDs sind eindeutig und jeder Eintrag ist vollständig', () => {
    expect(new Set(Registry.ALL).size).toBe(Registry.ALL.length);
    for (const d of Registry.DESCRIPTORS) {
      expect(d.short).toBeTruthy();
      expect(['aic', 'sub', 'paid', 'free']).toContain(d.tier);
      expect([null, 'alpha', 'beta']).toContain(d.stage);
    }
  });

  test('Listen im Main-Prozess werden aus der Registry abgeleitet', () => {
    expect(PROVIDERS).toEqual(Registry.ALL);
    expect(ALL_PROVIDERS).toEqual(Registry.ALL);
    expect(secureStore.KNOWN_PROVIDERS).toEqual(Registry.KEY_STORING);
    expect(sorted(UNSUPPORTED_PROVIDERS)).toEqual(sorted(Registry.CONTEXT_UNSUPPORTED));
  });

  test('Kurzname, Standardtarif und Reifegrad decken jeden Provider ab', () => {
    expect(sorted(Object.keys(Registry.SHORT))).toEqual(sorted(Registry.ALL));
    expect(sorted(Object.keys(Registry.DEFAULT_TIER))).toEqual(sorted(Registry.ALL));
    expect(Registry.BETA.concat(Registry.ALPHA).every(id => Registry.isKnown(id))).toBe(true);
  });

  test('Provider-Listen stehen nicht mehr als Literale in Main-Prozess und Renderer', () => {
    const literal = /\[\s*'(?:copilot|claude-code|anthropic|openai|gemini|glm|ollama)'\s*,\s*'(?:claude-code|anthropic|openai|gemini|glm|ollama)'/;
    for (const file of ['main.js', 'renderer/app.js', 'renderer/modules/model-catalog.js', 'src/auto-compaction.js',
      'src/context-list.js', 'src/context-paths.js', 'src/secure-store.js', 'src/session-metadata.js']) {
      expect({ file, literal: literal.test(source(file)) }).toEqual({ file, literal: false });
    }
  });

  test('Renderer lädt die Registry vor allen Nutzern', () => {
    const html = source('renderer/index.html');
    const registry = html.indexOf('src="../src/provider-registry.js"');
    expect(registry).toBeGreaterThan(-1);
    expect(registry).toBeLessThan(html.indexOf('src="../src/session-metadata.js"'));
    expect(registry).toBeLessThan(html.indexOf('modules/model-catalog.js'));
  });

  test('Renderer: jeder Provider hat einen Eintrag in den Provider-Einstellungen', () => {
    const ids = [...source('renderer/modules/provider-settings.js').matchAll(/^\s*id: '([a-z-]+)', active:/gm)].map(m => m[1]);
    expect(sorted(ids)).toEqual(sorted(Registry.ALL));
  });
});
