# Tasks: Chat-Sidebar-Info

## Abstimmung
- [x] Vorschlag und Bedeutung der MCP-Anzahl bestaetigen lassen.

## Implementierung
- [x] Chat-Info oberhalb des Backlogs einfuegen, Pfadumbruch und Themes beruecksichtigen.
- [x] Chatbezogenen bestaetigten MCP-Zustand von Konfigurationslisten trennen und Bruecken ohne Doppelzaehlung behandeln.
- [x] Anzeige mit Tabwechsel, CWD-Aenderungen und MCP-Ereignissen verbinden.
- [x] Unbekannt-/Leerzustaende und bestehende Sidebar-Sichtbarkeit erhalten.

## Tests
- [x] Unterschiedliche CWDs, lange Pfade, fehlendes CWD und kein aktiver Chat.
- [x] Verbundene/fehlgeschlagene Server, bestaetigt null und unbekannter Status.
- [x] Brueckenabbildung, keine Doppelzaehlung und keine globale Konfiguration als Verfuegbarkeitsnachweis.
- [x] Tabwechsel, Hintergrundereignisse, Statusaenderungen und Sidebar-/Backlogregression.
- [x] Gezielte Tests und Lint; isolierte Darstellung in hell/dunkel pruefen.

## Dokumentation
- [x] Nutzerhandbuch aktualisieren.
- [x] Vault nach bestaetigter Umsetzung nachziehen.

## Abschluss
2026-11-03: 297 Tests in zwoelf Suites und vier isolierte Edge-Layouttests bei 760/1200px in hell/dunkel erfolgreich; Lint ohne Fehler. Keine Modellanfrage, kein App-Neustart, keine Versionsaenderung oder Veroeffentlichung. Spezifikation bleibt ohne Dateiverschiebung an diesem Ort.
