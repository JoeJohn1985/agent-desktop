'use strict';

// Alle Wege, einen Chat-Tab anzulegen, nutzen dasselbe Standardlabel.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'renderer', file), 'utf8');

describe('Standardlabel neuer Chats', () => {
  const context = vm.createContext({
    window: { addEventListener: jest.fn(), RendererLogic: {} },
    document: { addEventListener: jest.fn() },
    PROVIDER_SHORT: require('../src/provider-registry').SHORT,
  });
  vm.runInContext(read('modules/tabs.js'), context);
  const label = provider => vm.runInContext(`newChatLabel(${JSON.stringify(provider)})`, context);

  test('Copilot heißt "🤖 Chat", andere Provider tragen ihren Kurznamen', () => {
    expect(label('copilot')).toBe('🤖 Chat');
    expect(label('anthropic')).toBe('🔌 Anthropic');
    expect(label('claude-code-ssh')).toBe('🔌 CC (SSH)');
    expect(label('unbekannt')).toBe('🔌 unbekannt');
  });

  test('Aufrufer übergeben kein festes Label mehr', () => {
    for (const file of ['app.js', 'modules/tabs.js', 'modules/keyboard-shortcuts.js']) {
      expect(read(file)).not.toMatch(/createTab\('🤖 Chat'\)/);
    }
  });
});
