# MCP-Permission-Report (generiert)

Quelle: `tools/mcp-curator/permissions.yaml` + `tools/mcp-curator/mcp-tools.json` (Gateway-Tool-Inventar).
Generiert von `tools/mcp-curator/gen-mcp-permissions.py` — **nicht** manuell editieren.
Refresh des Inventars: `python tools/mcp-curator/gen-mcp-permissions.py --snapshot`.

## Zusammenfassung

- Tools im Inventar: **271**
- `allow`: **104**
- `ask`: **106** (auf Vibe/Pi ohne Prompt -> `deny`)
- `deny`: **61**

> Neue Tools, die im Inventar auftauchen und auf keine `allow`/`ask`-Regel
> passen, landen hier unter `deny` — das ist die Drift-Anzeige.

## Effektiv `deny` — Kubernetes (1)

- `configuration_view`

## Effektiv `deny` — Docker (0)

_keine_

## Effektiv `deny` — Browser (4)

- `browser_drop`
- `browser_evaluate`
- `browser_file_upload`
- `browser_run_code_unsafe`

## Effektiv `deny` — IntelliJ/IDE (56)

- `air_set_session_title`
- `apply_patch`
- `compile_inspection_kts`
- `configure_python_interpreter`
- `convert_java_to_kotlin`
- `coverage_get_file`
- `coverage_get_stats`
- `coverage_get_status`
- `coverage_run_configuration`
- `create_changelist`
- `create_new_file`
- `create_notebook`
- `delete_changelist`
- `edit_notebook`
- `execute_code_on_kernel`
- `get_chrome_connect_cli`
- `get_notebook_state`
- `get_profiled_run_output`
- `import_data`
- `inspect_import_file`
- `inspect_import_query`
- `interrupt_notebook`
- `jvm_debug_get_thread_dump`
- `jvm_debug_list_exception_breakpoints`
- `jvm_debug_list_method_breakpoints`
- `jvm_debug_memory_class_snapshot`
- `jvm_debug_memory_closest_gc_roots`
- `jvm_debug_memory_get_instances`
- `jvm_debug_memory_read_fields`
- `jvm_debug_set_exception_breakpoint`
- `jvm_debug_set_method_breakpoint`
- `kill_notebook`
- `list_profiled_runs`
- `list_profiles`
- `mcp-exec`
- `move_changes_to_changelist`
- `optimize_imports`
- `prepare_chrome_auto_connect`
- `profile_call_paths`
- `profile_source_lines`
- `profile_summary`
- `profile_top_frames`
- `read_notebook`
- `read_notebook_cell`
- `reformat_file`
- `rename_refactoring`
- `run_inspection_kts_examples`
- `run_inspection_kts_project`
- `run_notebook_cell`
- `run_with_profiler`
- `set_active_changelist`
- `start_cpu_recording`
- `stop_cpu_recording`
- `stop_profiled_run`
- `take_profile`
- `wait_cell_execution`

## `ask`-Tools (kein Prompt auf Vibe/Pi)

