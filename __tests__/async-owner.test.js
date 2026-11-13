'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf-8');
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

function todoContext(desktop) {
  const context = vm.createContext({
    desktop, console: { warn: jest.fn() }, showNotification: jest.fn(),
    document: { getElementById: () => ({ innerHTML: '', value: '', querySelectorAll: () => [] }) },
    emptyStateHtml: () => '', escapeAttr: String, escapeHtml: String,
  });
  vm.runInContext(read('renderer\\modules\\todos.js'), context);
  return context;
}

const todo = (id, text) => [{ id, text, status: 'open' }];
const run = (context, code) => vm.runInContext(code, context);

describe('Todos: Antworten gehören fest zu ihrem Projekt', () => {
  test('vertauschte Antworten: späte Antwort für A ersetzt B nicht', async () => {
    const a = deferred();
    const b = deferred();
    const context = todoContext({ todos: { list: jest.fn(cwd => (cwd === 'A' ? a : b).promise) } });
    const loadA = run(context, "loadTodos('A')");
    const loadB = run(context, "loadTodos('B')");
    b.resolve(todo('b1', 'nur B'));
    await loadB;
    a.resolve(todo('a1', 'nur A'));
    await loadA;
    expect(run(context, 'currentTodos.map(t => t.id)')).toEqual(['b1']);
    expect(run(context, 'todosCwd')).toBe('B');
  });

  test('Ladefehler wird als Fehlerzustand angezeigt, nicht als leere Liste', async () => {
    const context = todoContext({ todos: { list: jest.fn().mockRejectedValue(new Error('Zugriff verweigert')) } });
    const rendered = [];
    context.emptyStateHtml = (icon, text) => { rendered.push(text); return ''; };
    await run(context, "loadTodos('A')");
    expect(rendered.at(-1)).toContain('Zugriff verweigert');
    context.desktop.todos.list = jest.fn().mockResolvedValue([]);
    await run(context, "loadTodos('A')");
    expect(rendered.at(-1)).toBe('Keine Todos vorhanden');
  });

  test('A -> B -> A: nur die letzte Anfrage für A gewinnt, auch gegen eine alte A-Antwort', async () => {
    const first = deferred();
    const third = deferred();
    const answers = [first, deferred(), third];
    const context = todoContext({ todos: { list: jest.fn(() => answers.shift().promise) } });
    const oldA = run(context, "loadTodos('A')");
    run(context, "loadTodos('B')");
    const newA = run(context, "loadTodos('A')");
    third.resolve(todo('neu', 'neu'));
    await newA;
    first.resolve(todo('alt', 'alt'));
    await oldA;
    expect(run(context, 'currentTodos.map(t => t.id)')).toEqual(['neu']);
  });

  test('Mutation geht an das festgehaltene Projekt; Antwort nach Wechsel wird verworfen', async () => {
    const add = deferred();
    const desktop = { todos: { add: jest.fn(() => add.promise), list: jest.fn().mockResolvedValue(todo('b1', 'B')) } };
    const context = todoContext(desktop);
    run(context, "todosCwd = 'A'; currentTodos = []");
    context.document.getElementById = () => ({ value: 'neu', innerHTML: '', querySelectorAll: () => [] });
    const pending = run(context, 'addTodo()');
    await run(context, "loadTodos('B')");
    add.resolve(todo('a1', 'A-Todo'));
    await pending;
    expect(desktop.todos.add).toHaveBeenCalledWith('A', { text: 'neu' });
    expect(run(context, 'currentTodos.map(t => t.id)')).toEqual(['b1']);
  });
});

describe('MCP: Projektlader', () => {
  function mcpContext(desktop) {
    const context = vm.createContext({
      desktop, console: { warn: jest.fn() },
      tabs: new Map([['t', { cwd: 'B', context: {} }]]), activeTabId: 't',
      document: { getElementById: () => null, addEventListener: jest.fn() },
      window: { addEventListener: jest.fn() },
      getConnectedProviders: jest.fn(), getTabProvider: jest.fn(),
    });
    vm.runInContext(read('renderer\\modules\\skills-mcp.js'), context);
    return context;
  }

  test('späte Antwort für Projekt A überschreibt die Liste von B nicht', async () => {
    const a = deferred();
    const b = deferred();
    const context = mcpContext({ mcp: { listProject: jest.fn(cwd => (cwd === 'A' ? a : b).promise) } });
    const loadA = run(context, "loadProjectMcpServers('A')");
    const loadB = run(context, "loadProjectMcpServers('B')");
    b.resolve([{ name: 'server-b' }]);
    await loadB;
    a.resolve([{ name: 'server-a' }]);
    await loadA;
    expect(run(context, 'mcpServers.map(s => s.name)')).toEqual(['server-b']);
    expect(context.tabs.get('t').context.mcpServers.map(s => s.name)).toEqual(['server-b']);
  });

  test('Tab-Kontext wird nur gesetzt, wenn der aktive Tab zum geladenen Projekt gehört', async () => {
    const context = mcpContext({ mcp: { listProject: jest.fn().mockResolvedValue([{ name: 'server-a' }]) } });
    await run(context, "loadProjectMcpServers('A')");
    expect(context.tabs.get('t').context.mcpServers).toBeUndefined();
  });
});
