# Design: Copilot-verwaltete geplante Aufgaben

## Ansatz

Eingebauter virtueller MCP-Server im bestehenden `AppMcpManager`. Er nutzt
die vorhandene Brücke `src/mcp/bridge.js` und das lokale Token-Gateway
(127.0.0.1), bedient `tools/list` und `tools/call` aber lokal statt über
einen entfernten Server. Kein zweiter Brückenprozess, kein neues Protokoll.

## Architektur

- `src/mcp/scheduler-tools.js` (neu): Werkzeugdefinitionen (JSON-Schema),
  `createSchedulerTools(scheduledTasks)` mit `list()` und `call(name, args)`.
  Delegiert an neue Methoden `ScheduledTasks.createFromAgent`, `updateFromAgent`
  (setzt `autoApprove` false), `pauseFromAgent`, `deleteFromAgent`.
  Einziger Weg zum Einschalten: `ScheduledTasks.action(id, 'autoApproveOn',
  true)` über die Renderer-IPC; `upsert()` ignoriert eingehendes `autoApprove`.
- `src/mcp/manager.js`: Konstante virtuelle ID (UUID), Option `builtins`.
  `handleGateway` bedient diese ID vor `this.config(id)`; `getAcpServers({
  scheduler })` hängt den Eintrag `agent-desktop-scheduler` an, wenn
  `scheduler` true ist. `list()` zeigt den Server nicht als löschbaren
  Nutzerserver; er erscheint nicht in `mcp-servers.json`.
- `main.js`: Der Scheduler wird nach `appMcp` erzeugt; `appMcp` bekommt ihn
  per Setter. `runAgentPrompt`: `manualApproval = !run.autoApprove` für
  geplante Tabs, `getCopilotMcpConfig({ scheduler: !scheduledTabs.has(tabId) })`.
  Scheduler-Callback übergibt `manualApproval: !run.autoApprove`. Der Guard in
  `agent:setApproval` erlaubt `manualApproval === true` weiterhin immer.
- `src/scheduled-tasks.js`: Felder `origin`, `autoApprove`; `launch()` kopiert
  `autoApprove` in den Lauf. Migration beim Laden: fehlende Felder → `user`/`false`.
- Renderer/Preload: kein Formularfeld; Aufgabenkarte mit Automodus-Schalter
  (`scheduled.action(id, 'autoApproveOn'|'autoApproveOff', confirmed)`),
  `confirm()` mit Warntext und vollständigem Prompt. Preload unverändert.
- Gateway/Konfiguration: getrennte Runtime-Konfigurationsdateien mit und ohne
  Scheduler-Server, damit parallele Prozessstarts sich nicht überschreiben.

## Sicherheitsüberlegungen

- Copilot-CLI fragt im manuellen Chat bei MCP-Aufrufen ohnehin um Freigabe;
  in einem Allow-All-Chat entfällt das. Deshalb ist das Ergebnis
  (`autoApprove: false`, sichtbar, pausierbar) die eigentliche Absicherung.
- Auto-Freigabe entspricht `--allow-all` der Copilot-CLI: Dateien ändern,
  Shellbefehle, URLs. Das steht im Warntext.
- Werkzeug-Eingaben werden streng geprüft (Typen, Längen, keine Zusatzfelder).

## Alternativen

- Auto-Freigabe global statt je Aufgabe: zu grob, verworfen.
- Auto-Freigabe auch für Copilot: Prompt-Injection-Risiko, verworfen.
- Eigener Brückenprozess für den Scheduler: mehr bewegliche Teile ohne Nutzen.
- Aufgaben nur über Datei `scheduled-tasks.json` durch Copilot schreiben:
  umgeht Validierung und Scheduler-Zustand, verworfen.

## Risiken

- Gateway-Pfad wird erweitert → Tests für Auth/Host-Prüfung unverändert halten.
- Copilot lädt MCP-Konfiguration beim Prozessstart; bestehende Chats sehen
  das neue Werkzeug erst nach Neustart der Sitzung (über `__mcpRevision`
  bereits abgedeckt, aber live zu prüfen).
- Live-Verhalten mit echter Copilot-Sitzung ist nicht durch Unit-Tests belegt.
