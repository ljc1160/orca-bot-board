import { assert, mockHost, mountWorker, test } from 'orca/testing'
import type { OrcaWorkerApi } from 'orca/worker'
import { BoardError, type RunOrca } from './cli'
import * as main from './worker'
import { registerBoardHandlers, type WorkerSettings } from './worker'

const HOUR = 3600 * 1000
const MIN = 60 * 1000
const T0 = Date.UTC(2026, 0, 15, 4, 0, 0)

const DEFAULT_SETTINGS: WorkerSettings = { refreshSeconds: 60, historyMinutes: 30, cliPath: '', demo: false }

function makeFakeOrca(settings: Record<string, unknown>, storage: Record<string, unknown> = {}) {
  const handlers = new Map<string, (input: any, ctx: any) => any>()
  const store: Record<string, unknown> = { ...storage }
  const logs: string[] = []
  const orca = {
    api: { major: 1, minor: 10 },
    panels: {
      handle(name: string, fn: any) {
        handlers.set(name, fn)
        return { dispose() {} }
      },
      post() {}
    },
    settings: {
      async get() {
        return settings
      },
      async set() {},
      onDidChange() {
        return { dispose() {} }
      }
    },
    storage: {
      async get(k: string) {
        return k in store ? store[k] : null
      },
      async set(k: string, v: unknown) {
        store[k] = v
      },
      async delete(k: string) {
        delete store[k]
      },
      async keys() {
        return Object.keys(store)
      },
      onDidChange() {
        return { dispose() {} }
      }
    },
    secrets: {},
    commands: { register: () => ({ dispose() {} }) },
    events: { on: () => ({ dispose() {} }) },
    hooks: { on: () => ({ dispose() {} }) },
    host: {
      call: async () => {
        throw new Error('unexpected host call')
      }
    },
    grantedCapabilities: ['storage:own', 'settings:own'],
    log(message: string) {
      logs.push(message)
    }
  } as unknown as OrcaWorkerApi
  return {
    orca,
    store,
    logs,
    request(name: string, input?: unknown) {
      const fn = handlers.get(name)
      if (!fn) throw new Error(`no handler ${name}`)
      return fn(input, { panel: { id: 'p1', surface: 'panel', contributionId: 'board' }, signal: new AbortController().signal })
    }
  }
}

type FixtureItem = { status: string; number: number; title: string; waitAt?: number; lastActivityAt?: number; createdAt?: number }

function makeRun(items: () => FixtureItem[], nowRef: () => number) {
  let calls = 0
  const run: RunOrca = async (args) => {
    calls += 1
    if (args[0] === 'bot' && args[1] === 'list') return { bots: [{ name: '示例·甲' }, { name: '示例·乙' }] }
    if (args[1] === 'item') {
      if (args[4] !== '示例·甲') return { items: [] }
      return {
        items: items().map((it) => ({
          status: it.status,
          number: it.number,
          title: it.title,
          owner: { name: '示例·助手', botId: 'bot-a' },
          wait: it.waitAt ? { at: it.waitAt } : undefined,
          lastActivityAt: it.lastActivityAt ?? nowRef(),
          createdAt: it.createdAt ?? nowRef() - HOUR
        }))
      }
    }
    return {}
  }
  return { run, get calls() { return calls } }
}

test('mountWorker：演示模式返回合成看板，不写存储', async () => {
  const host = mockHost({
    capabilities: ['storage:own', 'settings:own'],
    settings: { demo: true, refreshSeconds: 45, historyMinutes: 30, cliPath: '' }
  })
  const worker = await mountWorker(main, { host })
  const res = await worker.request('board.load', { force: false })
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.board.mode, 'demo')
  assert.equal(res.board.refreshSeconds, 45)
  assert.equal(res.board.totalOpen, 8)
  assert.equal(res.board.hasItems, true)
  assert.deepEqual(Object.keys(host.data().storage), [])

  const open = await worker.request('board.open', { href: 'orca://bot/demo-product?botItem=12' })
  assert.deepEqual(open, { opened: false, reason: 'demo' })
  await worker.deactivate()
})

