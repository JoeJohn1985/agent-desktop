# Copilot-verwaltete geplante Aufgaben und Auto-Freigabe je Aufgabe

Status: Entwurf, wartet auf Bestätigung der Umsetzung. Datum: 2026-11-05.

## Problem

1. Copilot kann keine geplanten Aufgaben anlegen. Der Scheduler ist nur über
   die Renderer-IPC (`scheduled:list|save|action`) erreichbar. Die MCP-Brücke
   (`src/mcp/bridge.js`) reicht ausschließlich vom Nutzer konfigurierte
   externe MCP-Server durch; die App stellt Copilot keine eigenen Werkzeuge.
2. Geplante Läufe erzwingen `manualApproval: true` (`main.js`: Scheduler-
   Callback, `runAgentPrompt`, `agent:setApproval`). Jede Freigabeanfrage
   hält den Lauf auf „Aufmerksamkeit nötig“ an; ohne Nutzer wird nichts
   automatisch abgearbeitet. Die Spezifikation `geplante-aufgaben` verlangt
   bisher „keine automatische Erlaubnis allein wegen geplanter Ausführung“.

## Ziel

- Copilot kann geplante Aufgaben über eingebaute App-Werkzeuge auflisten,
  anlegen, ändern, pausieren und löschen.
- Der Nutzer kann je Aufgabe bewusst Auto-Freigabe einschalten, damit sie
  unbeaufsichtigt läuft.

## Bestätigte Entscheidung (2026-11-05)

Der Automodus (Auto-Freigabe) ist je Aufgabe ein Schalter, standardmäßig
aus. Nur der Nutzer kann ihn in der Oberfläche einschalten. Copilot darf alle
Aufgaben anlegen, ändern, pausieren und löschen, auch vom Nutzer angelegte;
jede Änderung über die Schnittstelle schaltet den Automodus wieder aus, sodass
für unbeaufsichtigte Läufe immer eine Nutzerinteraktion nötig ist.
Begründung: Prompt-Injection darf keine unbeaufsichtigte Aufgabe mit vollen
Rechten erzeugen oder verändern können.

## Scope

- ✅ Eingebauter App-MCP-Server „agent-desktop-scheduler“ mit fünf Werkzeugen.
- ✅ Neues Aufgabenfeld `autoApprove` (Standard false) mit UI-Schalter und Warnung.
- ✅ `changedBy: 'user' | 'copilot'` sichtbar in der Aufgabenliste.
- ❌ Kein Auto-Freigabe-Schalter für Copilot, keine globale Auto-Freigabe.
- ❌ Keine anderen Provider als Copilot, kein Windows-Dienst, kein Nachholen
  ohne Bestätigung (Regeln aus `geplante-aufgaben` bleiben).

## Betroffene Bereiche

`src/scheduled-tasks.js`, `src/mcp/manager.js`, `src/mcp/bridge.js`,
neues `src/mcp/scheduler-tools.js`, `main.js`, `preload.js`,
`renderer/index.html`, `renderer/modules/scheduled-tasks.js`, Tests, Docs.
