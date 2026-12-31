// 插件 worker：只读采集本机 Bot Items，维护趋势快照，并响应面板请求。

import './protocol'
import type { OrcaWorkerApi } from 'orca/worker'
import {
  buildViewModel,
  computeCounts,
  itemHref,
  recordHistory,
  sanitizeHistory,
  type BoardErrorInfo,
  type HistoryPoint,
  type LoadResult,
  type RawOpenItem
} from './board'
import { BoardError, collectOpenItems, makeCliRunner, openDeepLink, type RunOrca } from './cli'
import { demoHistory, demoItems } from './demo'

const HISTORY_KEY = 'history.v1'
const LAST_ITEMS_KEY = 'last_items.v1'
const CACHE_TTL_MS = 3000
const DEEPLINK_RE = /^orca:\/\/bot\/[A-Za-z0-9_-]{1,128}\?botItem=[1-9]\d{0,9}$/

export type WorkerSettings = {
  refreshSeconds: number
  historyMinutes: number
  cliPath: string
  demo: boolean
}

export type WorkerDeps = {
  runCli?: RunOrca
  openLink?: (href: string) => Promise<void>
  now?: () => number
  platform?: NodeJS.Platform
}

type StoredLast = { items: RawOpenItem[]; botCount: number; collectedAt: number }

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback
  return Math.min(max, Math.max(min, n))
}

async function readSettings(orca: OrcaWorkerApi): Promise<WorkerSettings> {
  let raw: Record<string, unknown> = {}
  try {
    raw = ((await orca.settings.get()) ?? {}) as Record<string, unknown>
  } catch {
    raw = {}
  }
  return {
    refreshSeconds: clampInt(raw.refreshSeconds, 60, 15, 3600),
    historyMinutes: clampInt(raw.historyMinutes, 30, 5, 720),
    cliPath: typeof raw.cliPath === 'string' ? raw.cliPath : '',
    demo: raw.demo === true
  }
}

function toErrorInfo(e: unknown): BoardErrorInfo {
  if (e instanceof BoardError) return { code: e.code, message: e.message, hint: e.hint }
  return { code: 'action_failed', message: '读取看板数据失败' }
}

function isStoredLast(value: unknown): value is StoredLast {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return Array.isArray(v.items)
}

export function registerBoardHandlers(orca: OrcaWorkerApi, deps: WorkerDeps = {}) {
  const now = deps.now ?? (() => Date.now())
  const openLink = deps.openLink ?? ((href: string) => openDeepLink(href, deps.platform))
  let cache: { at: number; result: LoadResult } | null = null
  let allowedHrefs = new Set<string>()

  const log = (message: string) => {
    try {
      if (typeof orca.log === 'function') orca.log(message)
    } catch {
      // 日志失败不影响主流程
    }
  }

  async function readHistory(): Promise<HistoryPoint[]> {
    try {
      return sanitizeHistory(await orca.storage.get(HISTORY_KEY))
    } catch {
      return []
    }
  }

  async function readLast(): Promise<StoredLast | null> {
    try {
      const value = await orca.storage.get(LAST_ITEMS_KEY)
      return isStoredLast(value) ? value : null
    } catch {
      return null
    }
  }

  async function loadLive(settings: WorkerSettings, force: boolean): Promise<LoadResult> {
    const t = now()
    if (!force && cache && t - cache.at < CACHE_TTL_MS) return cache.result

    const history = await readHistory()
    const run = deps.runCli ?? makeCliRunner(settings.cliPath)

    try {
      const collected = await collectOpenItems(run, t)
      const counts = computeCounts(collected.items, t)
      const updated = recordHistory(history, counts, t, settings.historyMinutes * 60000)
      if (updated.changed) {
        try {
          await orca.storage.set(HISTORY_KEY, updated.history)
        } catch {
          log('保存趋势快照失败')
        }
      }
      try {
        await orca.storage.set(LAST_ITEMS_KEY, {
          items: collected.items,
          botCount: collected.botCount,
          collectedAt: t
        })
      } catch {
        log('保存最近快照失败')
      }
      allowedHrefs = new Set(collected.items.map(itemHref).filter((h): h is string => Boolean(h)))
      const board = buildViewModel({
        items: collected.items,
        history: updated.history,
        now: t,
        mode: 'live',
        refreshSeconds: settings.refreshSeconds,
        historyMinutes: settings.historyMinutes,
        partialFailures: collected.failedBots,
        botCount: collected.botCount
      })
      const result: LoadResult = { ok: true, board }
      cache = { at: t, result }
      return result
    } catch (e) {
      const error = toErrorInfo(e)
      const last = await readLast()
      if (last) {
        allowedHrefs = new Set(last.items.map(itemHref).filter((h): h is string => Boolean(h)))
        const board = buildViewModel({
          items: last.items,
          history,
          now: t,
          mode: 'live',
          stale: true,
          error,
          refreshSeconds: settings.refreshSeconds,
          historyMinutes: settings.historyMinutes,
          botCount: last.botCount
        })
        const result: LoadResult = { ok: true, board }
        cache = { at: t, result }
        return result
      }
      const result: LoadResult = { ok: false, error }
      cache = { at: t, result }
      return result
    }
  }

  async function load(force = false): Promise<LoadResult> {
    const settings = await readSettings(orca)
    if (settings.demo) {
      const t = now()
      allowedHrefs = new Set()
      const board = buildViewModel({
        items: demoItems(t),
        history: demoHistory(t),
        now: t,
        mode: 'demo',
        refreshSeconds: settings.refreshSeconds,
        historyMinutes: settings.historyMinutes
      })
      return { ok: true, board }
    }
    return loadLive(settings, force)
  }

  async function open(input: unknown): Promise<{ opened: boolean; reason?: 'demo' }> {
    const settings = await readSettings(orca)
    if (settings.demo) return { opened: false, reason: 'demo' }
    const href = input && typeof input === 'object' ? (input as Record<string, unknown>).href : undefined
    if (typeof href !== 'string' || !DEEPLINK_RE.test(href)) {
      throw new BoardError('invalid_params', '无效的任务链接')
    }
    if (!allowedHrefs.has(href)) {
      cache = null
      const res = await load(true)
      if (!res.ok || !allowedHrefs.has(href)) {
        throw new BoardError('invalid_params', '该任务已不在当前看板中')
      }
    }
    try {
      await openLink(href)
    } catch {
      throw new BoardError('action_failed', '无法打开任务链接')
    }
    return { opened: true }
  }

  orca.panels.handle('board.load', async (input) => {
    const force = Boolean(input && typeof input === 'object' && (input as Record<string, unknown>).force === true)
    return load(force)
  })

  orca.panels.handle('board.open', async (input) => open(input))

  return { load, open }
}

export default function activate(orca: OrcaWorkerApi): void {
  registerBoardHandlers(orca)
}
