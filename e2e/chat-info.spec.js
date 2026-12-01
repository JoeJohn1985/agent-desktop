/* global document, tabs, activeTabId: writable, renderChatInfo, updateChatMcpInfo, getComputedStyle */
'use strict';

const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'renderer', 'index.html'), 'utf8');
const sidebar = html.match(/<aside class="right-sidebar"[\s\S]*?<\/aside>/)[0];
test.use({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });

for (const theme of ['light', 'dark']) {
  for (const width of [760, 1200]) {
    test(`chat info layout ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.setContent(`<html data-theme="${theme}"><body><div class="workspace-row"><div class="workspace-content">Chat</div>${sidebar}</div></body></html>`);
      await page.addStyleTag({ path: path.join(root, 'renderer', 'styles.css') });
      await expect(page.locator('#rightSidebar')).toBeHidden();
      await page.evaluate(() => { document.getElementById('rightSidebar').hidden = false; });
      await page.addScriptTag({ content: `
        const tabs = new Map([['a', { provider: 'copilot', cwd: 'C:\\\\Work\\\\' + 'LongProjectFolder'.repeat(30) + '<img src=x>' }]]);
        let activeTabId = 'a';
        let globalMcpServers = [];
        function getTabProvider(tab) { return tab.provider; }
      ` });
      await page.addScriptTag({ path: path.join(root, 'renderer', 'modules', 'chat-info.js') });
      await page.evaluate(() => {
        updateChatMcpInfo('a', {
          type: 'session.mcp_servers_loaded',
          data: { servers: [{ name: 'wiki', status: 'connected' }, { name: 'failed', status: 'error' }] },
        });
      });
      await expect(page.locator('#chatInfoMcp')).toHaveCount(0);
      await expect(page.locator('#chatInfoCwd')).toContainText('<img src=x>');
      await expect(page.locator('#chatInfoCwd img')).toHaveCount(0);
      const bounds = await page.evaluate(() => {
        const info = document.getElementById('chatInfoContent').getBoundingClientRect();
        const backlog = document.getElementById('todosSection').getBoundingClientRect();
        const cwd = document.getElementById('chatInfoCwd');
        const sidebar = document.getElementById('rightSidebar');
        return {
          beforeBacklog: info.bottom <= backlog.top,
          noHorizontalOverflow: cwd.scrollWidth <= cwd.clientWidth && sidebar.scrollWidth <= sidebar.clientWidth,
          wraps: cwd.getBoundingClientRect().height > 30,
          color: getComputedStyle(cwd).color,
          accent: (() => { const p = document.createElement('i'); p.style.color = 'var(--accent)'; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c; })(),
        };
      });
      expect(bounds.beforeBacklog).toBe(true);
      expect(bounds.noHorizontalOverflow).toBe(true);
      expect(bounds.wraps).toBe(true);
      expect(bounds.color).toBe(bounds.accent);
      const active = await page.evaluate(() => {
        tabs.set('b', { provider: 'claude-code', cwd: '/remote/project' });
        activeTabId = 'b';
        renderChatInfo();
        return activeTabId;
      });
      expect(active).toBe('b');
      await expect(page.locator('#chatInfoCwd')).toHaveText('/remote/project');
      await page.evaluate(() => { document.getElementById('rightSidebar').hidden = true; });
      await expect(page.locator('#rightSidebar')).toBeHidden();
    });
  }
}
