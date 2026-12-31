# AGENTS.md

本仓库是一个 Orca 插件（`orca-plugin.json` 在根目录）。面向使用者的介绍、安装与权限说明见 `README.md`。

## 结构

- `orca-plugin.json`：manifest（`id: bot-board`，`execution: trusted-worker`，`main: src/worker.ts`，单个 HTML 面板 `board`，4 个设置项）。
- `src/worker.ts`：worker 入口，`registerBoardHandlers(orca, deps)` 注册 `board.load` / `board.open`；`deps` 便于测试注入 `runCli`、`openLink`、`now`。
- `src/board.ts`：纯数据逻辑（开放状态过滤、分组排序、计数、告警、KPI、环形图、滞留排行、趋势、历史快照）。不依赖 Node/Orca API。
- `src/cli.ts`：只读调用 `orca bot list` / `orca bot item list`（默认即只返回四类开放 Items，不再传 `--all`；`execFile`，不经过 shell）、深链校验与系统打开器。
- `src/demo.ts`：合成演示数据与演示趋势（虚构角色，不得替换为真实数据）。
- `src/protocol.ts`：面板 ↔ worker 请求类型。
- `src/panel.html` / `panel.css` / `panel.js`：侧边栏 HTML 面板，`orca.plugin.request('board.load'|'board.open')` 取数与跳转；不引入外部资源。
- `src/*.test.ts`：`orca plugin test` 用例（`node:test` + `orca/testing`）。
- `src/node.d.ts`：Orca 插件 tsconfig 不带 `@types/node`，这里只声明 worker 用到的 Node API。

## 约束

- 分组固定为 `needs_you` / `in_progress` / `waiting` / `planned`，阈值沿用原看板：等待 ≥24h 超时、20–24h 临近超时、进行中 >4h 停滞；趋势最多 48 点、历史最多 144 条。
- 数据只读：不得调用任何写命令，不修改 Bot / Item / 自动化；插件只写自己的 storage（`history.v1`、`last_items.v1`）。
- `board.open` 必须先用正则 `^orca://bot/[A-Za-z0-9_-]{1,128}\?botItem=[1-9]\d{0,9}$` 校验，再核对是否属于当前快照，才交给系统打开器。
- 暴露给面板的错误只能是稳定错误码 + 固定简洁提示；禁止把本机路径、原始 stderr、命令行参数、Bot 名称或 CLI 原始错误文本放进 message/hint/partial 信息（`cli.ts`、`worker.ts` 与测试需保持）。
- 仓库禁止出现真实看板数据、真实 `data`/`history` 快照、个人主目录等机器路径、真实 Bot 名称/项目名、凭据与真实截图；测试与演示只用 `示例·*` / `demo-*` 合成数据。
- 发布提交使用 GitHub noreply 身份（作者与提交人均为 `ljc1160 <ljc1160@users.noreply.github.com>`），不要修改全局 Git 配置。
- 面板只使用 Orca 注入的 `--orca-*` 主题变量和 `light`/`dark` 类；保持 220px 起无横向溢出。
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

`dev load` / `install` 需要用户确认 `--approve <fingerprint>`；不要在用户未明确同意时代传 `--approve`。

## 发布检查

1. `version` 与 git tag `v<version>` 一致，工作区干净；
2. `orca plugin validate .` 通过，`orca plugin inspect .` 的 grants 仅含 `trusted-worker` + `storage:own` + `settings:own` + panel；
3. 审查待发布内容：`git ls-files` 中无真实数据/路径/凭据/截图；
4. 推送公开仓库、打 tag、添加 `orca-plugin` topic；
5. `orca plugin release-entry . --json` 输出用于社区目录登记。
