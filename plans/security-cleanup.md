# Sicherheitsbereinigung 2026-10-29

## Freigegebener Umfang

Nutzerauftrag: möglichst umfassende, belegte und kompatible Bereinigung.
Ausgangsarbeitsbaum sauber. Keine Commits, Versionsänderung, produktiven
App-Starts/-Stopps oder Änderungen von Nutzerdaten.

## Anforderungen und Verträge

- Verwundbare direkte Dependencies auf gepatchte Versionen derselben
  Major-Version anheben; transitive Updates innerhalb bestehender Ranges.
  Keine erzwungenen Downgrades; ungelöste Advisories offen dokumentieren.
- Hauptfenster darf keine fremden Dokumente laden. Nur HTTP(S) und mailto
  dürfen an die Betriebssystem-Shell übergeben werden; Fenster bleiben gesperrt.
- Privilegierte IPC-Aufrufe nur vom Hauptframe des aktuellen Hauptfensters
  mit exakt der lokalen App-Dokument-URL annehmen. Alle Registrierungen
  einschließlich modularer MCP-Handler müssen diesen Schutz erhalten.
- Markdown muss auch bei fehlgeschlagenem Dependencyladen HTML maskieren,
  statt Rohtext an innerHTML weiterzugeben (fail closed).
- Sandbox nicht blind aktivieren: Preload benötigt CommonJS-Pakete und lokale
  Module; Architekturumbau bleibt eine getrennte Phase.
- Bestehendes absichtliches Agent-/Toolausführen, lokaler MCP-Gateway und
  benutzerkonfigurierter Git-Upstream bleiben erhalten. Kein behaupteter
  Signatur-/Supply-Chain-Schutz allein durch Lockfile oder npm audit.

## Verifikation

- [x] Manifest/Lockfile aktualisiert; isoliert installiert und geprüft:
  vollständiges Audit 5 LOW (deepmerge/Jest, kein gepatchter Upstream),
  Produktionsaudit 0, npm ls erfolgreich.
- [x] Navigations-/IPC-Schutz und negative Regressionstests.
- [x] Jest: 69 Suites / 2063 Tests erfolgreich. ESLint: 0 Fehler,
  20 bestehende Warnungen. 10 isolierte Edge-Prüfungen erfolgreich.
- [x] Bericht, Restbefunde und drei Vault-Notizen aktualisiert.

## Blocker und bewusste Grenzen

Die Installation im eigentlichen Checkout scheiterte an Electron-EBUSY.
Keine Prozesse beendet; dort sind weiterhin Electron 43.2.0 und DOMPurify
3.4.12 installiert. Verifikation mit separater Quellkopie und
`npm ci --ignore-scripts`; keine Lifecycle-/Binary-/Startprüfung.
Nach bewusstem regulärem Beenden durch den Nutzer: im Checkout npm ci
ausführen, npm ls prüfen und Appstart validieren. Nicht als bereits
aktualisierte laufende Runtime kommunizieren.

Getestet mit Node 24.14.1; kein separater Node-22-Lauf. Sandbox-Bundling und
Release-Signaturmodell bleiben nächste Phase. Kein Commit/Push/Versionsbump.
