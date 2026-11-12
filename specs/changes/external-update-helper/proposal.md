# Externer Windows-Updatehelfer

Freigegeben: Nutzerauftrag vom 2026-10-29, vierstufiger externer Updateablauf.

## Problem und Ziel
Electron sperrt seine eigenen Abhängigkeiten. Installation im laufenden Prozess
verursacht EBUSY und kann einen nicht startfähigen Checkout hinterlassen.
Ein unabhängiger, sichtbarer PowerShell-Prozess übernimmt Update und Reparatur
erst nach beendetem App-Prozess samt beobachteten Hintergrundprozessen.

## Umfang
Windows-Source-Checkout, readiness/commit handshake, Prozessidentitäten,
OS-Dateisperre, ff-only, npm ci, gemeinsame Validierung, kontrollierter Relaunch,
Standalone-Recovery und dokumentierte Bootstrap-Grenze.
Keine Paketinstaller, plattformübergreifende Updateplattform, Adminrechte,
Reset/Stash/Rollback oder produktive Live-Tests.
