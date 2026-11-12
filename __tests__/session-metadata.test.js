'use strict';

const { createRepository, migrate, key } = require('../src/session-metadata');

function harness(initial = {}) {
  const prefs = structuredClone(initial);
  const repo = createRepository(() => prefs, (name, value) => { prefs[name] = value; });
  return { prefs, repo };
}

describe('shared production session repository', () => {
  it('migrates fieldwise without modifying legacy data and preserves false', () => {
    const legacy = {
      namedSessions: { one: { name: 'Named', cwd: 'D:\\Chosen', provider: 'claude-code', manualApproval: false } },
      sessionModels: { one: 'sonnet' }, sessionReasoningByModel: { one: { sonnet: 'high' } },
      openTabs: [{ sessionId: 'one', provider: 'claude-code', cwd: null, manualApproval: true }],
    };
    const { prefs, repo } = harness(legacy);
    expect(repo.read('one')).toMatchObject({
      sessionId: 'one', providerId: 'claude-code', name: 'Named', cwd: 'D:\\Chosen',
      manualApproval: false, model: 'sonnet', reasoningByModel: { sonnet: 'high' },
    });
    expect(prefs.namedSessions).toEqual(legacy.namedSessions);
    expect(migrate(prefs)).toBe(prefs.sessionMetadata);
    repo.update('one', { name: 'New' });
    expect(repo.read('one').name).toBe('New');
    expect(prefs.namedSessions.one.name).toBe('Named');
  });

  it('retains metadata for unnamed sessions and all reasoning choices', () => {
    const { repo } = harness({ openTabs: [{
      sessionId: 'one', provider: 'openai', cwd: '/chosen', manualApproval: false,
      selectedModel: 'sol', reasoningByModel: { sol: 'high', terra: 'medium' },
    }] });
    expect(repo.read('one')).toMatchObject({ providerId: 'openai', cwd: '/chosen', manualApproval: false, model: 'sol' });
    expect(repo.read('one').reasoningByModel).toEqual({ sol: 'high', terra: 'medium' });
    expect(repo.named()).toEqual({});
    repo.update('one', { name: 'Saved' });
    expect(repo.sorted()[0]).toMatchObject({ id: 'one', key: 'openai::one', cwd: '/chosen' });
  });

  it('uses provider plus ID as identity and refuses ambiguous raw IDs', () => {
    const { repo } = harness();
    repo.update({ sessionId: 'same', providerId: 'copilot' }, { name: 'First' });
    repo.update({ sessionId: 'same', providerId: 'anthropic' }, { name: 'Second' });
    expect(repo.read('copilot::same').name).toBe('First');
    expect(repo.read('same', 'anthropic').name).toBe('Second');
    expect(() => repo.read('same')).toThrow('Mehrdeutige');
    expect(Object.keys(repo.named())).toHaveLength(2);
  });

  it('isolates contradictory or missing providers without blocking valid sessions or changing legacy data', () => {
    const legacy = {
      namedSessions: { same: { provider: 'claude-code' } },
      openTabs: [{ sessionId: 'same', provider: 'copilot' }, { sessionId: 'valid', provider: 'copilot' }],
      sessionModels: { 'api-unknown': 'sonnet' },
    };
    const { prefs, repo } = harness(legacy);
    const doc = repo.initialize();
    expect(Object.keys(doc.entries)).toEqual(['copilot::valid']);
    expect(doc.unresolvedLegacySessions).toEqual([
      { sessionId: 'same', message: expect.stringContaining('Provider') },
      { sessionId: 'api-unknown', message: expect.stringContaining('Provider') },
    ]);
    expect(prefs.namedSessions).toEqual(legacy.namedSessions);
    expect(prefs.sessionModels).toEqual(legacy.sessionModels);
    expect(prefs.openTabs).toEqual(legacy.openTabs);
    repo.update('valid', { name: 'Still usable' });
    expect(repo.initialize().unresolvedLegacySessions).toEqual(doc.unresolvedLegacySessions);
    expect(() => repo.read('api-unknown')).toThrow('Provider');
    expect(() => repo.read('same')).toThrow('Provider');
    expect(() => key({ sessionId: '..\\other', providerId: 'copilot' })).toThrow();
    expect(() => key({ sessionId: 'one', providerId: 'unknown' })).toThrow();
  });

  it('keeps canonical values on subsequent migrations and rejects unknown schema', () => {
    const { prefs, repo } = harness({ namedSessions: { one: { name: 'Old' } } });
    repo.update('one', { name: 'New', manualApproval: false });
    expect(migrate(prefs).entries['copilot::one'].name).toBe('New');
    expect(() => migrate({ sessionMetadata: { version: 99, entries: {} } })).toThrow('format');
  });
});
