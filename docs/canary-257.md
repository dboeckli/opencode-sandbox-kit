# Canary (Issue #257)

Temporärer **Canary-PR**, um die wiederkehrende PR-Close-Automation einzufangen
(siehe https://github.com/dboeckli/opencode-sandbox-kit/issues/257).

- Zweck: bewusst **offen** über das ~15:4x-UTC-Fenster (≈16:4x lokal) bleiben.
- Die Ruleset `protect-pr-branches` blockt Branch-Löschung für `feature/**`
  (Delete → 422; Branch+PR überleben) — Szenario „löschgetrieben".
- Der Workflow `pr-close-watch` postet bei einem **unmerged** Non-Bot-Close die
  Forensik (Actor, App-vs-PAT, Branch-Status) an #257 — Szenario „expliziter Close".
- **Nicht mergen.** Bei Bedarf per Fast-Forward-Commit auf demselben Branch auffrischen.
