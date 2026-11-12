# Sicherer zweistufiger Übergang (lokale Kandidaten, nicht veröffentlicht)

> **Überholt (2026-11-12):** Entscheidung des Nutzers: Alle Sicherheitsfixes
> werden in einem Schritt veröffentlicht, ohne Brücke 1.28.2. Kollegen mit
> 1.28.1 aktualisieren einmalig nach [UPDATE-ANLEITUNG.md](UPDATE-ANLEITUNG.md).
> Dieses Dokument bleibt nur als Hintergrund (Verhalten des ausgelieferten
> Updaters `55aff13`) erhalten; Brücke und Rollout-Stufen werden nicht mehr
> erzeugt oder veröffentlicht.

## Aktualisierung: releasefähige Brücke 1.28.2 vorbereitet

Die folgende Beschreibung der **Rohstufen** bleibt gültig. Zusätzlich wurde
nach Nutzerfreigabe „Brückenupdate vorbereiten; Sicherheitsupdate zurückhalten“
eine eigene isolierte Releasequelle mit bewusst angehobener Rootversion
**1.28.2** vorbereitet: `..\bridge-release-1.28.2-2026-10-29\source`.
Electron bleibt im Lockfile exakt 43.2.0, sämtliche Dependencyeinträge bleiben
unverändert. Neue Sidebar-Kennung: `v1.28.2 · Brücke / Helfer v1`.
Verbindlicher Releasescope, Herkunft/Hashinventar, Patch, Freigabegrenzen und
zweigeteilte lokale Praxistest-Anleitung: [BRIDGE-RELEASE-1.28.2.md](BRIDGE-RELEASE-1.28.2.md).
Die alten Rohstufen einschließlich Sicherheitsstufe und VERIFICATION.json
bleiben unverändert; **keine** Veröffentlichung, Commits oder Appstarts erfolgt.
Die Aussage „keine Versionsanhebung“ unten gilt nur für den Rohstufengenerator,
nicht für den jetzt vorbereiteten separaten Brückenkandidaten.

## Wichtiger Befund zum ausgelieferten Stand

Baseline: `55aff13ca514def9bdee07be25e174da123771b7`, Version 1.28.1.
Dieser **tatsächliche** `src/updater.js` ruft nach jedem erfolgreichen
`git pull --ff-only origin main` **immer npm install** auf, danach npm ls.
Das frühere Verhalten „nur bei Manifeständerung“ gilt für diese Baseline nicht.
Unveränderte package.json/package-lock.json garantieren daher **kein**
installationsfreies Update über den alten Button. Auch ohne Versionswechsel
kann npm einen bestehenden Dependencybaum anfassen. Dafür gibt es keine
EBUSY-Freiheitsgarantie bei laufender App.

Der alte Prozess behält sein bereits geladenes Modul auch nach dem Pull.
Dateien auf der Platte installieren den Helfer nicht rückwirkend in diesen
Prozess. Ein Neustart ist eine echte Migrationsvoraussetzung.

## Getrennte lokale Quellstufen erzeugen

Im unveränderten Quellcheckout mit System-Node (keine Installation nötig):

```powershell
node .\scripts\create-release-stages.js ..\release-stages-2026-10-29
```

Ziel muss neu sein und außerhalb des Git-Arbeitsbaums liegen. Es enthält:

- `phase-1-bridge`: Baseline-Quellen plus Helfer, autonome Node-Builtin-
  Validierung, Update-UI und Shutdown-/MCP-Cleanup. Beide Manifeste sind
  **bytegleich** zur veröffentlichten Baseline, einschließlich Electron.
  Keine neuen Dependencyanforderungen und noch keine IPC-/Navigation-
  oder Dependency-Sicherheitshärtung. Kein bereits gehärtetes Release!
- `phase-2-security`: vollständiger aktueller nicht ignorierter Quellstand,
  einschließlich Electron 43.8.4 / DOMPurify 3.4.17 und IPC-/Navigationshärtung.
- `legacy-updater.js`: unveränderte ausgelieferte Baseline für Regressionstests.
- `release-stages.json`: Dateihashes, Baseline, Quellstatus und Manifestnachweis.

Kein Checkout/Reset/Stash, keine Branch-/Originänderung, keine Commits/Pushes,
kein node_modules-Kopieren und keine Versionsänderung. Vorgeschlagene spätere
Releasenamen: **1.28.2 Brücke**, **1.29.0 Sicherheit**. Da selbst ein Versionsbump
package.json ändert, bleibt die Brücke hier absichtlich bei 1.28.1. Die
Releasebenennung ist noch keine Freigabe zur Manifeständerung.

