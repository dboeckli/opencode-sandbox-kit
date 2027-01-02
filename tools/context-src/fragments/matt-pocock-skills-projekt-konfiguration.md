## Matt-Pocock skills: project configuration

The Matt-Pocock skills (`grilling`, `triage`, `to-spec`, `to-tickets`, `implement`, …) are installed in the kit; their project configuration lives in the workspace (project repo), not in the kit:
- When working in the project, check: `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `docs/agents/domain.md` as well as `GLOSSARY.md` / `docs/adr/`.
- **Present:** read and follow them (issue tracker commands, triage label mapping, domain vocabulary/ADRs).
- **Missing:** do not guess and **do not create, modify, or commit any files in the project workspace** — point out the missing setup; run `setup-matt-pocock-skills` only on explicit user request (the generated files are project docs and must deliberately be placed under source control there).
- On conflict, the kit hard rules take precedence; the project setup only supplements them.

<!-- context7 -->
Use the Context7 CLI (`npx ctx7`) to fetch current documentation whenever the user asks about a library, framework, SDK, API, CLI tool, or cloud service — even well-known ones like React, Next.js, Prisma, Express, Tailwind, Django, or Spring Boot. This includes API syntax, configuration, version migration, library-specific debugging, setup instructions, and CLI tool usage. Use even when you think you know the answer — your training data may not reflect recent changes. Prefer this over web search for library docs.

Run `npx ctx7 --help` to see all available commands (login, setup, library, docs, upgrade, ...).

Do not use for: refactoring, writing scripts from scratch, debugging business logic, code review, or general programming concepts.
