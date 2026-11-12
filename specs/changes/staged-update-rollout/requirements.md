# Anforderungen

- R1: Generator SHALL außerhalb des Arbeitsbaums zwei vollständige Source-Stufen
  erzeugen, ohne Checkout, Index, Branch, Origin oder bestehende Änderungen
  zu verändern. Baseline ist der vollständige Commit `55aff13`.
- R2: Brücke SHALL package.json und package-lock.json bytegleich zur Baseline
  erhalten. Helfer, autonome Builtin-Validierung und Lifecycle/UI werden getrennt
  von Dependency-, Navigations- und IPC-Sicherheitshärtungen übernommen.
- R3: Sicherheitsstufe SHALL den gesamten aktuellen nicht ignorierten
  Quellarbeitsstand enthalten. Versionen bleiben unverändert; 1.28.2/1.29.0
  sind nur Vorschläge für einen gesonderten Releaseauftrag.
- R4: Tests SHALL echte lokale Git-Bare-Origins, den unveränderten alten
  src/updater.js und Fake-npm verwenden. Sie SHALL zeigen, dass der alte
  Updater npm auch in Phase 1 aufruft und direkt zum neuesten Main springen kann.
- R5: Nach simuliertem Neustart SHALL der Brückenhelfer erst nach vollständigem
  Ende eines isolierten Elternprozesses installieren, validieren und genau
  einmal die harmlose Fixture-App starten. Keine echten Nutzerdaten/Produktstarts.
- R6: Dokumentation SHALL die ausschließliche Phase-1-Veröffentlichung, explizite
  Migration aller Nutzer vor Phase 2 und manuelles Bootstrap für Offline-
  Nachzügler verlangen. Kein Versprechen einer nicht überspringbaren Kette.

## Ergänzung 2026-10-29: isolierte Releasevorbereitung

R1–R3 beschreiben weiterhin die unverändert erhaltenen Rohstufen.

- R7: Ein separater Brückenkandidat SHALL aus geprüfter Rohstufe/Baseline
  isoliert vorbereitet werden, ohne Commit/Push oder Änderungen an Sicherheitscode.
  Geplante Version SHALL 1.28.2 sein. Nur package.version, lock.version und
  lock.packages[""].version SHALL gegenüber der Baseline verändert werden;
  sämtliche Dependencydaten und Electron locked 43.2.0 SHALL gleich bleiben.
- R8: Geladener Brücken-Main SHALL `external-helper-v1` als Capability liefern;
  Sidebar SHALL Version plus „Brücke / Helfer v1“ daraus anzeigen. Dateien
  allein SHALL NICHT als erfolgte Migration ausgegeben werden.
- R9: Explizite Dateiliste, anwendbarer Gitpatch, vollständiger SHA-256-Vergleich
  gegen Baseline/Rohbrücke/Sicherheit und Erhalt aller Stagehashes SHALL vorliegen.
  Keine Sicherheitsfixes als Bestandteil des Brückenchangelogs behaupten.
- R10: Dokumentation SHALL UI-Praxistest mit alten Dependencies von späterem
  Helferinstallations-Test trennen. Beide benötigen neue konkrete Zustimmung;
  Testorigins SHALL ausschließlich lokal sein, Standalone ist kein Dry-run.
  Sauber committierter Releasecheckout und Veröffentlichung bleiben weitere
  separate Freigaben; im aktuellen Auftrag SHALL kein Commit erzeugt werden.

## Szenarien

Alt → nur Brücke auf Main: gleicher Manifest-/Lock-Hash, altes geladenes Modul
bleibt alt, npm wird trotzdem aufgerufen. Reguläres Schließen → Code-Bootstrap
ohne npm → Neustart: Helfer ist erstmals im neuen Prozess verfügbar.
Brücke → Sicherheit: Handshake, Warten, ci, ls, Runtimevalidierung, ein Start.
Alt → direkt Sicherheit: echter Fast-Forward überspringt Brücke und installiert
im alten Prozess; Test dokumentiert die Grenze statt sie zu kaschieren.
