'use strict';

jest.mock('fs', () => ({ mkdirSync: jest.fn(), writeFileSync: jest.fn(), readFileSync: jest.fn() }));
jest.mock('../src/data-dir', () => ({ apiSessionsDir: () => 'virtual-sessions' }));
const fs = require('fs');
const { save, load } = require('../src/providers/session-store');

test('normale Persistenz bleibt best-effort; Compact muss Schreibfehler propagieren', () => {
  const error = new Error('Platte voll');
  fs.writeFileSync.mockImplementation(() => { throw error; });
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  expect(() => save('api-fixture', {})).not.toThrow();
  expect(() => save('api-fixture', {}, { strict: true })).toThrow(error);
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

test('strikte Metadatenabfrage unterscheidet fehlende und beschaedigte API-Dateien', () => {
  const missing = Object.assign(new Error('missing'), { code: 'ENOENT' });
  fs.readFileSync.mockImplementation(() => { throw missing; });
  expect(() => load('api-fixture', { strict: true })).toThrow(missing);
  expect(load('api-fixture')).toBeNull();
  fs.readFileSync.mockReturnValue('{broken');
  expect(() => load('api-fixture', { strict: true })).toThrow(SyntaxError);
});
