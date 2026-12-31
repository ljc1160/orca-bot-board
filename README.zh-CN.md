# 工作台看板 · Workbench Board（Orca 插件）

[English](./README.md)

在 Orca 右侧边栏只读汇总本机所有 Bot 的开放 Items：**待你确认 / 进行中 / 等待中 / 计划中**（英文：Needs you / In progress / Waiting / Planned）。支持简体中文与英文界面，保留原网页看板的四个分组、状态排序、KPI、告警条、环形分布、滞留排行、历史趋势与 `orca://` 深链跳转，并适配侧边栏宽度（220px 起）与 Orca 明暗主题。

## 语言 / Language

- 面板右上角提供 **自动 / 简体中文 / English** 切换，默认「自动」；切换后界面即时更新，并保存到插件设置 `language`（也可在 Orca 设置 → 插件中修改，面板会同步更新）。
- **自动**：Orca 提供合法可靠的界面语言（`orca.locale`）时跟随 Orca；否则使用运行环境语言（`navigator.language`）；`zh` 系列一律回退简体中文，其余回退英文。两者都不可用（均非法或缺失）时回退英文。
- 覆盖范围：状态标题、计数与 KPI 提示、告警、刷新/加载/空态/错误/过期快照、图表标题与图例、时间与相对时长、交互反馈、无障碍标签（`aria-label` / `lang`）。
- **Bot 名称、Item 标题和原始用户内容始终保留原文**，不翻译也不改写。
- 英文状态名与 Orca 自身保持一致：Needs you / In progress / Waiting / Planned。
- manifest 的插件名称、简介与设置项使用简洁双语静态文本（例如「语言 / Language」）。

## 数据从哪里来

Orca 插件 Host API 目前没有 Bot Items 接口，因此插件用 `trusted-worker`（独立的 Node.js 进程）只读调用与原有看板相同的本机 CLI 命令：

- `orca bot list --json`
- `orca bot item list --bot <name> --json --limit 100`（按游标分页）

`bot item list` 默认只返回四类开放 Items（Needs you / In progress / Waiting / Planned），与 `--all` 的开放项覆盖一致（已用本机 CLI 帮助与全部 Bot 对比验证），因此不传 `--all`。不读取数据库文件，不修改任何 Bot、Item、自动化或其他配置。读到四个开放状态后在插件内完成分组、计数、告警、图表与文案本地化。

## 功能

- **四个分组**：待你确认（待拍板徽标）、进行中（超过 4 小时无活动标「停滞」）、等待中（20–24 小时「临近超时」、≥24 小时「超时」）、计划中。
- **状态总览**：四张 KPI 卡片，可点击跳到对应分组；异常时显示提醒条（超时 / 停滞 / 临近超时）。
- **可视化**：状态分布环形图、滞留时长排行（前 5 条 + 参考线）、开放趋势曲线（最多 48 个采样点）。
- **跳转**：点击任务行或滞留排行条目，在 Orca 中打开对应 Item 详情（`orca://bot/<botId>?botItem=<n>`）。
- **刷新**：面板打开时按「自动刷新间隔」拉取最新数据，右上角可手动刷新；趋势快照按「趋势采样间隔」累积，保存在插件自己的存储里（最多 144 条）。
- **演示模式**：设置中开启「演示数据」后只显示内置合成演示数据，不调用 `orca` CLI，适合首次安装后预览界面。
- **主题与宽度**：使用 Orca 的 `--orca-*` 主题变量和明暗类；在 220px–1000px 宽度下，中英文界面均无横向溢出。

## 安装

需要 Orca `>= 1.4.246` 并已在 设置 → Plugins 中启用插件。

### 从 GitHub 安装（社区版）

```sh
orca plugin install ljc1160/orca-bot-board
```

也可以固定版本：`orca plugin install ljc1160/orca-bot-board@v0.1.0`。

### 从本地文件夹安装

```sh
orca plugin install /path/to/orca-bot-board
```

### 开发调试（不安装，直接加载文件夹）

```sh
orca plugin dev load /path/to/orca-bot-board
orca plugin open local.bot-board --panel board
```

`dev load` / `install` 首次会返回 `approval_required`（退出码 3）并给出指纹与授权清单；确认来源与权限后加上 `--approve <fingerprint>` 才会真正启用。`orca plugin dev unload /path/to/orca-bot-board` 可移除开发加载。

### 从旧版本更新

- 同一来源、且没有新增权限的更新会保留已有授权（Orca `plugin update --help`：`An update that asks for no new access, from the same repository, keeps its approval`）；增加权限、新增设置/命令/快捷方式/面板或切换来源时，Orca 会返回 `approval_required` 并保持当前运行的版本不变，直到确认新的 `--approve <fingerprint>`。
  - 本地目录安装（`local.bot-board`）：`orca plugin update local.bot-board --json` 会重新复制当初安装的文件夹；同源更新需把新版本文件放进该文件夹后执行。
  - GitHub 版本标签或社区目录安装（`ljc1160.bot-board`）：`orca plugin update ljc1160.bot-board --json` 会移动到最新版本标签（如 `v0.1.0`）。
- **本次发布（`v0.1.0`）** 包含中英文双语界面。权限清单保持 `trusted-worker` + `storage:own` + `settings:own` + 面板「工作台看板 · Workbench Board」，并新增声明设置项 `language`（`auto` / `zh` / `en`）。Orca 会把新增设置项或不同来源路径视为新增权限，因此从更早的构建更新时会要求重新确认 `--approve <fingerprint>`；在此之前原有运行版本保持可用，也不会额外安装第二份。

