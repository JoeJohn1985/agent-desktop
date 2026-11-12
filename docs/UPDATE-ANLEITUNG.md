# Update von Version 1.28.1 auf den aktuellen Stand

Diese Anleitung ist für alle, die noch Version 1.28.1 nutzen. Das Update enthält
mehrere Sicherheitsverbesserungen und neue Funktionen. Es dauert wenige Minuten.

**Bitte nicht den Update-Button in der App benutzen.** Die alte Version kann das
Update nicht sicher abschließen, solange die App läuft.

## Vorher

- Laufende Chats beenden und Wichtiges sichern. Gespeicherte Chats bleiben erhalten.
- Die App ganz schließen, auch das Symbol im Infobereich der Taskleiste.

## Schritte

Öffne eine normale PowerShell und führe nacheinander aus (Pfad anpassen):

```powershell
Set-Location 'C:\Pfad\zum\agent-desktop'
git status --porcelain
```

- **Ausgabe leer:** weiter mit dem nächsten Block.
- **Nur die Zeile `M package-lock.json`:** Das ist harmlos. Mit
  `git checkout -- package-lock.json` zurücksetzen, dann weiter.
- **Andere Dateien:** Bitte hier stoppen und Bescheid geben. Eigene Änderungen
  werden nicht überschrieben.

```powershell
git fetch origin main
git reset --hard origin/main
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\scripts\update.ps1"
```

Das Repository hat eine neue Historie. Deshalb wird der Stand mit `reset --hard`
übernommen statt mit `git pull`. Das ist ungefährlich, weil vorher geprüft wurde,
dass es keine eigenen Änderungen gibt. Das Repository ist privat: Wer bei `git fetch`
nach einer Anmeldung gefragt wird oder einen Fehler sieht, braucht Zugriff
(Einladung als Collaborator) und eine Git-Anmeldung.

Der zweite Befehl installiert die Abhängigkeiten neu und startet die App danach
einmal. Dabei erscheint ein Fenster mit Fortschritt; bitte offen lassen, bis die
App startet.

## Danach

Ab diesem Stand funktionieren Updates wie gewohnt über den Button in der App.

## Wenn etwas schiefgeht

- Das Fenster offen lassen und den Text daraus weitergeben.
- Protokolle liegen unter `%LOCALAPPDATA%\AgentDesktop\updates`.
- Den Befehl `update.ps1` kann man bei geschlossener App jederzeit wiederholen.
