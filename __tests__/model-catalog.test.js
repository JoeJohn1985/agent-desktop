'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'modules', 'model-catalog.js'), 'utf8');

function harness(preferences = {}) {
  const select = {
    innerHTML: '', value: '', handlers: {},
    addEventListener(name, handler) { this.handlers[name] = handler; },
  };
  const context = vm.createContext({
    window: { RendererLogic: { tierForDiscoveredModel: (provider, id, tiers) => tiers[provider] } },
    document: {
      getElementById: id => id === 'settProviderModel-copilot' ? select : null,
      querySelector: () => null,
    },
    getPref: (key, fallback) => preferences[key] ?? fallback,
    setPref: jest.fn((key, value) => { preferences[key] = JSON.parse(JSON.stringify(value)); }),
    showNotification: jest.fn(),
    getSettings: () => ({}),
    escapeHtml: value => value,
    escapeAttr: value => value,
    activeTabId: 'tab-1',
    ProviderRegistry: require('../src/provider-registry'),
  });
  vm.runInContext(source, context);
  vm.runInContext('updateModelSelectBtn = () => {};', context);
  return { context, select, preferences };
}

function models(context, provider = 'copilot') {
  return context.getModelsForProvider(provider);
}

const cached = (id, label = id, provider = 'copilot') => ({ id, label, short: label, provider, tier: 'aic' });

