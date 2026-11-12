const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const app = read('renderer/app.js');
const startup = app.slice(app.lastIndexOf("document.addEventListener('DOMContentLoaded'"));
const splashSource = app.match(/^function hideAppLoadingSplash\(\) \{[\s\S]*?^\}/m)[0];

function startupContext({ restored = false, fail = false } = {}) {
  let callback;
  const splash = { classList: { add: jest.fn() }, remove: jest.fn() };
  const context = {
    document: {
      addEventListener: jest.fn((_event, handler) => { callback = handler; }),
      getElementById: jest.fn(() => splash),
    },
    window: {},
    setTimeout: jest.fn(fn => fn()),
    tabs: new Map([['restored', { cwd: 'C:\\workspace' }]]),
    activeTabId: 'restored',
    sessionRepository: () => ({ initialize: jest.fn().mockReturnValue({}) }),
    showNotification: jest.fn(),
  };
  const functions = [
    'loadPreferences', 'migrateDeniedToolsToPerProvider', 'initCopilotModels',
    'refreshAllProviderModels', 'applyTheme', 'getCurrentTheme', 'initAgentIPC',
    'initResize', 'initStatusbar', 'initDataLoad', 'createTab', 'getTabProvider',
    'loadContextForTab', 'loadProjectMcpServers', 'initChatInput',
    'initWindowControls', 'initSlashButtons', 'initSettings', 'initSidebar',
    'initMcpManager', 'initPluginButtons', 'initTestRunner', 'initDevConsole',
    'initChatSearch', 'initKeyboardShortcuts', 'initDragDrop', 'initTooltips',
    'initListActionDelegation', 'initSessionSkills', 'initTabModelSelector',
    'initTabModeSelector', 'initGeminiModeToggle', 'initContextInfo',
    'refreshProviderStatus', 'initUpdateChecker', 'initClaudeAdapterUpdateChecker',
    'initDynamicPricing', 'initSubscriptionUsageTicker',
  ];
  for (const name of functions) context[name] = jest.fn();
  context.restoreOpenTabs = jest.fn().mockResolvedValue(restored);
  if (fail) context.initDataLoad.mockRejectedValue(new Error('startup failure'));
  vm.runInNewContext(`${splashSource}\n${startup}`, context);
  return { context, splash, run: () => callback() };
}

describe('Direct startup without legacy wizard', () => {
  test('first launch creates the normal chat and initializes provider/settings/skills controls', async () => {
    const { context, splash, run } = startupContext();
    await run();
    expect(context.createTab).toHaveBeenCalledWith('🤖 Chat');
    for (const name of ['initSettings', 'initSessionSkills', 'initTabModelSelector', 'refreshProviderStatus']) {
      expect(context[name]).toHaveBeenCalledTimes(1);
    }
    expect(splash.classList.add).toHaveBeenCalledWith('app-loading--hidden');
    expect(context.setTimeout).toHaveBeenCalledWith(expect.any(Function), 300);
    expect(splash.remove).toHaveBeenCalledTimes(1);
  });

  test('restored tabs keep their existing context without creating setup sessions', async () => {
    const { context, run } = startupContext({ restored: true });
    await run();
    expect(context.createTab).not.toHaveBeenCalled();
    expect(context.loadContextForTab).toHaveBeenCalledWith(undefined, 'C:\\workspace');
    expect(context.loadProjectMcpServers).toHaveBeenCalledWith('C:\\workspace');
  });

  test('startup failures still release the splash and initialize window controls first', async () => {
    const { context, splash, run } = startupContext({ fail: true });
    await expect(run()).rejects.toThrow('startup failure');
    expect(splash.remove).toHaveBeenCalledTimes(1);
    expect(context.initWindowControls).toHaveBeenCalledTimes(1);
    expect(context.initWindowControls.mock.invocationCallOrder[0])
      .toBeLessThan(context.loadPreferences.mock.invocationCallOrder[0]);
  });

  test('unresolved legacy sessions show a warning without aborting startup', async () => {
    const { context, run } = startupContext();
    context.sessionRepository = () => ({ initialize: () => ({
      unresolvedLegacySessions: [{ sessionId: 'api-orphan' }],
    }) });
    await run();
    expect(context.showNotification).toHaveBeenCalledWith(expect.stringContaining('1 alte Sessions'), 'warning');
    expect(context.createTab).toHaveBeenCalledWith('🤖 Chat');
    expect(context.initSettings).toHaveBeenCalledTimes(1);
  });

  test('fatal metadata errors still leave window controls initialized', async () => {
    const { context, splash, run } = startupContext();
    const buttons = new Map();
    context.document.getElementById = id => {
      if (id === 'appLoading') return splash;
      if (!buttons.has(id)) buttons.set(id, { addEventListener: jest.fn() });
      return buttons.get(id);
    };
    context.desktop = { window: { close: jest.fn() } };
    const controlsSource = app.match(/^function initWindowControls\(\) \{[\s\S]*?^\}/m)[0];
    vm.runInNewContext(controlsSource, context);
    context.sessionRepository = () => ({ initialize: () => { throw new Error('unknown schema'); } });
    await expect(run()).rejects.toThrow('unknown schema');
    const closeHandler = buttons.get('btnWindowClose').addEventListener.mock.calls[0][1];
    closeHandler();
    expect(context.desktop.window.close).toHaveBeenCalledTimes(1);
    expect(context.showNotification).toHaveBeenCalledWith(expect.stringContaining('unknown schema'), 'error');
    expect(splash.remove).toHaveBeenCalledTimes(1);
  });

  test('splash cleanup tolerates an already removed element', () => {
    const context = { document: { getElementById: () => null }, setTimeout: jest.fn() };
    vm.runInNewContext(`${splashSource}\nhideAppLoadingSplash();`, context);
    expect(context.setTimeout).not.toHaveBeenCalled();
  });

  test('no legacy renderer markup, styles, scripts or IPC remain', () => {
    for (const file of ['renderer/index.html', 'renderer/styles.css', 'renderer/app.js', 'main.js', 'preload.js']) {
      expect(read(file)).not.toMatch(/onboarding|tutorialSkillsShown|tutorialRenameShown|tutorial-popup|setup:(getFolderStatus|createFolders|getCategories|createStarterFiles|startPersonalizedSessions)/i);
    }
    expect(fs.existsSync(path.join(root, 'renderer', 'modules', 'onboarding.js'))).toBe(false);
  });

  test('regular login and provider APIs remain exposed and handled', () => {
    const preload = read('preload.js');
    const main = read('main.js');
    for (const channel of ['auth:check', 'auth:login', 'agent:status', 'providers:setKey']) {
      expect(preload).toContain(`invoke('${channel}'`);
      expect(main).toContain(`handle('${channel}'`);
    }
  });
});
