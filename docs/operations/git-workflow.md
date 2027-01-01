# Git Workflow and Branches


- **Renovate/Dependabot-Branches** (`renovate/…`, `dependabot/…`) sind die Ausnahme von Regel 2: nicht umbenennen, nicht löschen, nicht direkt darauf pushen. Sollen Änderungen an einem solchen PR gemacht werden, einen eigenen `feature/…`-Branch anlegen und einen separaten PR erstellen.
- **Push:** Jeder `git push` — auch auf einen Feature Branch — nur nach vorheriger, expliziter Zustimmung (pro Push, nicht pauschal). Auch wenn zuvor Commits/Pushes freigegeben wurden, niemals direkt auf `master`/`main` pushen; Ausnahme nur, wenn der User das **in derselben Anweisung explizit** verlangt. Force-Push und `git push --no-verify` ebenfalls nur nach ausdrücklicher Anweisung; vor dem Push den Diff präsentieren (Regel 1).
- **Hooks (mechanisch erzwungen):** Aktiv via `core.hooksPath`; in der Sandbox als globaler Hook für den `agent`-User installiert (`install-tooling-user.sh`, ersetzt dort die repo-lokalen `.git/hooks`). `.githooks/pre-push` blockt direkte Pushes auf `master`/`main`, Branch-Namen außerhalb `feature/*`/`dependabot/*`/`renovate/*` (Ausnahme `development` nur `apifirst-sb`) und Co-Authoring-/AI-Attribution-Trailer in ausgehenden Commits; `.githooks/commit-msg` entfernt solche Trailer beim Committen. Pro Clone aktivieren mit `git config core.hooksPath .githooks`.
- **Git-Identität:** Alle sechs Descriptors deklarieren `com.docker.sandbox/git-identity@1` (`optional: true`): sbx übernimmt `user.name`/`user.email` aus der Host-Git-Config als globale Git-Defaults (nur diese zwei Werte, die Quelle wird nicht in die Sandbox exponiert; repo-lokale Config behält Vorrang; Cloud übersprungen). Kein `~/.gitconfig`-Mount, keine Identität im Kit.
- **Nicht per Hook erzwingbar:** User-Zustimmung (Regel 3) und Diff-Review (Regel 1) bleiben manuelle Pflichten.

### Feature Branch mit GitHub-Issue (Zusatzregel)

Gehört zu einem Feature Branch ein GitHub-Issue, gilt zusätzlich:

- **Namenskonvention:** `feature/<issue-nummer>-<kurzer-text>` — Issue-Nummer direkt nach `feature/`, danach ein
  Dash, danach ein kurzer Text mit **maximal 4 Wörtern** (z. B. `feature/66-github-packages-maven`).
- **Verdrahtung:** Der Branch wird im Issue verlinkt (Feld „Development"/Linked Branches). Am saubersten legt man
  den Branch **direkt über die GitHub-GraphQL-Mutation `createLinkedBranch`** an (`issueId` + `oid` = Base-SHA +
  `name`) — sie erstellt und verlinkt den Branch in einem Schritt. Alternativ `gh issue develop <nummer> --name <branch>`.
  **Nicht** vorher per REST/Git anlegen: `createLinkedBranch` verknüpft nur frisch angelegte Branches, sonst
  schlägt die Verknüpfung fehl (`linkedBranch: null`).

## GitHub Actions: `action_required` — Build manuell freigeben (Pflicht)

Endet ein CI-Lauf nach Push/PR mit **`action_required`** (typisch: kein Job gestartet, PR-Status
„Expected — Waiting" bzw. `BLOCKED`), liegt das in der Regel an der **manuellen Freigabepflicht für
geänderte Pipelines** (`.github/workflows/*.yml` wurde im Branch/PR geändert). Den **Entwickler
darauf hinweisen, den Build im GitHub-UI manuell freizugeben** (Actions-Tab → Run → „Review" /
Approve) und die Freigabe abwarten. **Keine Workarounds** zur Umgehung der Freigabe: kein
Close/Reopen des PRs, kein Rerun über die API, kein Force-Push/Empty-Commit.
