# AGENTS.md

本仓库是一个 Orca 插件（`orca-plugin.json` 在根目录）。面向使用者的介绍、安装与权限说明见 `README.md`（英文，默认）与 `README.zh-CN.md`（简体中文）。

## 结构

- `orca-plugin.json`：manifest（`id: bot-board`，`execution: trusted-worker`，`main: src/worker.ts`，单个 HTML 面板 `board`，5 个设置项，名称/简介/设置项为简洁双语静态文本）。
- `src/worker.ts`：worker 入口，`registerBoardHandlers(orca, deps)` 注册 `board.load` / `board.open`；`deps` 便于测试注入 `runCli`、`openLink`、`now`。worker 只负责数据与稳定错误码，不做界面本地化。
- `src/board.ts`：纯数据逻辑（开放状态过滤、分组排序、计数、告警、KPI、环形图、滞留排行、趋势、历史快照）。为本地化提供结构化字段：`RowView.badgeKey`、`AlertItem.kind/ageMs`、`DwellRow.ageMs`；原有中文字段保留兼容。
- `src/cli.ts`：只读调用 `orca bot list` / `orca bot item list`（默认即只返回四类开放 Items，不传 `--all`；`execFile`，不经过 shell）、深链校验与系统打开器。
- `src/demo.ts`：合成演示数据与演示趋势（虚构角色，不得替换为真实数据）。
- `src/protocol.ts`：面板 ↔ worker 请求类型。
- `src/panel.html` / `panel.css` / `panel.js`：侧边栏 HTML 面板（ES module），通过 `import * as I18n from './i18n.js'` 使用文案与语言解析；`orca.plugin.request('board.load'|'board.open')` 取数与跳转；`orca.settings.get/set/onDidChange` 读写 `language`；不引入外部资源。
- `src/i18n.js`：中英文词典、`resolveLocale`、错误/时长/提示等纯本地化函数（ESM，面板与测试共用）。
- `src/*.test.ts` / `src/i18n.test.js`：`orca plugin test` 用例（`node:test` + `orca/testing`）。
- `src/node.d.ts`：Orca 插件 tsconfig 不带 `@types/node`，这里只声明 worker 用到的 Node API。

## 约束

- 分组固定为 `needs_you` / `in_progress` / `waiting` / `planned`，阈值沿用原看板：等待 ≥24h 超时、20–24h 临近超时、进行中 >4h 停滞；趋势最多 48 点、历史最多 144 条。
- 数据只读：不得调用任何写命令，不修改 Bot / Item / 自动化；插件只写自己的 storage（`history.v1`、`last_items.v1`）与自身 settings（`language`）。
- `board.open` 必须先用正则 `^orca://bot/[A-Za-z0-9_-]{1,128}\?botItem=[1-9]\d{0,9}$` 校验，再核对是否属于当前快照，才交给系统打开器。
- 暴露给面板的错误只能是稳定错误码 + 固定简洁提示；禁止把本机路径、原始 stderr、命令行参数、Bot 名称或 CLI 原始错误文本放进 message/hint/partial 信息（`cli.ts`、`worker.ts` 与测试需保持）。面板按错误码本地化。
- 语言：设置 `language` 为 `auto` / `zh` / `en`，默认 `auto`；`auto` 在 Orca 提供合法 `orca.locale` 时跟随，否则用 `navigator.language`，`zh` 系列回退简中、其余英文、都不可靠回退英文；切换即时生效并写回 settings；`onDidChange` 同步外部修改。英文状态名用 Orca 自身文案：Needs you / In progress / Waiting / Planned。
- 本地化必须覆盖所有界面文案（状态、KPI 提示、告警、刷新/加载/空态/错误/过期快照、图表、时间与相对时长、交互反馈、aria/lang）；**Bot 名称、Item 标题和原始内容保持原文**；`i18n.test.js` 校验中英文键集与占位符一致、英文无中文字符。
- 仓库禁止出现真实看板数据、真实 `data`/`history` 快照、个人主目录等机器路径、真实 Bot 名称/项目名、凭据与真实截图；测试与演示只用 `示例·*` / `demo-*` 合成数据。
- 发布历史必须基于已公开干净提交，提交使用 GitHub noreply 身份（作者与提交人均为 `ljc1160 <ljc1160@users.noreply.github.com>`），不得引入本地旧提交的非公开邮箱；不要修改全局 Git 配置。
- 面板只使用 Orca 注入的 `--orca-*` 主题变量和 `light`/`dark` 类；中英文在 220px 起均无横向溢出。
- 改动后必须通过：

```sh
orca plugin validate .
orca plugin test .
orca plugin check .
npx tsc -p .            # .orca/types 由 orca plugin types . 生成，不提交
```

## 常用命令

```sh
orca plugin types .
orca plugin dev load .
orca plugin open local.bot-board --panel board
orca plugin shot local.bot-board --panel board --theme dark --width 380
orca plugin dev unload .
orca plugin inspect .
orca plugin release-entry .
```

`dev load` / 全新 `install` / 增加权限、新增设置项或更换来源的更新需要用户确认 `--approve <fingerprint>`；同来源且无新增权限的 `plugin update` 保留已有授权。不要在用户未明确同意时代传 `--approve`。

## 发布检查

1. `version` 与 git tag `v<version>` 一致，工作区干净；新版本基于上一个已发布 tag 的干净历史（不合并本地工作 main）；
2. `orca plugin validate .` 通过，`orca plugin inspect .` 的 grants 仅含 `trusted-worker` + `storage:own` + `settings:own` + panel；
3. 审查待发布内容：`git ls-files` 中无真实数据/路径/凭据/截图；
4. 只推送发布分支提交到远端 `main` 与对应 tag，不推本地工作 main、不用 `--all`；
5. 添加 `orca-plugin` topic；`orca plugin release-entry . --json` 输出用于社区目录登记与核对。
