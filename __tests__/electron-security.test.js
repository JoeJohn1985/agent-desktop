'use strict';

const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
jest.mock('electron', () => ({ ipcMain: { handle: jest.fn() }, shell: {} }));
const {
  isAppDocument, isAllowedExternalURL, openExternalURL,
  isTrustedSender, createTrustedIPC, protectNavigation,
} = require('../src/electron-security');

const documentPath = path.resolve(__dirname, '..', 'renderer', 'index.html');
const documentURL = pathToFileURL(documentPath).href;
function sender() {
  const mainFrame = { url: documentURL };
  const window = { isDestroyed: () => false, webContents: { mainFrame } };
  return { window, event: { sender: window.webContents, senderFrame: mainFrame } };
}

describe('Electron trust boundary', () => {
  test.each(['https://example.org/a', 'http://127.0.0.1:1234/oauth', 'mailto:test@example.org'])(
    'allows intended external link %s', url => expect(isAllowedExternalURL(url)).toBe(true));
  test.each(['file:///C:/Windows/test.html', 'javascript:alert(1)', 'data:text/html,test',
    'ms-settings:privacy', 'powershell:command', 'about:blank', 'https://user:pass@example.org',
    'https://example.org/\nfoo', '', undefined, {}])(
    'rejects unsafe external link %s', url => expect(isAllowedExternalURL(url)).toBe(false));

  test('only the exact local app document is trusted; fragments are harmless', () => {
    expect(isAppDocument(documentURL, documentPath)).toBe(true);
    expect(isAppDocument(`${documentURL}#settings`, documentPath)).toBe(true);
    for (const url of [`${documentURL}?foreign`, documentURL.replace('index.html', 'other.html'),
      'https://example.org/index.html', 'not a URL']) {
      expect(isAppDocument(url, documentPath)).toBe(false);
    }
  });

  test('rejects missing, destroyed, foreign and child-frame IPC senders', () => {
    const { window, event } = sender();
    expect(isTrustedSender(event, window, documentPath)).toBe(true);
    expect(isTrustedSender(event, null, documentPath)).toBe(false);
    expect(isTrustedSender({}, window, documentPath)).toBe(false);
    expect(isTrustedSender({ ...event, sender: {} }, window, documentPath)).toBe(false);
    expect(isTrustedSender({ ...event, senderFrame: { url: documentURL } }, window, documentPath)).toBe(false);
    event.senderFrame.url = 'https://example.org';
    expect(isTrustedSender(event, window, documentPath)).toBe(false);
    event.senderFrame.url = documentURL;
    window.isDestroyed = () => true;
    expect(isTrustedSender(event, window, documentPath)).toBe(false);
  });

  test('guards invokes and fire-and-forget events before executing listeners', () => {
    const { window, event } = sender();
    const handlers = {};
    const ipc = { handle: (name, fn) => { handlers[name] = fn; }, on: (name, fn) => { handlers[name] = fn; } };
    const trusted = createTrustedIPC(ipc, () => window, documentPath);
    const listener = jest.fn((_event, value) => value);
    trusted.handle('invoke', listener);
    trusted.on('send', listener);
    expect(() => handlers.invoke({}, 'bad')).toThrow('Untrusted IPC sender');
    handlers.send({}, 'bad');
    expect(listener).not.toHaveBeenCalled();
    expect(handlers.invoke(event, 'good')).toBe('good');
    handlers.send(event, 'good');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  test('all modular IPC registrations use the injected trust boundary', () => {
    const { window } = sender();
    const handlers = {};
    const raw = { handle: (name, fn) => { handlers[name] = fn; } };
    const ipcMain = createTrustedIPC(raw, () => window, documentPath);
    require('../src/ipc/images-ipc').registerImagesIPC({
      ipcMain, IMAGES_DIR: __dirname, IMAGE_EXTENSIONS: new Set(), VIDEO_EXTENSIONS: new Set(),
      sendToRenderer: jest.fn(),
    });
    require('../src/ipc/tests-ipc').registerTestsIPC({
      ipcMain, __dirname, TEST_RUN_TIMEOUT_MS: 1, TEST_COVERAGE_TIMEOUT_MS: 1,
    });
    require('../src/ipc/plugins-ipc').registerPluginsIPC({ ipcMain });
    require('../src/ipc/mcp-ipc').registerAppMcpIPC({ ipcMain, manager: {} });
    expect(require('electron').ipcMain.handle).not.toHaveBeenCalled();
    for (const prefix of ['images:', 'tests:', 'plugin:', 'mcp:']) {
      expect(Object.keys(handlers).some(name => name.startsWith(prefix))).toBe(true);
    }
    for (const handler of Object.values(handlers)) {
      expect(() => handler({})).toThrow('Untrusted IPC sender');
    }
    const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
    for (const name of ['Images', 'Tests', 'Plugins', 'AppMcp']) {
      expect(main).toMatch(new RegExp(`register${name}IPC\\(\\{ ipcMain[, }]`));
    }
  });

  test('blocks navigation, redirects, subframes, webviews and popups', async () => {
    const handlers = {};
    const webContents = { on: (name, fn) => { handlers[name] = fn; },
      setWindowOpenHandler: fn => { handlers.popup = fn; } };
    const shell = { openExternal: jest.fn().mockResolvedValue() };
    protectNavigation(webContents, shell);
    const event = { preventDefault: jest.fn(), isMainFrame: false };
    handlers['will-navigate'](event, 'file:///foreign.html');
    handlers['will-redirect'](event);
    handlers['will-frame-navigate'](event);
    handlers['will-attach-webview'](event);
    expect(event.preventDefault).toHaveBeenCalledTimes(4);
    expect(handlers.popup({ url: 'javascript:alert(1)' })).toEqual({ action: 'deny' });
    expect(shell.openExternal).not.toHaveBeenCalled();
    handlers['will-navigate'](event, 'https://example.org');
    expect(shell.openExternal).toHaveBeenCalledWith('https://example.org');
    expect(handlers.popup({ url: 'mailto:test@example.org' })).toEqual({ action: 'deny' });
    expect(await openExternalURL(shell, 'file:///foreign.html')).toBe(false);
    shell.openExternal.mockRejectedValue(new Error('OS rejected link'));
    expect(await openExternalURL(shell, 'https://example.org')).toBe(false);
  });
});
