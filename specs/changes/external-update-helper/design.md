# Design

`src/updater.js` behält Git-Updateprüfung, startet aber bei apply ausschließlich
den externen Helfer. `scripts/update.ps1` kopiert sich und den autonomen
CommonJS-Validator in einen laufbezogenen LocalAppData-Ordner. Ein sichtbarer
Worker hält eine exklusive FileStream-Sperre pro kanonischem Repo-Pfad.
Das OS gibt sie auch bei Absturz frei; eine übriggebliebene Datei blockiert nicht.
Ein kleiner Win32-Adapter startet die eigene Konsole ohne geerbte Handles und
mit Job-Breakaway; verbietet ein restriktiver Launcher dies, bleibt die App
ohne readiness geöffnet. Nur helper-eigene Befehlsbäume laufen in separaten
Jobs (suspendierter Start, Zuweisung, Resume), damit Timeouts keine beliebigen
PID-Kills und keine übrigbleibenden Installerkinder benötigen.

Main prüft System-Node/npm read-only und erstellt eine zufällige Anforderungs-ID.
Der Helfer führt bis zum vollständigen Prozessende weder Git noch npm aus.
Main wartet begrenzt auf readiness mit
passender ID. Erst danach schreibt Main die Freigabe und plant reguläres quit.
Main wartet auch auf `armed` als Bestätigung der Freigabe. Bei Fehler wird die
Freigabe zurückgenommen; der Worker bricht ab oder läuft in ein Timeout.
Der Worker merkt sich Prozessidentitäten und beobachtet Nachfahren inklusive
ACP/MCP/Terminalprozessen vor und während des Wartens. Es gibt keine Kills.
Standalone-Recovery verweigert einen Start bei erkennbar laufender Installation.

Git, Node und npm-CLI werden lokal aufgelöst. npm wird über System-Node und die
lokale npm-cli.js aufgerufen, nicht über cmd.exe/npm start. Feste Argumentlisten
werden mit Windows-argv-Quoting über ProcessStartInfo ausgeführt.
Der gemeinsame Validator hat ausschließlich Node-Builtin-Abhängigkeiten.
Status und Logs bleiben außerhalb Git. Kein automatischer Wiederanlauf nach
Fehler und keine Statusdatei als Ausführungsanweisung.

## Grenzen
Kein Schutz gegen bösartigen Code unter demselben Benutzerkonto, kein
Supply-chain-Signaturmodell. Prozessbeobachtung und Dependencyauflösung sind
kein vollständiger Integritäts-/Funktionstest. Nicht beendete Prozesse führen
zum Abbruch, nicht zu erzwungener Beendigung. Der bisher geladene alte Updater
muss einmal bewusst manuell verlassen werden.
