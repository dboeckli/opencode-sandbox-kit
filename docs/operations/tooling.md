# Tooling

## Offline documentation (Repsy)

Die Repsy-Doku (Maven/Helm/NuGet/Npm/PyPI/Cargo/Docker auf `repo.repsy.io`) ist
**nicht in Context7** verfügbar. Das Kit checked den Hugo-Markdown-Source beim `setup.install`
(als User 1000) offline nach `~/docs/repsy-docs/` aus — Shallow-Clone (ohne Theme-Submodule,
nur `content/`), idempotent (`git pull --ff-only` bei erneutem Install):

```bash
git clone --depth 1 --single-branch https://github.com/repsyio/repsy-docs.git ~/docs/repsy-docs
```

Der Agent liest bei Bedarf **direkt den Markdown-Source** (token-effizienter als HTML-Parsing
der gerenderten Site) und kann per `git -C ~/docs/repsy-docs pull --ff-only` aktualisieren. Der
Clone läuft über `opencode-v3-agent/files/home/.local/bin/install-tooling-user.sh` (alle Kit-Kopien, Drift-Check
greift automatisch) — `github.com` ist bereits in der Network-Allowlist, keine spec.yaml-Änderung
nötig.


## Tools installed by the kit

> Die Tooling-Installation ist in allen Kit-Specs dedupliziert: `setup.install` nutzt für die
> **schweren Tools** `bash /home/agent/.local/bin/install-tooling.sh <tool>` — **einen Command pro Tool**
> (`node|shfmt|uv|jdk|maven|docker|compose|kubectl|helm|kafka`, Default `all`), damit die `sbx run`-Konsole
> jedes Tool als eigene Zeile (Spinner → ✓) zeigt. npm/apt-Pakete sind als Inline-Commands direkt in
> den Specs (`npm_config_bin_links=true npm install -g ctx7` usw., `apt-get update && …`). Die Skripte
> liegen als identische Kopien in den `files/home/.local/bin/`-Bundles der Kits (kein separates
> Kanonik-Verzeichnis). **Versionsänderungen**
> (Node.js, JDK, Maven, Docker, Compose, Helm, Kafka, shfmt, uv) in einer Kit-Kopie machen, dann die anderen identisch halten
> (`opencode-v3-agent/files/home/.local/bin/`, `mammouth-agent/files/home/.local/bin/`, `mistral-vibe-agent/files/home/.local/bin/`) → der Validate-only-Lauf
> (`local-test-kits-validate-only`) schlägt bei Drift fehl.

| Tool | Source |
|------|--------|
| Node.js | nodejs.org (`/opt/node` → Symlinks in `/usr/local/bin`; npm-CLIs wie renovate ≥43) |
| Liberica JDK | GitHub Releases (bell-sw) — alle Kits; alle JDK-Binaries (`java`, `javac`, `jar`, `javadoc`, `jshell`, `keytool`, …) via Symlink in `/usr/local/bin` |
| Apache Maven | dlcdn.apache.org (Fallback archive.apache.org) |
| uv (inkl. `uvx`) | GitHub Releases (astral-sh/uv) — Kit-Install, ersetzt das Base-uv (Issue #284) |
| Docker CLI | aus dem Base-Image (`docker.io/sbx/shell-docker-image`, alle Kits; Issue #254) |
| Docker Compose (Plugin, Renovate) | `install-tooling.sh` (`/usr/local/lib/docker/cli-plugins/docker-compose`) |
| kubectl | dl.k8s.io |
| Helm | get.helm.sh |
| Apache Kafka CLI (Scala 2.13) | dlcdn.apache.org (Fallback archive.apache.org) (`/opt/kafka` + `kafka-*.sh`-Wrapper in `/usr/local/bin`) |
| ctx7 | npm |
| skills | npm (vercel-labs) |
| prettier | npm |
| renovate | npm |
| Bruno CLI (`bru`) | npm (`@usebruno/cli`, gepinnt; Renovate-Custom-Manager) |
| MCP Inspector CLI (`mcp-inspector`) | npm (`@modelcontextprotocol/inspector`, gepinnt; Renovate-Custom-Manager) |
| MCP-Verbindungs-CLI (`mcpdo`, gleiches npm-Paket; Subcommands `connect`/`tools/list`/`tools/call`) | npm (`@modelcontextprotocol/inspector`, gepinnt; Renovate-Custom-Manager) |

> Versionen sind hier bewusst nicht dupliziert — SSOT: `*_VER` in `*/files/home/.local/bin/install-tooling.sh` bzw. Dockerfile-`ARG` (Renovate-gepflegt).

> **Alle sechs v3-Kits (Issue #254):** Alle basieren auf `docker.io/sbx/shell-docker-image` —
> Docker CLI, Compose, Buildx, Python und Go kommen aus dem Base-Image und werden **nicht** neu
> installiert. Die Kit-Tooling-Schleife installiert `node shfmt uv jdk maven kubectl helm kafka` (Node via nodejs.org;
> der Installer überspringt den Download, wenn das Base-Image schon Node >= 24 mitbringt; JDK = Liberica
> wie in allen Kits; uv gepinnt >= 0.13.8 inkl. `uvx`, Issue #284 — das Base-uv 0.13.4 kennt CPython 3.12.16 noch nicht).

> **`npm_config_bin_links`:** Die npm-Install-Kommandos laufen mit explizitem Prefix
> `npm_config_bin_links=true` (`install-tooling.sh`), damit die globalen CLIs als Symlinks nach
> `/usr/local/share/npm-global/bin` landen. Zur Laufzeit setzt das Kit dagegen
> `ENV npm_config_bin_links=false` (Dockerfile aller v3-Images), damit npm-Aufrufe des Agents keine
> bin-link-Seiteneffekte erzeugen. **Die Variable ist damit bereits global gesetzt — kein
> `export npm_config_bin_links=...` vor npm- oder Build-Kommandos nötig (redundant).**
> Siehe dazu auch `README.md` → "npm bin-links: Install vs. Laufzeit".

> **Helm 4:** `helm` und `helm4` zeigen beide auf Helm 4 (`/usr/local/bin/helm`; `helm4` ist ein Symlink darauf). Renovate trackt die Version über `HELM_VER`.

> **Apache Kafka CLI:** Die Kafka-Distribution liegt unter `/opt/kafka`; `install-tooling.sh` legt für jedes
> `bin/*.sh` einen Wrapper in `/usr/local/bin` an, der das Skript per absolutem Pfad ausführt (die Skripte
> lösen ihr `base_dir` über `$(dirname $0)/..` auf — ein Symlink würde das brechen). `dlcdn.apache.org` +
> `archive.apache.org` (Fallback für ältere, von dlcdn entfernte Releases) sind in der Network-Allowlist.
> Der Tarball wird erst von dlcdn, bei Fehler von `archive.apache.org` geladen (`run_kafka`). Renovate trackt
> `KAFKA_VER` NICHT gegen `org.apache.kafka:kafka_2.13` (Maven), sondern gegen die Binary-Distro auf dlcdn
> (custom Datasource `custom.apache-kafka`, `format: html`) — Maven-Artifacts werden publiziert, bevor der
> Tarball auf den Apache-Mirrors liegt; ein Maven-Bump auf eine noch nicht veröffentlichte Distro bricht den
> Image-Build (`kafka-topics.sh` fehlt → fail-closed Verify, exit 127). Zusätzlich prüft
> `local-test-kits.py --validate-only` die Tarball-Verfügbarkeit (dlcdn ODER archive).
