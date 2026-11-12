'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { ScheduledTasks } = require('../src/scheduled-tasks');
const { createSchedulerTools } = require('../src/mcp/scheduler-tools');
const { AppMcpManager, BUILTIN_SCHEDULER_NAME } = require('../src/mcp/manager');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');

let directory;
let scheduler;
let manager;
const input = (extra = {}) => ({
  name: 'Bericht', prompt: 'Erstelle den Bericht', cwd: directory, model: 'gpt-5',
  localTime: '2099-01-05T10:00', zone: 'Europe/Berlin', recurrence: { type: 'once' }, ...extra,
});
const agentInput = (extra = {}) => {
  const { recurrence, ...rest } = input(extra);
  return rest;
};
const create = () => new ScheduledTasks({ file: path.join(directory, 'tasks.json'), execute: jest.fn(async () => {}) });

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'scheduler-mcp-'));
  scheduler = create();
  manager = null;
});
afterEach(async () => {
  scheduler.stopped = true;
  if (manager) await manager.close();
  fs.rmSync(directory, { recursive: true, force: true });
});

test('new tasks start with auto mode off, even when the renderer sends it', () => {
  const task = scheduler.upsert({ ...input(), autoApprove: true });
  expect(task).toMatchObject({ autoApprove: false, changedBy: 'user' });
});

test('only the confirmed UI action enables auto mode; saving from the UI keeps it', () => {
  const task = scheduler.upsert(input());
  expect(() => scheduler.action(task.id, 'autoApproveOn')).toThrow('bestätigt');
  expect(() => scheduler.action(task.id, 'autoApproveOn', 'true')).toThrow('bestätigt');
  scheduler.action(task.id, 'autoApproveOn', true);
  expect(scheduler.state.tasks[0].autoApprove).toBe(true);
  const saved = scheduler.upsert({ ...input({ name: 'Umbenannt' }), id: task.id });
  expect(saved).toMatchObject({ name: 'Umbenannt', autoApprove: true, changedBy: 'user' });
  scheduler.action(task.id, 'autoApproveOff');
  expect(scheduler.state.tasks[0].autoApprove).toBe(false);
});

test('agent update switches auto mode off for tasks created by the user', () => {
  const task = scheduler.upsert(input());
  scheduler.action(task.id, 'autoApproveOn', true);
  const updated = scheduler.updateFromAgent({ id: task.id, prompt: 'Neuer Prompt' });
  expect(updated).toMatchObject({ prompt: 'Neuer Prompt', name: 'Bericht', autoApprove: false, changedBy: 'copilot' });
  expect(create().state.tasks[0]).toMatchObject({ autoApprove: false, changedBy: 'copilot' });
});

test('agent can pause and delete any task without touching auto mode', () => {
  const task = scheduler.upsert(input());
  scheduler.action(task.id, 'autoApproveOn', true);
  scheduler.pauseFromAgent(task.id, true);
  expect(scheduler.state.tasks[0]).toMatchObject({ paused: true, autoApprove: true });
  scheduler.deleteFromAgent(task.id);
  expect(scheduler.state.tasks).toEqual([]);
});

test('agent creation rejects auto mode, ids, invalid input and more than 50 tasks', () => {
  expect(() => scheduler.createFromAgent({ ...agentInput(), autoApprove: false })).toThrow('Oberfläche');
  expect(() => scheduler.createFromAgent({ ...agentInput(), id: 'x' })).toThrow('ID');
  expect(() => scheduler.createFromAgent({ ...agentInput(), localTime: '2001-01-05T10:00' })).toThrow('Zukunft');
  for (let i = 0; i < 50; i++) scheduler.createFromAgent(agentInput({ name: `Aufgabe ${i}` }));
  expect(() => scheduler.createFromAgent(agentInput())).toThrow('Höchstens 50');
});

test('legacy task files without the new fields are treated as auto mode off', () => {
  fs.writeFileSync(path.join(directory, 'tasks.json'), JSON.stringify({ tasks: [{
    id: 'legacy', ...input(), weeks: 0, paused: false, index: 0, missed: 0, nextAt: Date.parse('2099-01-05T09:00:00Z'),
  }], runs: [] }));
  expect(create().state.tasks[0]).toMatchObject({ autoApprove: false, changedBy: 'user' });
});

