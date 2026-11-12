# Brücke 1.28.2 — vorbereitet, nicht veröffentlicht

> **Überholt (2026-11-12):** Die Brücke wird nicht veröffentlicht. Alle
> Änderungen kommen in einem Schritt, siehe [UPDATE-ANLEITUNG.md](UPDATE-ANLEITUNG.md).

Freigabe 2026-10-29: **Brückenupdate vorbereiten; Sicherheitsupdate zurückhalten**.
Kein Commit, Push, Tag, Appstart/-stopp oder produktiver Updateversuch ist damit
freigegeben. Die laufende App hat weiterhin ihren zuvor geladenen Code.

## Releasequelle und Scope

Isolierte Quelle:
`<Pfad zur isolierten Quelle>\bridge-release-1.28.2-2026-10-29\source`.
Daneben liegen `bridge-1.28.2.patch`, `FILES.txt`, `RELEASE-INVENTORY.json`,
`PRESERVED-STAGES.json` und die Testnachweise unter `evidence`.

Baseline: `55aff13ca514def9bdee07be25e174da123771b7` / 1.28.1.
Remote-main wurde am 2026-10-29 ausschließlich lesend mit `git ls-remote`
ebenfalls auf diesen Commit geprüft; vor Veröffentlichung erneut prüfen.
Origin bleibt `https://github.com/JoeJohn1985/agent-desktop.git`.

**Geplante Brückenversion: 1.28.2.** Nur die Version in package.json sowie
die beiden Root-Versionen in package-lock.json werden textuell angehoben.
Kein npm version, kein prepare-Hook, keine Lock-Neuauflösung. Alle Dependency-
Deklarationen, Integritäten, URLs und Lockeinträge bleiben identisch zur
Baseline; insbesondere Electron exakt **43.2.0 im Lockfile** (Deklaration
weiterhin `^43.2.0`). Die alte Phase-1-Rohstufe bleibt unverändert bei 1.28.1.
Der Altupdater installiert trotzdem immer; Versionsbump ist keine zusätzliche
oder vermeidbare Ursache einer angeblich sonst ausbleibenden Installation.

Enthalten: externer Helfer, Shutdown-/MCP-/Timer-Cleanup, autonome Validierung,
Recovery-UI, Standalone-Reparatur und zugehörige Tests/Dokumentation.
Sidebar meldet nach Neustart **v1.28.2 · Brücke / Helfer v1**; der geladene
Mainprozess liefert `updateCapability: external-helper-v1`. Kollegen melden
diese vollständige Anzeige plus ihren regulären Neustart, nicht bloß Dateien
auf der Platte. Das ist eine organisatorische Bestätigung, keine Telemetrie.

Nicht enthalten: Electron 43.8.4, DOMPurify 3.4.17, IPC-/Navigationshärtung oder
ein allgemeines Sicherheitsversprechen. Der Changelog dieser Brücke behauptet
diese Fixes ausdrücklich nicht. Die Sicherheitsquellen bleiben vollständig
im ursprünglichen Arbeitsbaum und unverändert unter
`release-stages-2026-10-29\phase-2-security`.

Die Quelle ist frei von fremden Arbeitsänderungen und node_modules, aber
absichtlich **kein bereits sauber committeter Produktcheckout**: HEAD ist die
Baseline, der isolierte Index enthält ausschließlich die explizite Release-
Dateiliste. Ohne Commit muss der Helfer ein Self-Update als dirty ablehnen.
Das lässt sich nicht ohne den erst später freizugebenden Commit aufheben.

## Vergleich und Integrität

`RELEASE-INVENTORY.json` enthält sämtliche Quellhashes, vollständige Vergleiche
gegen Baseline, unveränderte Brückenrohstufe und Sicherheitsstufe, die drei
Manifesthashes, Patchhash und den Git-Indexbaum. `PRESERVED-STAGES.json` hält
die 522 erneut geprüften ursprünglichen Stage-Dateihashes fest. Die Rohstufen
und ihr `VERIFICATION.json` wurden nicht überschrieben.

