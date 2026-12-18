# sbx CLI Reference (offline)

Kompakte Offline-Referenz der **Docker Sandboxes CLI (`sbx`)** — generiert aus den authentischen
`--help`-Outputs der **v0.57.0**-Release-Binary (`docker/sbx-releases`). Includiert NICHT das
interaktive TUI; aktualisieren durch Neugenerierung aus der Binary (`sbx <cmd> --help`).
Detaillierte Hintergrunddoku (Kits, Policy, Proxy, Troubleshooting): `npx ctx7 docs /docker/docs <query>`
(deckt Commands/Flags + Manuels ab, indexiert aber den Docs-`main`-Branch statt des Pins;
/docker/sbx-releases liefert nur Installation/Releases. Die exakten `--help`-Flags der gepinnten
Version liefert ausschliesslich diese Offline-Referenz). Kit-Grammatik v2:
`https://github.com/docker/sbx-kits-contrib/blob/main/spec/SPEC-v2.md`.

## sbx --help
```
Description:
  Docker Sandboxes creates isolated sandbox environments for AI agents, powered by Docker.

  Run without a command to launch interactive mode, or pass a command for CLI usage.

Usage:
  sbx COMMAND

Sandbox Commands:
  attach      Attach to a cloud sandbox, starting it first if it is stopped
  cp          Copy files or directories between a sandbox and the host
  create      Create a sandbox for an agent
  exec        Execute a command inside a sandbox
  inspect     Show details for a sandbox
  ls          List sandboxes
  move        Move a sandbox between local and cloud
  port        Manage sandbox port publishing
  prune       Remove all stopped sandboxes
  rm          Remove one or more sandboxes
  run         Run an agent in a sandbox
  stop        Stop one or more sandboxes without removing them
  ttl         Show or extend a cloud sandbox's TTL

Management Commands:
  daemon      Manage sandboxd daemon
  df          Show runtime disk usage
  diagnose    Diagnose common issues with your sbx installation
  mcp         Manage MCP servers
  policy      Manage sandbox policies
  reset       Reset all sandboxes and clean up state
  secret      Manage stored secrets
  settings    Manage Docker Sandboxes settings
  template    Manage sandbox templates
  tui         Open the interactive TUI dashboard
  volume      Manage persistent volumes

Experimental Commands:
  env         (Experimental) Manage sandboxes declaratively from an sbxenv.yaml file
  kit         (Experimental) Manage kit artifacts
  setup       (Experimental) Detect host configuration and prepare Docker Sandboxes
  skills      (Experimental) Manage skills available in sandboxes

Other Commands:
  completion  Generate the autocompletion script for the specified shell
  help        Help about any command
  login       Sign in to Docker
  logout      Stop running local sandboxes and sign out of Docker
  version     Show Docker Sandboxes version information

Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
  -h, --help       help for sbx
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
      --version    Show version information

Use "sbx COMMAND --help" for more information about a command.

For more help, see https://docs.docker.com/ai/sandboxes/
```

## sbx attach --help
```
Description:
  Attach an interactive terminal session to a cloud sandbox.

  SANDBOX is the cloud sandbox ID (sbx_*) or name from "sbx --cloud ls".

  Opens a PTY-backed exec session against the sandbox's agent process. The
  sandbox must already exist; a stopped one is started first. Use
  `sbx --cloud run` to create a sandbox and attach in one step.

  Only supported with --cloud. See https://docs.docker.com/ai/sandboxes/ for the cloud sandbox model.

Usage:
  sbx attach SANDBOX [flags]

Examples:
  # Attach to a sandbox by ID or name
  sbx --cloud attach sbx_abc123
  sbx --cloud attach claude/my-sandbox

Flags:
      --detach-keys string   Override the detach gesture that leaves the session running (Docker-style, e.g. "ctrl-\", "ctrl-x,ctrl-d"). Default: Ctrl-\. Use this when the default collides with an agent's keymap (cloud only).
  -h, --help                 help for attach

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx cp --help
```
Description:
  Either SRC or DST must be a sandbox path, written as SANDBOX:PATH.
  The other must be a local path. Copying between two sandboxes is not supported. With --cloud, SANDBOX is an ID (sbx_*) or name from "sbx --cloud ls".
  Cloud transfers use the Docker Sandboxes Cloud file API instead of sandboxd.

  Cloud copies transfer files, not symbolic links or empty directories. A symbolic
  link passed as SRC is always followed on upload. Links inside an uploaded
  directory are skipped unless --follow-link is set. On download, --follow-link
  follows SRC only when it names a symbolic link to a file. Downloads of directories
  skip symbolic links even with --follow-link.

  Cloud copies do not preserve permissions or timestamps. Set executable
  permissions after downloading a program.

  The sandbox path must be absolute, for example SANDBOX:/workspace/config.json.
  It is not relative to the sandbox's working directory.

  When copying a directory, the directory itself is placed at the destination.
  If the destination path does not exist it is created; if it already exists
  as a directory, the source is placed inside it.

  For local paths inside workspace directories or other host directories mounted
  into the sandbox, sbx cp refuses symbolic links that escape those directories,
  even with --follow-link, including when a directory is reached through a
  symbolic link, junction or substituted drive.

  For local sandboxes, files copied into the sandbox from Linux or macOS retain
  their source numeric UID, GID, and permissions. Files copied from Windows are
  owned by root and marked executable.

Usage:
  sbx cp SRC DST [flags]

Examples:
  # Copy a file from host to sandbox
  sbx cp ./config.json my-sandbox:/home/user/

  # Copy a file from sandbox to host
  sbx cp my-sandbox:/home/user/output.log ./

  # Copy a directory
  sbx cp ./src/ my-sandbox:/home/user/src

  # Copy to/from a cloud sandbox
  sbx --cloud cp ./config.json sbx_abc:/workspace/config.json
  sbx --cloud cp sbx_abc:/workspace/out.log ./

