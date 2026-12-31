import { assert, test } from 'orca/testing'
import {
  buildViewModel,
  computeCounts,
  formatDurationCn,
  formatDurationCompact,
  itemHref,
  itemSince,
  MAX_HISTORY,
  normalizeOpenItems,
  recordHistory,
  sanitizeHistory,
  type HistoryPoint,
  type RawOpenItem
} from './board'

const NOW = Date.UTC(2026, 0, 15, 4, 0, 0)
const HOUR = 3600 * 1000
const MIN = 60 * 1000

function item(over: Partial<RawOpenItem> & Pick<RawOpenItem, 'status' | 'number' | 'title'>): RawOpenItem {
  return {
    owner: '示例·助手',
    botId: 'demo-bot',
    waitAt: 0,
    lastActivityAt: NOW - HOUR,
    createdAt: NOW - 2 * HOUR,
    ...over
  }
}

function fixtureItems(): RawOpenItem[] {
  return [
    item({ status: 'needs_you', number: 1, title: '确认发布说明', botId: 'bot-a', waitAt: NOW - 10 * MIN, lastActivityAt: NOW - 10 * MIN }),
    item({ status: 'needs_you', number: 2, title: '选择配色方案', botId: 'bot-a', waitAt: NOW - HOUR, lastActivityAt: NOW - HOUR }),
    item({ status: 'in_progress', number: 3, title: '接入导出接口', botId: 'bot-b', lastActivityAt: NOW - 2 * HOUR }),
    item({ status: 'in_progress', number: 4, title: '整理回访记录', botId: 'bot-b', lastActivityAt: NOW - 5 * HOUR }),
    item({ status: 'waiting', number: 5, title: '等待法务审核', botId: 'bot-c', waitAt: NOW - 25 * HOUR, lastActivityAt: NOW - 25 * HOUR }),
    item({ status: 'waiting', number: 6, title: '等待沙箱开通', botId: 'bot-c', waitAt: NOW - 21 * HOUR, lastActivityAt: NOW - 21 * HOUR }),
    item({ status: 'waiting', number: 7, title: '等待反馈汇总', botId: 'bot-c', waitAt: NOW - 2 * HOUR, lastActivityAt: NOW - 2 * HOUR }),
    item({ status: 'planned', number: 8, title: '年度复盘模板', botId: 'bot-d', createdAt: NOW - 3 * HOUR }),
    item({ status: 'planned', number: 9, title: '新手引导流程', botId: 'bot-d', createdAt: NOW - HOUR })
  ]
}

test('normalizeOpenItems 只保留四种开放状态并映射字段', () => {
  const raw = [
    { status: 'needs_you', number: 3, title: '待确认', owner: { name: '示例·甲', botId: 'bot-a' }, wait: { at: 123 }, lastActivityAt: 456, createdAt: 789 },
    { status: 'done', number: 4, title: '已完成', owner: { name: '示例·甲', botId: 'bot-a' } },
    { status: 'canceled', number: 5, title: '已取消' },
    { status: 'waiting', number: 'x', title: 7 },
    null,
    'junk'
  ]
  const items = normalizeOpenItems(raw, NOW)
  assert.equal(items.length, 2)
  assert.deepEqual(items[0], {
    owner: '示例·甲',
    botId: 'bot-a',
    number: 3,
    title: '待确认',
    status: 'needs_you',
    waitAt: 123,
    lastActivityAt: 456,
    createdAt: 789
  })
  assert.equal(items[1].number, 0)
  assert.equal(items[1].title, '')
  assert.equal(items[1].createdAt, NOW)
})