test('live 流程：读取、写入历史快照、30 分钟采样与短缓存', async () => {
  let now = T0
  const items: FixtureItem[] = [
    { status: 'waiting', number: 5, title: '等待法务审核', waitAt: T0 - 25 * HOUR },
    { status: 'in_progress', number: 3, title: '接入导出接口', lastActivityAt: T0 - HOUR }
  ]
  const cli = makeRun(() => items, () => now)
  const fake = makeFakeOrca(DEFAULT_SETTINGS)
  const api = registerBoardHandlers(fake.orca, { runCli: cli.run, now: () => now, openLink: async () => {} })

  const first = await api.load(true)
  assert.equal(first.ok, true)
  if (!first.ok) return
  assert.equal(first.board.mode, 'live')
  assert.equal(first.board.totalOpen, 2)
  assert.equal(first.board.counts.overdue_wait, 1)
  const waiting = first.board.groups.find((g) => g.key === 'waiting')
  assert.equal(waiting?.items[0].href, 'orca://bot/bot-a?botItem=5')
  assert.equal((fake.store['history.v1'] as unknown[]).length, 1)
  assert.ok(fake.store['last_items.v1'])

  // 3 秒内非强制刷新命中缓存
  const callsAfterFirst = cli.calls
  now += 2000
  const cached = await api.load(false)
  assert.equal(cached.ok, true)
  assert.equal(cli.calls, callsAfterFirst)

  // 强制刷新但在同一分钟：替换当前点
  now += 5000
  const sameMinute = await api.load(true)
  assert.equal(sameMinute.ok, true)
  assert.equal((fake.store['history.v1'] as unknown[]).length, 1)

  // 31 分钟后追加新快照
  now = T0 + 31 * MIN
  items.push({ status: 'needs_you', number: 8, title: '确认发布说明', waitAt: now - 5 * MIN })
  const later = await api.load(true)
  assert.equal(later.ok, true)
  if (!later.ok) return
  assert.equal((fake.store['history.v1'] as unknown[]).length, 2)
  assert.equal(later.board.trend.points.length, 2)
  assert.equal(later.board.totalOpen, 3)
})

test('CLI 失败时回退到上次快照并标注 stale', async () => {
  let now = T0
  let fail = false
  const items: FixtureItem[] = [{ status: 'planned', number: 9, title: '年度复盘模板', createdAt: T0 - 2 * HOUR }]
  const baseRun = makeRun(() => items, () => now)
  const run: RunOrca = async (args) => {
    if (fail) throw new BoardError('cli_unavailable', '未找到 orca CLI', '请配置路径')
    return baseRun.run(args)
  }
  const fake = makeFakeOrca(DEFAULT_SETTINGS)
  const api = registerBoardHandlers(fake.orca, { runCli: run, now: () => now, openLink: async () => {} })
  const ok = await api.load(true)
  assert.equal(ok.ok, true)

  fail = true
  now = T0 + 5 * MIN
  const stale = await api.load(true)
  assert.equal(stale.ok, true)
  if (!stale.ok) return
  assert.equal(stale.board.stale, true)
  assert.equal(stale.board.error?.code, 'cli_unavailable')
  assert.equal(stale.board.error?.hint, '请配置路径')
  assert.equal(stale.board.totalOpen, 1)
  assert.equal(stale.board.mode, 'live')
})

test('首次读取就失败时返回错误信息', async () => {
  const fake = makeFakeOrca(DEFAULT_SETTINGS)
  const run: RunOrca = async () => {
    throw new BoardError('cli_unavailable', '未找到 orca CLI', '请配置路径')
  }
  const api = registerBoardHandlers(fake.orca, { runCli: run, now: () => T0, openLink: async () => {} })
  const res = await api.load(true)
  assert.deepEqual(res, { ok: false, error: { code: 'cli_unavailable', message: '未找到 orca CLI', hint: '请配置路径' } })
})

