# Design: Chat-Sidebar-Info

## Ansatz
Eine kompakte, rein lesende Sektion vor `todosSection` in `renderer/index.html`. Darstellung mit vorhandenen Sidebar-Stilen und Themevariablen; Pfade mit sicherer Textausgabe und Zeilenumbruch.

## Daten und Architektur
- CWD aus dem ausgewaehlten Tab; bestaetigte Backendkorrekturen ueber den bestehenden Lifecycle uebernehmen.
- MCP-Anzeige aus chatbezogenen, bestaetigten Sitzungsdaten ableiten. Die globale Liste `mcpServers` ist kein verlaesslicher Verfuegbarkeitsnachweis: sie enthaelt auch konfigurierte Eintraege.
- Vorhandene Ereignisse `session.mcp_servers_loaded` und `session.mcp_server_status_changed` fuer diesen Chat verwenden.
- Bestaetigten MCP-Zustand getrennt von konfigurierten Listen halten, da `loadProjectMcpServers()` aktuell `tab.context.mcpServers` ueberschreiben kann.
- App-eigene Brueckenidentitaeten mit vorhandenen Managerdaten auf logische Server abbilden. Unbestaetigte Erreichbarkeit nicht als aktive Verbindung ausgeben.
- Die Zuordnung verwendet ausschliesslich technische Brueckennamen und stabile App-IDs; ein unabhaengiger nativer Server mit gleichem Anzeigenamen bleibt separat.
- Aktualisierung zentral aus Tabwechsel, CWD-Lifecycle und MCP-Ereignissen anstossen.
- ACP meldet beim Sessionaufbau und Prozessende `session.mcp_servers_reset`, damit alte Verbindungsnachweise nicht in neue Laufzeiten uebernommen werden. Beim Laden wird Chat-Replay weiterhin unterdrueckt, MCP-Metadaten werden weitergegeben.
- Neue und geladene ACP-/API-Sitzungen melden ihr wirksames CWD mit dem vorhandenen `result`-Ereignis.

## Schnittstellen
Eine gemeinsame Rendererfunktion fuer die aktive Chat-Info; keine neue oeffentliche IPC-Schnittstelle vorgesehen. Falls bestehende Providerereignisse die benoetigte Information nicht liefern, bleibt die Anzeige explizit unbekannt.

## Alternativen
Die globale Zahl konfigurierter Server waere einfacher, beantwortet aber nicht die Frage nach dem konkreten Chat und wird deshalb nicht verwendet.

## Risiken
Asynchrone Ereignisse koennen nach einem Tabwechsel eintreffen. Ausschliesslich tabbezogene Daten aktualisieren und die sichtbare Anzeige aus dem aktiven Tab ableiten. Provider ohne Live-Status und Chats vor Sitzungsinitialisierung explizit als unbekannt behandeln.
