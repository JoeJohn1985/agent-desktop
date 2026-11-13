/* global window, document, startSessionRename, getSessionName, renderTabs, loadSessions, _prefs, tabs */
'use strict';

const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'renderer', 'app.js'), 'utf8');
const ast = espree.parse(app, { ecmaVersion: 'latest', sourceType: 'script', range: true });
const preferenceFunctions = ['getPref', 'setPref', '_flushPrefs'].map(name => {
  const node = ast.body.find(item => item.type === 'FunctionDeclaration' && item.id.name === name);
  return app.slice(...node.range);
}).join('\n');

const utilsSource = fs.readFileSync(path.join(root, 'renderer', 'modules', 'utils.js'), 'utf8');
const utilsAst = espree.parse(utilsSource, { ecmaVersion: 'latest', sourceType: 'script', range: true });
const renameFunctions = ['chatNameFromLabel', 'startInlineRename'].map(name => {
  const node = utilsAst.body.find(item => item.type === 'FunctionDeclaration' && item.id.name === name);
  return utilsSource.slice(...node.range);
}).join('\n');

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });

test('real header and sidebar rename share durable session identity in the browser', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<div id="tabBar"><button id="btnAddTab">+</button></div><div id="sessionList"></div>');
  await page.addScriptTag({ path: path.join(root, 'src', 'provider-registry.js') });
  await page.addScriptTag({ path: path.join(root, 'src', 'session-metadata.js') });
  await page.addScriptTag({ content: `
    let _prefs = { namedSessions: { one: { name: 'Old', provider: 'copilot' } } };
    let _prefsLoadFailed = false;
    let _prefsSaveTimer = null, _prefsWriteQueue = Promise.resolve();
    const tabs = new Map([['a', { provider: 'copilot', sessionId: 'one',
      label: '🤖 Old', _sessionName: 'Old', cwd: 'D:\\\\Chosen',
      selectedModel: 'auto', reasoningByModel: {}, manualApproval: false }]]);
    let activeTabId = 'a';
    window.messages = [];
    window.desktop = { preferences: { write: async prefs => {
      if (window.failSave) return false;
      window.persisted = structuredClone(prefs);
      return true;
    } } };
    function showNotification(message) { window.messages.push(message); }
    function getTabProvider(tab) { return tab.provider; }
    function getDefaultProvider() { return 'copilot'; }
    function getDefaultModelId() { return 'auto'; }
    function getSettings() { return {}; }
    function normalizeReasoningByModel(value) { return value || {}; }
    function providerIconHtml() { return ''; }
    function providerSupports() { return true; }
    const PROVIDER_SHORT = { copilot: 'Copilot' };
    function escapeHtml(value) { const el = document.createElement('span'); el.textContent = value; return el.innerHTML; }
    function escapeAttr(value) { return escapeHtml(value).replaceAll('"', '&quot;'); }
    function emptyStateHtml() { return ''; }
    ${preferenceFunctions}
    ${renameFunctions}
  ` });
  for (const file of ['session-state', 'tabs', 'sessions-sidebar']) {
    await page.addScriptTag({ path: path.join(root, 'renderer', 'modules', file + '.js') });
  }
  await page.evaluate(async () => { renderTabs(); await loadSessions(); });
  await page.locator('.tab__edit').click();
  await page.locator('.tab__rename-input').fill('Header Name');
  await page.locator('.tab__rename-input').press('Enter');
  await expect(page.locator('.tab__label')).toHaveText('Header Name');
  await expect(page.locator('.session-card__title-text')).toHaveText('Header Name');

  await page.evaluate(() => startSessionRename('copilot::one', document.querySelector('.session-card')));
  await page.locator('.session-card__rename-input').fill('Sidebar Name');
  await page.locator('.session-card__rename-input').press('Enter');
  await expect(page.locator('.tab__label')).toHaveText('Sidebar Name');
  await expect(page.locator('.session-card__title-text')).toHaveText('Sidebar Name');
  expect(await page.evaluate(() => ({
    name: getSessionName('one'), internalName: tabs.get('a')._sessionName,
    savedName: window.persisted.sessionMetadata.entries['copilot::one'].name,
    cwd: _prefs.openTabs[0].cwd,
  }))).toEqual({ name: 'Sidebar Name', internalName: 'Sidebar Name', savedName: 'Sidebar Name', cwd: 'D:\\Chosen' });

  await page.evaluate(() => { window.failSave = true; });
  await page.locator('.tab__edit').click();
  await page.locator('.tab__rename-input').fill('Not Saved');
  await page.locator('.tab__rename-input').press('Enter');
  await page.waitForFunction(() => window.messages.length > 0);
  expect(await page.evaluate(() => getSessionName('one'))).toBe('Sidebar Name');
  await expect(page.locator('.tab__rename-input')).toHaveValue('Not Saved');
  await page.evaluate(() => { window.failSave = false; });
  await page.locator('.tab__rename-input').press('Enter');
  await expect(page.locator('.tab__label')).toHaveText('Not Saved');
  expect(errors).toEqual([]);
});