Flags:
  -L, --follow-link   Follow symbolic links in the source path (cloud: does not follow links inside downloaded directories)
  -h, --help          help for cp

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx create --help
```
Description:
  Create a sandbox with access to a host workspace for an agent.

  The first positional argument may be a built-in agent name or a sandbox kit
  reference. Sandbox kit references may be local directories, ZIP files, git
  repositories, or OCI references. Relative local references must be explicit
  paths such as ./my-kit or ../my-kit.zip. A kit.shortcuts.<agent> setting
  (sbx settings set kit.shortcuts.claude myorg/claude:latest) makes that agent name
  resolve to the configured kit reference instead for local sandboxes; cloud
  sandboxes ignore it.

  Omit the path to create a sandbox without a workspace bind mount: the agent
  then works in the container's own filesystem instead of on your files.

  Use "sbx run --name SANDBOX" to attach to the agent after creation.

  Available agents: claude, codex, copilot, cursor, devin, docker-agent, droid, kiro, opencode, shell

  With --cloud:
  Create a cloud sandbox for an agent.

  Cloud sandboxes have no host workspace, so no path follows the agent.
  Use --type included for the allocation provided by your account, or select a paid
  shape by name. Without --type, the kit or template supplies the sizing unless
  explicit dimensions are requested. A template named with -t / --template
  must already exist in the cloud registry.

  Cloud sandboxes use cloud network policies. Host network and HTTP policies
  do not apply. Set cloud account defaults with
  "sbx --cloud policy init <allow-all|balanced|deny-all>".

  After creation, use "sbx --cloud attach SANDBOX" with the sandbox ID printed
  by create to attach to the agent.

Usage:
  sbx create AGENT|SANDBOX_KIT [PATH...] [flags]

Examples:
  # Create a sandbox for Claude in the current directory
  sbx create claude .

  # Create a sandbox with a custom name
  sbx create --name my-project claude /path/to/project

  # Create with additional read-only workspaces
  sbx create claude . /path/to/docs:ro

  # Mount an additional workspace at a chosen path inside the sandbox
  sbx create claude . /path/to/data:/workspace/data

  # Create without a workspace bind mount
  sbx create claude

  # Create from a local sandbox kit
  sbx create ../path/to/my-agent/

  # Add a mixin from a local directory or ZIP file
  sbx create claude --kit ./my-mixin/
  sbx create claude --kit ./my-mixin.zip

  # Add a mixin from Docker Hub
  sbx create claude --kit org/my-mixin:latest

  # Add a mixin from an OCI reference
  sbx create claude --kit ghcr.io/org/my-mixin:latest

  # Add a mixin from a git repository (git+https:// or git+ssh://, optionally pinned to a ref and/or subdirectory)
  sbx create claude --kit "git+https://github.com/org/repo.git#ref=v1.0&dir=mixins/foo"

  # Run the agent on an in-container clone of the host repo; fetch its commits with git fetch sandbox-<name>
  sbx create --clone claude .

  # Create a cloud sandbox for claude
  sbx --cloud create claude

  # Create a named cloud sandbox with a mixin baked in
  sbx --cloud create --name my-project claude --kit ./my-mixin/

  # Create an included-tier cloud sandbox for claude
  sbx --cloud create --type included claude

  # Create from a template that already exists in the cloud registry
  sbx --cloud create -t TEMPLATE

Flags:
      --allow-network strings       Network pattern to allow for cloud sandbox egress (cloud only; can be specified multiple times)
      --clone                       Run the agent on a private in-container clone of the host Git repository (mounted read-only) instead of bind-mounting the workspace; the agent's commits are accessible via the sandbox-<name> git remote on the host
      --cpus int                    Number of CPUs to allocate to the sandbox (0 = auto: all host CPUs, at most 16 on Linux arm64)
      --deny-network strings        Add a per-sandbox network deny rule at creation time. Can be specified multiple times. The rule applies only to the new sandbox and can be listed or removed later with 'sbx policy ls <NAME>' or 'sbx policy rm network --sandbox <NAME> --resource <HOST>'. Safe under centralized governance because a local deny can only narrow, never widen, egress.
  -e, --env stringArray             Set an environment variable in the sandbox (can be repeated): KEY=VALUE, or a bare KEY to take the value from the current environment
      --env-file stringArray        Read environment variables from a file (can be repeated). --env wins over any file; a later file wins over an earlier one
  -h, --help                        help for create
      --image-ref string            OCI image reference for a cloud sandbox; use --type or both --cpus and --memory (cannot be combined with --template)
      --kit strings                 (Experimental) Additional kit reference (must be a mixin; directory, ZIP, git, or OCI). Can be specified multiple times
      --kit-arg stringArray         (Experimental) Value for an argument the kit declares, as name=value for every kit or kit.name=value for one (can be repeated)
      --kit-args-file stringArray   (Experimental) File of name=value kit arguments, one per line (can be repeated); --kit-arg overrides
  -m, --memory string               Memory limit in binary units (e.g., 512m, 8g). Minimum: 512 MiB. Default: 50% of host memory, clamped to 512 MiB–32 GiB. Maximum: host memory. Warns above 75% of host memory
      --mount stringArray           Bind a host directory to a kit host-mount@1 path (can be repeated): HOST:SANDBOX_PATH. Can only be used when creating a new sandbox.
      --name string                 Name for the sandbox (default: <agent>-<workdir>; 2–63 ASCII letters, numbers, hyphens or periods; each dot-separated part must start and end with a letter or number; periods are rejected with --cloud; 'default' is reserved; on Windows, device names such as 'con' are also reserved)
      --no-progress                 Suppress progress output
      --on-timeout string           What happens when --ttl lapses: 'stop' stops the sandbox in place so it can be started again later, 'restart' keeps it running by stopping and immediately starting it, or 'delete' removes it. Omit the flag and the server stops the sandbox when it can be started again later, and deletes it otherwise. With 'restart' a supplied --ttl must be at least 1h (cloud only).
      --page-size string            Guest kernel page size: 4k, 16k or 64k. Default: the host page size when that kernel is installed, else 4k
      --platform string             Target platform: linux/amd64 or linux/arm64 (cloud only). With --image-ref, omitting it lets the server resolve the platform from the image and the CLI sends the local CPU as a hint for multi-platform images. With --template, omitting it inherits the template platform. With a sandbox kit, the kit's template is built for this platform and cached apart from other platforms; omitting it keeps the server's choice.
      --profile string              Governance profile to assign to the sandbox
  -p, --publish stringArray         Publish a sandbox port to the host (can be repeated): [[HOST_IP:]HOST_PORT:]SANDBOX_PORT[/PROTOCOL]
      --pull string                 Image pull policy (always|missing|never; default: never for saved local snapshots, missing for v3 kit compositions, otherwise always)
      --skills string               Shared skills store mode for the agent's skills directory (e.g. ~/.claude/skills): off, readonly (store linked in read-only, directory stays writable), or readwrite (store mounted over it, writes are shared). Default: readonly, or the configured skills.defaultMode setting.
      --static-mcp strings          MCP server names that form the sandbox's fixed (static) MCP set. Accepts a comma-separated list (--static-mcp notion,atlassian), repeated flags (--static-mcp notion --static-mcp atlassian), or a mix; all forms accumulate into the same set. Use none for a static set with no servers, local sandboxes only. The set is chosen once at creation time. Local sandboxes take names registered with 'sbx mcp add'. Cloud sandboxes resolve names on the cloud MCP gateway.
  -t, --template string             Container image to use for the sandbox (default: agent-specific image)
      --ttl duration                Cloud sandbox time-to-live before it times out (e.g. 30m, 2h, 1h30m; units are case-insensitive), up to your account's maximum, or 'none' for a sandbox with no deadline. 'none' needs an account that allows it and --on-timeout stop, which it selects when the flag is omitted (cloud only; default: server-side)
      --type string                 Cloud sandbox type: included, micro, small, medium, large, xl (cloud only; cannot be combined with --cpus or --memory)
  -v, --volume stringArray          (Experimental) Attach an existing persistent volume, NAME:MOUNTPATH (cloud only, experimental; repeatable)

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx exec --help
```
Description:
  Execute a command in a sandbox. If the sandbox is stopped, it is started first. Or — with --cloud — the cloud sandbox
  ID (sbx_*) or name from "sbx --cloud ls". --user and --no-progress are not supported with --cloud.
  Exec sessions cannot detach; --detach-keys is not supported.

  Exit status is that of the command. sbx exits 125 if it could not run the command,
  for example because the sandbox does not exist. A missing command exits 127,
  unless a cloud backend reports it as an error rather than a status, which exits 125.

