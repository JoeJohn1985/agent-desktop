# Tasks: Copilot-verwaltete geplante Aufgaben

## Implementierung

- [x] 1. Felder `changedBy`/`autoApprove`, Migration, `createFromAgent`, `updateFromAgent`, `pauseFromAgent`, `deleteFromAgent`, Aktionen `autoApproveOn|Off`, Limit 50 — `src/scheduled-tasks.js`
- [x] 2. Werkzeuge und Schemas — `src/mcp/scheduler-tools.js` (neu)
- [x] 3. Virtueller Server im Gateway, `getAcpServers({ scheduler })`, `list()` — `src/mcp/manager.js`
- [x] 4. Lauf-Freigabe aus `autoApprove`, Scheduler-Server nur für Nicht-Scheduled-Tabs, Setter — `main.js`
- [x] 5. Automodus-Schalter je Aufgabenkarte, Bestätigung mit Prompt, Anzeige „Zuletzt geändert von“ — `renderer/index.html`, `renderer/modules/scheduled-tasks.js`

## Tests

- [x] REQ-1/2/3/5/6 als Unit-Tests gegen echte `ScheduledTasks`- und Werkzeugmodule
- [x] REQ-4: echte `main.js`-Funktionen per AST-Extraktion oder Modultest (Freigabe je Lauf)
- [x] Gateway: Auth/Host unverändert, virtuelle ID liefert Werkzeuge
- [x] Renderer-Test der Aufgabenkarte (Automodus-Schalter, Bestätigung mit Prompt) mit echtem Modul in vm — `__tests__/scheduled-auto-mode-ui.test.js`; ein echter Browser-/Electron-Durchlauf steht aus

## Dokumentation

- [x] `docs/USER-GUIDE.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md` (Unreleased)
- [x] `specs/changes/geplante-aufgaben`: Hinweis auf Ausnahme zur Freigaberegel
- [ ] Live-Test mit echter Copilot-Sitzung und echtem Lauf (braucht Freigabe und App-Neustart)

## Offen / nicht belegt

- Live-Test mit echter Copilot-Sitzung und echtem Lauf braucht ausdrückliche Freigabe.
