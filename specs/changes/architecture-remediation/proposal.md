# Architektur- und Redundanzbereinigung

## Problem

Der Audit vom 2026-11-03 beschreibt 13 Befundgruppen. Mehrere UI-Einstiege
implementieren dieselben Fachaktionen mit unterschiedlichen Nebenwirkungen;
Sessionmetadaten, Projektzustand und Laufzeitinformationen haben teilweise
keinen eindeutigen Besitzer. Tests pruefen zum Teil nicht ausgelieferten Code.

## Ziel

Eine Fachaktion hat einen gemeinsamen Ausfuehrungspfad. Dauerhafte
Sessionmetadaten sind unabhaengig von Namen und Tabs. Asynchrone Ergebnisse
behalten ihren Besitzer. Angezeigte Erfolge und Laufzeitdaten sind nachgewiesen.

## Freigabestand

Der Nutzer hat die empfohlene schrittweise Bereinigung grundsaetzlich beauftragt:
„Das klingt sinnvoll. Mach das wie gedacht.“
Die konkretisierte Spezifikation wurde am 2026-11-03 mit „Ja, so umsetzen“
bestaetigt. Die Umsetzung beginnt mit dem zusammenhaengenden Sessionpaket;
der Status der nachfolgenden Pakete steht in tasks.md.

## Scope

- In Scope: alle Auditgruppen A01 bis A13, in sieben aufeinanderfolgenden
  Arbeitspaketen; zuerst gemeinsame Sessionaktionen und Sessionmetadaten.
- In Scope: Regressionstests der echten Implementierung, Datenmigration,
  direkt betroffene Dokumentation und schrittweise Schnittstellenbereinigung.
- Out of Scope: Frameworkwechsel, pauschaler Rewrite, Aenderung nativer
  Provider-Verlaufsformate, echte Modellinferenz und produktive Appaktionen.
- Out of Scope: Push, Release, Installation neuer Dependencies oder Aenderung
  der separaten Brueckenrelease-Quelle.

## Arbeitspakete

1. Sessioncommands, Sessionmetadaten und gemeinsames Restore (A01/A02);
   produktionsnahe Regressionstests von Beginn an (A07).
2. Async-Zielidentitaet fuer Todos, MCP-Projektloader und Kontextaktionen
   einschliesslich Mutationsantworten (A03/A04).
3. Bestaetigte Speicher-, Loesch- und Ladeergebnisse (A05).
4. Nachgewiesener Session-MCP-Vertrag statt Konfigurationszaehlung (A06).
5. Gemeinsame Compact-Ergebnisse und vollstaendiger Katalogconsumer fuer
   geplante Aufgaben (A08/A09).
6. Gemeinsame Fachregeln, explizite Modulgrenzen und statische Absicherung
   sowie verbleibende Testkopien abloesen (A07/A10/A11).
7. Windows-/UI-/Paket-Smokes und aktuelle Architekturvertraege (A12/A13).

## Betroffene Bereiche

Renderer-Sessionaktionen, Tabrestore, Preferences, Session-IPC und
Provideradapter; danach Projektloader, Fehlerergebnisse, MCP, Modellkatalog,
Komprimierung, gemeinsam verwendete Fachregeln, CI und Architekturdokumentation.

Basis ist der lokale Entwicklungsbranch mit Version 1.29.0, Commit df6aabf.
Der veroeffentlichte main-Stand und die isolierte Bruecke bleiben unveraendert.