Usage:
  sbx exec [flags] SANDBOX COMMAND [ARG...]

Examples:
  # Open a shell inside a sandbox
  sbx exec -it my-sandbox bash

  # Run as root
  sbx exec -u root my-sandbox apt-get update

  # Cloud: run a command in a cloud sandbox by ID or name
  sbx --cloud exec -it sbx_abc123 bash
  sbx --cloud exec -it claude/my-sandbox bash

Flags:
  -e, --env stringArray        Set environment variables
      --env-file stringArray   Read in a file of environment variables
  -h, --help                   help for exec
  -i, --interactive            Keep STDIN open even if not attached
      --no-progress            Suppress progress output
  -t, --tty                    Allocate a pseudo-TTY
  -u, --user string            Username or UID (format: <name|uid>[:<group|gid>])
  -w, --workdir string         Working directory inside the container

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx inspect --help
```
Description:
  Show a human-readable summary of a sandbox: its agent, kits, state, auth mode, workspace and mounts, network policy, secrets, published ports, and active sessions.

  With --cloud, SANDBOX is the cloud sandbox ID (sbx_*) or name from
  "sbx --cloud ls", and the summary reports what the cloud records: template,
  sizing, timeout behavior, and the URL each published port is reached at.

Usage:
  sbx inspect SANDBOX [flags]

Examples:
  sbx inspect my-sandbox
  sbx inspect my-sandbox --format json

  sbx --cloud inspect my-sandbox
  sbx --cloud inspect my-sandbox --format json

Flags:
      --format string   Output format: table, json or yaml
  -h, --help            help for inspect
      --json            Output in JSON format

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx ls --help
```
Description:
  List all sandboxes with their agent, status, published ports, and workspace.

Usage:
  sbx ls [flags]

Aliases:
  ls, list

Examples:
  sbx ls

  # Names only, for scripting
  sbx ls -q

  # Machine-readable output
  sbx ls --format json

Flags:
      --format string   Output format: table, json or yaml
  -h, --help            help for ls
      --json            Output in JSON format
  -q, --quiet           Only display sandbox names

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx move --help
```
Description:
  Move a sandbox between the local host and Docker's hosted Sandboxes service.

  Move captures the sandbox's filesystem as a container image and starts a new
  sandbox from it on the destination. Running processes and in-memory state do
  not travel. The destination sandbox gets a new ID; name it with --name.

  Neither direction deletes the source. Moving to cloud stops the local
  sandbox; restart it with 'sbx run --name <name>'. Moving to local asks the
  cloud source to stop; a refused or unconfirmed stop warns without failing
  the move, and the stop may still be finishing when the move returns.
  'sbx --cloud ls' shows it. A cloud sandbox with no agent is left running.
  A stopped cloud source keeps its ID and state: 'sbx --cloud run <id>'
  resumes it, 'sbx --cloud rm <id>' deletes it.

  A failed or cancelled move restores what it can. It restarts a local source
  that was running and removes the transfer templates it created. The restart
  re-runs the entrypoint; processes you started by hand are not revived. If a
  cleanup step fails, the output names what is left and the command that
  recovers it.

  What does not travel:
    - The workspace bind mount and other host mounts. Files moved to local
      stay inside the sandbox at the image's working directory; copy them out
      with 'sbx cp'.
    - Secrets managed by sbx. The destination uses its own secrets. If a kit
      requires Docker login for inference, the Cloud sandbox uses its owner's
      Docker login for that host. If the kit lock records an inference login,
      even an optional one, move must verify the original kit. If it can't,
      it fails before stopping the local sandbox. Credentials saved in copied
      files still travel.
    - Volumes and environment variables attached to a cloud sandbox, when
      moving to local. A local sandbox's environment is part of its image
      and travels to the cloud.
    - Network rules you added locally. Moving to cloud applies the kit's
      network rules when possible. If move can't apply them, it warns and
      uses the account's cloud network policy. Moving to local starts with
      the host's default policy. Active local L7 (HTTP) rules prompt before
      a move to cloud; --force skips the prompt but keeps the warning.
    - Cloud URLs and host port bindings. Moving to cloud republishes TCP
      ports under new cloud URLs; a port the cloud refuses is skipped with a
      warning. Moving to local saves the published TCP ports and binds them
      on loopback while the sandbox runs. Host ports can change on restart;
      'sbx port ls SANDBOX' shows them. A cloud port published with an
      explicit host binding stops a move to local.

  Sizing and disk:
    - Moving to cloud rounds recorded CPU and memory limits up to a cloud
      shape. Missing limits use cloud defaults with a warning. Limits above
      the largest shape stop the move before anything is captured. Moving to
      local uses local defaults.
    - Moving to local stages downloaded layers in the host's temporary
      directory. Reusing local layers can take up to 32 GiB in addition to
      the local runtime's image storage. If reuse fails, the layers are
      downloaded. If staging runs out of space, the move falls back to the
      export stream.

  The cloud sandbox a move creates expires. The default is the server's TTL,
  typically 1h: stopped in place on expiry when the account and sandbox
  support it, deleted otherwise. Choose with --ttl and --on-timeout;
  '--on-timeout restart' keeps the destination running instead of expiring.
  Extend later with 'sbx --cloud ttl'.

Usage:
  sbx move SANDBOX [flags]

Examples:
  # Move a cloud sandbox down to the local host
  sbx move sbx_abc123 --to local

  # Move a local sandbox up to the cloud
  sbx move my-sandbox --to cloud

  # Give the destination sandbox a custom name
  sbx move sbx_abc123 --to local --name big-refactor

Flags:
  -f, --force               Skip the move confirmation prompt
  -h, --help                help for move
      --name string         Name for the destination sandbox (default: 'moved-' + the source name, with a short unique suffix for cloud destinations or when the local name is taken; an explicit name is used unchanged)
      --on-timeout string   What happens to the destination cloud sandbox when its TTL lapses: 'stop' stops it in place so it can be started again later, 'restart' keeps it running by stopping and immediately starting it, or 'delete' removes it. Not every sandbox supports 'stop', and an explicit request the server refuses fails the move after the source has been stopped and uploaded, so the sandbox is restored but the transfer is spent. With 'restart' a supplied --ttl must be at least 1h. Default: stop when the sandbox supports it, else the server default (delete). Only with --to cloud
      --to string           Destination of the move: 'local' (cloud to local) or 'cloud' (local to cloud)
      --ttl duration        Time-to-live for the destination cloud sandbox (e.g. 30m, 2h; units are case-insensitive), from 15s up to your account's maximum (only with --to cloud; default: server-side)

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx port --help
```
Description:
  Manage sandbox port publishing.

  List, publish, or unpublish the ports of a sandbox.

