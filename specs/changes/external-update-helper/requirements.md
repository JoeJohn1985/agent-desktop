# Anforderungen

- REQ-1: Vorbereitung SHALL Windows, Source-Checkout, sauberen Git-Baum,
  System-Node/npm und exklusiven Updatebesitz prüfen. Lokale Änderungen bleiben
  unangetastet. Packaged Apps und andere Betriebssysteme erhalten klare Fehler.
- REQ-2: Der Helfer SHALL vor Bereitschaft außerhalb des Checkout kopiert sein
  und in eigener sichtbarer Konsole laufen. Ohne gültiges readiness-Ack SHALL
  die App geöffnet bleiben. Ohne explizite Freigabe und vollständiges Ende der
  beobachteten Prozesse SHALL weder Git-Pull noch Installation stattfinden.
  PID plus Erstellungszeit verhindern PID-Reuse-Verwechslungen.
- REQ-3: Prozess-/Dateisperren SHALL parallele Läufe verhindern und nach
  Prozessabsturz automatisch freigegeben werden. Wartezeiten SHALL begrenzt
  sein; Fehler bleiben sichtbar und werden außerhalb des Checkout gespeichert.
- REQ-4: Der Helfer SHALL ausschließlich git pull --ff-only origin main und
  npm ci --include=dev --include=optional verwenden. Kein Reset, Stash oder
  behaupteter atomarer Rollback. Gleicher HEAD SHALL Reparatur nicht überspringen.
- REQ-5: Erst erfolgreiche Dependency- und Pflichtdateiprüfung SHALL genau
  einen Start des Electron-Executables im Installationsordner ermöglichen.
  Pfade/Argumente SHALL ohne Shellinterpolation übertragen werden.
- REQ-6: Update-IPC SHALL keine Repo-/PID-/Befehlspfade vom Renderer annehmen.
  Ein gemeinsamer Bestätigungsdialog SHALL Schließen und mögliche Unterbrechung
  laufender Aufgaben erklären. Shutdown SHALL Backend-/MCP-Anfragen abbrechen
  und deren Prozesse aufräumen; der Helfer wartet zusätzlich, statt zu töten.
- REQ-7: Derselbe Standalone-PowerShell-Einstieg SHALL bei kaputtem node_modules
  und ohne MCP/main.js nutzbar sein. Status/JSON SHALL begrenzt, schemageprüft
  und nicht als beliebige auszuführende Befehle interpretiert werden.

## Abnahmeszenarien
Bereitschaft → Freigabe → Fixture-Elternende → Installation → Prüfung → Start;
Installationsfehler → Log/Fehlerstatus, kein Start; Spawn-/Ack-Fehler → kein Quit;
Parallel-/staler Lock; dirty tree unverändert; Spaces/Unicode/Shellzeichen;
same-HEAD-Reparatur; fehlende Runtime-Dateien; Unsupported-Plattform.
Alle ausführbaren Tests ausschließlich mit isolierten Fixtures.

## Einführungsbedingung

Der Nutzer hat den getrennten Brücken-/Sicherheitsrollout genehmigt:
`..\staged-update-rollout` und `docs\UPDATE-ROLLOUT.md`.
Der tatsächliche Updater 55aff13 installiert unabhängig von Manifeständerungen
und überspringt Zwischenstände bei neuerem Main. Daher erst Phase 1 allein
veröffentlichen, explizite Migration/Neustart aller Nutzer nachweisen und dann
Phase 2 veröffentlichen; Nachzügler benötigen gezieltes Code-Bootstrap.
Keine Behauptung, neue Helferdateien machten bereits geladene Altprozesse sicher.
