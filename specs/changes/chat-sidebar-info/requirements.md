# Requirements: Chat-Sidebar-Info

## REQ-1: Position und Arbeitsverzeichnis
Die rechte Sidebar **SHALL** oberhalb des Backlogs einen Bereich "Chat-Info" mit dem Arbeitsverzeichnis des aktiven Chats anzeigen. Lange Pfade **SHALL** umbrechen und vollstaendig lesbar bleiben.

- GIVEN mehrere Chats mit unterschiedlichen Arbeitsverzeichnissen, WHEN der aktive Chat wechselt, THEN zeigt der Bereich dessen Pfad, nicht den eines anderen Chats.
- GIVEN noch kein bekanntes Arbeitsverzeichnis, THEN steht dort "Noch nicht bekannt".
- GIVEN kein aktiver Chat, THEN zeigt der Bereich "Kein Chat ausgewaehlt".

## REQ-2: MCP-Verfuegbarkeit
Der Bereich **SHALL** die Anzahl fuer diesen Chat bestaetigt verfuegbarer MCP-Server anzeigen. Globale Konfiguration allein **SHALL NOT** als bestaetigte Verfuegbarkeit gelten. Fehlerhafte, deaktivierte oder nur konfigurierte Server **SHALL NOT** als verfuegbar gezaehlt werden.

- GIVEN bestaetigte Sitzungsdaten mit drei verbundenen und einem fehlgeschlagenen Server, THEN steht dort "3 verfuegbar".
- GIVEN eine bestaetigte leere Serverliste, THEN steht dort "0 verfuegbar".
- GIVEN noch keine bestaetigten Daten oder ein Provider ohne entsprechende Statusmeldung, THEN steht dort "Noch nicht bekannt", nicht faelschlich null.
- GIVEN eine interne MCP-Bruecke, THEN werden ihre verfuegbaren logischen Server ohne Doppelzaehlung dargestellt; die Bruecke wird nicht zusaetzlich gezaehlt.

## REQ-3: Aktualisierung und Isolation
Die Anzeige **SHALL** bei Chatwechsel, bestaetigten CWD-Aenderungen und MCP-Sitzungsereignissen aktualisiert werden. Ereignisse in Hintergrundchats **SHALL NOT** die Anzeige des aktiven Chats ueberschreiben.

## REQ-4: Bestehendes Verhalten
Der Bereich **SHALL** das bestehende Ein-/Ausblenden der rechten Sidebar respektieren. Backlog, Chats und Einstellungen bleiben unveraendert. Die Anzeige **SHALL NOT** Modellprompts oder zusaetzliche Verbindungsproben ausloesen.
