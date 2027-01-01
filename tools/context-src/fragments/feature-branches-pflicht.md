## Feature Branches (Pflicht)

Bei **jeder Änderung** in einem Git-Repository immer **zuerst einen Feature Branch anlegen** (falls noch nicht
vorhanden), dessen Name mit `feature/` beginnt (z. B. `feature/mein-feature`). Direktes Committen auf `master`/`main`
ist nicht erlaubt. Nach Änderungen den Feature Branch committen/pushen und den User fragen, ob ein PR erstellt
werden soll.

Das gilt nur für Branches, die **der Agent selbst anlegt**. Branches, die **Renovate** (`renovate/…`) oder
**Dependabot** (`dependabot/…`) erzeugen, sind die **Ausnahme**: nicht umbenennen, nicht löschen, nicht direkt
darauf pushen. Sollen Änderungen an einem solchen PR gemacht werden, einen eigenen `feature/…`-Branch anlegen und
einen separaten PR erstellen.

### Kein Push auf `master`/`main` (Pflicht)

Der Agent pusht **niemals** direkt auf `master`/`main` — auch nicht, wenn zuvor allgemein Commits/Pushes freigegeben wurden. Ausnahme ausschließlich: Der User verlangt den Push auf `master`/`main` **explizit** in derselben Anweisung (z. B. „push auf master"). Standard ist immer der Feature Branch + Frage nach einem PR.

### Kein Push ohne vorherige Nachfrage (Pflicht)

Jeder `git push` — auch auf einen Feature Branch — erfolgt **nur nach vorheriger, expliziter Zustimmung** des Users (pro Push, nicht pauschal für die Session). Nach dem Commit den User fragen, ob gepusht werden soll; ohne Antwort kein Push. Force-Push und `git push --no-verify` sind ebenfalls zustimmungspflichtig.

**Vor jedem Push wird der Diff präsentiert**: Patch erzeugen (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) und mit `mcp-gateway_open_file_in_editor` in IntelliJ öffnen (bzw. `git diff` ausgeben). Erst nach Freigabe des Diffs wird gepusht.

### Feature Branch mit GitHub-Issue (Zusatzregel)

Gehört zu einem Feature Branch ein GitHub-Issue, gilt zusätzlich:

- **Namenskonvention:** `feature/<issue-nummer>-<kurzer-text>` — Issue-Nummer direkt nach `feature/`, danach ein
  Dash, danach ein kurzer Text mit **maximal 4 Wörtern** (z. B. `feature/66-github-packages-maven`).
- **Verdrahtung:** Der Branch wird im Issue verlinkt (Feld „Development"/Linked Branches). Am saubersten legt man
  den Branch **direkt über die GitHub-GraphQL-Mutation `createLinkedBranch`** an (`issueId` + `oid` = Base-SHA +
  `name`) — sie erstellt und verlinkt den Branch in einem Schritt. Alternativ `gh issue develop <nummer> --name <branch>`.
  **Nicht** vorher per REST/Git anlegen: `createLinkedBranch` verknüpft nur frisch angelegte Branches, sonst
  schlägt die Verknüpfung fehl (`linkedBranch: null`).
