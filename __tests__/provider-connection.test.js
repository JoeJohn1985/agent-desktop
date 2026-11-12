'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'modules', 'provider-settings.js'), 'utf8');

function harness({ installed = true, loggedIn = false, authError = null } = {}) {
  const context = vm.createContext({
    window: { desktop: { chat: {
      claudeCodeStatus: jest.fn().mockResolvedValue({ installed }),
      claudeCodeAuthStatus: authError ? jest.fn().mockRejectedValue(authError) : jest.fn().mockResolvedValue({ loggedIn }),
    } } },
    PROVIDER_LABELS: { copilot: 'Copilot', 'claude-code': 'Claude Code', 'claude-code-ssh': 'CC SSH' },
    SETTINGS_TAB_LABELS: {},
    getClaudeCodeSshHost: () => '',
    getProviderBaseUrl: () => '',
    getSettings: () => ({}),
    refreshProviderStatus: jest.fn().mockResolvedValue(),
    _providerStatus: { keyed: {} },
    _globalSkillsLoaded: false,
    console: { warn: jest.fn() },
  });
  vm.runInContext(source, context);
  return context;
}

test.each([
  [true, false, false],
  [true, true, true],
  [false, true, false],
])('Claude presence installed=%s loggedIn=%s yields connected=%s', async (installed, loggedIn, connected) => {
  const h = harness({ installed, loggedIn });
  const providers = await h.getConnectedProviders();
  expect(providers.some(provider => provider.id === 'claude-code')).toBe(connected);
  expect(providers.some(provider => provider.id === 'copilot')).toBe(true);
  const configs = await h.getConnectedProviderConfigs();
  expect(configs.some(provider => provider.id === 'claude-code')).toBe(connected);
  expect(configs.some(provider => provider.id === 'copilot')).toBe(false);
  if (!installed) expect(h.window.desktop.chat.claudeCodeAuthStatus).not.toHaveBeenCalled();
});

test('auth failures hide the connection and produce a diagnostic instead of assuming login', async () => {
  const h = harness({ authError: new Error('status unavailable') });
  expect((await h.getConnectedProviders()).some(provider => provider.id === 'claude-code')).toBe(false);
  expect(h.console.warn).toHaveBeenCalledWith(expect.stringContaining('Verbindung'), 'status unavailable');
});

test('SSH and keyed providers keep their existing independent connection criteria', async () => {
  const h = harness();
  h.getClaudeCodeSshHost = () => 'fixture-host';
  h._providerStatus.keyed.anthropic = true;
  expect((await h.getConnectedProviders()).map(provider => provider.id)).toEqual(['copilot', 'claude-code-ssh', 'anthropic']);
});
