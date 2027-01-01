# Skills


Beim `setup.install` (User 1000) werden zwei Skill-Bundles nach `~/.agents/skills/` installiert
(`skills add -g -y …`; das CLI legt zusätzlich Symlinks in den Agent-Verzeichnissen an, u. a.
`~/.claude/skills/` und `~/.vibe/skills/`).

### Matt Pocock ([mattpocock/skills](https://github.com/mattpocock/skills), „grill skills")

Komplettes Repo, **gepinnt auf Release-Tag `v1.3.2`** (`skills add -g -y --all '…#v1.3.2'`; Update-/Pin-Check
`check_mattpocock_skills_update` in `local-test-kits.py`). Enthält 38 Skills, u. a.:

- **grilling** — Interview-Runden (Design-Tree) zum Schärfen von Plänen/Entscheidungen
- **grill-me** — Wrapper auf `grilling` (ohne Repo-Kontext)
- **grill-with-docs** — `grilling` + `domain-modeling`, legt dabei ADR/Glossar an
- **domain-modeling** — Domänenmodell/`GLOSSARY.md`/ADR
- **tdd**, **diagnosing-bugs**, **code-review**, **pr**, **research**, **retro**
- **to-spec**/**to-tickets**, **implement**/**implement-spec**, **prototype**, **triage**, **wayfinder**
- **ask-matt** (Router), **writing-for-agents**, **setup-matt-pocock-skills**
- plus `in-progress/`- und `misc/`-Skills (komplettes Repo; teils kurs-/TS-spezifisch)

Hinweis: Das `skills`-CLI und OpenCode kennen **kein** natives Gruppieren/Namespacing. `skills ls -g` zeigt
pro Skill nur die `Source` (`mattpocock/skills` vs. `dboeckli/ai-agent-skills`); `--rename`-Präfixe würden die
internen Skill-Aufrufe (z. B. `grill-me`→`grilling`) brechen.

### Meine Skills ([dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills))

- **camel-matrix** — Camel Spring Boot Kompatibilitätsmatrix
- **cc-best-practices** — Claude Code Best Practices
- **cron-schedule-planner** — GitHub-Actions-Cron-Zeitpläne: Übersicht, Kollisionen, Umverteilung
- **project-references** — Referenzprojekt-Suche
- **skill-best-practices** — SKILL.md Schreib-Guide

**Skill-Bundle statt Agent-Plugin (bewusst):** Wie zuvor bei Superpowers wird kein Agent-Plugin/Hook
verwendet — die Skills werden bei Bedarf über das `skill`-Tool geladen. Das vermeidet konkurrierende
Instruktionen zu den Kit-Regeln (Feature-Branch-Pflicht, kein Auto-Commit, `target/review`-Diff,
MCP-Permission-Policy aus `permissions.yaml`); **bei Konflikt gelten die Kit-Regeln**. Der Pocock-Pin
wird nicht per `skills update` bewegt, sondern über den Tag im Install-Skript (Validate-Check zeigt ein
neueres Release an).

Die Installation läuft über `opencode-v3-agent/files/home/.local/bin/install-tooling-user.sh` (alle
Kit-Kopien, Drift-Check) mit eigenem Guard (`~/.agents/skills/grilling`), damit vorgebackene Images ohne
den Pin beim Sandbox-Start nachinstallieren; `github.com` ist in der Network-Allowlist. Der e2e-Check
(`local-test-kits.py`) prüft `grilling`/`grill-me`/`grill-with-docs` sowie `domain-modeling`.
