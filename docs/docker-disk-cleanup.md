# Docker Desktop: Platz freigeben (WSL2-VHDX kompaktieren)

> Windows-Host, Docker Desktop mit WSL2-Backend. `docker image rm` allein gibt auf `C:` oft
> nichts frei: geteilte Layer bleiben, der BuildKit-Cache wird nicht angefasst, und die
> WSL2-VHDX (`docker_data.vhdx`/`ext4.vhdx`) schrumpft nicht automatisch.

## 1. Im Docker-VM aufräumen (PowerShell)

Für die Kit-Images gibt es ein fertiges Script, das die Alt-Builder entfernt und den Cache
**je aktivem Builder** prunt:

Nur anzeigen, was passieren würde (Dry-Run):

```powershell
.\local-test\docker-buildx-cleanup.cmd --dry-run
```

Ausführen:

```powershell
.\local-test\docker-buildx-cleanup.cmd
```

Alternativ direkt mit Python (läuft im aktuellen Fenster):

```powershell
python .\local-test\docker-buildx-cleanup.py
```

Es entfernt die alten pre-v3-Builder `sbx-opencode`/`sbx-claude` sowie die früheren
per-Kit-Builder (`sbx-opencode-v3`, `sbx-claude-v3`, `sbx-mammouth`, `sbx-pi`, `sbx-vibe`)
inkl. Cache-Volume und prunt den gemeinsamen Builder `sbx-kits`. Die Ausgabe wird zusätzlich
nach `target/docker-buildx-cleanup.log` geschrieben.