test('a run records the auto mode of its task at start', () => {
  const task = scheduler.upsert(input());
  scheduler.action(task.id, 'autoApproveOn', true);
  scheduler.launch(scheduler.state.tasks[0], false);
  scheduler.action(task.id, 'autoApproveOff');
  expect(scheduler.state.runs[0].autoApprove).toBe(true);
});

test('tool wrapper rejects unknown fields and wrong models with tool errors', () => {
  const tools = createSchedulerTools(scheduler, { validateModel: m => { if (m !== 'gpt-5') throw new Error('Nur Copilot-Modelle sind zulässig.'); } });
  expect(tools.call('scheduled_task_create', { ...agentInput(), autoApprove: true }).isError).toBe(true);
  expect(tools.call('scheduled_task_create', { ...agentInput(), extra: 1 }).content[0].text).toContain('Unbekanntes Feld');
  expect(tools.call('scheduled_task_create', agentInput({ model: 'claude' })).content[0].text).toContain('Copilot');
  expect(scheduler.state.tasks).toEqual([]);
  expect(tools.call('scheduled_task_create', agentInput()).isError).toBeUndefined();
  expect(tools.list().tools.map(t => t.name)).toEqual([
    'scheduled_task_list', 'scheduled_task_create', 'scheduled_task_update', 'scheduled_task_pause', 'scheduled_task_delete']);
});

test('Copilot config offers the scheduler to normal chats but not to scheduled runs', async () => {
  manager = new AppMcpManager({
    configPath: path.join(directory, 'servers.json'), credentialStore: { get: jest.fn(), set: jest.fn() }, openExternal: jest.fn(),
  });
  expect(await manager.getCopilotMcpConfig()).toBeNull();
  manager.setSchedulerTools(createSchedulerTools(scheduler));
  const full = await manager.getCopilotMcpConfig();
  expect(JSON.parse(fs.readFileSync(full, 'utf8')).mcpServers).toHaveProperty(`agent-desktop-${BUILTIN_SCHEDULER_NAME}`);
  expect(await manager.getCopilotMcpConfig({ scheduler: false })).toBeNull();
  await expect(manager.save({ name: BUILTIN_SCHEDULER_NAME, type: 'http', url: 'https://example.org/mcp' })).rejects.toThrow('reserviert');
});

test('real stdio bridge: Copilot manages tasks but cannot enable or keep auto mode', async () => {
  manager = new AppMcpManager({
    configPath: path.join(directory, 'servers.json'), credentialStore: { get: jest.fn(), set: jest.fn() }, openExternal: jest.fn(),
  });
  manager.setSchedulerTools(createSchedulerTools(scheduler));
  const [config] = await manager.getAcpServers();
  const client = new Client({ name: 'copilot-fixture', version: '1.0.0' }, { capabilities: {} });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: config.args, env: Object.fromEntries(config.env.map(e => [e.name, e.value])), stderr: 'pipe',
  }));
  const call = (name, args) => client.callTool({ name, arguments: args });
  const parse = result => JSON.parse(result.content[0].text);
  try {
    expect((await client.listTools()).tools.map(t => t.name)).toContain('scheduled_task_create');
    const refused = await call('scheduled_task_create', { ...agentInput(), autoApprove: true });
    expect(refused.isError).toBe(true);
    const created = parse(await call('scheduled_task_create', agentInput({ model: 'gpt-5' }))).task;
    expect(created).toMatchObject({ autoApprove: false, changedBy: 'copilot' });
    scheduler.action(created.id, 'autoApproveOn', true);
    const updated = parse(await call('scheduled_task_update', { id: created.id, name: 'Geändert' })).task;
    expect(updated).toMatchObject({ name: 'Geändert', autoApprove: false });
    expect(parse(await call('scheduled_task_list', {})).tasks).toHaveLength(1);
    expect(parse(await call('scheduled_task_delete', { id: created.id })).deleted).toBe(created.id);
    expect(scheduler.state.tasks).toEqual([]);
  } finally {
    await client.close();
  }
}, 30000);