`prepare.js` ist ein einmaliger Offline-Generator und verweigert ein vorhandenes
source-Verzeichnis. `finalize.js` prüft Scope/Manifeste/Stagehashes erneut und
indexiert nur einzeln benannte geänderte Dateien in der isolierten Quelle.
Keiner führt Installationen, Commits, Pushes oder Appstarts aus.
Der Patch ist ein Git-Binärdiff gegen die Baseline, kein Diff aus dem gesamten
verschmutzten Entwicklungscheckout.

## Bereits erlaubte automatische Prüfung

Vorhandenen Jest-Runner nur lesend benutzen. Profil und Fixturepfade liegen
außerhalb des Produktcheckouts im Releaseverzeichnis. PowerShell-Helferfixtures
nutzen eigene lokale Bare-Origins, Fake-npm und harmlose Node-Prozesse; keine
Produkt-App, echte Registryinstallation oder produktiven Zugangsdaten.
Syntax, PowerShell-Parse, Lockinvarianz, Capability und Scope separat prüfen.
`evidence` dokumentiert die tatsächlich ausgeführten Befehle und Ergebnisse.
Bestehende Pakete als Testwerkzeug beweisen **keinen** UI-/Installationslauf
unter den alten Electrondependencies. Die Architekturtests ersetzen diesen
noch freizugebenden Praxistest nicht.

## Lokaler Praxistest — Anleitung, JETZT NICHT ausführen

### A. Brücken-UI mit den alten Dependencies

1. Konkrete Freigabe für eine **separate** Installation und einen isolierten
   Electron-Teststart einholen; die eigene laufende App nicht schließen.
   Für einen späteren Test am Produktcheckout ist zusätzlich das bewusste
   reguläre Schließen durch den Nutzer erforderlich.
2. Separates Windows-Testkonto oder VM ohne produktive Credentials verwenden.
   Nicht nur ein `--user-data-dir` setzen: Homeverzeichnisse, Provider-Umgebung,
   CLI-Logins und globale MCP-Konfiguration dürfen nicht vom Produktprofil
   übernommen werden. Keine Modellanfrage, kein Login, kein MCP-Serverimport.
3. Ausschließlich die hier inventarisierte Brückenquelle in einen separaten
   Testcheckout übernehmen, nicht den gesamten aktuellen Entwicklungs-main.
   Keine node_modules-Junction für den UI-Test. Nach separater Freigabe dort
   `npm ci --include=dev --include=optional --no-audit --no-fund` ausführen.
   System-Node >=22.12, npm, Git und Windows PowerShell müssen vorhanden sein.
   Installation vor Appstart beenden; niemals im EBUSY-Produktcheckout.
4. Vor Start Manifesthashes prüfen und
   `node -p "require('./node_modules/electron/package.json').version"`
   muss **43.2.0** ergeben. `npm ls --all --include=dev --omit=optional` muss
   erfolgreich sein. Keine „Reparatur“ durch npm install mit neuer Auflösung.
5. Im Testkonto ausschließlich diesen Checkout mit `npm start` öffnen;
   leeres Profil und Sidebar **v1.28.2 · Brücke / Helfer v1** dokumentieren.
   Kein Update-/Reparaturbutton und kein Standalone-Helfer gegen echtes Origin.
   Danach nur diese Testinstanz regulär schließen.

### B. Helferinstallation der Sicherheitsstufe — eigener späterer Auftrag

Dieser Schritt ist **nicht** A und nicht bereits freigegeben. Er braucht einen
sauberen lokalen Fixture-Releasecommit sowie explizite Zustimmung zu
Helferinstallation, regulärem Test-App-Quit und Relaunch. Jetzt keine solchen
Commits erzeugen. Eigene VM/Testprofile und eigener dependencygefüllter
Testcheckout; kein Shared-node_modules und niemals Originalcheckout.

