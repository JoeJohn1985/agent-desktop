# Design: Architektur- und Redundanzbereinigung

## Ansatz

Schrittweise gemeinsame Fachpfade statt gleichzeitiger Renderer-Neuentwicklung.
Zuerst die beiden Sessionpakete als zusammenhaengenden vertikalen Schnitt
umsetzen; danach die weiteren Pakete aus proposal.md. Die jeweils betroffenen
Tests und Dokumentationsstellen werden im selben Paket angepasst.

## Architektur

- Persistente Sessionmetadaten besitzen eine gemeinsame produktiv geladene
  Implementierung. UI-Handler bleiben fuer Eingabefelder und Darstellung
  zustaendig, nicht fuer eigene Speicher-/Restoreablaufe.
- Tabs referenzieren Sessions und besitzen weiterhin Entwurf, Stream und
  Ladezustand. Ein noch ungesendeter Tab darf eigene Konfiguration speichern,
  ohne vorzeitig eine Provider-Session anzulegen.
- Provideradapter lesen native Metadaten und steuern Backendanlage/-resume.
  Sie vereinheitlichen nicht die nativen Verlaufsformate.
- Projektlisten besitzen einen stabilen Projektschluessel samt Anfragegeneration;
  Sessionstatus ist dagegen session- und laufzeitbezogen.
- Kein allumfassender globaler Store, kein neues Framework oder Package.

## Schnittstellen fuer das erste Paket

Die folgenden Namen beschreiben den vorgesehenen fachlichen Vertrag;
bestehende kompatible Helfer werden integriert statt parallel weitergefuehrt.

- SessionRef: providerId und sessionId.
- SessionMeta: SessionRef, optionaler Name, CWD, Modell, Reasoning je Modell,
  Freigabemodus und lastUsed; unbekannt bleibt explizit unbekannt.
- readSessionMeta(ref): liefert normalisierte gemeinsame Metadaten.
- updateSessionMeta(ref, patch): validiert und speichert eine gezielte Aenderung.
- renameSession(ref, name): verwendet updateSessionMeta und aktualisiert alle
  zugehoerigen Ansichten erst entsprechend dem bestaetigten Ergebnis.
- restoreSessionIntoTab(ref, tabSnapshot): gemeinsamer Hydrationspfad fuer
  Sidebar und Appstart, einschliesslich Name, Usage-Baseline und Freigabe.
- Provider-Metadatenabfrage: nimmt eine explizite Provider-/Sessionreferenz,
  bei SSH zusaetzlich die vorhandene Hostzuordnung; liefert nachgewiesene
  Metadaten oder einen unterscheidbaren Fehler/unsupported-Status.

Gemeinsame Fachmodule werden von Renderer und Tests tatsaechlich geladen.
Die vorhandenen ungenutzten Testparallelversionen werden nach Umstellung
ersetzt, nicht als weitere dauerhafte Quelle beibehalten.

## Migration und Prioritaeten

1. Ein versioniertes Sessionmetadatenformat ergaenzt die bisherigen Preferences.
2. Bereits migrierte Eintraege haben Vorrang. Fuer Altbestaende werden die
   vorhandenen namedSessions-, Modell-/Reasoning- und Tabinformationen nach
   Feld zusammengefuehrt. Fehlende Werte duerfen vorhandene nicht ueberschreiben.
3. Explizite Providerreferenzen werden verwendet. Widersprueche werden nicht
   durch Ableiten aus Modellnamen verdeckt. Legacy-Copilot-Faelle werden nur
   ueber den vorhandenen belegbaren Legacyvertrag behandelt.
4. Fehlendes CWD wird aus passenden nativen Metadaten ergaenzt. Ein live vom
   passenden Backend bestaetigtes CWD ist fuer den Laufzeitsnapshot massgeblich;
   ein ausgewaehlter, noch nicht angewendeter Ordner ist nicht dasselbe.
5. Altmetadaten bleiben erhalten; kein ungefragtes Loeschen, Umbenennen oder
   Verschieben von Nutzerdateien. Migration mehrfach und mit Teilfehlern testen.
6. Alle produktiven Leser/Schreiber der betroffenen Metadaten werden umgestellt,
   einschliesslich Kostenbeschriftung, Sessionereignissen und Ordnerwechsel.

## Weitere Pakete

- Async: feste Zielreferenzen, Generationen und zielgebundene UI-Aktualisierung;
  bestehendes Schutzmuster aus loadContextForTab wiederverwenden.
- Ergebnisse: gemeinsamer Result-Vertrag an den jeweils migrierten IPC-Grenzen;
  Fehlerreaktion beim Fachcommand, kein globaler Catch-All.
- MCP: Konfiguration und Sessionruntime explizit trennen. Adaptervertrag erst
  nach realem promptfreiem Nachweis implementieren; fehlende Capability offenlegen.
- Katalog/Compact: alle Consumer benachrichtigen, gleiche Auswahlprojektion;
  fachlichen Compacterfolg einmal im Backend bestimmen.
- Modulgrenzen: Fachregeln gezielt extrahieren, Abhaengigkeiten explizit machen
  und pro migriertem Modul statisch absichern.
- CI/Doku: Windows- und UI-Smokes sowie tatsaechliche Session-/Eventvertraege;
  Updateprozesstests bewusst von normalen Rendererregressionen unterscheiden.

## Alternativen

- Nur den Tabtitel nach Sidebar-Rename setzen: verworfen, weil persistenter
  Name, interne Namensquelle und Restorepfade weiterhin auseinanderlaufen.
- Ein grosser globaler Store oder Frameworkwechsel: verworfen, da dafuer
  keine Notwendigkeit nachgewiesen ist.
- MCP-Konfiguration als Liveanzahl anzeigen: verworfen, da fachlich falsch.

## Risiken

- Migration kann historische Konfigurationsunterschiede offenlegen: Altwerte
  erhalten und Konflikte explizit melden.
- Claude- und SSH-Sessions haben andere Ordner-/Resumegrenzen: Adapterverhalten
  erhalten und gesondert absichern.
- Debounced Preferences bestaetigen bisher Fehler nicht zuverlaessig:
  den fuer Sessioncommands erforderlichen bestaetigten Schreibpfad schon im
  ersten Paket absichern; umfassende IPC-Umstellung folgt in Paket 3.
- Fehlender realer MCP-Statusweg kann Paket 4 begrenzen: keine vermeintliche
  Vollstaendigkeit behaupten, Quelle/Capability als Abnahmebedingung verwenden.

## Umsetzung des ersten Pakets

Sessionreferenzen sind als `provider::id` kodiert. Das versionierte
Preferencefeld heisst sessionMetadata. Der gemeinsame Kern liegt in
src/session-metadata.js; src/named-sessions.js ist nur noch ein kompatibler
CommonJS-Reexport, keine zweite Fachimplementierung.

Die Commands und die gemeinsame Hydration liegen in
renderer/modules/session-state.js. Ein benannter noch ungesendeter Tab hat
eine app-eigene draft-ID und wird erst beim echten Backendresultat auf eine
Provider-Session uebertragen. Das obsolete sessions:create-IPC ist entfernt.

Native CWD-Abfragen sind lesend und promptfrei. Fuer SSH ohne gespeicherte
Metadaten wird unsupported zurueckgegeben; ein Hostwechsel wird abgewiesen.
Das ist kein nachgewiesener Remote-Metadatenleser.
