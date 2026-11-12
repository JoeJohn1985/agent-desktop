'use strict';

jest.mock('fs', () => ({ mkdirSync: jest.fn(), writeFileSync: jest.fn(), readFileSync: jest.fn(), copyFileSync: jest.fn(), unlinkSync: jest.fn() }));
jest.mock('../src/data-dir', () => ({ apiSessionsDir: () => 'virtual-sessions' }));
const fs = require('fs');
const { save, load, loadResult, remove } = require('../src/providers/session-store');

test('loadResult: fehlend, unlesbar und beschädigt; beschädigte Datei wird gesichert', () => {
  fs.readFileSync.mockImplementation(() => { throw Object.assign(new Error('x'), { code: 'ENOENT' }); });
  expect(loadResult('api-a')).toMatchObject({ ok: false, error: { code: 'not_found' } });
  fs.readFileSync.mockImplementation(() => { throw Object.assign(new Error('x'), { code: 'EACCES' }); });
  expect(loadResult('api-a')).toMatchObject({ ok: false, error: { code: 'unreadable' } });
  fs.readFileSync.mockImplementation(() => '{broken');
  expect(loadResult('api-a')).toMatchObject({ ok: false, error: { code: 'corrupt' } });
  expect(fs.copyFileSync).toHaveBeenCalledTimes(1);
  fs.readFileSync.mockImplementation(() => '{"messages":[]}');
  expect(loadResult('api-a')).toEqual({ ok: true, data: { messages: [] } });
});

test('remove: fehlende Datei ist Erfolg, andere Fehler werden gemeldet', () => {
  fs.unlinkSync.mockImplementationOnce(() => { throw Object.assign(new Error('x'), { code: 'ENOENT' }); });
  expect(remove('api-a')).toEqual({ ok: true, removed: false });
  fs.unlinkSync.mockImplementationOnce(() => { throw Object.assign(new Error('gesperrt'), { code: 'EBUSY' }); });
  expect(remove('api-a')).toMatchObject({ ok: false });
  fs.unlinkSync.mockImplementationOnce(() => {});
  expect(remove('api-a')).toEqual({ ok: true, removed: true });
});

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
