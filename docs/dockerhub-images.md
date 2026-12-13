# Images von Docker Hub (Default)

Kurzreferenz: `sbx run`-Kommandos für die **6 Szenarien**, die die Images aus **Docker Hub**
(`docker.io/domboeckli/sbx-…`) ziehen — dem Default-Registry. Hintergrund und Umschalter:

Es gibt **lokale** Kommandos (Tag `:local`, zuvor lokal gebaut/gepusht) und **remote**
Kommandos (publizierte Images, Tag `:latest`).

## Voraussetzungen

- Registry-Default: `IMAGE_PREFIX=docker.io/domboeckli` (muss nicht gesetzt werden)
  - CI: Repo-Variable `IMAGE_PREFIX` (`gh variable set IMAGE_PREFIX --body "docker.io/domboeckli" --repo dboeckli/opencode-sandbox-kit`)
  - Lokal: nur nötig, um vom Default abzuweichen (`$env:IMAGE_PREFIX = "docker.io/domboeckli"`)
- Images auf Docker Hub (öffentlich, anonym pullbar):
  `domboeckli/sbx-opencode`, `domboeckli/sbx-opencode2`, `domboeckli/sbx-claude`, `domboeckli/sbx-mammouth`, `domboeckli/sbx-mistral-vibe`, `domboeckli/sbx-pi-agent`
- `--skills=off` gehört in **jedes** Kommando (Trust Boundary).
- `--static-mcp idea,k8s,docker` nur, wenn die Host-MCP-Server registriert sind
  (`sbx mcp add idea …` / `k8s` / `docker`); sonst weglassen.
- Workspace/Mounts wie gewohnt ergänzen (Projektpfad, `:ro`-Mounts, …).

## Remote — publizierte Docker-Hub-Images (`:latest`)

PowerShell; der bewegliche `latest`-Tag zeigt auf den letzten `master`-Publish.

**1) OpenCode v3** (Kit-Spec v3, `kind: workload`, Release-Image)

```powershell
sbx run docker.io/domboeckli/sbx-opencode:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**2) OpenCode 2** (Kit-Spec v3, `kind: workload`, Release-Image)

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**3) Claude Code v3** (Kit-Spec v3, `kind: workload`, Release-Image)

```powershell
sbx run docker.io/domboeckli/sbx-claude:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**4) Mammouth Code** (Kit-Spec v3, `kind: workload`, Release-Image)

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**5) Mistral Vibe** (Kit-Spec v3, `kind: workload`, Release-Image)

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```


**6) Pi Coding Agent** (Kit-Spec v3, `kind: workload`, Release-Image)

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:latest `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

## Lokal — lokal gebaute/gepushte `:local`-Images

Zuerst je Kit das Image lokal bauen und **nach Docker Hub pushen** (setzt den beweglichen `:local`-Tag):

```powershell
$env:IMAGE_PREFIX = "docker.io/domboeckli"
python local-test\build-and-publish-opencode-v3-image.py    # sbx-opencode:local
python local-test\build-and-publish-opencode2-image.py      # sbx-opencode2:local
python local-test\build-and-publish-claude-v3-image.py      # sbx-claude:local
python local-test\build-and-publish-mammouth-image.py       # sbx-mammouth:local
python local-test\build-and-publish-mistral-vibe-image.py   # sbx-mistral-vibe:local
python local-test\build-and-publish-pi-image.py             # sbx-pi-agent:local
```

Danach (der bewegliche `local`-Tag zeigt auf diesen lokalen Build):

**1) OpenCode v3** (v3-Workload)

```powershell
sbx run docker.io/domboeckli/sbx-opencode:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**2) OpenCode 2** (v3-Workload, Issue #266)

```powershell
sbx run docker.io/domboeckli/sbx-opencode2:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image: `sbx run ./opencode2-v3-agent/ ...` (gleiche Optionen).

**3) Claude Code v3** (v3-Workload)

```powershell
sbx run docker.io/domboeckli/sbx-claude:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./claude-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**4) Mammouth Code** (v3-Workload)

```powershell
sbx run docker.io/domboeckli/sbx-mammouth:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

**5) Mistral Vibe** (v3-Workload)

```powershell
sbx run docker.io/domboeckli/sbx-mistral-vibe:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Ohne publiziertes Image baut `sbx` das Kit direkt aus dem Verzeichnis:

```powershell
sbx run ./mistral-vibe-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```


**6) Pi Coding Agent** (v3-Workload)

```powershell
sbx run ./pi-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Alternativ das publizierte Image:

```powershell
sbx run docker.io/domboeckli/sbx-pi-agent:local `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

## Hinweise

- Die **Remote**-Kommandos nutzen die **publizierten Docker-Hub-Images** (`docker.io/domboeckli/sbx-…:<tag>`,
  v3-Workloads) und laufen aus **jedem** Verzeichnis; der Maven-Cache-Mount
  (`"C:\development\maven-repo:ro"`) ist optional/das Beispiel — Projektpfad bzw. Workspace wie gewohnt mitgeben.
- Die Registry-Kurzform `domboeckli/sbx-…` ist gleichwertig zu `docker.io/domboeckli/sbx-…`
  (Docker Hub = Default-Registry); hier bewusst mit `docker.io/`-Präfix (= Wert von `IMAGE_PREFIX`).
- Kein Host-Registry-Login nötig (öffentliche Images); bei Docker-Hub-Rate-Limit ggf.
  `docker login` / `sbx login` (Konto `domboeckli`, 200 Pulls/h).