> Manueller Weg (ohne Script): siehe [Manueller Weg (Alternative)](#manueller-weg-alternative) am Ende.

## 1a. RAM freigeben (Builder idle stoppen/entfernen)

Der gemeinsame `docker-container`-Builder `sbx-kits` hält einen laufenden BuildKit-Container in
der Docker-Desktop-VM und belegt auch dann RAM, wenn gerade nicht gebaut wird. Verbrauch messen:

```powershell
docker stats --no-stream
```

Builder stoppen (Cache/Config bleibt, startet beim nächsten Build wieder):

```powershell
.\local-test\docker-buildx-cleanup.cmd --stop-active
```

Builder entfernen (gibt zusätzlich das Cache-Volume frei; die Build-Skripte legen sie beim
nächsten `build-and-publish-*`-Lauf neu an):

```powershell
.\local-test\docker-buildx-cleanup.cmd --remove-active
```

> Nach `--remove-active` ist **kein** `docker-container`-Builder mehr ausgewählt; ein direktes
> `sbx run ./<kit>/` scheitert dann mit „OCI exporter is not supported for the docker driver".
> Gemeinsamen Builder neu anlegen und selektieren:
>
> ```powershell
> docker buildx create --name sbx-kits --driver docker-container --use --bootstrap
> docker buildx ls
> ```
>
> Erwartet: `sbx-kits*` mit Driver `docker-container` und Status `running`.

`--stop-active` und `--remove-active` schließen sich gegenseitig aus. `--remove-active`
überspringt das Prunen, da der Cache ohnehin gelöscht wird. Die gebauten Images (z. B.
`:local`) bleiben in beiden Fällen erhalten.

> Wichtig für die Sandbox-Größe: `sbx` setzt `--memory` ohne eigene Angabe auf **50 % des
> Host-RAM pro Sandbox** — beim `sbx run` explizit `-m <z. B. 6g>` setzen.

## 2. VHDX-Dateien finden

Per `cmd`:

```powershell
cmd /c "dir /s /b %LOCALAPPDATA%\Docker\*.vhdx"
```

Oder per PowerShell (inkl. Größe):

```powershell
Get-ChildItem "$env:LOCALAPPDATA\Docker" -Recurse -Filter *.vhdx |
  Select-Object FullName, @{n='GB';e={[math]::Round($_.Length/1GB,2)}}
```

Auf diesem Host gefunden (`C:\Users\dboec`):

| Datei | Inhalt |
|-------|--------|
| `...\Docker\wsl\disk\docker_data.vhdx` | **Images / Container / Volumes** (der große Brocken) |
| `...\Docker\wsl\main\ext4.vhdx` | Docker-Desktop-Systemdisk (kleiner) |

Registry-Variante (falls die Pfade mal anders liegen):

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

- Neuere Docker-Desktop-Versionen: `...\Docker\wsl\disk\docker_data.vhdx`
- Ältere (`docker-desktop-data`): `...\Docker\wsl\data\ext4.vhdx`

## 3. TRIM ausführen, Docker Desktop beenden, WSL stoppen

Vor dem Compacten müssen die freigegebenen Blöcke im Gast-Dateisystem **getrimmt** werden.
Sonst erkennt `compact vdisk` sie nicht als frei an und das VHDX schrumpft nur teilweise
(beobachtet nach dem Cache-Pruning: 132 GB → 106 GB statt → 15 GB):

```powershell
wsl -d docker-desktop -e sh -c "fstrim -av"
```

Danach **Docker Desktop vollständig beenden** (Tray-Icon → "Quit Docker Desktop"; nicht nur
das Fenster schließen) und die WSL2-Distros stoppen:

```powershell
wsl --shutdown
```

> `wsl --shutdown` beendet nur die WSL2-Distros (`docker-desktop`, `Ubuntu`, …). Die
> Agent-Sandbox läuft als eigene MicroVM (sbx/`sandboxd`) und wird davon **nicht** beendet —
> dafür `sbx stop <name>` bzw. `sbx rm <name>` verwenden.
>
> **Wichtig:** Docker Desktop **muss** für das Compact vollständig beendet sein. `wsl --shutdown`
> allein reicht nicht, solange der Docker-Desktop-Dienst die Distro wieder startet; sonst ist die
> VHDX gesperrt und `compact vdisk` bringt nichts (oder schlägt fehl).

## 4. VHDX kompaktieren (diskpart, als Administrator)

Voraussetzungen aus Schritt 3 müssen erfüllt sein (TRIM gelaufen, Docker Desktop vollständig
beendet, `wsl --shutdown`). Dann den **Daten-Disk** (Images/Container/Volumes) kompaktieren:

```text
diskpart
DISKPART> select vdisk file="C:\Users\dboec\AppData\Local\Docker\wsl\disk\docker_data.vhdx"
DISKPART> attach vdisk readonly
DISKPART> compact vdisk
DISKPART> detach vdisk
DISKPART> exit
```

`compact vdisk` dauert je nach Größe einige Minuten.

Optional auch die Systemdisk (`...\Docker\wsl\main\ext4.vhdx`) — gleiche Sequenz mit dem jeweiligen Pfad.

## 5. Prüfen / Docker starten

```powershell
(Get-Item "<vhd-pfad>").Length / 1GB
Get-PSDrive C | Select-Object @{n='C_FreeGB';e={[math]::Round($_.Free/1GB,2)}}
```

Danach Docker Desktop wieder starten. Nach korrektem TRIM + Compact fällt das VHDX auf die
tatsächliche Docker-Belegung (hier ~15 GB statt 132 GB); ohne TRIM bleibt es bei einem Großteil
der alten Größe stehen.

## Alternativen

- `Optimize-VHD -Path "<vhd>" -Mode Full` — nur mit aktivem Hyper-V-Feature; VHDX darf vorher nicht attached sein.
- `wsl --manage docker-desktop --set-sparse true` — aktiviert ein Sparse-VHD, sodass künftige
  Freigaben automatisch an `C:` zurückgegeben werden (kein manuelles Compact mehr). Für bereits
  belegten, nicht getrimmten Platz ist trotzdem einmalig TRIM + Compact (Schritt 3/4) nötig.
- Docker Desktop → Troubleshoot → „Clean / Purge data" (destruktiv: löscht Images/Container/Volumes).

## Manueller Weg (Alternative)

Verbrauch und freigegebenen Platz anzeigen:

```powershell
docker system df -v
```

Gestoppte Container entfernen:

```powershell
docker container prune
```

Ungenutzte Volumes entfernen:

```powershell
docker volume prune
```

BuildKit-Cache je Builder messen (ohne `--builder` = aktueller Builder):

```powershell
docker buildx du
```

Cache des Builders leeren:

```powershell
docker buildx prune --builder sbx-kits -af
```

Ungenutzten Alt-Builder `sbx-opencode` inkl. Cache-Volume entfernen (pre-v3):

```powershell
docker buildx rm sbx-opencode
```

Ungenutzten Alt-Builder `sbx-claude` inkl. Cache-Volume entfernen (pre-v3):

```powershell
docker buildx rm sbx-claude
```

> **Wichtig:** `docker buildx prune -af` ohne `--builder` prunt nur den **aktuellen** Builder,
> `docker builder prune -af` nur den `default`-Builder. Alle Kits bauen mit dem gemeinsamen
> Builder `sbx-kits` (`BUILDER` in `local-test/build-and-publish-*-image.py`), daher diesen
> explizit prunen:
>
> ```powershell
> docker buildx prune --builder sbx-kits -af
> ```
>
> `buildx prune` löscht nur Cache/Layer — **keine** Images und **keine** Builder. `buildx rm`
> entfernt Builder + Cache-Volume, die gebauten Images (z. B. `:local`) bleiben erhalten.

Alte Timestamp-Tags der Kit-Images (nur Images **ohne** `:local` geben dabei Platz frei; ein
zusätzlicher Tag auf einem `:local`-Image wird nur entfernt).

Alte Timestamp-Tags auflisten:

```powershell
docker images --format "{{.Repository}}:{{.Tag}}" | Select-String 'sbx-.*\.\d{14}$'
```

Dann gezielt entfernen (`<repo>`/`<tag>` ersetzen):

```powershell
docker rmi <repo>:<tag>
```
