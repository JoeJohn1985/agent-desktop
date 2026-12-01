const fs = require('fs');
const path = require('path');
const vm = require('vm');

function setup(confirm = () => true) {
  const nodes = new Map();
  const node = () => ({
    children: [], value: '', textContent: '', appendChild(child) { this.children.push(child); },
    replaceChildren() { this.children = []; }, setAttribute() {}, removeAttribute() {}, addEventListener(type, fn) { this.listeners[type] = fn; }, listeners: {},
  });
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, node());
    return nodes.get(id);
  };
  const fields = Object.fromEntries(['id', 'name', 'prompt', 'cwd', 'model', 'effort', 'localTime', 'zone', 'repeat'].map(key => [key, { ...node(), options: [{}] }]));
  const form = get('scheduledForm');
  form.elements = { namedItem: key => fields[key] };
  form.reset = () => {};
  const scheduled = {
    list: jest.fn(async () => ({ tasks: [], runs: [] })),
    save: jest.fn(), on: jest.fn(), action: jest.fn(async () => {}),
  };
  const tabs = new Map();
  const panels = ['create', 'list', 'runs'].map(name => ({ dataset: { scheduledPanel: name }, hidden: false }));
  const tabButtons = ['create', 'list', 'runs'].map(name => {
    const button = { dataset: { scheduledTab: name }, current: false };
    button.setAttribute = () => { button.current = true; };
    button.removeAttribute = () => { button.current = false; };
    return button;
  });
  const context = vm.createContext({
    document: {
      getElementById: get, createElement: node, createTextNode: text => ({ ...node(), textContent: text }),
      querySelectorAll: selector => (selector === '[data-scheduled-panel]' ? panels : tabButtons),
    },
    window: { scheduled }, Intl, Date, FormData: class {}, tabs, formatDateTime: require('../src/renderer-logic').formatDateTime,
    REASONING_EFFORTS: [{ value: null, label: 'Standard' }, { value: 'high', label: 'high' }],
    escapeAttr: require('../src/renderer-logic').escapeAttr, escapeHtml: require('../src/renderer-logic').escapeHtml,
    createTab: jest.fn((_name, _model, _provider, _bg, id) => tabs.set(id, {})),
    getModelsForProvider: () => [], fillModelSelectKeepingValue: (_provider, select, wanted = select.value) => { if (wanted) select.value = wanted; }, confirm: jest.fn(confirm),
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'renderer', 'modules', 'scheduled-tasks.js'), 'utf8'), context);
  return { context, scheduled, get, tabs, panels, tabButtons };
}

const task = (extra = {}) => ({
  id: 'task-1', name: 'Bericht', prompt: 'Erstelle den Bericht', model: 'gpt-5', cwd: 'C:\\Projekt',
  localTime: '2099-01-05T10:00', zone: 'Europe/Berlin', recurrence: { type: 'once' }, nextAt: 4000000000000,
  missed: 0, paused: false, autoApprove: false, changedBy: 'copilot', ...extra,
});
const buttons = get => get('scheduledList').children[0].children[2].children;

test('card shows auto mode state and who changed the task last', async () => {
  const { context, scheduled, get } = setup();
  scheduled.list.mockResolvedValue({ tasks: [task()], runs: [] });
  await context.renderScheduledTasks();
  const detail = get('scheduledList').children[0].children[1].textContent;
  expect(detail).toContain('Automodus: aus');
  expect(detail).toContain('Zuletzt geändert von: Copilot');
  expect(buttons(get).map(b => b.textContent)).toContain('Automodus einschalten');
});

test('enabling auto mode needs a confirmation that shows the full prompt', async () => {
  const { context, scheduled, get } = setup(() => false);
  scheduled.list.mockResolvedValue({ tasks: [task()], runs: [] });
  await context.renderScheduledTasks();
  const enable = buttons(get).find(b => b.textContent === 'Automodus einschalten');
  await enable.onclick();
  expect(context.confirm).toHaveBeenCalledWith(expect.stringContaining('Erstelle den Bericht'));
  expect(scheduled.action).not.toHaveBeenCalled();
  context.confirm.mockReturnValue(true);
  await enable.onclick();
  expect(scheduled.action).toHaveBeenCalledWith('task-1', 'autoApproveOn', true);
});

test('disabling auto mode needs no confirmation', async () => {
  const { context, scheduled, get } = setup();
  scheduled.list.mockResolvedValue({ tasks: [task({ autoApprove: true, changedBy: 'user' })], runs: [] });
  await context.renderScheduledTasks();
  expect(get('scheduledList').children[0].children[1].textContent).toContain('Automodus: EIN');
  await buttons(get).find(b => b.textContent === 'Automodus ausschalten').onclick();
  expect(context.confirm).not.toHaveBeenCalled();
  expect(scheduled.action).toHaveBeenCalledWith('task-1', 'autoApproveOff', false);
});

test('attached run tabs follow the auto mode the run started with', () => {
  const { context, tabs } = setup();
  context.attachScheduledRun({ id: 'a', tabId: 1, name: 'A', model: 'm', cwd: 'C:\\P', status: 'running' });
  context.attachScheduledRun({ id: 'b', tabId: 2, name: 'B', model: 'm', cwd: 'C:\\P', status: 'running', autoApprove: true });
  expect(tabs.get(1).manualApproval).toBe(true);
  expect(tabs.get(2).manualApproval).toBe(false);
});

const visible = panels => panels.filter(p => !p.hidden).map(p => p.dataset.scheduledPanel);

test('starts on the task list and shows exactly one of the three areas', async () => {
  const { panels, tabButtons, get } = setup();
  expect(visible(panels)).toEqual(['list']);
  expect(tabButtons.find(b => b.dataset.scheduledTab === 'list').current).toBe(true);
  get('scheduledNav').listeners.click({ target: { closest: () => tabButtons[2] } });
  expect(visible(panels)).toEqual(['runs']);
  get('scheduledNav').listeners.click({ target: { closest: () => tabButtons[0] } });
  expect(visible(panels)).toEqual(['create']);
});

test('editing opens the create area and counts are shown', async () => {
  const { context, scheduled, get, panels } = setup();
  scheduled.list.mockResolvedValue({ tasks: [task()], runs: [{ id: 'r', name: 'A', startedAt: 1, status: 'finished', events: [], prompt: '', cwd: '', model: '' }] });
  await context.renderScheduledTasks();
  expect(get('scheduledListCount').textContent).toBe('1');
  expect(get('scheduledRunsCount').textContent).toBe('1');
  await buttons(get).find(b => b.textContent === 'Bearbeiten').onclick();
  expect(visible(panels)).toEqual(['create']);
  expect(get('scheduledCreateLabel').textContent).toBe('Aufgabe bearbeiten');
});
