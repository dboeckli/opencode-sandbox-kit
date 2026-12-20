<!-- sandbox-kit: hard rules (always loaded) -->

## Harte Regeln (immer befolgen)

1. **Diff-Review:** Nach Änderungen **nur** `target/review/changes.patch` erzeugen (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) und diese Datei in IntelliJ öffnen (`mcp__mcp-gateway__open_file_in_editor`) — keine Einzeldateien öffnen.
2. **Feature Branch:** Vor jeder Änderung einen Branch `feature/<kurzer-text>` anlegen (mit Issue: `feature/<nummer>-<max-4-wörter>`); nie direkt auf `master`/`main` committen oder pushen.
3. **Kein Auto-Commit/-Push:** `git commit`, `git push` und PR-Erstellung nur nach expliziter Zustimmung des Users; vor einem Push den Diff freigeben lassen.

Vollständige Sandbox-/Kit-Regeln (Umgebung, Netzwerk-Policy, MCP-Whitelist, Auth, Tooling) stehen in `/usr/share/sandbox/kit/claude-v3-agent/context.md` — bei nichttrivialen Aufgaben vorher lesen.

## Matt-Pocock-Skills: Projekt-Konfiguration

Im Workspace prüfen, ob `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md` und `docs/agents/domain.md` existieren:
- **Vorhanden:** für die Skills (`triage`, `to-spec`, `to-tickets`, `implement`, …) lesen und befolgen; Issue-Tracker, Triage-Labels, `GLOSSARY.md` und `docs/adr/` aus dem Projekt verwenden.
- **Fehlt:** nicht raten und **keine Dateien im Projekt-Workspace anlegen** — auf das fehlende Setup hinweisen; `setup-matt-pocock-skills` nur auf ausdrücklichen Wunsch ausführen.
- Bei Konflikt gelten die Kit-Hard-Rules oben; das Projekt-Setup ergänzt sie nur.

## IntelliJ MCP: Projektpfad

`projectPath`/Projektparameter immer im **Windows-Format** übergeben (`C:/development/projects/<projekt>`) — Linux-Pfade (`/c/development/...`) lehnt der IntelliJ MCP ab. Der Fehlertext nennt die offenen Projekte; von dort übernehmen.

## MCP-Curation (lazy groups)

Wenn eine Aufgabe eine Faehigkeit braucht, die nicht in den Default-Tools liegt
(Kubernetes, Docker, Debugger, DB/Query, Inspections, Browser), rufe **proaktiv** zuerst
`mcp__mcp-gateway__curator_search_tools` (welche Gruppe?) und dann `mcp__mcp-gateway__curator_enable_group` mit dem
Gruppennamen auf, **bevor** du antwortest. Die Tools erscheinen dann per
`tools/list_changed` (kein Neustart noetig; gilt fuer die Session). Mit
`mcp__mcp-gateway__curator_disable_group` gibst du eine Gruppe wieder frei; `mcp__mcp-gateway__curator_list_groups`
zeigt den Zustand, `mcp__mcp-gateway__curator_explain_tool` erklaert, warum ein Tool (nicht) verfuegbar ist,
`mcp__mcp-gateway__curator_status` liefert die Runtime-Diagnose und `mcp__mcp-gateway__curator_refresh` liest den
Katalog neu ein. So erreichst du lazy-Tools selbst — ohne dass der Nutzer es extra anstossen muss.