- `browser_annotate`
- `browser_click`
- `browser_close`
- `browser_cookie_clear`
- `browser_cookie_delete`
- `browser_cookie_set`
- `browser_drag`
- `browser_emulate_media`
- `browser_fill_form`
- `browser_handle_dialog`
- `browser_hide_highlight`
- `browser_highlight`
- `browser_hover`
- `browser_localstorage_clear`
- `browser_localstorage_delete`
- `browser_localstorage_set`
- `browser_mouse_click_xy`
- `browser_mouse_down`
- `browser_mouse_drag_xy`
- `browser_mouse_move_xy`
- `browser_mouse_up`
- `browser_mouse_wheel`
- `browser_navigate`
- `browser_navigate_back`
- `browser_network_state_set`
- `browser_pdf_save`
- `browser_press_key`
- `browser_resize`
- `browser_resume`
- `browser_route`
- `browser_select_option`
- `browser_sessionstorage_clear`
- `browser_sessionstorage_delete`
- `browser_sessionstorage_set`
- `browser_set_storage_state`
- `browser_start_recording`
- `browser_start_tracing`
- `browser_start_video`
- `browser_stop_recording`
- `browser_stop_tracing`
- `browser_stop_video`
- `browser_tabs`
- `browser_type`
- `browser_unroute`
- `browser_video_chapter`
- `browser_video_hide_actions`
- `browser_video_show_actions`
- `cancel_sql_query`
- `code-mode`
- `docker_build_image`
- `docker_buildx_build`
- `docker_buildx_create`
- `docker_buildx_prune`
- `docker_buildx_rm`
- `docker_buildx_use`
- `docker_compose_down`
- `docker_compose_pull`
- `docker_compose_up`
- `docker_container_commit`
- `docker_container_exec`
- `docker_container_pause`
- `docker_container_prune`
- `docker_container_unpause`
- `docker_create_container`
- `docker_create_network`
- `docker_create_volume`
- `docker_image_prune`
- `docker_image_tag`
- `docker_network_connect`
- `docker_network_disconnect`
- `docker_network_prune`
- `docker_pull_image`
- `docker_push_image`
- `docker_recreate_container`
- `docker_remove_container`
- `docker_remove_image`
- `docker_remove_network`
- `docker_remove_volume`
- `docker_run_container`
- `docker_start_container`
- `docker_stop_container`
- `docker_system_prune`
- `docker_volume_prune`
- `execute_cross_db_query`
- `execute_run_configuration`
- `execute_sql_query`
- `execute_terminal_command`
- `execute_tool`
- `export_query_result`
- `helm_install`
- `helm_uninstall`
- `pods_delete`
- `pods_exec`
- `pods_run`
- `resources_create_or_update`
- `resources_delete`
- `resources_scale`
- `xdebug_attach_to_process`
- `xdebug_control_session`
- `xdebug_evaluate_expression`
- `xdebug_remove_breakpoints`
- `xdebug_run_to_line`
- `xdebug_set_breakpoints`
- `xdebug_set_breakpoints_muted`
- `xdebug_set_variable`
- `xdebug_start_debugger_session`

## Katalog (Proxy-Curation)

Quelle: `groups` in `tools/mcp-curator/permissions.yaml` + `tools/mcp-curator/mcp-tools.json`; gerendert nach `tools/mcp-curator/mcp-policy.json`.
Aufloesung: `never` -> `lazy` -> `default`; effektives `deny` -> nie beworben.
`ask`-Mode: default=`passthrough`, vibe=`passthrough`, pi=`passthrough` (Vibe/Pi bleiben via lokalem Guard fail-closed).

| Gruppe | Sichtbarkeit | Tools | default beworben |
|---|---:|---:|---:|
| `k8s` | lazy | 24 | 0 |
| `observability` | never | 0 | 0 |
| `docker-compose` | lazy | 6 | 0 |
| `docker-buildx` | lazy | 10 | 0 |
| `docker` | lazy | 18 | 0 |
| `docker-write` | lazy | 26 | 0 |
| `browser` | lazy | 72 | 0 |
| `core` | default | 34 | 22 |
| `debugger` | lazy | 25 | 0 |
| `db` | lazy | 18 | 0 |
| `inspections` | lazy | 8 | 0 |
| `notebook` | never | 10 | 0 |
| `coverage` | never | 4 | 0 |
| `chrome` | never | 2 | 0 |
| `profiler` | never | 12 | 0 |
| `gateway-meta` | never | 2 | 0 |
| `curator` | default | 0 | 0 |

**Default beworbene Tools insgesamt: 22.** `lazy`-Gruppen via `curator_enable_group`; `never`/`deny` werden nie beworben.

## Unkategorisiert (fail-closed -> `never`, bitte zuordnen)

_keine_