Fixture-origin muss ein ausschließlich lokales Bare-Repository sein.
Vor jedem Update `git remote -v` und `git config --get-regexp
"^remote\..*\.(url|pushurl)$"` prüfen: **alle** URLs müssen auf explizit
benannte lokale Fixturepfade zeigen; keine geerbte pushurl, keine URL-Rewrites,
kein github.com und kein produktives Origin. Lokales Fixture-main zuerst nur
auf Brücke, dann bewusst auf den geprüften Sicherheitsfixturecommit setzen.
Keine Änderungen an echtem Remote-main; `-LocalTest` existiert im Helfer nicht.
Ein erfundener Testschalter verhindert keine echten Pulls.

Der tatsächliche Worker zieht immer `git pull --ff-only origin main`, führt
dann `npm ci`, `npm ls` und Runtimeprüfungen aus und startet genau einmal direkt
Electron. Standalone `scripts\update.ps1 -Repo <Fixturecheckout>` verwendet
denselben Worker und startet ebenfalls; **kein Dry-run**. Daher niemals als
harmlosen „Parse-Test“ aufrufen. Vorhandene automatische Fixtures prüfen
ff-only, Startup, Fehlerpfade und Warten stattdessen mit Fake-npm/Node.

Erfolg: keine Installation vor vollständigem Ende der Test-App und ihrer
beobachteten Kinder, Validierung erfolgreich, genau ein Startversuch,
Sicherheitsversionen im separaten Testcheckout bestätigt. Bei Fehler bleibt
die Test-App geschlossen; Logs sichern, keine Wiederholung im Produktcheckout.

## Spätere Veröffentlichung — nur nach neuer Freigabe

1. Sicherheitsstufe weiterhin zurückhalten. Lokalen Praxistest A freigeben
   und protokollieren; Ergebnis, Testgrenzen und Migrationskommunikation prüfen.
2. Frischen Releasecheckout von **dem genannten ursprünglichen Origin**
   erstellen, nicht aus allen Änderungen im Entwicklungscheckout.
   Remote-main und HEAD müssen noch die vollständige Baseline sein; andernfalls
   abbrechen und Brückenpatch neu auf Scope/Kompatibilität prüfen.
3. Patchhash mit Inventar vergleichen. Im frischen sauberen Releasecheckout:
   `git -c core.whitespace=cr-at-eol apply --check <absoluter-Pfad-zum-bridge-1.28.2.patch>`,
   danach `git -c core.whitespace=cr-at-eol apply --index <derselbe-Patch>`.
   Die Option akzeptiert erhaltene Windows-CRLF, ohne Dateien zu verändern.
   `git diff --cached --name-only`
   muss exakt `FILES.txt` entsprechen; Diff und Manifestinvarianz erneut prüfen.
   Keine `git add -A`/`git add .` im ursprünglichen Entwicklungscheckout.
4. Tests wiederholen. Erst mit separatem Commit-/Pushauftrag den expliziten
   isolierten Index committen (Co-authored-by-Trailer), Review durchführen und
   ausschließlich diesen Brückencommit auf main veröffentlichen. Keine
   Sicherheitsstufe daneben automatisch committen, taggen, pushen oder mergen.
   Brückencommit/SHA und Inventar für Offline-Bootstrap festhalten.
5. Alle Nutzer über **reguläres Schließen → gepinnter Code-Bootstrap ohne npm
   → Neustart → vollständige Bridge-Anzeige melden** migrieren. Altbutton
   vermeiden, wenn garantiert keine Installation im Altprozess gewünscht ist.
   Paketbäume mit Defekten benötigen separat freigegebene Standalone-Reparatur.
6. Erst nach dokumentierter Migration **aller** Nutzer neues Sicherheitsrelease
   gesondert freigeben. Versionsnummer dafür erst dann endgültig entscheiden;
   1.29.0 bleibt Vorschlag. Nachzügler dürfen nicht einfach Altbutton/main
   benutzen: zuerst gepinnter Brückenbootstrap gemäß UPDATE-ROLLOUT.

Zwei Releaseversionen oder Tags erzwingen die Reihenfolge nicht. Ein bereits
laufender Altprozess wird durch neue Dateien nicht migriert; kein Nachweis,
dass die Brücke hier oder bei anderen Nutzern schon aktiv ist.
