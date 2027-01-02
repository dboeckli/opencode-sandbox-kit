## Diff-Review in IntelliJ (Pflicht)

Nach Änderungen **nur** den Diff als **Patch-Datei** in IntelliJ öffnen — die einzelnen geänderten Dateien
werden nicht mehr zusätzlich geöffnet (der MCP-Server hat kein Diff-Tool; `mcp-gateway_open_file_in_editor`
auf eine `.patch`-Datei liefert den Diff-View):

- Verzeichnis `target/review/` im Projekt (liegt unter dem gitignorierten `target/`).
- `mkdir -p target/review && git diff <base> > target/review/changes.patch` (`<base>` z. B. `master...HEAD`, sonst `git diff`/`git diff HEAD`).
- Danach **nur** `target/review/changes.patch` mit `mcp-gateway_open_file_in_editor` oeffnen.
