# Tasks: Architektur- und Redundanzbereinigung

## Abstimmung

- [x] Audit und produktive Rename-/Restorewege abgleichen.
- [x] Grundsaetzlichen Nutzerauftrag und sieben Arbeitspakete festhalten.
- [x] Konkrete Anforderungen, Migration und Abnahmebedingungen formulieren.
- [x] Konkretisierte Spezifikation vom Nutzer bestaetigen lassen.

## Implementierung: zuerst Sessionaktionen und Metadaten

- [x] Regressionen fuer beide echten Rename-Einstiege, unbenannte Sessions,
  Draft-Tabs und beide Restore-Einstiege festhalten.
- [x] Produktiv verwendete gemeinsame Sessionmetadaten mit versionierter,
  wiederholbarer Migration aus den bisherigen Preferences implementieren.
- [x] Fuer die Sessioncommands bestaetigten Speicherpfad samt sichtbaren
  Fehlern herstellen; Fehlversuche erhalten wiederholbare lokale Aenderungen.
- [x] Beide Rename-Handler auf gemeinsamen Command umstellen, einschliesslich
  erstmaligem Benennen und Aktualisierung interner Namensreferenzen.
- [x] Apprestore und Sidebarresume ueber gemeinsame Hydration fuehren.
- [x] Fehlende lokale native CWD-Metadaten ueber explizite Provideradapter
  nachlesen; SSH ohne gespeichertes CWD liefert explizit unsupported.
- [x] Alle betroffenen Leser/Schreiber einschliesslich Sessionereignissen,
  Freigabe, Modell/Reasoning, Kostenbeschriftung und Ordnerwechsel umstellen.
- [x] Testkopien der abgeloesten Sessionmetadatenlogik ersetzen:
  named-sessions.js delegiert an den produktiv geladenen Metadatenkern.

## Nachfolgende Arbeitspakete

- [x] Paket 2: Todo-/MCP-Loader und Kontextaktionen mit festen Zielen und
  Generationenschutz einschliesslich Mutationen absichern.
- [x] Paket 3: einheitliche Fehlerergebnisse fuer Preferences, Sessiondelete
  und Verlaufsload; fehlend/unlesbar/beschaedigt unterscheiden.
- [x] Paket 4: echten MCP-Laufzeitvertrag nachweisen, zentralen Sessionsnapshot
  anschliessen oder fehlende Capability explizit darstellen.
- [x] Paket 5: Compact-Ergebnisse vereinheitlichen und Aufgabenplanung
  vollstaendig in Katalogdarstellung/-refresh aufnehmen.
- [x] Paket 6 (1.30.15): gemeinsame Providerdeskriptoren/Parser, Modulgrenzen und aktive Lintregeln;
  Fachtestkopien abgeloest.
  Erledigt: Kontext-Parser und Preisschluessel je einmal (A11), toter `frontend-helpers` samt
  Testkopie entfernt (A07), `no-undef`/`no-redeclare` im Renderer aktiv mit Test gegen doppelte
  Top-Level-Namen (A10), Providerdeskriptor `src/provider-registry.js` als einzige Quelle fuer
  Main-Prozess und Renderer inkl. Vertragstest (A11), `no-unused-vars` (lokal) im Renderer als
  Fehler plus dateiuebergreifender Test auf ungenutzte Top-Level-Namen (9 tote Namen entfernt),
  Modulgrenzen als Testvertrag (Top-Level-Code nutzt beim Laden nur frueher geladene Namen),
  `sidebar-sections-visibility` testet die echten Renderfunktionen, tautologische Bloecke in
  `session-cwd` entfernt.
  Bewusst nicht umgesetzt: Umstellung auf ES-Module (Ladereihenfolge/Skript-Scope bleiben; ohne
  Pruefung im echten Fenster zu riskant). Die Modulgrenzen sind stattdessen testgesichert.
- [x] Paket 7: Windows-/UI-/Paket-Smokes und reale Architekturvertraege.

## Tests

- [x] Sessionname in allen Ansichten identisch; Folge-Ordnerwechsel behaelt ihn.
- [x] Snapshot/Restore mit und ohne Namen sowie ohne Backend-Session-ID.
- [x] Provider, CWD, Modell, Reasoning und explizite False-Freigabe erhalten.
- [x] Legacy-Migration mehrfach, mit Teilfeldern und widerspruechlichen Daten.
- [x] Lokale/SSH-Claude- und API-Metadatenadapter ohne echte Modellanfragen pruefen.
- [x] Fehler beim Persistieren werden nicht als erfolgreicher Rename gemeldet.
- [ ] Asynchrone Antworten absichtlich vertauschen; A -> B -> A pruefen.
- [ ] Nichtgelieferte MCP-Statusdaten nicht durch erfundene Events als
  echte Backendintegration deklarieren.
- [ ] Gezielte Jest-/Lint-/UI-Pruefungen je Paket; benoetigte neue
  Integrationstests ohne ungefragten Nutzer-Appstart.

## Dokumentation und Abschluss

- [x] USER-GUIDE und Architekturvertraege fuer das erste Sessionpaket aktualisieren.
- [x] Auditbefunde fuer das erste Paket als umgesetzt/teilweise/offen kennzeichnen.
- [ ] Versionsanhebung und Changelog vor jedem beauftragten Commit.
- [x] Vaultstatus fuer das erste Sessionpaket aktualisieren.
- [x] Kein Push oder Release in diesem Umsetzungsschritt.
- [ ] Archivierung der Specs erst nach Abschluss und gesonderter Freigabe
  zum Verschieben; bis dahin verbleiben sie an diesem Pfad.

## Stand nach dem ersten Sessionpaket

- A01: gemeinsamer bestaetigter Renamecommand, inklusive Drafts und interner
  Namensreferenzen, umgesetzt.
- A02: namensunabhaengige providergebundene Metadaten, Migration,
  gemeinsames Restore und lokale native CWD-Abfrage umgesetzt. Fehlende
  SSH-Metadaten bleiben explizit unbekannt, statt lokal geraten zu werden.
- A07: Sessionmetadaten-Fachkopie abgeloest; uebrige Testkopien in Paket 6 ersetzt bzw. entfernt.
- A05: Preferences-false wird erkannt und Rename bestaetigt; die allgemeine
  Ergebnis-/Verlaufs-/Loeschbereinigung ist damit noch nicht abgeschlossen.
- Pakete 2 bis 7 bleiben offen. Kein Anspruch auf vollstaendig behobenen Audit.
- Keine Nutzer-App-Aktion, echte Modellanfrage, Installation, Commit oder
  Veroeffentlichung. Version 1.29.0 bleibt bis zum naechsten beauftragten
  Commit unveraendert; der neue Changelogeintrag steht unter Unreleased.
- Validierung: 76 Jest-Suites / 2136 Tests erfolgreich; die zwei
  Updatehelfer-/Rollout-Prozesstestsuiten wurden gezielt ausgeschlossen.
  Fuenf isolierte Browserpruefungen erfolgreich, projektweiter Lint ohne
  Fehler. Dies ist kein Live-Provider- oder Nutzerdatenmigrationstest.
