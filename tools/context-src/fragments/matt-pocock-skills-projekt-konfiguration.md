## Matt-Pocock-Skills: Projekt-Konfiguration

Die Matt-Pocock-Skills (`grilling`, `triage`, `to-spec`, `to-tickets`, `implement`, …) sind im Kit installiert; ihre Projekt-Konfiguration liegt im Workspace (Projekt-Repo), nicht im Kit:
- Beim Arbeiten im Projekt prüfen: `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `docs/agents/domain.md` sowie `GLOSSARY.md` / `docs/adr/`.
- **Vorhanden:** lesen und befolgen (Issue-Tracker-Kommandos, Triage-Label-Mapping, Domänen-Vokabular/ADRs).
- **Fehlt:** nicht raten und **keine Dateien im Projekt-Workspace anlegen, ändern oder committen** — auf das fehlende Setup hinweisen; `setup-matt-pocock-skills` nur auf ausdrücklichen Wunsch des Users ausführen (die erzeugten Dateien sind Projekt-Doku und müssen dort bewusst unter Source Control gestellt werden).
- Bei Konflikt gelten die Kit-Hard-Rules; das Projekt-Setup ergänzt sie nur.

<!-- context7 -->
Use the Context7 CLI (`npx ctx7`) to fetch current documentation whenever the user asks about a library, framework, SDK, API, CLI tool, or cloud service — even well-known ones like React, Next.js, Prisma, Express, Tailwind, Django, or Spring Boot. This includes API syntax, configuration, version migration, library-specific debugging, setup instructions, and CLI tool usage. Use even when you think you know the answer — your training data may not reflect recent changes. Prefer this over web search for library docs.

Run `npx ctx7 --help` to see all available commands (login, setup, library, docs, upgrade, ...).

Do not use for: refactoring, writing scripts from scratch, debugging business logic, code review, or general programming concepts.