test('itemSince 按 wait.at → lastActivityAt → createdAt → now 回退', () => {
  const base = item({ status: 'waiting', number: 1, title: 't' })
  assert.equal(itemSince({ ...base, waitAt: 11 }, NOW), 11)
  assert.equal(itemSince({ ...base, waitAt: 0, lastActivityAt: 22 }, NOW), 22)
  assert.equal(itemSince({ ...base, waitAt: 0, lastActivityAt: 0, createdAt: 33 }, NOW), 33)
  assert.equal(itemSince({ ...base, waitAt: 0, lastActivityAt: 0, createdAt: 0 }, NOW), NOW)
})

test('itemHref 只对合法 botId 与正整数编号生成深链', () => {
  assert.equal(itemHref({ botId: 'bot-a', number: 12 }), 'orca://bot/bot-a?botItem=12')
  assert.equal(itemHref({ botId: 'bad/id', number: 12 }), null)
  assert.equal(itemHref({ botId: '', number: 12 }), null)
  assert.equal(itemHref({ botId: 'bot-a', number: 0 }), null)
})

test('时长格式化保持原看板口径', () => {
  assert.deepEqual(formatDurationCompact(20 * 1000), { num: '刚刚', unit: '' })
  assert.deepEqual(formatDurationCompact(5 * MIN), { num: '5', unit: 'm' })
  assert.deepEqual(formatDurationCompact(90 * MIN), { num: '1.5', unit: 'h' })
  assert.deepEqual(formatDurationCompact(25 * HOUR), { num: '25', unit: 'h' })
  assert.deepEqual(formatDurationCompact(50 * HOUR), { num: '2.1', unit: 'd' })
  assert.equal(formatDurationCn(30 * 1000), '刚刚')
  assert.equal(formatDurationCn(90 * 1000), '1 分钟')
  assert.equal(formatDurationCn(2.5 * HOUR), '2 小时')
  assert.equal(formatDurationCn(26 * HOUR), '1 天 2 小时')
})

test('computeCounts 统计超时、临近超时与停滞', () => {
  const counts = computeCounts(fixtureItems(), NOW)
  assert.deepEqual(counts, {
    needs_you: 2,
    in_progress: 2,
    waiting: 3,
    planned: 2,
    overdue_wait: 1,
    near_wait: 1,
    stalled_progress: 1
  })
})

