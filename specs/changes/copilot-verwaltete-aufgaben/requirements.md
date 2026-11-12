# Requirements: Copilot-verwaltete geplante Aufgaben

Bestätigt am 2026-11-05: Automodus je Aufgabe, standardmäßig aus; nur der
Nutzer kann ihn in der Oberfläche einschalten; jede Änderung über die
Copilot-Schnittstelle schaltet ihn wieder aus. Copilot darf alle Aufgaben
verwalten, auch vom Nutzer angelegte.

### REQ-1: Eingebaute Scheduler-Werkzeuge
Die App **SHALL** Copilot-Sitzungen einen eingebauten MCP-Server
`agent-desktop-scheduler` bereitstellen mit `scheduled_task_list`,
`_create`, `_update`, `_pause`, `_delete`.

#### Szenario: Anlegen
- **WHEN** Copilot `scheduled_task_create` mit name, prompt, cwd, model,
  localTime, zone und optional recurrence aufruft
- **THEN** wird die Aufgabe über dieselbe Validierung wie in der UI
  gespeichert (Pflichtfelder, absoluter vorhandener Ordner, nur Copilot-
  Modell, Termin in der Zukunft), mit `autoApprove: false` und
  `changedBy: 'copilot'`.

#### Szenario: Ungültige Eingabe
- **WHEN** ein Pflichtfeld fehlt oder der Termin liegt in der Vergangenheit
- **THEN** Fehler mit Begründung; nichts wird gespeichert.

### REQ-2: Automodus nur durch den Nutzer einschaltbar
`autoApprove` **SHALL** nur über die Renderer-IPC `scheduled:action`
(`autoApproveOn`, mit ausdrücklicher Bestätigung) eingeschaltet werden
können. Die Scheduler-Werkzeuge **SHALL** das Feld weder akzeptieren noch
auf true setzen können; ein übergebener Wert wird abgelehnt. Neue Aufgaben
**SHALL** immer mit `autoApprove: false` starten, auch aus der UI.

### REQ-3: Jede Agent-Änderung deaktiviert den Automodus
Ein Copilot-Werkzeug **SHALL** jede Aufgabe ändern können (`_update`, `_pause`,
`_delete`), auch vom Nutzer angelegte. Jede Änderung über `_update` **SHALL**
`autoApprove` auf false setzen und `changedBy: 'copilot'` markieren. `_pause`
ändert den Automodus nicht (nur sicherheitserhöhend). Speichern aus der UI
behält den Automodus der Aufgabe und setzt `changedBy: 'user'`.

#### Szenario: Copilot ändert Nutzeraufgabe mit Automodus
- **GIVEN** Aufgabe mit `autoApprove: true`
- **WHEN** Copilot `scheduled_task_update` aufruft
- **THEN** Aufgabe ist geändert, `autoApprove` ist false.

### REQ-4: Automodus im Lauf
Läufe **SHALL** `manualApproval = !run.autoApprove` verwenden; `autoApprove`
wird beim Start im Lauf festgehalten. Bei false bleibt das heutige Verhalten.
`agent:setApproval` für geplante Tabs **SHALL** das Ausschalten der Freigabe
nur erlauben, wenn der Lauf mit Automodus gestartet wurde.

### REQ-5: Keine Selbstvermehrung
Geplante Läufe **SHALL NOT** den Scheduler-Server erhalten.

### REQ-6: Begrenzung
Copilot **SHALL** keine Aufgabe anlegen, wenn bereits 50 Aufgaben bestehen.

### REQ-7: Oberfläche
Jede Aufgabenkarte **SHALL** „Automodus: aus/ein“ mit Schalter und
„Zuletzt geändert von: Nutzer/Copilot“ anzeigen. Einschalten **SHALL** einen
Bestätigungsdialog mit Warntext und vollständigem Prompt zeigen. Bestehende
Aufgaben ohne die neuen Felder gelten als `autoApprove: false`,
`changedBy: 'user'`.

### REQ-8: Bestehende Regeln
Fehler, Anmeldung und Nutzerfragen fordern weiterhin Aufmerksamkeit an;
verpasste Termine werden nie automatisch nachgeholt.
