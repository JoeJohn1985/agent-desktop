# Aufgaben

- [x] Gemeinsame autonome Dependencyvalidierung extrahieren; Claude-Dateiprüfung wiederverwenden.
- [x] Standalone- und externer PowerShell-Helfer mit Sperre/Handshake/Warten.
- [x] Main-IPC, Lifecycle-Cleanup, Preload und einheitliche Rendereraktion.
- [x] Isolierte Unit-/PowerShell-Fixturetests und Regressionen ausführen.
- [x] README/User-Guide, Grenzen und manuellen Bootstrap dokumentieren.
- [x] Vault-Projektstand/Entscheidung/Änderung pflegen.

## Dateiliste dieses Auftrags

- `scripts\update.ps1`, `scripts\update-process.cs`
- `src\updater.js`, `src\update-validation.js`, `src\claude-runtime.js`
- `main.js`, `preload.js`, `renderer\modules\self-update.js`
- `src\mcp\manager.js`
- `__tests__\updater.test.js`, `__tests__\update-helper.test.js`
- `__tests__\self-update-recovery.test.js`, `__tests__\app-mcp.test.js`
- `__tests__\claude-runtime.test.js`
- `README.md`, `docs\USER-GUIDE.md`
- Die vier Spezifikationsdateien in diesem Change.

Die bereits vorliegenden Manifest-/Lockfile-, Sicherheits-/IPC- und
Markdownhärtungen sind erhalten. Kein Commit/Push/Versionsbump dieses Auftrags.

## Verifikation und verbleibende Grenze

Nachtrag zum ausdrücklich genehmigten zweistufigen Übergang:
`..\staged-update-rollout\tasks.md` und `docs\UPDATE-ROLLOUT.md`.
Der vorherige manuelle Helferbootstrap ist nur noch der Recovery-Ausnahmeweg.
Für die npm-freie Erstmigration dient Code-Bootstrap bei geschlossener App
mit anschließendem Brückenneustart. Der tatsächlich ausgelieferte 55aff13
installiert sonst immer. Stufenquellen und aktuelle unabhängige gezielte
Prüfungen sind separat dokumentiert; die folgende Gesamtsuite bleibt der
frühere Prüfstand, kein erneut ausgeführter Gesamtlauf.

- Abschließende Gesamtsuite in isolierter Quellkopie mit getrenntem Nutzerprofil:
  **70 Suites / 2077 Tests erfolgreich**. Vollständiges ESLint: **0 Fehler,
  20 bestehende Warnungen**. Git-Diff-Check erfolgreich.
- Echte Windows-PowerShell-/Git-Läufe verwenden ausschließlich lokale
  Fixture-Repositories, Fake-npm und ein harmloses Node-Executable als App.
- Erfolgs-/Fehlerzustände, same-HEAD-Reparatur, FF-/Divergenz, Dirty-Schutz,
  Handshake ohne vorzeitiges Git/npm, parallele/stale Sperre, PID-Reuse,
  Job-Timeout und Standalone-Bootstrap geprüft.
- Die laufende Nutzer-App wurde weder gestartet noch beendet oder neu gestartet.
  Keine echte Paketinstallation im Checkout. Bestehende Dependencies wurden nur
  als Testrunner verwendet, nicht ersetzt; der zuvor belegte EBUSY-Stand bleibt.
- Vollständiger Electron-UI-/Shutdown-/Relaunch-Livetest und tatsächliche
  npm-ci-Installation des Produktivcheckouts sind bewusst nicht durchgeführt.
  Die laufende alte App muss beim ersten Umstieg durch den Nutzer regulär
  beendet werden; gegebenenfalls zuvor sauberen veröffentlichten Code manuell
  per ff-only beziehen, dann den Standalone-Helfer verwenden.
