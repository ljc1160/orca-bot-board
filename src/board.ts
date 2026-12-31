// 看板纯数据逻辑：分组、计数、排序、历史快照与渲染视图模型（不依赖 Orca 运行时，可单测）。

export const WAIT_TIMEOUT_MS = 24 * 3600 * 1000
export const WAIT_NEAR_MS = 20 * 3600 * 1000
export const PROGRESS_STALL_MS = 4 * 3600 * 1000
export const MAX_HISTORY = 144
export const TREND_POINTS = 48

export type GroupKey = 'needs_you' | 'in_progress' | 'waiting' | 'planned'

export type GroupDef = {
  key: GroupKey
  title: string
  cls: 'needs' | 'progress' | 'waiting' | 'planned'
  scaleH: number
  thresholdH: number | null
}

export const GROUPS: readonly GroupDef[] = [
  { key: 'needs_you', title: '待你确认', cls: 'needs', scaleH: 48, thresholdH: null },
  { key: 'in_progress', title: '进行中', cls: 'progress', scaleH: 12, thresholdH: 4 },
  { key: 'waiting', title: '等待中', cls: 'waiting', scaleH: 48, thresholdH: 24 },
  { key: 'planned', title: '计划中', cls: 'planned', scaleH: 48, thresholdH: null }
]

const GROUP_BY_KEY: Record<GroupKey, GroupDef> = Object.fromEntries(
  GROUPS.map((g) => [g.key, g])
) as Record<GroupKey, GroupDef>

export type RawOpenItem = {
  owner: string
  botId: string
  number: number
  title: string
  status: GroupKey
  waitAt: number
  lastActivityAt: number
  createdAt: number
}

export type Counts = {
  needs_you: number
  in_progress: number
  waiting: number
  planned: number
  overdue_wait: number
  near_wait: number
  stalled_progress: number
}

export type HistoryPoint = {
  ts: number
  key: string
  label: string
  total: number
  needs_you: number
  in_progress: number
  waiting: number
  planned: number
}

export type BoardErrorInfo = { code: string; message: string; hint?: string }

export type BadgeTone = 'needs' | 'warn' | 'bad'
export type BadgeKey = 'overdue' | 'near' | 'stalled' | 'your_call'
export type GaugeCls = 'needs' | 'progress' | 'waiting' | 'planned' | 'warn' | 'bad'

export type RowView = {
  owner: string
  number: number
  title: string
  href: string | null
  openable: boolean
  since: number
  ageMs: number
  ageNum: string
  ageUnit: string
  ageText: string
  badgeKey: BadgeKey | null
  badgeText: string | null
  badgeTone: BadgeTone | null
  rowCls: '' | 'is-over' | 'is-near'
  gaugeCls: GaugeCls
  gaugePct: number
  thresholdPct: number | null
  aria: string
  sinceTitle: string
}

export type GroupView = {
  key: GroupKey
  title: string
  cls: GroupDef['cls']
  items: RowView[]
}

export type KpiView = {
  key: GroupKey
  title: string
  cls: GroupDef['cls']
  count: number
  hint: string
  zero: boolean
}

export type AlertKind = 'waiting_overdue' | 'progress_stalled' | 'waiting_near'

export type AlertItem = { title: string; detail: string; kind: AlertKind; ageMs: number }

export type AlertView = { tone: 'bad' | 'warn'; items: AlertItem[] }

export type DonutGroup = {
  key: GroupKey
  title: string
  cls: GroupDef['cls']
  count: number
  pct: number
  zero: boolean
}

export type DwellRow = {
  title: string
  shortTitle: string
  owner: string
  ageMs: number
  number: number
  href: string | null
  cls: GaugeCls
  ageNum: string
  ageUnit: string
  pct: number
}

export type DwellView = {
  rows: DwellRow[]
  refH: number
  maxH: number
  refPct: number
}

