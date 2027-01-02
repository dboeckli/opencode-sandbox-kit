# Images from Docker Hub (default)

Quick reference: `sbx run` commands for the **6 scenarios** that pull the images from **Docker Hub**
(`docker.io/domboeckli/sbx-…`) — the default registry. Background and switch:

There are **local** commands (tag `:local`, previously built/pushed locally) and **remote**
commands (published images, tag `:latest`).

## Prerequisites

- Registry default: `IMAGE_PREFIX=docker.io/domboeckli` (does not need to be set)
  - CI: repo variable `IMAGE_PREFIX` (`gh variable set IMAGE_PREFIX --body "docker.io/domboeckli" --repo dboeckli/opencode-sandbox-kit`)
  - Local: only needed to deviate from the default (`$env:IMAGE_PREFIX = "docker.io/domboeckli"`)
- Images on Docker Hub (public, pullable anonymously):
  `domboeckli/sbx-opencode`, `domboeckli/sbx-opencode2`, `domboeckli/sbx-claude`, `domboeckli/sbx-mammouth`, `domboeckli/sbx-mistral-vibe`, `domboeckli/sbx-pi-agent`
- `--skills=off` belongs in **every** command (trust boundary).
- `--static-mcp idea,k8s,docker` only if the host MCP servers are registered
  (`sbx mcp add idea …` / `k8s` / `docker`); otherwise omit.
- Add workspace/mounts as usual (project path, `:ro` mounts, …).

## Remote — published Docker Hub images (`:latest`)

PowerShell; the moving `latest` tag points to the latest `master` publish.

**1) OpenCode v3** (kit spec v3, `kind: workload`, release image)

```powershell
sbx run docker.io/domboeckli/sbx-opencode:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**2) OpenCode 2** (kit spec v3, `kind: workload`, release image)

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**3) Claude Code v3** (kit spec v3, `kind: workload`, release image)

```powershell
sbx run docker.io/domboeckli/sbx-claude:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**4) Mammouth Code** (kit spec v3, `kind: workload`, release image)

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**5) Mistral Vibe** (kit spec v3, `kind: workload`, release image)

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```


**6) Pi Coding Agent** (kit spec v3, `kind: workload`, release image)

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

## Local — locally built/pushed `:local` images

First build the image locally for each kit and **push it to Docker Hub** (sets the moving `:local` tag):

```powershell
$env:IMAGE_PREFIX = "docker.io/domboeckli"
python local-test\build-and-publish-opencode-v3-image.py    # sbx-opencode:local
python local-test\build-and-publish-opencode2-image.py      # sbx-opencode2:local
python local-test\build-and-publish-claude-v3-image.py      # sbx-claude:local
python local-test\build-and-publish-mammouth-image.py       # sbx-mammouth:local
python local-test\build-and-publish-mistral-vibe-image.py   # sbx-mistral-vibe:local
python local-test\build-and-publish-pi-image.py             # sbx-pi-agent:local
```

Then (the moving `local` tag points to this local build):

**1) OpenCode v3** (v3 workload)

```powershell
sbx run docker.io/domboeckli/sbx-opencode:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**2) OpenCode 2** (v3 workload, Issue #266)

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image: `sbx run ./opencode2-v3-agent/ ...` (same options).

**3) Claude Code v3** (v3 workload)

```powershell
sbx run docker.io/domboeckli/sbx-claude:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./claude-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**4) Mammouth Code** (v3 workload)

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**5) Mistral Vibe** (v3 workload)

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Without a published image, `sbx` builds the kit directly from the directory:

```powershell
sbx run ./mistral-vibe-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```


**6) Pi Coding Agent** (v3 workload)

```powershell
sbx run ./pi-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Alternatively, the published image:

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

## Notes

- The **remote** commands use the **published Docker Hub images** (`docker.io/domboeckli/sbx-…:<tag>`,
  v3 workloads) and run from **any** directory; the Maven cache mount
  (`"C:\development\maven-repo:ro"`) is optional/an example — pass the project path or workspace as usual.
- The short registry form `domboeckli/sbx-…` is equivalent to `docker.io/domboeckli/sbx-…`
  (Docker Hub = default registry); here deliberately with the `docker.io/` prefix (= value of `IMAGE_PREFIX`).
- No host registry login needed (public images); with Docker Hub rate limits, use
  `docker login` / `sbx login` if necessary (account `domboeckli`, 200 pulls/h).
