# Design

`scripts\create-release-stages.js` archiviert die Baseline in eine neue externe
Brücken-Sourcekopie. Eine explizite Allowlist übernimmt Helfer, Updater,
Validierung, Claude-Dateiprüfung, MCP-Cleanup und Update-UI.
Main wird aus der Baseline plus ausschließlich Update-/Lifecycle-Diffhunks
gebildet; ein Builtin-unabhängiger IPC-Lifecycleadapter sperrt neue Arbeit
während des Shutdowns, aber ersetzt noch nicht den Securityadapter.
Nicht erkannte zusätzliche Main-Hunks werden nicht still in die Brücke übernommen.

Die zweite Kopie bildet alle getrackten und nicht ignorierten ungetrackten
Quelldateien ab, ohne .git/node_modules, Nutzerdaten oder Vendorartefakte.
Ein JSON-Inventar hält Baseline, Source-Status und SHA-256 aller Dateien fest.
Ausgabe ist exklusiv neu: kein Überschreiben bestehender Artefakte.

Kein vorgetäuschtes Commit-/Tag-Release. Source-Snapshots sind überprüfbare
lokale Releasekandidaten; ihre Veröffentlichung bleibt ein separater Auftrag.
Beide Stufen lassen sich getrennt prüfen/installieren; eine Produktinstallation
ist hier ausdrücklich nicht Teil der Prüfung. Fake-npm testet den Ablauf,
nicht die Installierbarkeit von Registry-Paketen oder Electron-UI-Gesundheit.

Unvermeidbare Grenze: alter Code lädt origin/main, nicht eine Releasefolge.
Auch zwei echte Commits verhindern Überspringen nicht. Staged Publication mit
belegtem Nutzerneustart oder manueller Code-Bootstrap ist erforderlich.