## 权限与来源

本插件使用 `trusted-worker` 执行级别：Orca 会在本机以当前用户身份启动一个独立的 Node.js 进程来运行 `src/worker.ts`。它会：

- 执行 `orca` CLI 的只读命令（`bot list`、`bot item list`），默认取 `ORCA_CLI_COMMAND` 或 PATH 中的 `orca`，也可在设置中填写可执行文件路径；
- 在跳转任务时调用系统 URL 打开器（macOS `open`、Linux `xdg-open`、Windows `cmd /c start`）打开经过校验的 `orca://bot/...` 深链；
- 使用声明的两项能力：`storage:own`（保存趋势快照与最近一次读取结果）、`settings:own`（读取插件设置，包括面板语言）。

不联网、不读取任意文件、不调用其他 Host API。仓库内只包含通用源码、文档与合成演示数据，不含任何真实看板数据、历史快照、个人路径或凭据。

### 「Orca CLI 路径」的执行含义

设置项 `cliPath`（界面名称「Orca CLI 路径 / Orca CLI path」）会被 worker 直接作为可执行文件交给 `execFile` 启动，不经过 shell，因此不会被解析为命令行参数、不会展开 `~` 或环境变量。留空时依次使用环境变量 `ORCA_CLI_COMMAND` 与 PATH 中的 `orca`；填写时请给出可执行文件的绝对路径（或 PATH 中可解析的命令名）。worker 以当前用户身份运行它，并只传入只读参数 `bot list --json`、`bot item list --bot <name> --json --limit 100`。

## 设置

| 设置 | 默认 | 说明 |
| --- | --- | --- |
| 语言 / Language | `auto` | `auto` 跟随 Orca / 运行环境；`zh` 简体中文；`en` English。面板内切换会写回此设置。 |
| 自动刷新间隔（秒） / Refresh interval (s) | `60` | 面板打开时拉取数据的间隔，15–3600。 |
| 趋势采样间隔（分钟） / History interval (min) | `30` | 两次趋势快照的最小间隔，5–720；最多保留 144 条。 |
| Orca CLI 路径 / Orca CLI path | 空 | 留空时依次使用 `ORCA_CLI_COMMAND`、PATH 中的 `orca`；填写后作为可执行文件路径直接执行（不经过 shell）。 |
| 演示数据 / Demo data | 关 | 开启后仅显示合成演示数据，不执行 `orca` CLI。 |

## 刷新与趋势说明

- 面板每次打开会立即读取一次，之后按「自动刷新间隔」自动更新；点击右上角「刷新 / Refresh」强制重读。
- 趋势快照只在成功读取后按「趋势采样间隔」记录（同一分钟内重复读取会更新当前点）。与原网页版由 Bot 自动化每 30 分钟离线生成不同，插件没有后台定时器：面板未打开时不会产生新快照。若读取失败，会回退显示上一次成功的数据并标注「上次数据 / Last data」。
- 原看板固定按 UTC+8 显示时间；插件使用运行 Orca 的本机时区，便于其他安装者使用。
- 原看板的「每小时自动刷新」文案已替换为实际的刷新间隔显示。

## 错误提示与隐私

- 面板只显示稳定的错误码（如 `cli_unavailable`、`cli_timeout`、`cli_failed`、`cli_invalid_output`、`cli_error`、`action_failed`、`invalid_params`）与对应的中/英文简洁提示。
- 不回显完整本机路径、原始 stderr、命令行参数、Bot 名称或 CLI 原始错误文本。
- 单个 Bot 读取失败时继续显示其余数据，只提示失败数量，不列出 Bot 名称。

## 开发

```sh
orca plugin types .      # 生成 .orca/types/ 类型（不提交；首次克隆或修改 manifest 后需运行）
orca plugin validate .
orca plugin test .       # node:test：分组、计数、历史快照、CLI 解析、错误净化、i18n 词典与语言解析、worker 流程
orca plugin check .      # 校验 manifest 与权限声明
npx tsc -p .             # 类型检查（依赖上一步生成的 .orca/types）
orca plugin dev watch . --check --shot .orca/shots
```

## 发布

发布（由维护者在确认后执行）：

1. 推送到公开 GitHub 仓库 `ljc1160/orca-bot-board` 并确认 `version` 与 `orca-plugin.json` 一致；
2. `git tag v<version> && git push --tags`；
3. 为仓库添加 `orca-plugin` topic（社区目录按公开仓库 + topic + `vX.Y.Z` tag 自动收录）；
4. 运行 `orca plugin release-entry . --json`，把输出粘贴到社区目录的收录入口。

## 已知限制

- 仅读取本机 Orca 的 Bot Items；远程/配对主机上的 Bot 不会出现。
- 只会展示上述四种开放状态；没有独立的「已完成未收尾 / 待收尾」分组（与原看板当前口径一致，需要它出现时应先作为开放 Item 存在）。
- 跳转依赖操作系统对 `orca://` 协议的处理；在无桌面环境的机器上会提示打开失败。
- 不在仓库内附带截图；界面验证由 `orca plugin check` / `dev watch --shot` 与本地预览完成。

## 许可

MIT