test('buildViewModel 分组、排序、徽标、告警与图表数据与原看板一致', () => {
  const vm = buildViewModel({
    items: fixtureItems(),
    history: [],
    now: NOW,
    mode: 'live',
    refreshSeconds: 60,
    historyMinutes: 30,
    botCount: 4
  })
  assert.equal(vm.totalOpen, 9)
  assert.equal(vm.hasItems, true)
  assert.equal(vm.sourceLabel, '本机 orca CLI')
  assert.equal(vm.botCount, 4)

  const byKey = Object.fromEntries(vm.groups.map((g) => [g.key, g.items]))
  assert.deepEqual(byKey.needs_you.map((r) => r.number), [2, 1])
  assert.deepEqual(byKey.in_progress.map((r) => r.number), [3, 4])
  assert.deepEqual(byKey.waiting.map((r) => r.number), [7, 6, 5])
  assert.deepEqual(byKey.planned.map((r) => r.number), [9, 8])

  const overdue = byKey.waiting[2]
  assert.equal(overdue.badgeKey, 'overdue')
  assert.equal(overdue.badgeText, '超时')
  assert.equal(overdue.badgeTone, 'bad')
  assert.equal(overdue.rowCls, 'is-over')
  assert.equal(overdue.gaugeCls, 'bad')
  assert.equal(overdue.href, 'orca://bot/bot-c?botItem=5')
  assert.equal(overdue.openable, true)
  assert.match(overdue.aria, /点击在 Orca 中查看详情/)
  assert.ok(Math.abs(overdue.gaugePct - (25 / 48) * 100) < 0.001)
  assert.equal(overdue.thresholdPct, 50)

  const near = byKey.waiting[1]
  assert.equal(near.badgeKey, 'near')
  assert.equal(near.badgeText, '临近超时')
  assert.equal(near.rowCls, 'is-near')
  assert.equal(near.gaugeCls, 'warn')

  const normalWait = byKey.waiting[0]
  assert.equal(normalWait.badgeKey, null)
  assert.equal(normalWait.badgeText, null)
  assert.equal(normalWait.rowCls, '')

  const stalled = byKey.in_progress[1]
  assert.equal(stalled.badgeKey, 'stalled')
  assert.equal(stalled.badgeText, '停滞')
  assert.equal(stalled.gaugeCls, 'warn')

  assert.equal(byKey.in_progress[0].badgeText, null)

  const needs = byKey.needs_you[0]
  assert.equal(needs.badgeKey, 'your_call')
  assert.equal(needs.badgeText, '待拍板')
  assert.equal(needs.badgeTone, 'needs')
  assert.equal(needs.gaugeCls, 'needs')

  assert.ok(vm.alerts)
  assert.equal(vm.alerts.tone, 'bad')
  assert.deepEqual(
    vm.alerts.items.map((a) => a.title),
    ['等待法务审核', '整理回访记录', '等待沙箱开通']
  )
  assert.deepEqual(
    vm.alerts.items.map((a) => a.kind),
    ['waiting_overdue', 'progress_stalled', 'waiting_near']
  )
  assert.equal(vm.alerts.items[0].ageMs, 25 * HOUR)
  assert.equal(vm.alerts.items[1].ageMs, 5 * HOUR)
  assert.equal(vm.alerts.items[2].ageMs, 21 * HOUR)
  assert.match(vm.alerts.items[0].detail, /^等待超时/)
  assert.match(vm.alerts.items[1].detail, /^执行停滞/)
  assert.match(vm.alerts.items[2].detail, /^临近超时/)

  const kpi = Object.fromEntries(vm.kpis.map((k) => [k.key, k]))
  assert.equal(kpi.needs_you.hint, '需你处理')
  assert.equal(kpi.in_progress.hint, '1 项停滞')
  assert.equal(kpi.waiting.hint, '1 项超时')
  assert.equal(kpi.planned.hint, '待启动')
  assert.equal(kpi.planned.zero, false)

  assert.equal(vm.donut.total, 9)
  assert.deepEqual(vm.donut.groups.map((g) => g.count), [2, 2, 3, 2])
  assert.equal(vm.donut.groups[0].pct, 22)

  assert.ok(vm.dwell)
  assert.equal(vm.dwell.rows.length, 5)
  assert.equal(vm.dwell.rows[0].title, '等待法务审核')
  assert.equal(vm.dwell.rows[0].ageMs, 25 * HOUR)
  assert.equal(vm.dwell.rows[0].cls, 'bad')
  assert.equal(vm.dwell.refH, 24)
  assert.ok(Math.abs(vm.dwell.maxH - 25 * 1.15) < 0.001)
  assert.equal(vm.dwell.rows[0].href, 'orca://bot/bot-c?botItem=5')
  assert.ok(Math.abs(vm.dwell.rows[0].pct - (25 / 28.75) * 100) < 0.001)

  assert.equal(vm.trend.points.length, 0)
  assert.equal(vm.trend.maxV, 4)
})

test('buildViewModel 在演示模式下不生成跳转链接，空数据展示空状态', () => {
  const demo = buildViewModel({
    items: fixtureItems(),
    history: [],
    now: NOW,
    mode: 'demo',
    refreshSeconds: 60,
    historyMinutes: 30
  })
  assert.equal(demo.mode, 'demo')
  assert.equal(demo.sourceLabel, '演示数据')
  for (const g of demo.groups) for (const r of g.items) assert.equal(r.href, null)
  assert.equal(demo.dwell?.rows[0].href, null)
  assert.ok(demo.alerts)

  const empty = buildViewModel({
    items: [],
    history: [],
    now: NOW,
    mode: 'live',
    refreshSeconds: 30,
    historyMinutes: 30
  })
  assert.equal(empty.totalOpen, 0)
  assert.equal(empty.hasItems, false)
  assert.equal(empty.alerts, null)
  assert.equal(empty.dwell, null)
  assert.equal(empty.donut.total, 0)
  assert.deepEqual(empty.kpis.map((k) => k.hint), ['无待办', '无任务', '无等待', '无排期'])
  assert.ok(empty.kpis.every((k) => k.zero))
  assert.equal(empty.refreshSeconds, 30)
})

