# Sicherheitsgrenzen und Dependency-Prüfung

Stand: 2026-10-29. Details und verbleibende Befunde stehen im Bericht
`..\Security Berichte\Security-Audit_agent-desktop_2026-10-29.md`.

## Electron und Markdown

- Privilegierte IPC-Handler akzeptieren nur den Hauptframe des aktuellen
  Hauptfensters mit der exakten lokalen App-Dokument-URL (Fragment erlaubt).
  Neue Handler über die geschützte `ipcMain`-Facade in `main.js` registrieren;
  modulare Registrierungen erhalten diese als Parameter.
- Dokumentnavigation, Redirects, Subframe-Navigation, Webviews und neue Fenster
  werden blockiert. Externe Links dürfen ausschließlich HTTP(S) oder mailto
  verwenden; Betriebssystem-Sonderprotokolle und lokale Dateien nicht.
- Beide Markdownpfade verwenden DOMPurify. Kann ein Renderingpaket nicht
  geladen werden, wird Text HTML-maskiert, nicht als HTML durchgereicht.
- `contextIsolation` bleibt aktiv, `nodeIntegration` aus, die Preload-Sandbox ist
  aktiv (`sandbox: true`). Dafür wird `preload.js` samt marked, highlight.js und
  DOMPurify zu `preload.bundle.js` gebündelt (`npm run build:preload`, esbuild);
  das Bundle ist eingecheckt, ein Test prüft, dass es zur Quelle passt. Nach
  jeder Änderung an `preload.js` oder an diesen Paketen muss es neu erzeugt
  werden. Geprüft in einer isolierten Electron-Instanz (43.2.0): Brücken,
  Markdown mit Highlighting und HTML-Bereinigung sowie IPC funktionieren; kein
  `require`/`process` im Renderer.

## Installation und Updates

Electron ist trotz Einordnung als devDependency die ausgelieferte Runtime.
`npm audit --omit=dev` alleine ist deshalb **keine** Sicherheitsprüfung der App.
Vollständiges Audit, Produktionsaudit, `npm ls --all`, Jest und ESLint prüfen.
Keine erzwungenen `audit fix --force`-Downgrades anwenden.

Das Lockfile enthält die bereinigten Versionen. Eine laufende Electron-App
kann den Austausch ihrer Dateien unter Windows mit `EBUSY` verhindern.
Eine erfolgreiche Lockfile-Prüfung bedeutet dann nicht, dass die laufende
Runtime bereits aktualisiert wurde. Erst nach bewusstem Beenden durch den
Nutzer `npm ci` im Checkout ausführen und erneut prüfen. Keine Dateien einer
laufenden Runtime manuell überschreiben. Lifecycle-Skripte nur bei bewusst
vertrauenswürdiger Installation ausführen; sie sind ausführbarer Paketcode.

Git-basierte Selbstupdates vertrauen weiterhin dem vom Nutzer konfigurierten
`origin/main` und führen dessen Installationsskripte aus. Es gibt damit keinen
zusätzlichen Nachweis signierter Releases oder sicherer Paketinhalte.
Beabsichtigte lokale Agent-/Toolausführung ist keine Sandbox.

**Bewusst akzeptiertes Restrisiko (Entscheidung 2026-11-12):** Signierte
Releases werden nicht umgesetzt. Nur der Maintainer hat Schreibrechte auf das
Repository; GitHub-Konto und Rechner sind 2FA- bzw. geräteseitig gesichert.
Verbleibend ist die Übernahme des Kontos oder des Maintainer-Rechners, die
dann unbemerkt als Update ausgeliefert würde. Pflege: Passkey/Hardware-Key als
2FA, nur nötige Tokens (Developer settings), gelegentlich das
GitHub-Sicherheitsprotokoll prüfen. Neu bewerten, sobald weitere Personen pushen
dürfen.

Branch-Schutz (Force-Push und Löschen von `main` verbieten) ist im aktuellen
Tarif nicht durchsetzbar: GitHub erzwingt Rulesets für private Repositories nur
mit einem Team-Konto. Es gibt deshalb keinen technischen Schutz vor
versehentlichem Force-Push oder Löschen; das ist ein akzeptiertes Restrisiko.

## Verbleibendes Advisory

`deepmerge@4.3.1` im Jest-Testwerkzeugbaum ist von
GHSA-gcqx-w48m-w2h4 betroffen. Die Registry bietet am Prüfdatum keine gepatchte
deepmerge-Version; auch Jest 30.5.2 benötigt sie. npm zählt fünf LOW-Meldungen
einschließlich der Jest-Elternpakete. Kein Override auf eine außerhalb des
Upstream-Vertrags liegende Version und kein Jest-25-Downgrade zum Verstecken
der Meldung. Upstream-Fix beobachten; keine untrusted Jest-Konfigurationen
ausführen. Keine nachgewiesene Remoteausnutzung des App-Chats.