Usage:
  sbx port COMMAND

Available Commands:
  ls          List published ports
  publish     Publish ports
  unpublish   Unpublish ports

Flags:
  -h, --help   help for port

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx port COMMAND --help" for more information about a command.
```

## sbx prune --help
```
Description:
  Remove all stopped sandboxes and their associated resources.

  Only stopped sandboxes are candidates — a running sandbox is never removed,
  which makes this safe to run habitually. Stop a sandbox first with
  "sbx stop" if you want it pruned. To remove a specific sandbox regardless of
  state, use "sbx rm SANDBOX".

  Use --filter until=TIMESTAMP to narrow the set to sandboxes that stopped before
  TIMESTAMP. The value can be an RFC 3339 timestamp, Unix timestamp, or Go duration
  relative to now (e.g. until=168h keeps anything stopped within the last week).
  A sandbox whose stop time the daemon cannot report is left alone, since how long
  it has been stopped cannot be established.

  Use --dry-run to list the sandboxes that would be removed without deleting
  anything. Add --format json or --format yaml for machine-readable output.

  Pruning requires confirmation; use --force to skip the confirmation prompt
  (for non-interactive scripts) and to remove a sandbox that is in use (e.g. an
  open SSH connection). This action cannot be undone.

  Pruning also removes images from deleted sandboxes if nothing else needs
  them. Unrelated images are left alone. Secrets scoped to each deleted sandbox
  are also removed.

  Local-only: cloud sandboxes expire via their TTL.

Usage:
  sbx prune [flags]

Examples:
  # Show what would be removed
  sbx prune --dry-run

  # Remove without asking
  sbx prune --force

  # Only sandboxes stopped before a point in time
  sbx prune --filter until=2026-01-01T00:00:00Z

Flags:
      --dry-run              List the sandboxes that would be removed without removing them
      --filter stringArray   Filter candidates (supported: until=TIMESTAMP — stopped before TIMESTAMP)
  -f, --force                Skip confirmation prompts and remove even if in use (e.g. an open SSH connection)
      --format string        Output format: table, json or yaml
  -h, --help                 help for prune
      --json                 Output in JSON format

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx rm --help
```
Description:
  Remove one or more sandboxes. With --cloud, pass sandbox IDs (sbx_*) or names from "sbx --cloud ls".

  For local sandboxes, stops them, removes their containers, removes any Git
  remote added to the host repository for them, deletes sandbox state, and
  deletes secrets scoped to each removed sandbox. Host-mount directories and
  kit block volumes eligible for retention survive removal. Before removing a
  sandbox, use "sbx volume ls --sandbox NAME" to see which volumes will be kept.
  Copy any other files you want to keep. To reattach retained volumes, create a
  sandbox with the same name, matching mount paths, and compatible volume
  settings. Use "sbx volume rm" to delete retained volumes. Sandbox removal
  cannot be undone. With --cloud, deletes
  the sandbox in Docker Sandboxes Cloud. This action cannot be undone. Once the
  server accepts the request, rm waits up to 60 seconds per sandbox for the
  deletion. A removal still completing after that exits 0. Verify it later with
  "sbx --cloud ls".

  Removal requires confirmation; use --force to skip confirmation prompts
  (for non-interactive scripts) and to delete a sandbox that is in use
  (e.g. an open SSH connection). Use --all to remove every sandbox. With --cloud, --all is
  intentionally disabled as a safety gate — the blast radius covers every
  sandbox the credential can see, which may include shared or production
  workloads. Pass IDs explicitly in --cloud mode.

Usage:
  sbx rm [SANDBOX...] [flags]

Aliases:
  rm, remove, delete

Examples:
  sbx rm my-sandbox

  # Remove several at once
  sbx rm one two

  # Remove every sandbox without asking
  sbx rm --all --force

  # Remove a cloud sandbox by name or ID
  sbx --cloud rm my-sandbox
  sbx --cloud rm sbx_abc123

  # Remove specific cloud sandboxes without confirmation
  sbx --cloud rm sbx_abc123 sbx_def456 --force

Flags:
      --all             Remove all sandboxes
  -f, --force           Skip confirmation prompts and delete a running sandbox or one in use (e.g. an open SSH connection)
      --format string   Output format: table, json or yaml
  -h, --help            help for rm
      --json            Output in JSON format

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx run --help
```
Description:
  Run an agent in a sandbox, creating the sandbox if it does not already exist.

  The first positional argument identifies the agent to run. It may be a built-in
  agent name or a sandbox kit reference. Sandbox kit references may be local
  directories, ZIP files, git repositories, or OCI references. Relative local
  references must be explicit paths such as ./my-kit or ../my-kit.zip; bare values
  retain their agent or sandbox-name meaning. A kit.shortcuts.<agent> setting (sbx
  settings set kit.shortcuts.claude myorg/claude:latest) makes that agent name
  resolve to the configured kit reference instead for local sandboxes; cloud
  sandboxes ignore it. To re-attach to an existing sandbox
  by name, use --name; the agent positional is optional when the named sandbox
  already exists and is read from its spec.

  Pass agent arguments after the "--" separator. Additional workspaces can be
  provided as extra arguments of the form PATH[:TARGET][:ro]. TARGET is an
  absolute path inside the sandbox; omit it to mount PATH at the same path as on
  the host. Append ":ro" to mount a workspace read-only; a read-only argument may
  name a single file, which holds that one path out of reach inside a workspace
  the sandbox can otherwise write.

  Omit the path to mount the current directory. Pass a path to mount a different
  workspace.

  To create a sandbox without attaching, use "sbx create" instead, or
  pass --detach (-d) to print the sandbox ID and exit without opening an
  interactive session.

  Available agents: claude, codex, copilot, cursor, devin, docker-agent, droid, kiro, opencode, shell

  With --cloud:
  Run an agent in a cloud sandbox, creating the sandbox if it does not already exist.

  The first positional argument identifies the agent to run: a built-in agent
  name or a sandbox kit reference (a local directory, ZIP file, git repository,
  or OCI reference). Relative local references must be explicit paths such as
  ./my-kit or ../my-kit.zip. Cloud sandboxes have no host workspace, so no path
  follows the agent. Pass agent arguments after the "--" separator.

  Running an agent that has existing sandboxes, running or stopped, prompts you
  to pick one to reuse or to create a new one. Pass --new to skip the prompt and
  always create a fresh sandbox. --name NAME reuses and restarts the sandbox of
  that name when it exists and creates it otherwise. A sandbox kit launch always
  creates fresh, as does a launch that bakes a mixin with build content.
  --detach skips the prompt: with --name it restarts that sandbox when it
  exists, otherwise it creates a new one. A non-interactive run without
  --detach is refused, so scripts pass --detach (e.g.
  sbx --cloud run -d claude && sbx --cloud exec ...).

  When the positional argument identifies an existing sandbox, omit --name.

  With --cloud, --env and --env-file only apply when creating a sandbox.
  Existing sandboxes keep their original environment; drop these flags to
  reattach, or pass --new (with an unused --name, if you set one) to create a
  sandbox with the new values.

  When creating a sandbox, use --type included for the allocation provided by your
  account, or select a paid shape by name. An existing sandbox keeps its original
  type. A template named with -t / --template
  must already exist in the cloud registry; the CLI does not upload it. See
  https://docs.docker.com/ai/sandboxes/ for the cloud sandbox model.

