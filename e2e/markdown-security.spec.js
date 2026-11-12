/* global window, document */
'use strict';

const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const preload = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');
test.use({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });

async function loadMarkdown(page, fail = false) {
  await page.setContent('<main></main>');
  await page.addScriptTag({ path: path.join(root, 'node_modules', 'dompurify', 'dist', 'purify.js') });
  await page.addScriptTag({ path: path.join(root, 'node_modules', 'marked', 'lib', 'marked.umd.js') });
  await page.evaluate(({ source, fail }) => {
    const require = name => {
      if (name === 'electron') return {
        contextBridge: { exposeInMainWorld: (name, value) => { window[name] = value; } },
        ipcRenderer: {}, webUtils: {},
      };
      if (fail) throw new Error('Simulated dependency load failure');
      if (name === 'marked') return window.marked;
      if (name === 'dompurify') return window.DOMPurify;
      // These cases exercise raw HTML/links, not syntax highlighting.
      if (name === 'highlight.js/lib/common') return {};
      throw new Error('Unexpected module');
    };
    new Function('require', source)(require);
  }, { source: preload, fail });
}

for (const mode of ['render', 'renderFast']) {
  test(`${mode} sanitizes hostile markup and retains ordinary Markdown`, async ({ page }) => {
    await loadMarkdown(page);
    await page.evaluate(mode => {
      const source = '**safe** [Docs](https://example.org)\n\n'
        + '<img src=x onerror="window.pwned=1"><script>window.pwned=2</script>'
        + '<a href="javascript:window.pwned=3">bad</a>'
        + '<svg><g onload="window.pwned=4"></g></svg>'
        + '<iframe srcdoc="<script>parent.pwned=5</script>"></iframe>';
      document.querySelector('main').innerHTML = window.markdown[mode](source);
    }, mode);
    await expect(page.locator('strong')).toHaveText('safe');
    await expect(page.getByRole('link', { name: 'Docs' })).toHaveAttribute('href', 'https://example.org');
    expect(await page.locator('main').locator('script, iframe, [onerror], [onload], a[href^="javascript:"]').count()).toBe(0);
    expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  });

  test(`${mode} escapes HTML when dependencies cannot load`, async ({ page }) => {
    await loadMarkdown(page, true);
    await page.evaluate(mode => {
      document.querySelector('main').innerHTML = window.markdown[mode]('<img src=x onerror="window.pwned=1"> & text');
    }, mode);
    await expect(page.locator('main')).toHaveText('<img src=x onerror="window.pwned=1"> & text');
    await expect(page.locator('img')).toHaveCount(0);
    expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  });
}
