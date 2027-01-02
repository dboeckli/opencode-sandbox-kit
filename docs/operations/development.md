# Development

Commands for developing the kits themselves (local run configurations, directory builds, `:local` image tags).
Daily sandbox usage with published release images: [README Quickstart](../../README.md#quickstart).

## Local development (opencode-sandbox-kit)

First change into the cloned repo — the kit paths (`./opencode-v3-agent/`, `./opencode2-v3-agent/`, `./claude-v3-agent/`, `./mammouth-agent/`, `./mistral-vibe-agent/`, `./pi-agent/`) are relative:

```powershell
cd C:\development\projects\opencode-sandbox-kit
```

> **Note (resources & cache):** Without `-m`/`--cpus`, every sandbox gets by default **50 % of
> host RAM** (with 32 GB ≈ 15.8 GiB) and all host cores. Explicitly limit this on `sbx run`, e.g.
> `-m 6g --cpus 4` (only applies at creation — `sbx rm` the existing sandbox first). The first
> `sbx run ./<kit>/` builds the kit cold (several minutes); subsequent runs are faster as long as the
> shared Buildx builder `sbx-kits` is preserved (`--stop-active` instead of `--remove-active`,
> no `buildx prune`). Details: [`docker-disk-cleanup.md`](docker-disk-cleanup.md).

Example locally with resource limits (recommended):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    -m 6g --cpus 4 `
    . `
    "C:\development\maven-repo:ro"
```

Before starting locally, run the run config `build-and-publish-<agent>-image` once — it builds/pushes the `:local` tag:

- [`build-and-publish-opencode-v3-image`](../../.run/build-and-publish-opencode-v3-image.run.xml)
- [`build-and-publish-opencode2-image`](../../.run/build-and-publish-opencode2-image.run.xml)
- [`build-and-publish-claude-v3-image`](../../.run/build-and-publish-claude-v3-image.run.xml)
- [`build-and-publish-mammouth-image`](../../.run/build-and-publish-mammouth-image.run.xml)
- [`build-and-publish-mistral-vibe-image`](../../.run/build-and-publish-mistral-vibe-image.run.xml)
- [`build-and-publish-pi-image`](../../.run/build-and-publish-pi-image.run.xml)

**OpenCode v3** (v3 workload, own image `docker.io/domboeckli/sbx-opencode:<basever>`):

```powershell
sbx run docker.io/domboeckli/sbx-opencode:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**OpenCode 2** (v3 workload, own image `docker.io/domboeckli/sbx-opencode2:<basever>`, Issue #266):

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./opencode2-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Claude Code v3** (v3 workload, own image `docker.io/domboeckli/sbx-claude:<basever>`):

```powershell
sbx run docker.io/domboeckli/sbx-claude:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./claude-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mammouth Code** (v3 workload, own image `docker.io/domboeckli/sbx-mammouth:<mammouth-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Alternatively, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./mammouth-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Mistral Vibe** (v3 workload, own image `docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./mistral-vibe-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

**Pi Coding Agent** (v3 workload, own image `docker.io/domboeckli/sbx-pi-agent:<pi-version>`):

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:local `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./pi-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser `
    . `
    "C:\development\maven-repo:ro"
```
