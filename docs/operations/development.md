# Development

Commands for developing the kits themselves (local run configurations, directory builds, `:local` image tags).
Daily sandbox usage with published release images: [README Quickstart](../../README.md#quickstart).

## Local development (opencode-sandbox-kit)

Zuerst ins geklonte Repo wechseln — die Kit-Pfade (`./opencode-v3-agent/`, `./opencode2-v3-agent/`, `./claude-v3-agent/`, `./mammouth-agent/`, `./mistral-vibe-agent/`, `./pi-agent/`) sind relativ:

```powershell
cd C:\development\projects\opencode-sandbox-kit
```

> **Hinweis (Ressourcen & Cache):** Ohne `-m`/`--cpus` bekommt jede Sandbox per Default **50 % des
> Host-RAM** (bei 32 GB ≈ 15.8 GiB) und alle Host-Cores. Beim `sbx run` explizit begrenzen, z. B.
> `-m 6g --cpus 4` (gilt nur bei der Erzeugung — bestehende Sandbox vorher `sbx rm`). Das erste
> `sbx run ./<kit>/` baut das Kit kalt (mehrere Minuten); Folgeläufe sind schneller, solange der
> gemeinsame Buildx-Builder `sbx-kits` erhalten bleibt (`--stop-active` statt `--remove-active`,
> kein `buildx prune`). Details: [`docker-disk-cleanup.md`](docker-disk-cleanup.md).

Beispiel lokal mit Ressourcen-Limits (empfohlen):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    -m 6g --cpus 4 `
    . `
    "C:\development\maven-repo:ro"
```

Vor dem lokalen Start einmalig die Run-Config `build-and-publish-<agent>-image` ausführen — sie baut/pusht den Tag `:local`:

- [`build-and-publish-opencode-v3-image`](../../.run/build-and-publish-opencode-v3-image.run.xml)
- [`build-and-publish-opencode2-image`](../../.run/build-and-publish-opencode2-image.run.xml)
- [`build-and-publish-claude-v3-image`](../../.run/build-and-publish-claude-v3-image.run.xml)
- [`build-and-publish-mammouth-image`](../../.run/build-and-publish-mammouth-image.run.xml)
- [`build-and-publish-mistral-vibe-image`](../../.run/build-and-publish-mistral-vibe-image.run.xml)
- [`build-and-publish-pi-image`](../../.run/build-and-publish-pi-image.run.xml)

**OpenCode v3** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-opencode:<basever>`):

```powershell
sbx run docker.io/domboeckli/sbx-opencode:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**OpenCode 2** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-opencode2:<basever>`, Issue #266):

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./opencode2-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Claude Code v3** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-claude:<basever>`):

```powershell
sbx run docker.io/domboeckli/sbx-claude:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./claude-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mammouth Code** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-mammouth:<mammouth-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Alternativ baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./mammouth-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mistral Vibe** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./mistral-vibe-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Pi Coding Agent** (v3-Workload, eigenes Image `docker.io/domboeckli/sbx-pi-agent:<pi-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./pi-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```
