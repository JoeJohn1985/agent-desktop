# Genehmigter zweistufiger Updateübergang

Scope: `specs\changes\staged-update-rollout`, Nutzerfreigabe 2026-10-29.
Keine Commits, Veröffentlichung, Produktstarts/-stopps oder echte Nutzerdaten.

- [x] Vault, Sicherheitsbericht, Ist-Diffs und echte Baseline 55aff13 lesen.
- [x] Spezifikation vor Implementierung anlegen.
- [x] Sourcegenerator: Brücke mit bytegleichen Baseline-Manifesten und
  separater kompletter Sicherheitsstufe, Hashinventar außerhalb des Arbeitsbaums.
- [x] Echte lokale Git-/Legacy-/Restart-/Skip-Fixtures implementieren.
- [x] Isolierte Tests und Syntax/Lint für beide Stufen abschließen.
- [x] Finale Quellartefakte erzeugen und Ergebnis/Vault aktualisieren.

## Belegte Architekturgrenze

55aff13 ist nicht mehr der frühere manifestabhängige Updater: er ruft immer
npm install auf. Deshalb ist ein garantiert npm-freier Phase-1-Updatebutton
mit dieser ausgelieferten Baseline unmöglich. Sichere Migration: regulär
schließen, nur Brückencode per ff-only beziehen, ohne npm neu starten.
Danach künftige Updates normal über den Helfer. Alle Nutzer vor Phase 2
aktiv migrieren; Offline-Nachzügler brauchen einen gepinnten Brückenbootstrap.
Zwei Releaseversionen/Commits allein erzwingen keine Reihenfolge.

Die Rohstufen behalten ihre Manifestversionen. Nach ergänzender Nutzerfreigabe
ist **1.28.2** die bewusst vorbereitete Version der separaten Releasebrücke;
1.29.0 für die Sicherheit bleibt lediglich Vorschlag.
Aktuelle Sicherheitsbereinigung bleibt im ursprünglichen Arbeitsbaum erhalten.

## Anschlussauftrag: Brücke releasefähig vorbereiten (2026-10-29)

- [x] Bestehende 522 Stagehashes und Remote-main erneut prüfen (weiter 55aff13).
- [x] Isolierte Quelle außerhalb des ursprünglichen dirty Checkouts erstellen;
  Original-Origin übernehmen, keine fremden Sicherheitsänderungen hineinnehmen.
- [x] Rootversion 1.28.2 ohne npm/Hooks/Lockauflösung; Electron locked 43.2.0
  und alle Dependencydeklarationen/-einträge unverändert.
- [x] Sichtbare Brückenkennung aus Capability des geladenen Main ergänzen.
- [x] Transparente explizite Dateiliste, Gitpatch und Vergleichsinventar erstellen.
- [x] Isolierte relevante Tests, Helferfixtures, Syntax und PS-Parse prüfen.
- [x] Lokalen Praxistest und spätere Publish-Schritte mit neuen Freigabegates
  dokumentieren; Sicherheitsquellen und ursprüngliche Rohstufen erhalten.

Quelle/Patch/Inventar: `..\bridge-release-1.28.2-2026-10-29`.
Scope und Test-/Publikationsgrenzen: `docs\BRIDGE-RELEASE-1.28.2.md`.
Neuer Releasekandidat: 6 Suites / 78 Tests, Lint 0 Fehler / 20 bestehende
Warnungen, Syntax und PowerShell-Parse erfolgreich. Patch auf frischer
Baseline angewendet: gleicher Gitbaum, 255 Quellhashes bestätigt.
Kein Releasecommit: isolierter Index enthält bewusst nur Releaseänderungen;
ein sauberes selfupdatefähiges HEAD entsteht erst nach separater Commitfreigabe.
Kein echter Installations-/Electron-UI-Test oder produktiver App-Quit.

## Verifikation und nächste Schritte

Brücke: 5 Suites / 73 Tests; Sicherheit: 7 Suites / 96 Tests,
darunter vier echte Legacy-/Bootstrap-/Restart-/Skip-Fixtures. Beide
Main-/Preload-Einstiege syntaktisch korrekt, ESLint ohne Fehler mit jeweils
20 bestehenden Warnungen. Vorhandene Dependencies nur über Lese-Junctions
benutzt; keine neue Paketinstallation, kein echter Build-/UI-Startnachweis.
Reports: `..\rollout-validation-2026-10-29`.
Persistente Kandidaten: `..\release-stages-2026-10-29\phase-1-bridge`
und `phase-2-security`, inklusive SHA-256-Inventar im übergeordneten Ordner.

Für den Produktivtest muss der Nutzer die laufende App bewusst schließen.
Der Entwicklungscheckout bleibt wegen der bestehenden uncommitteten Arbeit
absichtlich nicht selbstupdatefähig. Veröffentlichung und Nutzermigration
sind separate, noch nicht ausgeführte Aufträge. Keine pauschale Offline-
Nachzüglergarantie; Einzelheiten unter `docs\UPDATE-ROLLOUT.md`.