test('buildViewModel 趋势只取最近 48 个采样点并把奇数上限向上取偶', () => {
  const history: HistoryPoint[] = []
  for (let i = 0; i < 60; i++) {
    const ts = NOW - (60 - i) * 30 * MIN
    history.push({
      ts,
      key: `k${i}`,
      label: `${i}`,
      total: i === 59 ? 5 : 4,
      needs_you: 1,
      in_progress: 1,
      waiting: 1,
      planned: i === 59 ? 2 : 1
    })
  }
  const vm = buildViewModel({
    items: [],
    history,
    now: NOW,
    mode: 'live',
    refreshSeconds: 60,
    historyMinutes: 30
  })
  assert.equal(vm.trend.points.length, 48)
  assert.equal(vm.trend.maxV, 6)
  assert.equal(vm.trend.note, '近 48 次采样')
})

test('recordHistory 按分钟去重、按采样间隔追加并限制 144 条', () => {
  const counts = computeCounts(fixtureItems(), NOW)
  const first = recordHistory([], counts, NOW, 30 * MIN)
  assert.equal(first.changed, true)
  assert.equal(first.history.length, 1)
  assert.equal(first.history[0].total, 9)

  const sameMinute = recordHistory(first.history, { ...counts, needs_you: 3 }, NOW + 20 * 1000, 30 * MIN)
  assert.equal(sameMinute.changed, true)
  assert.equal(sameMinute.history.length, 1)
  assert.equal(sameMinute.history[0].needs_you, 3)
  assert.equal(sameMinute.history[0].total, 10)

  const tooSoon = recordHistory(sameMinute.history, counts, NOW + 10 * MIN, 30 * MIN)
  assert.equal(tooSoon.changed, false)
  assert.equal(tooSoon.history.length, 1)

  const later = recordHistory(sameMinute.history, counts, NOW + 31 * MIN, 30 * MIN)
  assert.equal(later.changed, true)
  assert.equal(later.history.length, 2)

  const many: HistoryPoint[] = []
  for (let i = 0; i < MAX_HISTORY; i++) {
    many.push({ ts: i * MIN, key: `k${i}`, label: `${i}`, total: 1, needs_you: 0, in_progress: 1, waiting: 0, planned: 0 })
  }
  const capped = recordHistory(many, counts, MAX_HISTORY * MIN, 1000)
  assert.equal(capped.history.length, MAX_HISTORY)
  assert.equal(capped.history[capped.history.length - 1].ts, MAX_HISTORY * MIN)
  assert.equal(capped.history[0].ts, 1 * MIN)
})

test('sanitizeHistory 过滤脏数据并裁剪长度', () => {
  assert.deepEqual(sanitizeHistory(null), [])
  assert.deepEqual(sanitizeHistory({}), [])
  const raw = [null, 1, { ts: 'x' }, { ts: 1000, total: 3 }, { ts: 2000, key: 'k', label: 'l', total: 1, needs_you: 1, in_progress: 0, waiting: 0, planned: 0 }]
  const clean = sanitizeHistory(raw)
  assert.equal(clean.length, 2)
  assert.equal(clean[0].ts, 1000)
  assert.equal(clean[0].total, 3)
  assert.equal(clean[1].key, 'k')
  const many = Array.from({ length: 200 }, (_, i) => ({ ts: i, total: 0 }))
  assert.equal(sanitizeHistory(many).length, MAX_HISTORY)
})
