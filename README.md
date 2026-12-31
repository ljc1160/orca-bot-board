# Workbench Board · 工作台看板 (Orca plugin)

[简体中文](./README.zh-CN.md)

A read-only Orca sidebar panel that summarizes the open Items of every local Bot: **Needs you / In progress / Waiting / Planned** (Chinese: 待你确认 / 进行中 / 等待中 / 计划中). The interface is available in English and Simplified Chinese, keeps the original four groups, ordering, KPIs, alert bar, donut, dwell ranking, trend chart and `orca://` deep links, and adapts to the sidebar width (from 220px) and Orca's light/dark themes.

## Language

- A **Auto / 简体中文 / English** selector sits in the panel header, defaulting to Auto. Switching updates the panel immediately and is saved to the plugin setting `language` (you can also change it under Orca Settings → Plugins; open panels follow along).
- **Auto**: follows Orca when it provides a valid, reliable UI locale (`orca.locale`); otherwise uses the runtime environment language (`navigator.language`); any `zh-*` tag falls back to Simplified Chinese and everything else to English. If neither source is valid, it falls back to English.
- Localized surfaces: status titles, counts and KPI hints, alerts, refresh/loading/empty states, errors and stale snapshots, chart titles and legends, times and relative durations, interactive feedback and accessibility labels (`aria-label` / `lang`).
- **Bot names, Item titles and raw user content are always shown verbatim** — never translated or rewritten.
- English status names match Orca itself: Needs you / In progress / Waiting / Planned.
- Because manifest names and settings are static text, the plugin name, description and setting labels use concise bilingual labels (for example “语言 / Language”).

## Where the data comes from

Orca's plugin Host API has no Bot Items methods yet, so the plugin uses a `trusted-worker` (a separate Node.js process) to call the same local CLI commands read-only:

- `orca bot list --json`
- `orca bot item list --bot <name> --json --limit 100` (cursor pagination)

`bot item list` returns only the four open Item states by default (Needs you / In progress / Waiting / Planned), which covers exactly the same open items as `--all` (verified against the CLI help and every Bot on the machine), so `--all` is not passed. No database files are read and no Bots, Items, automations or other configuration are modified. Grouping, counts, alerts, charts and all localization happen inside the plugin.

## Features

- **Four groups**: Needs you (with a “Your call” badge), In progress (>4h without activity → “Stalled”), Waiting (20–24h “Near timeout”, ≥24h “Overdue”), Planned.
- **Overview**: four clickable KPI cards that jump to their group, plus an alert bar for overdue / stalled / near-timeout items.
- **Charts**: status donut, top-5 dwell ranking with a reference tick, open-items trend line (up to 48 samples).
- **Deep links**: click a task row or a dwell-rank row to open the Item in Orca (`orca://bot/<botId>?botItem=<n>`).
- **Refresh**: reloads on “Refresh interval” while the panel is open, plus a manual Refresh button; trend snapshots accumulate every “History interval” in the plugin's own storage (up to 144 points).
- **Demo mode**: enabling “Demo data” shows built-in synthetic demo data without calling the `orca` CLI.
- **Themes & width**: uses Orca's `--orca-*` theme variables and light/dark class; both languages fit without horizontal overflow from 220px to 1000px.

## Install

Requires Orca `>= 1.4.246` with plugins enabled under Settings → Plugins.

### From GitHub (community release)

```sh
orca plugin install ljc1160/orca-bot-board
```

Pin a version if you prefer: `orca plugin install ljc1160/orca-bot-board@v0.1.0`.

### From a local folder

```sh
orca plugin install /path/to/orca-bot-board
```

### Development (load the folder without installing)

```sh
orca plugin dev load /path/to/orca-bot-board
orca plugin open local.bot-board --panel board
```

The first `dev load` / `install` exits with `approval_required` (exit code 3) and prints the permissions and a fingerprint; add `--approve <fingerprint>` only after reviewing the source and permissions. `orca plugin dev unload /path/to/orca-bot-board` removes a development load.

### Updating from an older version

- An update from the same source that asks for no new access keeps its existing approval (Orca `plugin update --help`: `An update that asks for no new access, from the same repository, keeps its approval`). An update that grows access, adds settings/commands/shortcuts/panels, or moves to another source fails with `approval_required` and leaves the running version untouched until the new `--approve <fingerprint>` is confirmed.
  - Local-folder install (`local.bot-board`): `orca plugin update local.bot-board --json` re-copies the folder you originally installed from; put the new version into that folder and run it.
  - GitHub tag or community catalog install (`ljc1160.bot-board`): `orca plugin update ljc1160.bot-board --json` moves to the newest version tag (for example `v0.1.0`).
