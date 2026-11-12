# Zweistufiger Updateübergang

Vom Nutzer am 2026-10-29 ausdrücklich genehmigt; keine erneute Freigaberunde.
Die vollständige Sicherheitsbereinigung bleibt im Arbeitsbaum erhalten.
Separate lokale Quellartefakte führen zuerst den externen Helfer ohne
Dependencywechsel ein und enthalten anschließend die Sicherheitsänderungen.
Keine Veröffentlichung, Produktinstallation, Versionsanhebung oder Produktstarts.

**Belegter Konflikt:** Der veröffentlichte Updater `55aff13` führt immer
`npm install` aus. Unveränderte Manifeste verhindern dies nicht. Deshalb keine
Garantie eines installationsfreien Phase-1-Updates durch dessen Updatebutton.
Ein kontrollierter einmaliger Code-Bootstrap ohne npm ist erforderlich, wenn
eine Installation bei laufender alter App ausgeschlossen werden muss.
