# Historie und Repo bereinigen (Agent Desktop)

Ziel: Hinweise auf Personen, Firma und fruehere Namen aus Arbeitsstand und
Git-Historie entfernen. Das Repo ist seit 2026-11-12 privat. Die Kollegen
brauchen dafuer Collaborator-Rechte und eine Git-Anmeldung.

## Phasen

- [x] 1. Arbeitsstand bereinigen (normaler Commit, Version 1.30.5)
- [ ] 2. Muster definieren (Regex-Liste, Mailmap fuer Autoren) - Liste liegt
      lokal ausserhalb des Repos, nicht im Repo ablegen
- [ ] 3. Backup (Mirror-Klon), Rewrite auf frischem Mirror (`git filter-repo`)
- [ ] 4. Verifikation ueber alle Refs, Tags, Stashes; Tests im bereinigten Klon
- [ ] 5. Freigabe des Nutzers, dann Force-Push
- [ ] 6. Branch-Schutz auf `main`; Anleitung fuer Kollegen (neu klonen oder
      `git fetch && git reset --hard origin/main`); Updater bleibt bei `--ff-only`

## Hinweise

- Force-Push nur nach ausdruecklicher Freigabe.
- Noreply-Adresse fuer kuenftige Commits setzen.
- Bereits gepushte Historie war oeffentlich (bis 2026-11-12); Kopien Dritter
  lassen sich nicht zurueckholen.