- **This release (`v0.1.0`)** includes the bilingual UI. Its access list stays `trusted-worker`, `storage:own`, `settings:own` and the panel “工作台看板 · Workbench Board”, and it adds the declared `language` setting (`auto` / `zh` / `en`). Orca treats a new declared setting or a different source path as new access, so updating from an earlier build asks for a fresh `--approve <fingerprint>`; the previously running version stays usable until then and no second copy is installed.

## Permissions and source

This plugin uses the `trusted-worker` execution profile: Orca starts a separate Node.js process on this machine as your user to run `src/worker.ts`. It:

- runs read-only `orca` CLI commands (`bot list`, `bot item list`), using `ORCA_CLI_COMMAND` or `orca` on PATH by default, or the executable path configured in settings;
- opens validated `orca://bot/...` deep links through the system URL opener (macOS `open`, Linux `xdg-open`, Windows `cmd /c start`) when you click an item;
- uses two declared capabilities: `storage:own` (trend snapshots and the last successful read) and `settings:own` (plugin settings, including the panel language).

No network access, no arbitrary file reads and no other Host API calls. The repository contains only generic source code, documentation and synthetic demo data — no real board data, history snapshots, personal paths or credentials.

### What the “Orca CLI path” setting means

`cliPath` is passed straight to `execFile` as the executable, without a shell: it is not parsed as command-line arguments and `~` or environment variables are not expanded. When empty, the worker tries `ORCA_CLI_COMMAND` and then `orca` on PATH; when set, provide an absolute path to the executable (or a command name resolvable on PATH). The worker runs it as your user with only the read-only arguments `bot list --json` and `bot item list --bot <name> --json --limit 100`.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| 语言 / Language | `auto` | `auto` follows Orca / the runtime; `zh` Simplified Chinese; `en` English. Switching in the panel writes this setting. |
| 自动刷新间隔（秒） / Refresh interval (s) | `60` | Reload interval while the panel is open, 15–3600. |
| 趋势采样间隔（分钟） / History interval (min) | `30` | Minimum gap between trend snapshots, 5–720; keeps up to 144. |
| Orca CLI 路径 / Orca CLI path | empty | Empty: `ORCA_CLI_COMMAND`, then `orca` on PATH. Set: executed directly as the executable path (no shell). |
| 演示数据 / Demo data | off | Shows only synthetic demo data without running the `orca` CLI. |

## Refresh and history

- The panel reads once when opened, then refreshes every “Refresh interval”; the header Refresh button forces a fresh read.
- A trend snapshot is recorded only after a successful read at most once per “History interval” (repeated reads in the same minute update that point). Unlike the original web board's offline 30-minute Bot automation, the plugin has no background timer: no snapshots accrue while the panel is closed. If a read fails, the last successful data is shown with a “Last data” badge.
- The original board displayed UTC+8; the plugin uses the local time zone of the machine running Orca.
- The original “refreshes hourly” label is replaced with the actual refresh interval.

## Errors and privacy

- The panel shows only stable error codes (e.g. `cli_unavailable`, `cli_timeout`, `cli_failed`, `cli_invalid_output`, `cli_error`, `action_failed`, `invalid_params`) with concise localized messages.
- It never echoes full local paths, raw stderr, command-line arguments, Bot names or raw CLI error text.
- If one Bot fails to load, the rest of the data is still shown and only the failure count is reported — Bot names are not listed.

## Development

```sh
orca plugin types .      # generate .orca/types/ (not committed; run after cloning or changing the manifest)
orca plugin validate .
orca plugin test .       # node:test: grouping, counts, history, CLI parsing, error sanitization, i18n + locale resolution, worker
orca plugin check .      # validate manifest and permissions
npx tsc -p .             # type check (uses .orca/types generated above)
orca plugin dev watch . --check --shot .orca/shots
```

## Releasing

1. Push to the public GitHub repository `ljc1160/orca-bot-board` and keep `version` in `orca-plugin.json` in sync;
2. `git tag v<version> && git push --tags`;
3. Add the `orca-plugin` topic (the community directory lists public repositories with the topic and a `vX.Y.Z` tag automatically);
4. Run `orca plugin release-entry . --json` and paste the output into the community catalog listing entry.

## Known limitations

- Reads only Bot Items on the local Orca host; Bots on remote or paired hosts are not included.
- Shows the four open states above; there is no separate “done but not closed” group (matching the current dashboard definition — such work must be an open Item to appear).
- Deep links rely on the OS handling the `orca://` scheme; on machines without a desktop opener the panel reports a failure.
- No screenshots are bundled in the repository; UI verification uses `orca plugin check` / `dev watch --shot` and local previews.

## License

MIT