export type TrendView = {
  points: HistoryPoint[]
  maxV: number
  note: string
}

export type BoardView = {
  mode: 'live' | 'demo'
  stale: boolean
  error: BoardErrorInfo | null
  partialFailures: number
  generatedAt: number
  generatedLabel: string
  generatedFull: string
  totalOpen: number
  counts: Counts
  kpis: KpiView[]
  alerts: AlertView | null
  donut: { total: number; groups: DonutGroup[] }
  dwell: DwellView | null
  trend: TrendView
  groups: GroupView[]
  hasItems: boolean
  refreshSeconds: number
  historyMinutes: number
  sourceLabel: string
  botCount: number
}

export type LoadResult =
  | { ok: true; board: BoardView }
  | { ok: false; error: BoardErrorInfo }

const BOT_ID_RE = /^[A-Za-z0-9_-]{1,128}$/

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function localMinuteKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function localShortLabel(ms: number): string {
  const d = new Date(ms)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function localTimeLabel(ms: number): string {
  return localMinuteKey(ms)
}

export function localFullLabel(ms: number): string {
  const d = new Date(ms)
  return `${localMinuteKey(ms)}:${pad2(d.getSeconds())}`
}

function toEpoch(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

export function itemSince(it: RawOpenItem, now: number): number {
  return it.waitAt || it.lastActivityAt || it.createdAt || now
}

export function itemHref(it: Pick<RawOpenItem, 'botId' | 'number'>): string | null {
  if (!BOT_ID_RE.test(it.botId)) return null
  if (!Number.isInteger(it.number) || it.number <= 0) return null
  return `orca://bot/${it.botId}?botItem=${it.number}`
}

export function normalizeOpenItems(rawItems: unknown[], now: number): RawOpenItem[] {
  const out: RawOpenItem[] = []
  if (!Array.isArray(rawItems)) return out
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue
    const it = raw as Record<string, unknown>
    const status = it.status
    if (typeof status !== 'string' || !(status in GROUP_BY_KEY)) continue
    const owner = (it.owner ?? {}) as Record<string, unknown>
    const number = typeof it.number === 'number' && Number.isFinite(it.number) ? it.number : 0
    const wait = (it.wait ?? {}) as Record<string, unknown>
    out.push({
      owner: typeof owner.name === 'string' ? owner.name : '',
      botId: typeof owner.botId === 'string' ? owner.botId : '',
      number,
      title: typeof it.title === 'string' ? it.title : '',
      status: status as GroupKey,
      waitAt: toEpoch(wait.at),
      lastActivityAt: toEpoch(it.lastActivityAt),
      createdAt: toEpoch(it.createdAt) || now
    })
  }
  return out
}

export function formatDurationCompact(ageMs: number): { num: string; unit: string } {
  const m = Math.max(0, ageMs) / 60000
  const mins = Math.floor(m)
  if (mins < 1) return { num: '刚刚', unit: '' }
  if (mins < 60) return { num: String(mins), unit: 'm' }
  const h = Math.max(0, ageMs) / 3600000
  if (h < 48) return { num: trimZero(h.toFixed(1)), unit: 'h' }
  return { num: trimZero((h / 24).toFixed(1)), unit: 'd' }
}

function trimZero(s: string): string {
  return s.replace(/\.0$/, '')
}

export function formatDurationCn(ageMs: number): string {
  const m = Math.floor(Math.max(0, ageMs) / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return `${m} 分钟`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} 小时`
  return `${Math.floor(h / 24)} 天 ${h % 24} 小时`
}

export function sanitizeHistory(raw: unknown): HistoryPoint[] {
  if (!Array.isArray(raw)) return []
  const out: HistoryPoint[] = []
  for (const p of raw) {
    if (!p || typeof p !== 'object') continue
    const v = p as Record<string, unknown>
    if (typeof v.ts !== 'number' || !Number.isFinite(v.ts)) continue
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0)
    out.push({
      ts: v.ts,
      key: typeof v.key === 'string' ? v.key : localMinuteKey(v.ts),
      label: typeof v.label === 'string' ? v.label : localShortLabel(v.ts),
      total: num(v.total),
      needs_you: num(v.needs_you),
      in_progress: num(v.in_progress),
      waiting: num(v.waiting),
      planned: num(v.planned)
    })
  }
  return out.slice(-MAX_HISTORY)
}

export function recordHistory(
  history: HistoryPoint[],
  counts: Counts,
  now: number,
  intervalMs: number
): { history: HistoryPoint[]; changed: boolean } {
  const point: HistoryPoint = {
    ts: now,
    key: localMinuteKey(now),
    label: localShortLabel(now),
    total: counts.needs_you + counts.in_progress + counts.waiting + counts.planned,
    needs_you: counts.needs_you,
    in_progress: counts.in_progress,
    waiting: counts.waiting,
    planned: counts.planned
  }
  const next = history.slice()
  const last = next[next.length - 1]
  if (last && last.key === point.key) {
    next[next.length - 1] = point
    return { history: next, changed: true }
  }
  if (!last || now - last.ts >= intervalMs) {
    next.push(point)
    return { history: next.slice(-MAX_HISTORY), changed: true }
  }
  return { history: next, changed: false }
}

export function computeCounts(items: RawOpenItem[], now: number): Counts {
  const counts: Counts = {
    needs_you: 0,
    in_progress: 0,
    waiting: 0,
    planned: 0,
    overdue_wait: 0,
    near_wait: 0,
    stalled_progress: 0
  }
  for (const it of items) {
    counts[it.status] += 1
    const age = now - itemSince(it, now)
    if (it.status === 'waiting' && age >= WAIT_TIMEOUT_MS) counts.overdue_wait += 1
    if (it.status === 'waiting' && age >= WAIT_NEAR_MS && age < WAIT_TIMEOUT_MS) counts.near_wait += 1
    if (it.status === 'in_progress' && now - (it.lastActivityAt || now) > PROGRESS_STALL_MS) {
      counts.stalled_progress += 1
    }
  }
  return counts
}

function sortGroup(key: GroupKey, items: RawOpenItem[], now: number): RawOpenItem[] {
  const list = items.slice()
  if (key === 'waiting') list.sort((a, b) => itemSince(b, now) - itemSince(a, now))
  else if (key === 'in_progress') list.sort((a, b) => b.lastActivityAt - a.lastActivityAt)
  else if (key === 'needs_you') list.sort((a, b) => itemSince(a, now) - itemSince(b, now))
  else list.sort((a, b) => b.createdAt - a.createdAt)
  return list
}

function buildRow(it: RawOpenItem, g: GroupDef, now: number, allowLinks: boolean): RowView {
  const since = itemSince(it, now)
  const ageMs = Math.max(0, now - since)
  const ageH = ageMs / 3600000
  let badgeKey: BadgeKey | null = null
  let badgeText: string | null = null
  let badgeTone: BadgeTone | null = null
  let rowCls: RowView['rowCls'] = ''
  if (it.status === 'waiting') {
    if (ageMs >= WAIT_TIMEOUT_MS) {
      badgeKey = 'overdue'
      badgeText = '超时'
      badgeTone = 'bad'
      rowCls = 'is-over'
    } else if (ageMs >= WAIT_NEAR_MS) {
      badgeKey = 'near'
      badgeText = '临近超时'
      badgeTone = 'warn'
      rowCls = 'is-near'
    }
  } else if (it.status === 'in_progress') {
    if (ageMs > PROGRESS_STALL_MS) {
      badgeKey = 'stalled'
      badgeText = '停滞'
      badgeTone = 'warn'
      rowCls = 'is-near'
    }
  } else if (it.status === 'needs_you') {
    badgeKey = 'your_call'
    badgeText = '待拍板'
    badgeTone = 'needs'
  }
  const compact = formatDurationCompact(ageMs)
  const pct = Math.max(ageMs > 0 ? 2 : 0, Math.min(100, (ageH / g.scaleH) * 100))
  const gaugeCls: GaugeCls = rowCls === 'is-over' ? 'bad' : rowCls === 'is-near' ? 'warn' : g.cls
  const href = allowLinks ? itemHref(it) : null
  const ageText = formatDurationCn(ageMs)
  const aria = `${it.owner} ${it.title}，${ageText}${href ? '，点击在 Orca 中查看详情' : ''}`
  return {
    owner: it.owner,
    number: it.number,
    title: it.title,
    href,
    openable: Boolean(href),
    since,
    ageMs,
    ageNum: compact.num,
    ageUnit: compact.unit,
    ageText,
    badgeKey,
    badgeText,
    badgeTone,
    rowCls,
    gaugeCls,
    gaugePct: pct,
    thresholdPct: g.thresholdH ? (g.thresholdH / g.scaleH) * 100 : null,
    aria,
    sinceTitle: `自 ${localTimeLabel(since)} 起 · ${ageText}`
  }
}

export type BuildViewArgs = {
  items: RawOpenItem[]
  history: HistoryPoint[]
  now: number
  mode: 'live' | 'demo'
  refreshSeconds: number
  historyMinutes: number
  stale?: boolean
  error?: BoardErrorInfo | null
  partialFailures?: number
  botCount?: number
}

export function buildViewModel(args: BuildViewArgs): BoardView {
  const { items, history, now, mode, historyMinutes } = args
  const allowLinks = mode !== 'demo'
  const counts = computeCounts(items, now)

  const byGroup: Record<GroupKey, RawOpenItem[]> = {
    needs_you: [],
    in_progress: [],
    waiting: [],
    planned: []
  }
  for (const it of items) byGroup[it.status].push(it)

  const sorted: Record<GroupKey, RawOpenItem[]> = {
    needs_you: sortGroup('needs_you', byGroup.needs_you, now),
    in_progress: sortGroup('in_progress', byGroup.in_progress, now),
    waiting: sortGroup('waiting', byGroup.waiting, now),
    planned: sortGroup('planned', byGroup.planned, now)
  }

  const groups: GroupView[] = GROUPS.map((g) => ({
    key: g.key,
    title: g.title,
    cls: g.cls,
    items: sorted[g.key].map((it) => buildRow(it, g, now, allowLinks))
  }))

  const totalOpen = items.length

  const kpiHints: Record<GroupKey, string> = {
    needs_you: counts.needs_you === 0 ? '无待办' : '需你处理',
    in_progress:
      counts.in_progress === 0
        ? '无任务'
        : counts.stalled_progress > 0
          ? `${counts.stalled_progress} 项停滞`
          : '推进中',
    waiting:
      counts.waiting === 0
        ? '无等待'
        : counts.overdue_wait > 0
          ? `${counts.overdue_wait} 项超时`
          : counts.near_wait > 0
            ? `${counts.near_wait} 项临近超时`
            : '正常',
    planned: counts.planned === 0 ? '无排期' : '待启动'
  }

  const kpis: KpiView[] = GROUPS.map((g) => ({
    key: g.key,
    title: g.title,
    cls: g.cls,
    count: counts[g.key],
    hint: kpiHints[g.key],
    zero: counts[g.key] === 0
  }))

  const alertItems: AlertItem[] = []
  for (const it of sorted.waiting) {
    const age = now - itemSince(it, now)
    if (age >= WAIT_TIMEOUT_MS) {
      alertItems.push({ title: it.title, detail: `等待超时（${formatDurationCn(age)}）`, kind: 'waiting_overdue', ageMs: age })
    }
  }
  for (const it of sorted.in_progress) {
    const age = now - (it.lastActivityAt || now)
    if (age > PROGRESS_STALL_MS) {
      alertItems.push({ title: it.title, detail: `执行停滞（${formatDurationCn(age)}）`, kind: 'progress_stalled', ageMs: age })
    }
  }
  for (const it of sorted.waiting) {
    const age = now - itemSince(it, now)
    if (age >= WAIT_NEAR_MS && age < WAIT_TIMEOUT_MS) {
      alertItems.push({ title: it.title, detail: `临近超时（${formatDurationCn(age)}）`, kind: 'waiting_near', ageMs: age })
    }
  }
  const alerts: AlertView | null =
    alertItems.length > 0
      ? { tone: counts.overdue_wait > 0 || counts.stalled_progress > 0 ? 'bad' : 'warn', items: alertItems }
      : null

  const donut: BoardView['donut'] = {
    total: totalOpen,
    groups: GROUPS.map((g) => {
      const n = counts[g.key]
      return {
        key: g.key,
        title: g.title,
        cls: g.cls,
        count: n,
        pct: totalOpen > 0 ? Math.round((n / totalOpen) * 100) : 0,
        zero: n === 0
      }
    })
  }

  let dwell: DwellView | null = null
  if (totalOpen > 0) {
    const entries = GROUPS.flatMap((g) =>
      sorted[g.key].map((it) => {
        const since = itemSince(it, now)
        const ageMs = Math.max(0, now - since)
        const ageH = ageMs / 3600000
        const isOver =
          (it.status === 'waiting' && ageMs >= WAIT_TIMEOUT_MS) ||
          (it.status === 'in_progress' && ageMs > PROGRESS_STALL_MS)
        return {
          title: it.title,
          owner: it.owner,
          number: it.number,
          href: allowLinks ? itemHref(it) : null,
          cls: (isOver ? 'bad' : g.cls) as GaugeCls,
          ageMs,
          ageH
        }
      })
    )
    entries.sort((a, b) => b.ageMs - a.ageMs)
    const top = entries.slice(0, 5)
    const maxH = Math.max(6.0, Math.max(...top.map((e) => e.ageH)) * 1.15)
    const refH = maxH >= 18 ? 24 : 4
    const refPct = Math.min(98.0, (refH / maxH) * 100)
    dwell = {
      rows: top.map((e) => {
        const compact = formatDurationCompact(e.ageMs)
        return {
          title: e.title,
          shortTitle: e.title.length <= 20 ? e.title : `${e.title.slice(0, 19)}…`,
          owner: e.owner,
          ageMs: e.ageMs,
          number: e.number,
          href: e.href,
          cls: e.cls,
          ageNum: compact.num,
          ageUnit: compact.unit,
          pct: Math.max(2.0, Math.min(100.0, (e.ageH / maxH) * 100))
        }
      }),
      refH,
      maxH,
      refPct
    }
  }

  const series = history.slice(-TREND_POINTS)
  let maxV = Math.max(4, ...series.map((p) => p.total || 0))
  if (maxV % 2 === 1) maxV += 1
  const note =
    series.length === 0
      ? ''
      : series.length === 1
        ? `已记录 1 次快照，每 ${historyMinutes} 分钟自动累积曲线`
        : `近 ${series.length} 次采样`

  return {
    mode,
    stale: args.stale === true,
    error: args.error ?? null,
    partialFailures: args.partialFailures ?? 0,
    generatedAt: now,
    generatedLabel: localTimeLabel(now),
    generatedFull: localFullLabel(now),
    totalOpen,
    counts,
    kpis,
    alerts,
    donut,
    dwell,
    trend: { points: series, maxV, note },
    groups,
    hasItems: totalOpen > 0,
    refreshSeconds: args.refreshSeconds,
    historyMinutes,
    sourceLabel: mode === 'demo' ? '演示数据' : '本机 orca CLI',
    botCount: args.botCount ?? 0
  }
}