describe('dynamic model catalog', () => {
  it('deduplicates live CLI ids without hiding newly discovered models or identical labels', () => {
    const { context, select, preferences } = harness();
    context.applyDynamicModels('copilot', [
      { id: 'auto', name: 'Auto' },
      { id: 'auto', name: 'Auto' },
      { id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol' },
      { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' },
      { id: 'different-id', name: 'GPT-6.1 Terra' },
    ]);

    expect(models(context).map(m => m.id)).toEqual(['auto', 'gpt-6.1-terra', 'gpt-6.1-sol', 'different-id']);
    expect(preferences.dynamicModels.copilot).toHaveLength(4);
    expect(select.innerHTML.match(/value="auto"/g)).toHaveLength(1);
    expect(select.innerHTML).toContain('value="gpt-6.1-terra">GPT-6.1 Terra');
    expect(context.showNotification).not.toHaveBeenCalled();
  });

  it('cleans and persists cached duplicates before any session starts', () => {
    const { context, preferences } = harness({
      dynamicModels: {
        copilot: [cached('auto', 'Auto'), cached('auto', 'Duplicate'), cached('gpt-6.1-sol')],
        'claude-code': [cached('auto', 'Auto', 'claude-code')],
      },
    });
    context.initCopilotModels();

    expect(models(context).map(m => m.id)).toEqual(['auto', 'gpt-6.1-sol']);
    expect(models(context)[0].label).toBe('Auto');
    expect(models(context, 'claude-code').map(m => m.id)).toEqual(['auto']);
    expect(preferences.dynamicModels.copilot).toHaveLength(2);
    expect(context.showNotification).not.toHaveBeenCalled();
  });

  it('does not rewrite an already clean cache', () => {
    const { context } = harness({ dynamicModels: { copilot: [cached('auto')] } });
    context.initCopilotModels();
    expect(context.setPref).not.toHaveBeenCalled();
  });

  it('migrates the legacy cache without carrying duplicate ids forward', () => {
    const { context, preferences } = harness({ copilotModels: [cached('auto'), cached('auto')] });
    context.initCopilotModels();
    expect(models(context).map(m => m.id)).toEqual(['auto']);
    expect(preferences.dynamicModels.copilot).toHaveLength(1);
  });

  it('replaces an old catalog with Terra and announces the new id only once', () => {
    const { context, preferences } = harness({ dynamicModels: { copilot: [cached('auto'), cached('gpt-6.1-sol')] } });
    context.initCopilotModels();
    const discovered = [
      { id: 'auto', name: 'Auto' },
      { id: 'auto', name: 'Auto' },
      { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' },
      { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' },
    ];
    context.applyDynamicModels('copilot', discovered);

    expect(models(context).map(m => m.id)).toEqual(['auto', 'gpt-6.1-terra']);
    expect(context.isCopilotModelAvailable('gpt-6.1-terra')).toBe(true);
    expect(context.isCopilotModelAvailable('gpt-6.1-sol')).toBe(false);
    expect(preferences.dynamicModels.copilot).toHaveLength(2);
    expect(context.showNotification).toHaveBeenCalledTimes(1);
    expect(context.showNotification.mock.calls[0][0].match(/GPT-6.1 Terra/g)).toHaveLength(1);

    context.applyDynamicModels('copilot', discovered);
    expect(context.showNotification).toHaveBeenCalledTimes(1);
  });

  it('ignores malformed ids without discarding the last usable catalog', () => {
    const { context } = harness({ dynamicModels: { copilot: [cached('auto')] } });
    context.initCopilotModels();
    context.applyDynamicModels('copilot', [null, {}, { id: 1 }, { id: ' ' }, { id: '' }]);
    expect(models(context).map(m => m.id)).toEqual(['auto']);
    expect(context.setPref).not.toHaveBeenCalled();
  });

  it('refreshes without a chat message and rejects later stale session catalogs', async () => {
    const { context } = harness();
    const listModels = jest.fn().mockResolvedValue({ ok: true, models: [{ id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' }] });
    context.desktop = { providers: { listModels } };
    await context.refreshCopilotModels();
    context.applyDynamicModels('copilot', [{ id: 'auto', name: 'Auto' }]);
    expect(listModels).toHaveBeenCalledWith('copilot');
    expect(models(context).map(m => m.id)).toEqual(['gpt-6.1-terra']);
  });

  it('keeps the previous catalog when independent refresh fails', async () => {
    const { context } = harness({ dynamicModels: { copilot: [cached('auto')] } });
    context.initCopilotModels();
    context.desktop = { providers: { listModels: jest.fn().mockResolvedValue({ ok: false, error: 'offline' }) } };
    await expect(context.refreshCopilotModels()).rejects.toThrow('offline');
    expect(models(context).map(m => m.id)).toEqual(['auto']);
  });

  it('also refreshes when the Copilot default-model field in settings receives focus', async () => {
    const { context, select } = harness();
    context.desktop = { providers: { listModels: jest.fn().mockResolvedValue({
      ok: true, models: [{ id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' }],
    }) } };
    context.renderProviderModelSelect('copilot', select);
    await select.handlers.focus();
    expect(select.innerHTML).toContain('value="gpt-6.1-terra"');
  });
});

const shuffledModels = [
  { id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol' },
  { id: 'claude-opus-5.5', name: 'Claude Opus 5.5' },
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' },
  { id: 'gpt-5.3-codex', name: 'GPT-5.3-Codex' },
  { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' },
  { id: 'claude-haiku-5.5', name: 'Claude Haiku 5.5' },
  { id: 'auto', name: 'Auto' },
  { id: 'claude-sonnet-5.5', name: 'Claude Sonnet 5.5' },
  { id: 'gpt-6-luna', name: 'GPT-6 Luna' },
];
const orderedIds = ['auto', 'claude-haiku-5.5', 'claude-sonnet-5.5', 'claude-opus-5.5',
  'gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-5.3-codex', 'gemini-3.8-flash'];

it('groups and orders live and cached catalogs without mutating discovery data', () => {
  const { context } = harness();
  context.applyDynamicModels('copilot', shuffledModels);
  expect(models(context).map(m => m.id)).toEqual(orderedIds);
  const storedOrder = vm.runInContext('_dynamicModels.copilot.map(m => m.id)', context);
  expect(storedOrder).toEqual(shuffledModels.map(m => m.id));

  const restored = harness({ dynamicModels: { copilot: shuffledModels.map(m => cached(m.id, m.name)) } });
  restored.context.initCopilotModels();
  expect(models(restored.context).map(m => m.id)).toEqual(orderedIds);
  expect(models(context).some(m => m.id === context.getDefaultModelForProvider('copilot'))).toBe(true);
});

it('orders Claude Code aliases Haiku, Sonnet, Opus after Default and hides subscription badges', () => {
  const { context } = harness();
  context.applyDynamicModels('claude-code', [
    { id: 'opus', name: 'Opus 5.5' }, { id: 'default', name: 'Default (Sonnet 5.5)' },
    { id: 'sonnet', name: 'Sonnet 5.5' }, { id: 'haiku', name: 'Haiku 5.5' },
  ]);
  expect(models(context, 'claude-code').map(m => m.id)).toEqual(['default', 'haiku', 'sonnet', 'opus']);
  const options = context.modelSelectOptionsHtml('claude-code', 'sonnet');
  expect(options).not.toContain('(Abo)');
  expect(context.modelTierBadge({ tier: 'sub' })).toBe('');
  expect(context.modelTierBadge({ tier: 'aic' })).toBe('');
  expect(context.modelTierBadge({ tier: 'free' })).toContain('kostenlos');
  expect(context.modelTierBadge({ tier: 'paid' })).toContain('kostenpflichtig');
});

function compactionCatalogHarness() {
  const h = harness();
  const controls = new Map(['enabled', 'percent', 'error', 'model', 'price', 'warning', 'threshold-label', 'reset']
    .map(name => [name, {
      value: name === 'model' ? 'gpt-6.1-sol' : '50', checked: true, textContent: '', handlers: {},
      setAttribute() {}, removeAttribute() {},
      addEventListener(event, callback) { this.handlers[event] = callback; },
      dispatchEvent(event) { this.handlers[event.type]?.(event); },
    }]));
  const model = controls.get('model');
  h.context.document.querySelector = selector => selector.includes('data-auto-compaction-model') ? model : null;
  h.context.window.AutoCompactionPolicy = require('../src/auto-compaction-policy');
  h.context.Event = class { constructor(type) { this.type = type; } };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'renderer', 'modules', 'provider-settings.js'), 'utf8'), h.context);
  const panel = { querySelector: selector => controls.get(selector.match(/data-auto-compaction-([a-z-]+)/)?.[1]) };
  return { ...h, controls, model, panel };
}

it('keeps chat, default and compaction catalogs identical on discovery while preserving the edited rule', () => {
  const h = compactionCatalogHarness();
  h.context.applyDynamicModels('copilot', shuffledModels);
  h.context.wireAutoCompaction('copilot', h.panel);
  h.controls.get('percent').value = '67';
  h.context.applyDynamicModels('copilot', [...shuffledModels].reverse());

  const optionIds = html => [...html.matchAll(/value="([^"]+)"/g)].map(match => match[1]);
  expect(optionIds(h.select.innerHTML)).toEqual(orderedIds);
  expect(optionIds(h.model.innerHTML)).toEqual(orderedIds);
  expect(models(h.context).map(m => m.id)).toEqual(orderedIds);
  expect(h.model.value).toBe('gpt-6.1-sol');
  expect(h.controls.get('percent').value).toBe('67');
  expect(h.select.innerHTML).not.toContain('(AIC)');
  expect(h.model.innerHTML).not.toContain('(AIC)');
  const html = h.context.buildAutoCompactionHtml('copilot');
  expect(html).toContain(h.context.modelSelectOptionsHtml('copilot', h.context.getDefaultModelForProvider('copilot')));
});

it('refreshes from compaction focus and updates rule details if the selected model disappears', async () => {
  const h = compactionCatalogHarness();
  h.context.applyDynamicModels('copilot', shuffledModels);
  h.context.wireAutoCompaction('copilot', h.panel);
  h.context.desktop = { providers: { listModels: jest.fn().mockResolvedValue({
    ok: true, models: [{ id: 'claude-sonnet-5.5', name: 'Claude Sonnet 5.5' }],
  }) } };
  h.controls.get('percent').value = '67';
  await h.model.handlers.focus();
  expect(h.model.value).toBe(h.context.getDefaultModelForProvider('copilot'));
  expect(h.model.value).toBe('claude-sonnet-5.5');
  expect(h.controls.get('percent').value).toBe('50');
  expect(h.context.desktop.providers.listModels).toHaveBeenCalledWith('copilot');
});

class Element {
  constructor() {
    this.children = [];
    this.handlers = {};
  }
  appendChild(child) { this.children.push(child); child.parentElement = this; }
  replaceChildren() { this.children = []; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  setAttribute() {}
  insertAdjacentHTML() {}
  querySelector() { return null; }
  closest() { return this.wrapper; }
  contains(child) { return this.children.includes(child); }
  remove() { this.removed = true; }
}

function dropdownHarness() {
  const h = harness({ dynamicModels: { copilot: [cached('auto'), cached('gpt-6.1-sol')] } });
  h.context.initCopilotModels();
  const button = new Element();
  const wrapper = new Element();
  button.wrapper = wrapper;
  const originalGet = h.context.document.getElementById;
  h.context.document.getElementById = id => id === 'btnModelSelect' ? button : originalGet(id);
  h.context.document.createElement = () => new Element();
  h.context.document.addEventListener = jest.fn();
  h.context.document.removeEventListener = jest.fn();
  h.context.window.addEventListener = jest.fn();
  h.context.window.removeEventListener = jest.fn();
  h.context.positionSessionMenu = jest.fn();
  h.context.setTimeout = jest.fn();
  h.context.console = { warn: jest.fn() };
  const tab = { provider: 'copilot', selectedModel: 'gpt-6.1-sol' };
  h.context.tabs = new Map([['tab-1', tab]]);
  h.context.getTabProvider = value => value.provider;
  h.context.desktop = { providers: { listModels: jest.fn() } };
  h.context.initTabModelSelector();
  const click = () => button.handlers.click({ stopPropagation() {} });
  return { ...h, click, wrapper, tab, listModels: h.context.desktop.providers.listModels };
}

it('updates the actually open model menu to show Terra without changing the selected model', async () => {
  const h = dropdownHarness();
  let resolve;
  h.listModels.mockImplementation(() => new Promise(done => { resolve = done; }));
  h.click();
  const dropdown = h.wrapper.children[0];
  expect(dropdown.children.at(-1).textContent).toContain('aktualisiert');
  resolve({ ok: true, models: [{ id: 'auto', name: 'Auto' }, { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' }] });
  await new Promise(done => setImmediate(done));

  expect(dropdown.children.map(item => item.children[0].textContent)).toEqual(['Auto', 'GPT-6.1 Terra']);
  expect(h.select.innerHTML).toContain('value="gpt-6.1-terra"');
  expect(h.tab.selectedModel).toBe('gpt-6.1-sol');
  expect(h.listModels).toHaveBeenCalledTimes(1);
});

it('does not reopen a model menu that was closed while discovery was pending', async () => {
  const h = dropdownHarness();
  let resolve;
  h.listModels.mockImplementation(() => new Promise(done => { resolve = done; }));
  h.click();
  const dropdown = h.wrapper.children[0];
  h.click();
  resolve({ ok: true, models: [{ id: 'gpt-6.1-terra' }] });
  await new Promise(done => setImmediate(done));
  expect(dropdown.removed).toBe(true);
  expect(h.wrapper.children).toHaveLength(1);
});

it('surfaces discovery errors and keeps existing choices usable', async () => {
  const h = dropdownHarness();
  h.listModels.mockResolvedValue({ ok: false, error: 'offline' });
  h.click();
  await new Promise(done => setImmediate(done));
  const dropdown = h.wrapper.children[0];
  expect(dropdown.children[0].children[0].textContent).toBe('auto');
  expect(dropdown.children.at(-1).textContent).toContain('fehlgeschlagen');
  expect(h.context.showNotification).toHaveBeenCalledWith(expect.stringContaining('offline'), 'error');
  expect(h.tab.selectedModel).toBe('gpt-6.1-sol');
});

describe('Aufgabenplanung nutzt die gemeinsame Katalogprojektion', () => {
  const option = () => ({ value: '', textContent: '' });
  const sel = value => ({ innerHTML: '', value, children: [], prepend(o) { this.prepended = o; } });

  it('übernimmt Labels und Reihenfolge des Katalogs und behält die Auswahl bei Aktualisierung', () => {
    const { context } = harness();
    context.applyDynamicModels('copilot', [{ id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol' }, { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' }]);
    const select = sel('gpt-6.1-terra');
    context.fillModelSelectKeepingValue('copilot', select);
    expect(select.innerHTML).toContain('>GPT-6.1 Terra');
    expect(select.innerHTML).toMatch(/value="gpt-6.1-terra" selected/);
    expect(select.value).toBe('gpt-6.1-terra');
  });

  it('behält eine nicht mehr im Katalog vorhandene gespeicherte Modell-ID sichtbar bei', () => {
    const { context } = harness();
    context.document.createElement = option;
    context.applyDynamicModels('copilot', [{ id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol' }]);
    const select = sel('');
    context.fillModelSelectKeepingValue('copilot', select, 'altes-modell');
    expect(select.prepended).toMatchObject({ value: 'altes-modell' });
    expect(select.prepended.textContent).toContain('nicht im aktuellen Katalog');
    expect(select.value).toBe('altes-modell');
  });
});
