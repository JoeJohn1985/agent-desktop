# Aufgaben

- [x] Nichtdestruktiven Source-Generator und Hashinventare implementieren.
- [x] Echte Legacy-/Bare-Remote-/Restart-/Skip-Fixtures ergänzen.
- [x] Beide Stufen unabhängig und gezielte bestehende Suites isoliert prüfen.
- [x] README, User-Guide und Update-Spec mit sicherem Rollout ergänzen.
- [x] Persistente Kandidaten erzeugen und Vault mit Ergebnis/Grenzen pflegen.

Kein produktiver Electron-Test, keine Registryinstallation, keine Commits/Pushes.

## Ergänzung: Brücke 1.28.2 vorbereiten

- [x] Rohstufen unverändert erhalten und hashes erneut prüfen.
- [x] Ausschließlich Brückenscope in separaten Releasecheckout übernehmen.
- [x] 1.28.2-Rootmetadaten und sichtbare Main-Capability implementieren.
- [x] Dependency-/Lockinvarianz und Security-Ausschluss prüfen.
- [x] Expliziten Patch, Dateiliste, Vergleichsinventar und Testbelege persistieren.
- [x] Praxis-/Veröffentlichungsanleitung und Freigabegrenzen dokumentieren.
- [ ] Echter isolierter UI-Test mit Electron 43.2.0 (neue Zustimmung erforderlich).
- [ ] Releasecommit/Veröffentlichung und aktive Migration (separate Freigabe).
- [ ] Sicherheitsrelease (zurückgehalten bis bestätigte Migration aller Nutzer).

Releasevorbereitung 1.28.2: 6 Suites / 78 Tests; Lint 0 Fehler / 20 bestehende
Warnungen, Syntax/PS-Parse erfolgreich. Patchanwendung auf frischer Baseline
bestätigt denselben Gitbaum und 255 Quellhashes. Alle 522 Stagehashes erhalten.
Nachweise: `..\bridge-release-1.28.2-2026-10-29\evidence\RESULTS.json`.

## Vorheriges Ergebnis der unveränderten Rohstufen

- Brücke: 5 gezielte Suites / 73 Tests erfolgreich.
- Sicherheit: 7 gezielte Suites / 96 Tests einschließlich vier neuer
  Legacy-/Bootstrap-/Restart-/Skip-Fixtures erfolgreich.
- Beide Main-/Preload-Einstiege syntaktisch geprüft, Runtime-/Renderer- und
  Testquellen ESLint: keine Fehler, jeweils 20 bestehende Warnungen.
- Bestehendes node_modules ausschließlich als Testrunner über Lese-Junctions,
  synthetische Nutzerprofile, kurze externe Fixturepfade. Keine neue Installation,
  kein Packaging-/Produktstartnachweis. MCP prüft Electron nur im Node-Modus.
- Deterministische Baselinearchivierung unabhängig von core.autocrlf;
  JSON/Lockfile bytegleich zu git show 55aff13, nicht nur semantisch gleich.
- Finale Quellkandidaten: `..\release-stages-2026-10-29`,
  Hashinventar `release-stages.json`; Reports getrennt unter
  `..\rollout-validation-2026-10-29`.
- Der tatsächliche alte Updater installiert immer; sichere npm-freie
  Erstmigration ist deshalb der getestete Code-Bootstrap bei geschlossener App.
- Nächster Auftrag: bewusster lokaler Produktivtest nach Nutzerschließen,
  danach gesondert Veröffentlichung nur der Brücke und aktive Nutzermigration.
  Phase 2 erst nach belegtem Neustart aller Nutzer; Offline-Nachzügler benötigen
  gezielten Bootstrap. Keine automatische Migrationsgarantie.
