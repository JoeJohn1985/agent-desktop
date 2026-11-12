# Requirements: Architektur- und Redundanzbereinigung

## Anforderungen

### REQ-1: Ein gemeinsamer Umbenennungsvorgang

Die Anwendung **SHALL** beide Rename-Einstiege auf denselben Fachcommand
fuehren. Ein bestaetigter Name aktualisiert die Sessionmetadaten, alle offenen
zugehoerigen Tabtitel, die Sidebar und die Namensquelle fuer Folgeaktionen.
Die bisherige Funktion zum erstmaligen Benennen/Speichern bleibt erhalten.
Leere Eingaben und Abbruch **SHALL** den bisherigen Zustand unveraendert lassen.

#### Szenario: Beide UI-Wege
- GIVEN eine offene benannte Session
- WHEN der Nutzer sie in Sidebar oder Tabheader umbenennt
- THEN verwenden beide Ansichten denselben neuen Namen
- AND ein spaeterer Claude-Ordnerwechsel verwendet nicht den alten Namen.

#### Szenario: Noch keine Backend-Session
- GIVEN ein Chat ohne Backend-Session-ID
- WHEN der Nutzer den Chat erstmals benennt
- THEN bleibt er wiederherstellbar und dem richtigen Provider zugeordnet
- AND es wird kein providerfremder Copilot-Workspace angelegt.

### REQ-2: Metadaten unabhaengig vom Namen

Die Anwendung **SHALL** Provider, CWD, Modell, modellbezogenes Reasoning und
Freigabemodus auch fuer unbenannte Sessions erhalten. Der Name ist optional;
fehlende oder unbekannte Werte sind nicht gleich expliziten Leer-/False-Werten.
Sessionidentitaet **SHALL** Provider und Backend-Session-ID beruecksichtigen.

#### Szenario: Unbenannter Chat nach Neustart
- GIVEN ein unbenannter Chat mit nichtglobalem CWD, eigenem Modell und Freigabe
- WHEN ein Snapshot gespeichert und ueber den produktiven Restoreweg geladen wird
- THEN sind dieselbe Session, Provider, CWD und Konfiguration wieder vorhanden.

#### Szenario: Noch nicht gesendeter Tab
- GIVEN ein Tab ohne Session-ID mit eigenem CWD oder eigener Konfiguration
- WHEN die offenen Tabs wiederhergestellt werden
- THEN bleiben diese Einstellungen erhalten, ohne eine Backendanfrage auszuloesen.

### REQ-3: Gemeinsames Restore und sichere Migration

Appstart und Sidebar **SHALL** denselben Hydrationspfad verwenden. Dieser
stellt auch Sessionname und die erforderliche Usage-Baseline wieder her.
Die Migration **SHALL** versioniert, wiederholbar und ohne Loeschen der
Altmetadaten erfolgen. Bestehende Namen und native Verlaeufe bleiben erhalten.
Widerspruechliche Providerzuordnungen **SHALL** sichtbar fehlschlagen statt
einen Provider anhand eines mehrdeutigen Modellnamens zu erraten.

#### Szenario: Legacy-CWD fehlt
- GIVEN alte Preferences ohne CWD fuer einen vorhandenen Chat
- WHEN Metadaten wiederhergestellt werden
- THEN werden vorhandene native Metadaten ueber den passenden Adapter nachgelesen
- AND ein globales Defaultverzeichnis wird nicht als bestaetigtes Session-CWD ausgegeben.

#### Szenario: SSH und Claude-Ordnerwechsel
- GIVEN eine lokale oder entfernte Claude-Code-Session
- WHEN sie wiederhergestellt oder ihr Ordner gewechselt wird
- THEN bleibt die lokale/entfernte Pfadzuordnung erhalten
- AND ein erforderlicher Sessionneustart erhaelt den aktuellen Namen und die
  Konfiguration, ohne den nativen alten Verlauf zu loeschen.

### REQ-4: Unveraenderlicher Async-Besitzer

Projektloader und Kontextaktionen **SHALL** ihr Ziel vor dem ersten Await
festhalten. Alte Lese- und Mutationsantworten duerfen andere Tabs/Projekte
nicht ueberschreiben; gleiche Ziele mit neuer Anfragegeneration ebenfalls nicht.
Tests **SHALL** vertauschte Antworten und Wechsel A -> B -> A abdecken.

### REQ-5: Bestaetigter fachlicher Erfolg

Speichern, Loeschen und Laden **SHALL** unterscheidbare Erfolgs-/Fehlerergebnisse
liefern. Fehlgeschlagene Aktionen behalten wiederholbare lokale Aenderungen
und melden den Fehler sichtbar. Nicht vorhandene, unlesbare und beschaedigte
Verlaufsdateien **SHALL** unterschieden werden; Lesefehler duerfen keinen
scheinbar erfolgreich leeren Verlauf unter derselben ID erzeugen.

### REQ-6: Ehrliche MCP-Laufzeitdaten

MCP-Konfiguration, Erreichbarkeitsprobe und bestaetigter Sessionstatus **SHALL**
getrennt bleiben. Ein Sessionstatus traegt Provider, Session, Laufzeitgeneration
und Datenquelle. Eine reale Quelle **SHALL** vor Anschluss der Anzeige
nachgewiesen werden. Ohne solche Quelle bleibt die Verfuegbarkeit unbekannt
oder als nicht unterstuetzte Providerfaehigkeit gekennzeichnet.

### REQ-7: Gemeinsame Katalog- und Compact-Semantik

Alle Modellauswahlen einschliesslich Aufgabenplanung **SHALL** IDs, Labels,
Reihenfolge und Aktualisierungen aus derselben Katalogprojektion erhalten,
ohne ungespeicherte Auswahlen unnoetig zu verlieren.
Manuelle und automatische Komprimierung **SHALL** dieselben fachlichen
Ergebnisse completed/skipped/cancelled/failed verwenden. skipped ist kein
erfolgreich durchgefuehrtes Compact.

### REQ-8: Ausgelieferte Implementierung absichern

Regressionstests **SHALL** produktiven Code ausfuehren statt Fachlogik
nachzubauen. Notwendige Provideradapter bleiben getrennt; wirklich identische
Fachregeln werden geteilt. Migrierte Module **SHALL** explizite Schnittstellen
und passende aktive Lintregeln erhalten.
Die CI **SHALL** neben schnellen Unitpruefungen Windows-/UI-Pruefungen erhalten;
Paket-Smokes und echte kostenpflichtige Integrationen sind getrennt zu behandeln.

### REQ-9: Freigabegrenzen und Versionierung

Die Umsetzung **SHALL** ohne Nutzer-Appstart/-stopp, echte Anmeldung oder
Modellinferenz erfolgen. GitHub/main, Brueckenartefakte und zurueckgehaltener
Sicherheitsrollout bleiben unveraendert. Jeder spaeter beauftragte Commit
**SHALL** die Version gegenueber seinem Vorgaenger erhoehen und Package,
Lockfile sowie Changelog konsistent halten.