Usage:
  sbx run [flags] [AGENT|SANDBOX_KIT] [PATH...] [-- AGENT_ARGS...]

Examples:
  # Create and run a sandbox with claude in the current directory
  sbx run claude

  # Create and run from a local sandbox kit
  sbx run ../path/to/my-agent/

  # Create and run from an OCI sandbox kit
  sbx run ghcr.io/foo/my-agent:latest

  # Add a mixin from a local directory or ZIP file
  sbx run claude --kit ./my-mixin/
  sbx run claude --kit ./my-mixin.zip

  # Add a mixin from Docker Hub
  sbx run claude --kit org/my-mixin:latest

  # Add a mixin from an OCI reference
  sbx run claude --kit ghcr.io/org/my-mixin:latest

  # Add a mixin from a git repository (git+https:// or git+ssh://, optionally pinned to a ref and/or subdirectory)
  sbx run claude --kit "git+https://github.com/org/repo.git#ref=v1.0&dir=mixins/foo"

  # Create and run with additional workspaces (read-only)
  sbx run claude . /path/to/docs:ro

  # Mount an additional workspace at a chosen path inside the sandbox
  sbx run claude . /path/to/data:/workspace/data

  # Re-attach to an existing sandbox by name (agent read from its spec)
  sbx run --name existing-sandbox

  # Re-attach to an existing sandbox by name and verify the expected agent
  sbx run claude --name existing-sandbox

  # Run a sandbox with agent arguments
  sbx run claude -- --continue

  # Run claude in a new cloud sandbox
  sbx --cloud run claude

  # Create a cloud sandbox non-interactively and print its ID
  sbx --cloud run --detach claude

  # Reuse the cloud sandbox of that name, creating it when it does not exist
  sbx --cloud run --name my-project claude

  # Run with agent arguments
  sbx --cloud run claude -- --continue