Snapshots sind Sourcekandidaten, keine Installer. Ein unveröffentlichter,
uncommitteter Snapshot ist absichtlich kein updatefähiger Produktcheckout:
der Helfer verlangt einen sauberen Git-Arbeitsbaum. Vor Veröffentlichung
Dateihashes und vollständigen Diff prüfen; niemals die Sicherheitsstufe durch
Zurücksetzen des ursprünglichen Arbeitsbaums gewinnen.

## Verbindlicher Veröffentlichungs- und Migrationsplan

1. **Nur Phase 1** auf main veröffentlichen (separater Nutzerauftrag).
   Phase 2 darf dort noch nicht erreichbar sein. Zwei Changelogs, Tags oder
   aufeinanderfolgende Commits allein helfen nicht: alt zieht stets main HEAD.
2. Alle Nutzer aktiv erfassen und migrieren. Bei Anforderung **kein npm im
   alten Prozess** den alten Updatebutton nicht verwenden. Nutzer schließt
   die App samt Hintergrundaufgaben regulär. Danach in einem sauberen
   veröffentlichten Checkout ausschließlich:

   ```powershell
   git status --porcelain
   # Nur bei leerer Ausgabe fortfahren; lokale Arbeit NICHT zurücksetzen/stashen.
   git pull --ff-only origin main
   # In dieser Phase muss main nachweislich ausschließlich auf der Brücke stehen.
   # Kein npm install/ci; Manifest- und Lockfilehash mit Releaseinventar vergleichen.
   npm start
   ```

   `npm start` ist hier nur der vorhandene Startbefehl, keine Installation.
   Das setzt die bisher funktionierende Baselineinstallation voraus.
   Bei kaputtem Paketbaum: App geschlossen lassen, gezielte Standalone-Reparatur
   gemäß User-Guide; nicht diesen Code-Bootstrap als Paket-Reparatur ausgeben.
3. Neustart jedes Nutzers bestätigen; geladener Updater muss aus der Brücke
   stammen. Kein bloßer Download-/Commitnachweis. Ein produktiver lokaler
   Versuch erfordert das bewusste Schließen durch den Nutzer.
4. **Erst nach Migration ALLER Nutzer Phase 2 veröffentlichen**. Ab der
   neugestarteten Brücke läuft Update/Reparatur normal über die App:
   Bestätigung → Helfer bereit/freigegeben → regulärer Quit → vollständiges
   Prozessende → ff-only → npm ci → npm ls/Dateiprüfung → genau ein Startversuch.
   Keine manuelle Helferbedienung im Normalbetrieb.
5. Ist vollständige Migration organisatorisch nicht belegbar, gibt es keine
   automatische sichere Nachzüglergarantie. Offline-Nutzer können nach
   Veröffentlichung Phase 2 direkt im alten Prozess installieren.
   Vor Rückkehr müssen sie über einen anderen Kanal angewiesen werden:
   **alten Button nicht nutzen**, regulär schließen, geprüfte Phase-1-Quellen
   aus dem veröffentlichten, explizit festgehaltenen Brückencommit per
   fast-forward beziehen (`git fetch origin <Brückencommit>`, dann
   `git merge --ff-only FETCH_HEAD`), Hashes prüfen, ohne npm neu starten,
   anschließend normaler Helferupdate auf Phase 2.
   Kein Reset, kein unkontrolliertes Pull auf main in diesem Nachzüglerfall.
   Bei divergiertem/verschmutztem Checkout abbrechen und lokale Arbeit sichern.

Der einmalige Code-Bootstrap ist eine ausdrücklich dokumentierte Grenze des
alten Updaters, **keine manuelle Helferpflicht für normale künftige Updates**.
Ein bereits geladener alter Updater lässt sich nicht durch neue Dateien steuern.
Eine höhere Garantie erfordert einen gesonderten Distributions-/Bootstrapkanal.

## Isolierte lokale Tests

Keine Tests gegen den Produktcheckout oder dessen echtes Origin richten.
Vorhandenen Testrunner verwenden; keine Installation im laufenden
Nutzercheckout. Nach Artefakterzeugung kann eine Source-Stufe mit einer
Lese-Junction zum vorhandenen node_modules geprüft werden (keine Paketkopie,
keine npm-Installation). Beispiel aus dem ursprünglichen Quellcheckout:

```powershell
$source = (Get-Location).Path
$artifacts = (Resolve-Path ..\release-stages-2026-10-29).Path
$stage = Join-Path $artifacts 'phase-2-security' # danach separat phase-1-bridge
$profile = Join-Path $artifacts 'test-profile-security'
$fixtures = Join-Path (Split-Path $source -Parent) 'rollout-fixtures'
New-Item -ItemType Directory -Force $profile, $fixtures | Out-Null
$env:USERPROFILE = $profile; $env:HOME = $profile
$env:APPDATA = Join-Path $profile 'roaming'
$env:LOCALAPPDATA = Join-Path $profile 'local'
$env:STAGED_SOURCE_ROOT = $source; $env:UPDATE_FIXTURE_ROOT = $fixtures
# Nur diese Shell/ihre Fixture-Git-Prozesse; keine globale Git-Konfiguration:
$env:GIT_CONFIG_COUNT = '1'; $env:GIT_CONFIG_KEY_0 = 'core.autocrlf'
$env:GIT_CONFIG_VALUE_0 = 'false'
New-Item -ItemType Junction -Path "$stage\node_modules" -Target "$source\node_modules"
try {
  Set-Location $stage
  node "$source\node_modules\jest\bin\jest.js" --runInBand `
    --rootDir $stage --config "$stage\jest.config.js" --runTestsByPath `
    __tests__\updater.test.js __tests__\update-helper.test.js `
    __tests__\self-update-recovery.test.js __tests__\app-mcp.test.js `
    __tests__\claude-runtime.test.js
  # Zusätzlich nur in phase-2-security:
  # node "$source\node_modules\jest\bin\jest.js" --runInBand `
  #   --rootDir $stage --runTestsByPath __tests__\staged-update-rollout.test.js `
  #   __tests__\electron-security.test.js
} finally {
  Set-Location $source
  Remove-Item -LiteralPath "$stage\node_modules" -Force # nur Junction, KEIN -Recurse
}
```

Die Umgebungsvariablen gelten nur in dieser Test-Shell; diese danach schließen.
Der Generator benötigt für seine Baseline und Diffgrenzen den ursprünglichen
Checkout mit HEAD 55aff13; die Fixtureprüfung benutzt diesen ausschließlich lesend.
Die Tests erzeugen eigene lokale Bare-Remotes und Fixturecommits, benutzen echtes
Git/Windows-PowerShell, Fake-npm und Node als harmlose App. Kein Registryzugriff,
keine echte Electroninstallation und keine echten Sessiondaten.

`staged-update-rollout.test.js`, der Generator `scripts\create-release-stages.js`,
`jest.rollout.config.js` und `npm run test:rollout` wurden am 2026-11-12 entfernt
(siehe Hinweis oben). Sie sind in der Git-Historie (ab Commit `c2ec7d3`) abrufbar.

Jede Source-Stufe kann mit einem vorhandenen Testrunner separat geprüft werden
(Jest `--rootDir <Stufenpfad>`; eigener synthetischer USERPROFILE/APPDATA/
LOCALAPPDATA/HOME). `node --check main.js`, `node --check preload.js` sowie
ESLint (`node "$source\node_modules\eslint\bin\eslint.js" --config
"$source\eslint.config.mjs" main.js preload.js src renderer __tests__`,
in Phase 2 zusätzlich `scripts`) prüfen unabhängig beide Stufen.
Die MCP-Regression startet auch Electron ausschließlich im **Node-Modus** als
isolierten stdio-Testclient, niemals die Produkt-App oder deren Fenster.
Ein echter Build mit electron-builder
oder Electronstart setzt eine bewusst freigegebene isolierte Installation
voraus und ist **nicht** durch Fake-npm bewiesen. Bestehende Hersteller-
Dependencies sind im Sourceartefakt nicht enthalten. Die vorhandenen Pakete
als Testrunner zu lesen beweist insbesondere nicht, dass die neuen Lockfile-
Versionen im Nutzercheckout schon installiert oder lauffähig sind.

Beweise der Fixture: unveränderte Baseline-Manifeste, npm-Aufruf trotz dieser
Hashes, alter geladener Code bis zum Neustart, Brückenprozess mit neuem Helfer,
keine Installation vor dessen Ende, Validierung und ein Fixturestart; zusätzlich
echtes Überspringen der Brücke bei sofortigem Sicherheits-HEAD.
Nicht bewiesen: echte npm-/Electron-Installation, Electron-UI-/Lifecycle-
Gesundheit oder Migration fremder/offline Nutzer. Dafür folgt ein gesonderter
Produktivtest-/Veröffentlichungsauftrag.
