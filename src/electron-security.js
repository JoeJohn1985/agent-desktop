'use strict';

const { pathToFileURL } = require('url');

function isAppDocument(url, documentPath) {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    return parsed.href === pathToFileURL(documentPath).href;
  } catch {
    return false;
  }
}

function isAllowedExternalURL(url) {
  if (typeof url !== 'string' || /[\u0000-\u0020\u007f]/u.test(url)) return false;
  try {
    const parsed = new URL(url);
    return ['https:', 'http:', 'mailto:'].includes(parsed.protocol)
      && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

async function openExternalURL(shell, url) {
  if (!isAllowedExternalURL(url)) return false;
  try {
    await shell.openExternal(url);
    return true;
  } catch {
    return false;
  }
}

function isTrustedSender(event, window, documentPath) {
  try {
    return Boolean(window && !window.isDestroyed()
      && event.sender === window.webContents
      && event.senderFrame === window.webContents.mainFrame
      && isAppDocument(event.senderFrame.url, documentPath));
  } catch {
    return false;
  }
}

// A local facade keeps every registration (including modular handlers) behind
// the same boundary without mutating Electron's global ipcMain instance.
function createTrustedIPC(ipcMain, getWindow, documentPath) {
  return {
    handle(channel, listener) {
      return ipcMain.handle(channel, (event, ...args) => {
        if (!isTrustedSender(event, getWindow(), documentPath)) {
          throw new Error('Untrusted IPC sender');
        }
        return listener(event, ...args);
      });
    },
    on(channel, listener) {
      return ipcMain.on(channel, (event, ...args) => {
        if (isTrustedSender(event, getWindow(), documentPath)) listener(event, ...args);
      });
    },
  };
}

function protectNavigation(webContents, shell) {
  const preventNavigation = (event, url) => {
    event.preventDefault();
    void openExternalURL(shell, url);
  };
  webContents.on('will-navigate', preventNavigation);
  webContents.on('will-redirect', event => event.preventDefault());
  webContents.on('will-frame-navigate', event => {
    if (!event.isMainFrame) event.preventDefault();
  });
  webContents.on('will-attach-webview', event => event.preventDefault());
  webContents.setWindowOpenHandler(({ url }) => {
    void openExternalURL(shell, url);
    return { action: 'deny' };
  });
}

module.exports = {
  isAppDocument, isAllowedExternalURL, openExternalURL,
  isTrustedSender, createTrustedIPC, protectNavigation,
};
