# Chat-Informationen in der rechten Sidebar

## Problem
Arbeitsverzeichnis und MCP-Verfuegbarkeit des ausgewaehlten Chats sind nicht direkt oberhalb des Backlogs sichtbar.

## Ziel
Ein kompakter Infobereich zeigt das Arbeitsverzeichnis (CWD) und die Anzahl der dem Chat verfuegbaren MCP-Server.

## Scope
- In Scope: Anzeige fuer den aktiven Chat, Aktualisierung bei Chatwechsel und neuen Sitzungsdaten, ehrliche Lade-/Unbekanntzustaende.
- Out of Scope: Aendern des Arbeitsverzeichnisses, MCP-Verwaltung, neue Verbindungsproben oder Modellanfragen.

## Betroffene Bereiche
Rechte Sidebar, Tab-Lifecycle, Sitzungsereignisse und bestehende MCP-Datenquellen.

## Status
Am 2026-11-03 bestaetigt und lokal umgesetzt. 297 gezielte Tests und vier isolierte Browserpruefungen erfolgreich; Lint ohne Fehler. Keine laufende Nutzer-App neu geladen und kein Release erstellt.
