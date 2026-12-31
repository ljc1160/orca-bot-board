// 只读调用本机 orca CLI 读取 Bot 与开放 Items，以及通过系统协议处理器打开 orca:// 深链。

import { execFile, spawn } from 'node:child_process'
import { normalizeOpenItems, type RawOpenItem } from './board'

export class BoardError extends Error {
  code: string
  hint?: string

  constructor(code: string, message: string, hint?: string) {
    super(message)
    this.name = 'BoardError'
    this.code = code
    this.hint = hint
  }
}

export type RunOrca = (args: string[]) => Promise<any>

export function resolveCliCommand(cliPath: string, env: NodeJS.ProcessEnv = process.env): string {
  const trimmed = (cliPath || '').trim()
  if (trimmed) return trimmed
  const fromEnv = (env.ORCA_CLI_COMMAND || '').trim()
  return fromEnv || 'orca'
}

function execFileAsync(command: string, args: string[], options: { timeout: number; maxBuffer: number; windowsHide: boolean; env: NodeJS.ProcessEnv }): Promise<{ stdout: string }> {
  return new Promise((resolve, reject) => {
    execFile(command, args, options, (error, stdout) => {
      if (error) reject(error)
      else resolve({ stdout: String(stdout) })
    })
  })
}

export function makeCliRunner(cliPath: string, env: NodeJS.ProcessEnv = process.env): RunOrca {
  const command = resolveCliCommand(cliPath, env)
  return async (args) => {
    let stdout: string
    try {
      const res = await execFileAsync(command, args, {
        timeout: 15000,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
        env
      })
      stdout = res.stdout
    } catch (e) {
      const err = e as NodeJS.ErrnoException & { killed?: boolean; stderr?: string }
      if (err.code === 'ENOENT') {
        throw new BoardError(
          'cli_unavailable',
          '未找到 orca CLI',
          '请在插件设置「Orca CLI 路径」中填写可执行文件路径，或确认 Orca 已安装且 orca 在 PATH 中。'
        )
      }
      if (err.killed) {
        throw new BoardError('cli_timeout', 'orca 命令执行超时')
      }
      throw new BoardError('cli_failed', 'orca 命令执行失败')
    }
    let data: any
    try {
      data = JSON.parse(stdout.trim())
    } catch {
      throw new BoardError('cli_invalid_output', 'orca 命令输出格式异常')
    }
    if (!data || data.ok !== true) {
      throw new BoardError('cli_error', 'orca 命令返回失败')
    }
    return data.result
  }
}

export type CollectResult = {
  items: RawOpenItem[]
  botCount: number
  failedBots: number
}

export async function collectOpenItems(run: RunOrca, now: number): Promise<CollectResult> {
  const listResult = await run(['bot', 'list', '--json'])
  const bots: any[] = Array.isArray(listResult?.bots) ? listResult.bots : []
  const namedBots = bots.filter((bot) => bot && typeof bot.name === 'string' && bot.name.length > 0)
  const rawItems: unknown[] = []
  let failedBots = 0

  for (const bot of namedBots) {
    const name: string = bot.name
    try {
      let cursor: string | undefined
      for (let page = 0; page < 20; page++) {
        // 默认查询即只返回四类开放 Items（Needs you / In progress / Waiting / Planned）
        const args = ['bot', 'item', 'list', '--bot', name, '--json', '--limit', '100']
        if (cursor) args.push('--cursor', cursor)
        const res = await run(args)
        if (Array.isArray(res?.items)) rawItems.push(...res.items)
        cursor = res?.nextCursor || res?.cursor || undefined
        if (!cursor) break
      }
    } catch {
      failedBots += 1
    }
  }

  return { items: normalizeOpenItems(rawItems, now), botCount: namedBots.length, failedBots }
}

export function openDeepLink(href: string, platform: NodeJS.Platform = process.platform): Promise<void> {
  return new Promise((resolve, reject) => {
    let command: string
    let args: string[]
    if (platform === 'darwin') {
      command = 'open'
      args = [href]
    } else if (platform === 'win32') {
      command = 'cmd'
      args = ['/c', 'start', '', href]
    } else {
      command = 'xdg-open'
      args = [href]
    }
    let settled = false
    const child = spawn(command, args, { stdio: 'ignore', windowsHide: true })
    child.once('error', () => {
      if (settled) return
      settled = true
      reject(new BoardError('open_failed', '无法打开任务链接'))
    })
    child.once('exit', (code) => {
      if (settled) return
      settled = true
      if (code === 0) resolve()
      else reject(new BoardError('open_failed', '无法打开任务链接'))
    })
  })
}
