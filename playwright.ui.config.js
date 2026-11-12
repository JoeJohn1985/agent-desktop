// @ts-check
// Browser-only UI-Prüfungen: setzen Fixtures per setContent auf und starten weder
// Electron noch einen echten Provider. Die Electron-Läufe (app/mcp-manager) und
// die Copilot-ACP-Registrierung gehören nicht hierher (siehe package-smoke.yml).
const base = require('./playwright.config');

module.exports = {
  ...base,
  testIgnore: ['**/app.spec.js', '**/mcp-manager.spec.js', '**/mcp-copilot-registration.spec.js'],
};
