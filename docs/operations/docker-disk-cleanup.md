# Docker Desktop: Free up space (compact WSL2 VHDX)

> Windows host, Docker Desktop with WSL2 backend. `docker image rm` alone often frees
> nothing on `C:`: shared layers remain, the BuildKit cache is not touched, and the
> WSL2 VHDX (`docker_data.vhdx`/`ext4.vhdx`) does not shrink automatically.

## 1. Clean up in the Docker VM (PowerShell)

For the kit images there is a ready-made script that removes the old builders and prunes the cache
**per active builder**:

Only show what would happen (dry run):

```powershell
.\local-test\docker-buildx-cleanup.cmd --dry-run
```

Run:

```powershell
.\local-test\docker-buildx-cleanup.cmd
```

Alternatively directly with Python (runs in the current window):

```powershell
python .\local-test\docker-buildx-cleanup.py
```

It removes the old pre-v3 builders `sbx-opencode`/`sbx-claude` as well as the earlier
per-kit builders (`sbx-opencode-v3`, `sbx-claude-v3`, `sbx-mammouth`, `sbx-pi`, `sbx-vibe`)
incl. cache volume and prunes the shared builder `sbx-kits`. The output is additionally
written to `target/docker-buildx-cleanup.log`.

> Manual route (without script): see [Manual route (Alternative)](#manual-route-alternative) at the end.

## 1a. Free up RAM (stop/remove idle builder)

The shared `docker-container` builder `sbx-kits` keeps a running BuildKit container in
the Docker Desktop VM and consumes RAM even when nothing is being built. Measure usage:

```powershell
docker stats --no-stream
```

Stop the builder (cache/config remains, starts again on the next build):

```powershell
.\local-test\docker-buildx-cleanup.cmd --stop-active
```

Remove the builder (also frees the cache volume; the build scripts recreate it on the
next `build-and-publish-*` run):

```powershell
.\local-test\docker-buildx-cleanup.cmd --remove-active
```

> After `--remove-active`, **no** `docker-container` builder is selected anymore; a direct
> `sbx run ./<kit>/` then fails with "OCI exporter is not supported for the docker driver".
> Recreate and select the shared builder:
>
> ```powershell
> docker buildx create --name sbx-kits --driver docker-container --use --bootstrap
> docker buildx ls
> ```
>
> Expected: `sbx-kits*` with driver `docker-container` and status `running`.

`--stop-active` and `--remove-active` are mutually exclusive. `--remove-active`
skips pruning since the cache is deleted anyway. The built images (e.g.
`:local`) are preserved in both cases.

> Important for sandbox size: `sbx` sets `--memory` to **50 % of
> host RAM per sandbox** unless specified — pass `-m <e.g. 6g>` explicitly on `sbx run`.

## 2. Find VHDX files

Via `cmd`:

```powershell
cmd /c "dir /s /b %LOCALAPPDATA%\Docker\*.vhdx"
```

Or via PowerShell (including size):

```powershell
Get-ChildItem "$env:LOCALAPPDATA\Docker" -Recurse -Filter *.vhdx |
  Select-Object FullName, @{n='GB';e={[math]::Round($_.Length/1GB,2)}}
```

Found on this host (`C:\Users\dboec`):

| File | Content |
|------|---------|
| `...\Docker\wsl\disk\docker_data.vhdx` | **Images / containers / volumes** (the big chunk) |
| `...\Docker\wsl\main\ext4.vhdx` | Docker Desktop system disk (smaller) |

Registry variant (in case the paths are different):

```powershell
Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss | ForEach-Object {
  $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
  if ($p.BasePath -and $p.VhdFileName) {
    $vhd = Join-Path $p.BasePath $p.VhdFileName
    $gb  = if (Test-Path $vhd) { [math]::Round((Get-Item $vhd).Length/1GB,2) } else { 'n/a' }
    "{0,-16} {1}  [{2} GB]" -f $p.DistributionName, $vhd, $gb
  }
}
```

- Newer Docker Desktop versions: `...\Docker\wsl\disk\docker_data.vhdx`
- Older (`docker-desktop-data`): `...\Docker\wsl\data\ext4.vhdx`

## 3. Run TRIM, quit Docker Desktop, stop WSL

Before compacting, the freed blocks in the guest filesystem must be **trimmed**.
Otherwise `compact vdisk` does not recognize them as free and the VHDX only shrinks partially
(observed after cache pruning: 132 GB → 106 GB instead of → 15 GB):

```powershell
wsl -d docker-desktop -e sh -c "fstrim -av"
```

Then **completely quit Docker Desktop** (tray icon → "Quit Docker Desktop"; not just
close the window) and stop the WSL2 distros:

```powershell
wsl --shutdown
```

> `wsl --shutdown` only stops the WSL2 distros (`docker-desktop`, `Ubuntu`, …). The
> agent sandbox runs as its own microVM (sbx/`sandboxd`) and is **not** stopped by it —
> use `sbx stop <name>` or `sbx rm <name>` for that.
>
> **Important:** Docker Desktop **must** be fully quit for the compaction. `wsl --shutdown`
> alone is not enough as long as the Docker Desktop service restarts the distro; otherwise the
> VHDX is locked and `compact vdisk` does nothing (or fails).

## 4. Compact VHDX (diskpart, as administrator)

Prerequisites from step 3 must be met (TRIM run, Docker Desktop completely
quit, `wsl --shutdown`). Then compact the **data disk** (images/containers/volumes):

```text
diskpart
DISKPART> select vdisk file="C:\Users\dboec\AppData\Local\Docker\wsl\disk\docker_data.vhdx"
DISKPART> attach vdisk readonly
DISKPART> compact vdisk
DISKPART> detach vdisk
DISKPART> exit
```

`compact vdisk` takes a few minutes depending on size.

Optionally also the system disk (`...\Docker\wsl\main\ext4.vhdx`) — same sequence with the respective path.

## 5. Verify / start Docker

```powershell
(Get-Item "<vhd-pfad>").Length / 1GB
Get-PSDrive C | Select-Object @{n='C_FreeGB';e={[math]::Round($_.Free/1GB,2)}}
```

Then start Docker Desktop again. After correct TRIM + compact, the VHDX drops to the
actual Docker usage (here ~15 GB instead of 132 GB); without TRIM it stays at a large part
of the old size.

## Alternatives

- `Optimize-VHD -Path "<vhd>" -Mode Full` — only with active Hyper-V feature; the VHDX must not be attached beforehand.
- `wsl --manage docker-desktop --set-sparse true` — enables a sparse VHD so that future
  frees are returned to `C:` automatically (no manual compact anymore). For already
  occupied, untrimmed space, a one-time TRIM + compact (step 3/4) is still needed.
- Docker Desktop → Troubleshoot → "Clean / Purge data" (destructive: deletes images/containers/volumes).

## Manual route (Alternative)

Show usage and freed space:

```powershell
docker system df -v
```

Remove stopped containers:

```powershell
docker container prune
```

Remove unused volumes:

```powershell
docker volume prune
```

Measure BuildKit cache per builder (without `--builder` = current builder):

```powershell
docker buildx du
```

Clear the builder's cache:

```powershell
docker buildx prune --builder sbx-kits -af
```

Remove unused old builder `sbx-opencode` incl. cache volume (pre-v3):

```powershell
docker buildx rm sbx-opencode
```

Remove unused old builder `sbx-claude` incl. cache volume (pre-v3):

```powershell
docker buildx rm sbx-claude
```

> **Important:** `docker buildx prune -af` without `--builder` only prunes the **current** builder,
> `docker builder prune -af` only the `default` builder. All kits build with the shared
> builder `sbx-kits` (`BUILDER` in `local-test/build-and-publish-*-image.py`), so prune this one
> explicitly:
>
> ```powershell
> docker buildx prune --builder sbx-kits -af
> ```
>
> `buildx prune` only deletes cache/layers — **no** images and **no** builders. `buildx rm`
> removes builder + cache volume, the built images (e.g. `:local`) are preserved.

Old timestamp tags of the kit images (only images **without** `:local` free up space; an
additional tag on a `:local` image is only removed).

List old timestamp tags:

```powershell
docker images --format "{{.Repository}}:{{.Tag}}" | Select-String 'sbx-.*\.\d{14}$'
```

Then remove specifically (replace `<repo>`/`<tag>`):

```powershell
docker rmi <repo>:<tag>
```