Flags:
      --allow-network strings       Network pattern to allow for cloud sandbox egress (cloud only; can be specified multiple times)
      --clone                       Run the agent on a private in-container clone of the host Git repository; must be set at sandbox creation time (no-op when re-attaching to an existing clone-mode sandbox)
      --cpus int                    Number of CPUs to allocate to the sandbox (0 = auto: all host CPUs, at most 16 on Linux arm64)
      --deny-network strings        Add a per-sandbox network deny rule at creation time. Can be specified multiple times. The rule applies only to the new sandbox and can be listed or removed later with 'sbx policy ls <NAME>' or 'sbx policy rm network --sandbox <NAME> --resource <HOST>'. Safe under centralized governance because a local deny can only narrow, never widen, egress.
  -d, --detach                      Start the sandbox and print its ID without opening an agent session
      --detach-keys string          Override the detach gesture that leaves the session running (Docker-style, e.g. "ctrl-\", "ctrl-x,ctrl-d"). Default: Ctrl-\. Use this when the default collides with an agent's keymap (cloud only).
  -e, --env stringArray             Set an environment variable in the sandbox (can be repeated): KEY=VALUE, or a bare KEY to take the value from the current environment. Applies to the agent session, so it takes effect on a re-attach too; also baked into the sandbox when this run creates it
      --env-file stringArray        Read environment variables from a file (can be repeated). --env wins over any file; a later file wins over an earlier one. Applies to the agent session, so it takes effect on a re-attach too; also baked into the sandbox when this run creates it
  -h, --help                        help for run
      --image-ref string            OCI image reference for a cloud sandbox; use --type or both --cpus and --memory (cannot be combined with --template)
      --kit strings                 (Experimental) Additional kit reference (must be a mixin; directory, ZIP, git, or OCI). Can be specified multiple times
      --kit-arg stringArray         (Experimental) Value for an argument the kit declares, as name=value for every kit or kit.name=value for one (can be repeated)
      --kit-args-file stringArray   (Experimental) File of name=value kit arguments, one per line (can be repeated); --kit-arg overrides
  -m, --memory string               Memory limit in binary units (e.g., 512m, 8g). Minimum: 512 MiB. Default: 50% of host memory, clamped to 512 MiB–32 GiB. Maximum: host memory. Warns above 75% of host memory
      --mount stringArray           Bind a host directory to a kit host-mount@1 path (can be repeated): HOST:SANDBOX_PATH. Can only be used when creating a new sandbox.
      --name string                 Name for the sandbox (default: <agent>-<workdir>; 2–63 ASCII letters, numbers, hyphens or periods; each dot-separated part must start and end with a letter or number; periods are rejected with --cloud; 'default' is reserved; on Windows, device names such as 'con' are also reserved)
      --new                         Always create a new cloud sandbox instead of prompting to reuse an existing one (cloud only)
      --no-progress                 Suppress progress output
      --on-timeout string           What happens when --ttl lapses: 'stop' stops the sandbox in place so it can be started again later, 'restart' keeps it running by stopping and immediately starting it, or 'delete' removes it. Omit the flag and the server stops the sandbox when it can be started again later, and deletes it otherwise. With 'restart' a supplied --ttl must be at least 1h (cloud only).
      --page-size string            Guest kernel page size: 4k, 16k or 64k. Default: the host page size when that kernel is installed, else 4k. Must be set at sandbox creation time (no-op when re-attaching to an existing sandbox).
      --platform string             Target platform: linux/amd64 or linux/arm64 (cloud only). With --image-ref, omitting it lets the server resolve the platform from the image and the CLI sends the local CPU as a hint for multi-platform images. With --template, omitting it inherits the template platform. With a sandbox kit, the kit's template is built for this platform and cached apart from other platforms; omitting it keeps the server's choice.
      --profile string              Governance profile to assign to the sandbox
  -p, --publish stringArray         Publish a sandbox port to the host (can be repeated): [[HOST_IP:]HOST_PORT:]SANDBOX_PORT[/PROTOCOL]. Applied when the sandbox is created; ignored when re-attaching (use "sbx port publish")
      --pull string                 Image pull policy when creating a sandbox; ignored when reattaching (always|missing|never; default: never for saved local snapshots, missing for v3 kit compositions, otherwise always)
      --rm                          Remove the sandbox after the agent session exits
      --skills string               Shared skills store mode for the agent's skills directory (e.g. ~/.claude/skills): off, readonly (store linked in read-only, directory stays writable), or readwrite (store mounted over it, writes are shared). Default: readonly, or the configured skills.defaultMode setting. Can only be used when creating a new sandbox.
      --static-mcp strings          MCP server names that form the sandbox's fixed (static) MCP set. Accepts a comma-separated list (--static-mcp notion,atlassian), repeated flags (--static-mcp notion --static-mcp atlassian), or a mix; all forms accumulate into the same set. Use none for a static set with no servers, local sandboxes only. The set is chosen once at creation time and cannot be changed when re-attaching to an existing sandbox. Local sandboxes take names registered with 'sbx mcp add'. Cloud sandboxes resolve names on the cloud MCP gateway.
  -t, --template string             Container image to use for the sandbox (default: agent-specific image)
      --ttl duration                Cloud sandbox time-to-live before it times out (e.g. 30m, 2h, 1h30m; units are case-insensitive), up to your account's maximum, or 'none' for a sandbox with no deadline. 'none' needs an account that allows it and --on-timeout stop, which it selects when the flag is omitted (cloud only; default: server-side)
      --type string                 Cloud sandbox type: included, micro, small, medium, large, xl (cloud only; only applies when creating a sandbox; cannot be combined with --cpus or --memory)
  -v, --volume stringArray          (Experimental) Attach an existing persistent volume, NAME:MOUNTPATH (cloud only, experimental; repeatable)
  -w, --workdir string              Directory to start the agent session in: absolute, or relative to the sandbox workspace. Applies to this session only, so it works on a re-attach too

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx stop --help
```
Description:
  Stop one or more running sandboxes without removing them. With --cloud, pass sandbox IDs (sbx_*) or names from "sbx --cloud ls".

  Stopped sandboxes retain their state and can be restarted with "sbx run".

  With --cloud, stop suspends each sandbox in place: its full state (memory +
  disk) is preserved, the host is released, and the sandbox keeps its ID. Stop
  returns once the request is accepted. Watch the sandbox reach the stopped
  state with "sbx --cloud ls".
  Restart it — same ID — with "sbx --cloud attach SANDBOX", with
  "sbx --cloud run AGENT --name NAME" (also non-interactively with --detach),
  or by running its agent again and picking it from the prompt.

  Stop does not create a template and does not delete the sandbox. To capture
  a durable, shareable template from a running sandbox instead, use
  "sbx --cloud template save SANDBOX TAG" (which leaves the sandbox
  running).

Usage:
  sbx stop SANDBOX... [flags]

Examples:
  sbx stop my-sandbox

  # Stop several at once
  sbx stop one two

Flags:
      --format string   Output format: table, json or yaml
  -h, --help            help for stop
      --json            Output in JSON format

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx ttl --help
```
Description:
  Inspect or extend a cloud sandbox's TTL.

  With one argument, prints the current expiration.

  With two arguments — a duration prefixed with '+' followed by a sandbox
  ID or name — extends the TTL by that amount. The server sets the maximum
  remaining time and refuses an extension past it. The server cannot shorten
  an expiration, so DURATION must be positive. Units are Go's duration units
  (h, m, s, ms, us, ns), in either case (+2h, +2H, +1h30m).

  SANDBOX may be given by ID (sbx_*) or name, as shown by "sbx --cloud ls".

  Cloud-only: local sandboxes are not TTL-managed.

Usage:
  sbx ttl [+DURATION] SANDBOX [flags]

Examples:
  # Show the remaining TTL
  sbx --cloud ttl my-sandbox

  # Extend it by two hours
  sbx --cloud ttl +2h my-sandbox

Flags:
      --format string   Output format: table, json or yaml
  -h, --help            help for ttl
      --json            Output in JSON format

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx daemon --help
```
Description:
  Manage sandboxd daemon

Usage:
  sbx daemon COMMAND

Available Commands:
  log-level   Show or change sandboxd's per-category log levels
  logs        Show the sandboxd daemon log
  restart     Restart the sandboxd daemon
  start       Start the sandboxd daemon
  status      Show sandboxd daemon status
  stop        Stop the sandboxd daemon

Flags:
  -h, --help   help for daemon

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx daemon COMMAND --help" for more information about a command.
```

## sbx df --help
```
Description:
  Show disk usage for local images, containers, managed volumes, and the kit registry cache.

  Image totals include stored blobs and snapshots, count shared layers once,
  and include retained data without tags. Active images and volumes are referenced
  by a container, including stopped containers. Active containers are running or
  paused. The kit registry cache total includes registry metadata. Its reclaimable
  estimate counts unused blobs and expired uploads, but not registry metadata.

  Reclaimable space is an estimate for removing unused resources of each type,
  not the space that "sbx prune" alone removes. Detached writable layers are
  included in the container total. Shared filesystem blocks, leases,
  and concurrent activity can reduce or delay space recovered. Host bind mounts,
  logs, and other caches (including Docker build caches) are excluded. Unavailable
  measurements show as unknown.
  Cloud disk usage is not supported.

Usage:
  sbx df [flags]

Examples:
  # Show a disk usage summary
  sbx df

  # Show individual images, containers, and volumes, plus the cache summary
  sbx df --verbose

  # Output in JSON format
  sbx df --format json

Flags:
      --format string   Output format: table, json or yaml
  -h, --help            help for df
      --json            Output in JSON format
  -v, --verbose         Show individual images, containers, and volumes, plus the cache summary, in table output. JSON and YAML always include details.

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx diagnose --help
```
Description:
  Diagnose common issues with your sbx installation

Usage:
  sbx diagnose [flags]

Examples:
  sbx diagnose

  # Print the report as JSON
  sbx diagnose --format json

  # Upload the report to Docker support
  sbx diagnose --upload

Flags:
      --format string   Output format: table, json, yaml or github-issue
  -h, --help            help for diagnose
      --json            Output in JSON format
      --upload          Save a bundle that includes available local diagnostics, even with --cloud, then ask to upload it to Docker support (table format only)

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx mcp --help
```
Description:
  Register and manage MCP servers for use with sandbox sessions.

Usage:
  sbx mcp COMMAND

Available Commands:
  add         Register an MCP server
  auth        Authorize MCP servers
  inspect     Show MCP server details
  load        Load an already-registered MCP server into a sandbox
  ls          List MCP servers
  rm          Remove a registered MCP server
  unload      Unload an MCP server from a running sandbox

Flags:
  -h, --help   help for mcp

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx mcp COMMAND --help" for more information about a command.
```

## sbx policy --help
```
Description:
  Manage persistent access policies for sandboxes.

  Policies contain rules that control what sandboxes can access. Local rules
  can apply globally across all sandboxes or be scoped to one sandbox. Use
  subcommands to allow, deny, list, or remove rules.

  Network rules match the hostname a connection names, such as its TLS SNI or
  HTTP Host. A denied host that shares an address with an allowed host can
  still be reached in three cases. First, on connections the proxy does not
  decrypt, the HTTP Host or :authority inside the encrypted stream is not
  checked. Second, on cleartext HTTP sent through a CONNECT tunnel or without
  HTTP_PROXY, only the first request on each connection has its Host checked.
  Third, a connection that names no host is allowed when any hostname the
  sandbox resolved to that address is allowed, even if another of those
  hostnames is denied.

Usage:
  sbx policy COMMAND

Available Commands:
  allow       Add an allow rule for sandboxes
  approval    Review and respond to pending approvals
  check       Check whether policy allows an access request
  deny        Add a deny rule for sandboxes
  init        Initialize the global network policy
  inspect     Show policy or rule details
  log         Show sandbox policy logs
  ls          List sandbox policies
  profile     Manage policy profiles
  refresh     Force an immediate policy refresh
  reset       Reset policies to defaults
  rm          Remove a policy rule

Flags:
  -h, --help   help for policy

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx policy COMMAND --help" for more information about a command.
```

## sbx reset --help
```
Description:
  Reset Docker Sandboxes to a freshly-installed state.

  This command will:
  - Stop all running sandboxes gracefully (30s timeout)
  - Clear image cache
  - Clear all internal registries
  - Delete all sandbox state
  - Remove all local policy rules
  - Remove the managed SSH configuration
  - Clear the Gordon assistant's sessions and history
  - Delete all stored secrets
  - Sign out of Docker Sandboxes
  - Stop the daemon
  - Remove all state, cache, and config directories

  WARNING: This is destructive and cannot be undone.
  Running agents will be terminated and their work lost.
  Cached images will be deleted and recreated on next use.
  Stored secrets will need to be re-entered.

  Use --preserve-secrets to keep stored secrets.
  By default, you will be prompted to confirm (y/N).
  Use --force to skip the confirmation prompt.

Usage:
  sbx reset [flags]

Examples:
  sbx reset

  # Skip the confirmation prompt and keep stored secrets
  sbx reset --force --preserve-secrets

Flags:
  -f, --force              Skip confirmation prompt
  -h, --help               help for reset
      --preserve-secrets   Keep stored secrets

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx secret --help
```
Description:
  Manage stored secrets for sandbox environments.

  SERVICE SECRETS (e.g. "github", "anthropic", "openai")
    When a sandbox starts, the proxy uses stored secrets to authenticate API
    requests on behalf of the agent. The secret is never exposed directly.
    Scoped globally (shared across all sandboxes) or to a specific sandbox.

  REGISTRY SECRETS (e.g. "ghcr.io", "myregistry.azurecr.io")
    Used to pull private template images and kit artifacts before sandbox
    creation. Unlike service secrets, registry credentials are host-only by
    default. They are not injected into sandboxes unless --all-sandboxes or
    --sandbox is set (the credential never enters the sandbox filesystem).
    Use "sbx secret set --registry <host> --password-stdin" to store them.

Usage:
  sbx secret COMMAND

Aliases:
  secret, secrets

Available Commands:
  import      Import secrets detected in host environment variables
  ls          List stored secrets
  rm          Remove a secret
  set         Create or update a secret
  set-custom  (Experimental) Create or update a custom secret

Flags:
  -h, --help   help for secret

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx secret COMMAND --help" for more information about a command.
```

## sbx settings --help
```
Description:
  View and manage settings for Docker Sandboxes.

  Settings can come from defaults, environment variables, or user overrides.
  These commands use the local daemon to read evaluated values and manage
  overrides, starting it if necessary.

  Most changes take effect within about five seconds. Some require a daemon
  restart.

Usage:
  sbx settings COMMAND

Available Commands:
  get         Get the value of a setting
  ls          List settings
  set         Set a setting override
  unset       Remove a setting override

Flags:
  -h, --help   help for settings

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx settings COMMAND --help" for more information about a command.
```

## sbx template --help
```
Description:
  Manage sandbox templates.

  Templates are saved snapshots of sandboxes that can be reused to create new
  sandboxes with: sbx run --pull never -t TAG AGENT [WORKSPACE]

  With --cloud:
  Manage cloud sandbox templates.

  Reuse a saved template with: sbx --cloud run --template TEMPLATE

  Cloud snapshots and loads typically produce multi-GB artifacts and take
  several minutes. See https://docs.docker.com/ai/sandboxes/ for details.

Usage:
  sbx template COMMAND

Available Commands:
  inspect     Show template details
  load        Load an image from a tar file into the sandbox runtime
  ls          List template images
  prune       Remove unused template images
  rm          Remove a template image
  save        Save a snapshot of the sandbox as a template

Flags:
  -h, --help   help for template

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx template COMMAND --help" for more information about a command.
```

## sbx tui --help
```
Description:
  Open the interactive TUI dashboard

Usage:
  sbx tui [flags]

Examples:
  sbx tui

Flags:
  -h, --help   help for tui

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx volume --help
```
Description:
  Manage retained local Kit storage and persistent cloud volumes.

  Locally, the block volumes a Kit declares with volume@1 belong to a sandbox
  name and survive sandbox removal: a sandbox created under the same name
  reattaches them. Volumes of earlier Kit formats are removed with the sandbox. List them
  with volume ls, and remove them by name with volume rm once the sandbox is
  removed. They are never removed automatically.

  Local volumes are stored on this host only and are not replicated. Losing
  the host disk, or resetting sbx storage, destroys them.

  A Kit volume's size is its capacity limit, 512 MiB when the Kit declares
  none. Host disk space is not reserved: the volume takes space as data is
  written, so it can fill before reaching its size when the host disk is full.

  With --cloud, volumes belong to your cloud account. They provide
  persistent storage that survives across sandbox runs. Data is saved as a
  snapshot when a sandbox exits, not continuously synced. If multiple
  sandboxes mount the same volume concurrently, the last sandbox to exit
  wins and its snapshot overwrites the others.

  Creating and inspecting named volumes requires --cloud.

Usage:
  sbx volume COMMAND

Available Commands:
  create      Create a new persistent volume
  inspect     Show volume details
  ls          List persistent volumes
  rm          Remove persistent volumes

Flags:
  -h, --help   help for volume

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx volume COMMAND --help" for more information about a command.
```

## sbx env --help
```
EXPERIMENTAL: this command may change or be removed in future releases.

Description:
  Manage a sandbox declared in an sbxenv.yaml file. The file selects the agent,
  kits, workspace mounts, environment variables, secrets, and credential bindings.

  Use create to provision the sandbox, run to start or join its agent session,
  exec to run a command, and rm to remove it and its provisioned secrets.
  Use plan to preview changes. Changes require approval; --force skips the prompt.

  Lifecycle commands, command-based secrets, and command-backed MCP servers execute
  on the host with your permissions. Keep secret helpers and their dependencies
  outside writable sandbox mounts, and use absolute helper paths.

  MCP command approval persists across sandbox and daemon restarts. Use
  --skip-host-commands to skip lifecycle commands and disable owned host MCP
  commands until a later "sbx env run" without the flag. If initialize creates
  a missing MCP executable or changes its resolved path, a second approval is
  required before registration or sandbox creation.

  The environment file is mounted read-only by default when shared with the
  sandbox. Set sandboxOptions.writableEnvFiles only when you trust the agent
  to change what future invocations run on the host.

  With --cloud, manage a cloud sandbox from the same file. Host workspace mounts,
  host port bindings, MCP definitions, registry credentials, and unsnapshotted
  dynamic secret sources are unsupported. Clone the project inside the sandbox instead.

  Secrets and bindings are provisioned at creation; changes require recreating
  the sandbox. Removal deletes secrets provisioned by this environment; bindings
  are retained unless --prune-bindings is passed. Use the same cloud target,
  identity, and ordered files for subsequent commands.

  For file syntax and workflows, see:
  https://docs.docker.com/ai/sandboxes/configuration/environment-files/

Usage:
  sbx env COMMAND

Available Commands:
  create      Create a sandbox environment from sbxenv.yaml
  exec        Execute a command inside a sandbox environment
  plan        Show what an environment would change outside the sandbox
  rm          Remove a sandbox environment and its scoped resources
  run         Create (if needed) and attach to a sandbox environment

Flags:
  -h, --help   help for env

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx env COMMAND --help" for more information about a command.
```

## sbx kit --help
```
EXPERIMENTAL: this command may change or be removed in future releases.

Description:
  Manage kit artifacts.

  Kits are declarative YAML artifacts that define sandbox agents or extend them
  with additional credentials, network policies, environment variables, startup
  commands, and files.

Usage:
  sbx kit COMMAND

Available Commands:
  add         Add a mixin to a sandbox (deprecated)
  builder     Manage the kit builder sandbox
  inspect     Show kit artifact details
  pack        Package a directory as a kit artifact
  provenance  Show the SLSA provenance attached to a kit
  pull        Pull a kit artifact from an OCI registry
  push        Push a kit artifact to an OCI registry
  sign        Sign a kit artifact
  validate    Validate a kit artifact
  verify      Verify a kit artifact's signature

Flags:
  -h, --help   help for kit

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx kit COMMAND --help" for more information about a command.
```

## sbx setup --help
```
EXPERIMENTAL: this command may change or be removed in future releases.

Description:
  Detect what is already configured on your host and prepare Docker Sandboxes.

  Agent secrets are detected from the built-in agent kit specs and the
  env vars set on this host, and accepted secrets are imported into the global
  secrets store (the same store as "sbx secret set"). Setup can enable SSH-agent
  forwarding using each client's SSH_AUTH_SOCK, or the native Windows OpenSSH
  agent pipe when that variable is unset. A fixed endpoint can also be configured.

Usage:
  sbx setup [COMMAND]

Available Commands:
  ssh         Set up SSH client config for the sandbox endpoint

Flags:
  -h, --help   help for setup

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx setup COMMAND --help" for more information about a command.
```

## sbx skills --help
```
EXPERIMENTAL: this command may change or be removed in future releases.

Description:
  Manage skills available to agents in Docker Sandboxes.

  Skills are shared across sandboxes by default: the store's entries are linked
  into the agent's skills directory read-only, which stays writable so kits can
  install skills beside them. Linking happens at container start, so editing an
  existing skill is live through the link, while adding a store entry reaches a
  running sandbox only on its next start. Removing one takes effect immediately:
  the link in a running sandbox stops resolving at once, and the next start is
  what clears the stale link away. Use --skills=off when creating a sandbox to
  opt out, or --skills=readwrite to mount the store over that directory so the
  sandbox's own writes are shared.

Usage:
  sbx skills COMMAND

Available Commands:
  add         Add skills from a Git repository
  import      Import skills from supported agent directories
  ls          List installed skills
  rm          Remove installed skills
  update      Update skills added from repositories

Flags:
  -h, --help   help for skills

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx skills COMMAND --help" for more information about a command.
```

## sbx completion --help
```
Description:
  Generate the autocompletion script for sbx for the specified shell.
  See each sub-command's help for details on how to use the generated script.

Usage:
  sbx completion COMMAND

Available Commands:
  bash        Generate the autocompletion script for bash
  fish        Generate the autocompletion script for fish
  powershell  Generate the autocompletion script for powershell
  zsh         Generate the autocompletion script for zsh

Flags:
  -h, --help   help for completion

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead

Use "sbx completion COMMAND --help" for more information about a command.
```

## sbx help --help
```
Description:
  Help provides help for any command in the application.
  Simply type sbx help [path to command] for full details.

Usage:
  sbx help [COMMAND]

Flags:
  -h, --help   help for help

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx login --help
```
Description:
  Sign in to Docker

Usage:
  sbx login [flags]

Examples:
  sbx login

  # Non-interactive sign-in, for CI
  echo "$DOCKER_PAT" | sbx login --username me --password-stdin

Flags:
  -h, --help              help for login
      --password-stdin    Read password or access token from stdin
      --username string   Docker username for non-interactive login

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx logout --help
```
Description:
  Stop running local sandboxes and sign out of Docker

Usage:
  sbx logout [flags]

Examples:
  sbx logout

  # Skip the confirmation prompt
  sbx logout --yes

Flags:
  -h, --help   help for logout
  -y, --yes    Skip confirmation prompt

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```

## sbx version --help
```
Description:
  Show Docker Sandboxes version information

Usage:
  sbx version [flags]

Examples:
  sbx version

  # Include daemon and build details
  sbx version --debug

Flags:
      --format string   Output format: table, json or yaml
  -h, --help            help for version
      --json            Output in JSON format

Global Flags:
      --cloud      Dispatch to Docker Cloud Sandboxes API instead of local sandboxd (supported by a growing set of verbs — run 'sbx --cloud --help' for the current list)
  -D, --debug      Enable debug logging
      --no-input   Never prompt; commands that need an answer fail with the command to run instead
```