test('board.open 只允许当前快照内的合法 orca:// 深链', async () => {
  const opened: string[] = []
  const items: FixtureItem[] = [{ status: 'needs_you', number: 12, title: '确认发布说明', waitAt: T0 - MIN }]
  const cli = makeRun(() => items, () => T0)
  const fake = makeFakeOrca(DEFAULT_SETTINGS)
  const api = registerBoardHandlers(fake.orca, {
    runCli: cli.run,
    now: () => T0,
    openLink: async (href) => {
      opened.push(href)
    }
  })
  await api.load(true)
  assert.deepEqual(await api.open({ href: 'orca://bot/bot-a?botItem=12' }), { opened: true })
  assert.deepEqual(opened, ['orca://bot/bot-a?botItem=12'])

  await assert.rejects(
    () => api.open({ href: 'https://example.com' }),
    (e: unknown) => e instanceof BoardError && e.code === 'invalid_params'
  )
  await assert.rejects(
    () => api.open({ href: 'orca://bot/bot-a?botItem=0' }),
    (e: unknown) => e instanceof BoardError && e.code === 'invalid_params'
  )
  await assert.rejects(
    () => api.open({ href: 'orca://bot/bot-a?botItem=99' }),
    (e: unknown) => e instanceof BoardError && e.code === 'invalid_params'
  )
  await assert.rejects(() => api.open({}), (e: unknown) => e instanceof BoardError && e.code === 'invalid_params')
  assert.deepEqual(opened, ['orca://bot/bot-a?botItem=12'])
})

test('board.open 在系统打开失败时返回 action_failed', async () => {
  const items: FixtureItem[] = [{ status: 'needs_you', number: 12, title: '确认发布说明', waitAt: T0 - MIN }]
  const cli = makeRun(() => items, () => T0)
  const fake = makeFakeOrca(DEFAULT_SETTINGS)
  const api = registerBoardHandlers(fake.orca, {
    runCli: cli.run,
    now: () => T0,
    openLink: async () => {
      throw new Error('open 失败')
    }
  })
  await api.load(true)
  await assert.rejects(
    () => api.open({ href: 'orca://bot/bot-a?botItem=12' }),
    (e: unknown) => e instanceof BoardError && e.code === 'action_failed' && e.message === '无法打开任务链接'
  )
})

test('非预期异常只返回稳定错误码与简洁提示，不泄露路径、stderr 或 Bot 名', async () => {
  const fake = makeFakeOrca(DEFAULT_SETTINGS)
  const run: RunOrca = async () => {
    throw new Error('Command failed: SENSITIVE_PATH_SENTINEL/bin/orca bot item list --bot 私有 Bot 名\nstderr 原文')
  }
  const api = registerBoardHandlers(fake.orca, { runCli: run, now: () => T0, openLink: async () => {} })
  const res = await api.load(true)
  assert.deepEqual(res, { ok: false, error: { code: 'action_failed', message: '读取看板数据失败' } })
  const serialized = JSON.stringify(res)
  assert.ok(!serialized.includes('SENSITIVE'))
  assert.ok(!serialized.includes('stderr'))
  assert.ok(!serialized.includes('私有'))
  assert.ok(!serialized.includes('bot item'))
})

test('部分 Bot 读取失败时只返回失败数量，不泄露 Bot 名与底层错误', async () => {
  const run: RunOrca = async (args) => {
    if (args[0] === 'bot' && args[1] === 'list') return { bots: [{ name: '私有 Bot 甲' }, { name: '示例·乙' }] }
    if (args[1] === 'item') {
      if (args[4] === '私有 Bot 甲') throw new BoardError('cli_failed', 'stderr 原文 SENSITIVE_PATH_SENTINEL')
      return {
        items: [{ status: 'needs_you', number: 3, title: '确认发布说明', owner: { name: '示例·乙', botId: 'bot-b' }, lastActivityAt: T0 - MIN }]
      }
    }
    return {}
  }
  const fake = makeFakeOrca(DEFAULT_SETTINGS)
  const api = registerBoardHandlers(fake.orca, { runCli: run, now: () => T0, openLink: async () => {} })
  const res = await api.load(true)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.board.partialFailures, 1)
  assert.equal(res.board.totalOpen, 1)
  const serialized = JSON.stringify(res)
  assert.ok(!serialized.includes('私有 Bot 甲'))
  assert.ok(!serialized.includes('stderr'))
  assert.ok(!serialized.includes('SENSITIVE'))
})

test('设置值越界时回退到安全范围', async () => {
  const cli = makeRun(() => [], () => T0)
  const fake = makeFakeOrca({ demo: false, refreshSeconds: 1, historyMinutes: 99999, cliPath: 123 })
  const api = registerBoardHandlers(fake.orca, { runCli: cli.run, now: () => T0, openLink: async () => {} })
  const res = await api.load(true)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.board.refreshSeconds, 15)
  assert.equal(res.board.historyMinutes, 720)
  assert.equal(res.board.totalOpen, 0)
  assert.equal(res.board.hasItems, false)
})
