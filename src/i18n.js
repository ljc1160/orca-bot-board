// 看板界面文案与语言解析（纯函数，供面板与测试共用）。

export const LANGUAGE_SETTINGS = ['auto', 'zh', 'en']

const STRINGS = {
  zh: {
    'brand.title': '工作台看板',
    'brand.mark': '看',

    'top.total': '· {n} 项开放',
    'top.demo': '演示数据',
    'top.demoTitle': '在插件设置中关闭「演示数据」后读取本机 Bot Items',
    'top.stale': '上次数据',
    'top.staleTitle': '当前显示上次成功读取的数据',
    'top.live': '每 {n} 秒刷新',
    'top.liveTitle': '面板打开时每 {n} 秒自动刷新',
    'top.refresh': '刷新',
    'top.refreshAria': '立即刷新',
    'top.generatedAt': '生成于 {time}',
    'top.failed': '读取失败',

    'lang.label': '语言',
    'lang.title': '切换看板语言',
    'lang.auto': '自动',
    'lang.zh': '简体中文',
    'lang.en': 'English',

    'status.needs_you': '待你确认',
    'status.in_progress': '进行中',
    'status.waiting': '等待中',
    'status.planned': '计划中',

    'hint.needs.todo': '需你处理',
    'hint.needs.none': '无待办',
    'hint.progress.stalled': '{n} 项停滞',
    'hint.progress.active': '推进中',
    'hint.progress.none': '无任务',
    'hint.waiting.overdue': '{n} 项超时',
    'hint.waiting.near': '{n} 项临近超时',
    'hint.waiting.ok': '正常',
    'hint.waiting.none': '无等待',
    'hint.planned.active': '待启动',
    'hint.planned.none': '无排期',

    'badge.overdue': '超时',
    'badge.near': '临近超时',
    'badge.stalled': '停滞',
    'badge.your_call': '待拍板',

    'alert.waiting_overdue': '等待超时（{dur}）',
    'alert.progress_stalled': '执行停滞（{dur}）',
    'alert.waiting_near': '临近超时（{dur}）',
    'alert.staleTitle': '实时读取失败，显示上次数据',
    'alert.partialFailures': '部分 Bot 读取失败（{n} 个），其余数据已正常显示',

    'chart.overviewAria': '可视化概览',
    'kpi.aria': '状态总览',
    'chart.status': '状态分布',
    'chart.statusNote': '{n} 项',
    'chart.donutAria': '状态分布，共 {total} 项开放',
    'chart.openCaption': '开放',
    'chart.dwell': '滞留时长排行',
    'chart.dwellNote': '按当前停留降序',
    'chart.dwellEmpty': '暂无开放任务',
    'chart.dwellRef': '{h}h 参考线',
    'chart.trend': '开放趋势',
    'chart.trendAria': '开放任务趋势曲线',
    'legend.total': '总开放',
    'legend.progress': '进行中',
    'legend.needs': '待你确认',
    'trend.empty': '暂无趋势数据',
    'trend.single': '已记录 1 次快照，每 {minutes} 分钟自动累积曲线',
    'trend.samples': '近 {n} 次采样',

    'row.viewDetails': '点击在 Orca 中查看详情',
    'row.since': '自 {time} 起 · {dur}',
    'row.aria': '{owner} {title}，{dur}{more}',
    'dwell.aria': '{title}，{dur}',

    'empty.title': '当前没有开放任务',
    'empty.sub': '所有 Bot 的工作都已收尾',
    'loading': '加载看板数据…',

    'footer.live': '只读看板 · 本机 orca CLI · {bots} · 点击任务在 Orca 中打开详情',
    'footer.demo': '只读看板 · 演示数据 · 演示数据不可跳转',

    'time.justNow': '刚刚',
    'time.nowShort': '刚刚',
    'time.minutes': '{n} 分钟',
    'time.hours': '{n} 小时',
    'time.days': '{d} 天 {h} 小时',

    'error.cli_unavailable': '未找到 orca CLI',
    'hint.cli_unavailable': '请在插件设置「Orca CLI 路径」中填写可执行文件路径，或确认 Orca 已安装且 orca 在 PATH 中。',
    'error.cli_timeout': 'orca 命令执行超时',
    'error.cli_failed': 'orca 命令执行失败',
    'error.cli_invalid_output': 'orca 命令输出格式异常',
    'error.cli_error': 'orca 命令返回失败',
    'error.action_failed': '读取看板数据失败',
    'error.invalid_params': '无效的任务链接',
    'error.not_in_orca': '此面板需要在 Orca 中打开。',
    'error.unavailable': '看板后台进程不可用',
    'error.timeout': '读取看板数据超时',
    'error.unknown_method': '面板与后台版本不匹配',
    'error.unknown': '未知错误',

    'fatal.title': '无法读取 Bot Items',
    'fatal.notInOrca': '此面板需要在 Orca 中打开。',
    'fatal.retry': '重试',
    'fatal.demoHint': '可在插件设置中开启「演示数据」预览界面',

    'toast.inOrca': '此面板需要在 Orca 中打开',
    'toast.demo': '演示数据不可跳转',
    'toast.openInvalid': '该任务已不在当前看板中',
    'toast.openFailed': '无法打开该任务',
    'toast.langSaveFailed': '语言设置保存失败'
  },
  en: {
    'brand.title': 'Workbench Board',
    'brand.mark': 'W',

    'top.total': '· {n} open',
    'top.demo': 'Demo data',
    'top.demoTitle': 'Turn off “Demo data” in plugin settings to read local Bot Items',
    'top.stale': 'Last data',
    'top.staleTitle': 'Showing the last successfully loaded data',
    'top.live': 'Every {n}s',
    'top.liveTitle': 'Auto-refresh every {n} seconds while the panel is open',
    'top.refresh': 'Refresh',
    'top.refreshAria': 'Refresh now',
    'top.generatedAt': 'Generated at {time}',
    'top.failed': 'Load failed',

    'lang.label': 'Language',
    'lang.title': 'Switch board language',
    'lang.auto': 'Auto',
    'lang.zh': '简体中文',
    'lang.en': 'English',

    'status.needs_you': 'Needs you',
    'status.in_progress': 'In progress',
    'status.waiting': 'Waiting',
    'status.planned': 'Planned',

    'hint.needs.todo': 'Your call',
    'hint.needs.none': 'Nothing pending',
    'hint.progress.stalled': '{n} stalled',
    'hint.progress.active': 'In progress',
    'hint.progress.none': 'No tasks',
    'hint.waiting.overdue': '{n} overdue',
    'hint.waiting.near': '{n} near timeout',
    'hint.waiting.ok': 'On track',
    'hint.waiting.none': 'No waiting',
    'hint.planned.active': 'Queued',
    'hint.planned.none': 'Nothing planned',

    'badge.overdue': 'Overdue',
    'badge.near': 'Near timeout',
    'badge.stalled': 'Stalled',
    'badge.your_call': 'Your call',

    'alert.waiting_overdue': 'Waiting overdue ({dur})',
    'alert.progress_stalled': 'Stalled ({dur})',
    'alert.waiting_near': 'Near timeout ({dur})',
    'alert.staleTitle': 'Live refresh failed — showing last data',
    'alert.partialFailures': '{n} bot(s) failed to load; the rest is shown',

    'chart.overviewAria': 'Charts overview',
    'kpi.aria': 'Status overview',
    'chart.status': 'Status distribution',
    'chart.statusNote': '{n} items',
    'chart.donutAria': 'Status distribution, {total} open items',
    'chart.openCaption': 'open',
    'chart.dwell': 'Longest dwell',
    'chart.dwellNote': 'Sorted by current dwell',
    'chart.dwellEmpty': 'No open items',
    'chart.dwellRef': '{h}h reference',
    'chart.trend': 'Open items trend',
    'chart.trendAria': 'Open items trend chart',
    'legend.total': 'Total open',
    'legend.progress': 'In progress',
    'legend.needs': 'Needs you',
    'trend.empty': 'No trend data yet',
    'trend.single': '1 snapshot recorded; next point every {minutes} min',
    'trend.samples': 'Last {n} samples',

    'row.viewDetails': 'click to open details in Orca',
    'row.since': 'Since {time} · {dur}',
    'row.aria': '{owner} {title}, {dur}{more}',
    'dwell.aria': '{title}, {dur}',

    'empty.title': 'No open items',
    'empty.sub': 'All bot work has been wrapped up',
    'loading': 'Loading board…',

    'footer.live': 'Read-only board · Local orca CLI · {bots} · Click an item to open details in Orca',
    'footer.demo': 'Read-only board · Demo data · Demo items are not clickable',

    'time.justNow': 'just now',
    'time.nowShort': 'now',
    'time.minutes': '{n} min',
    'time.hours': '{n} hr',
    'time.days': '{d}d {h}h',

    'error.cli_unavailable': 'Orca CLI not found',
    'hint.cli_unavailable': 'Set the executable path in plugin settings under “Orca CLI path”, or make sure Orca is installed and orca is in PATH.',
    'error.cli_timeout': 'orca command timed out',
    'error.cli_failed': 'orca command failed',
    'error.cli_invalid_output': 'orca returned unexpected output',
    'error.cli_error': 'orca command returned an error',
    'error.action_failed': 'Failed to load board data',
    'error.invalid_params': 'Invalid item link',
    'error.not_in_orca': 'This panel must be opened inside Orca.',
    'error.unavailable': 'Board worker is unavailable',
    'error.timeout': 'Loading board data timed out',
    'error.unknown_method': 'Panel and worker versions do not match',
    'error.unknown': 'Unknown error',

    'fatal.title': "Can't load Bot Items",
    'fatal.notInOrca': 'This panel must be opened inside Orca.',
    'fatal.retry': 'Retry',
    'fatal.demoHint': 'Turn on “Demo data” in plugin settings to preview the UI',

    'toast.inOrca': 'Open this panel inside Orca',
    'toast.demo': "Demo data can't open items",
    'toast.openInvalid': 'This item is no longer in the current board',
    'toast.openFailed': "Couldn't open this item",
    'toast.langSaveFailed': "Couldn't save the language setting"
  }
}

export function isReliableLocaleTag(tag) {
  if (typeof tag !== 'string') return false
  const trimmed = tag.trim()
  if (!trimmed || trimmed.length > 64) return false
  return /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})*$/.test(trimmed)
}

export function resolveLocale(setting, orcaLocale, runtimeLocale) {
  if (setting === 'zh' || setting === 'en') return setting
  const source = isReliableLocaleTag(orcaLocale)
    ? orcaLocale
    : isReliableLocaleTag(runtimeLocale)
      ? runtimeLocale
      : 'en'
  const primary = source.trim().toLowerCase().split(/[-_]/)[0]
  return primary === 'zh' ? 'zh' : 'en'
}

export function translate(locale, key, vars) {
  const table = STRINGS[locale] || STRINGS.en
  let text = table[key]
  if (text === undefined) text = STRINGS.en[key]
  if (text === undefined) return key
  if (vars) {
    text = text.replace(/\{(\w+)\}/g, function (match, name) {
      return vars[name] !== undefined ? String(vars[name]) : match
    })
  }
  return text
}

export function errorText(locale, code) {
  const known = typeof code === 'string' && Object.prototype.hasOwnProperty.call(STRINGS.en, 'error.' + code)
  const message = translate(locale, known ? 'error.' + code : 'error.unknown')
  const hintKey = known ? 'hint.' + code : ''
  if (hintKey && Object.prototype.hasOwnProperty.call(STRINGS.en, hintKey)) {
    return { message: message, hint: translate(locale, hintKey) }
  }
  return { message: message }
}

export function formatDuration(locale, ageMs) {
  const m = Math.floor(Math.max(0, ageMs) / 60000)
  if (m < 1) return translate(locale, 'time.justNow')
  if (m < 60) return translate(locale, 'time.minutes', { n: m })
  const h = Math.floor(m / 60)
  if (h < 24) return translate(locale, 'time.hours', { n: h })
  return translate(locale, 'time.days', { d: Math.floor(h / 24), h: h % 24 })
}

function trimZero(text) {
  return text.replace(/\.0$/, '')
}

export function formatCompact(locale, ageMs) {
  const mins = Math.max(0, ageMs) / 60000
  if (Math.floor(mins) < 1) return { num: translate(locale, 'time.nowShort'), unit: '' }
  if (mins < 60) return { num: String(Math.floor(mins)), unit: 'm' }
  const h = Math.max(0, ageMs) / 3600000
  if (h < 48) return { num: trimZero(h.toFixed(1)), unit: 'h' }
  return { num: trimZero((h / 24).toFixed(1)), unit: 'd' }
}

export function statusTitle(locale, key) {
  return translate(locale, 'status.' + key)
}

export function badgeLabel(locale, key) {
  return translate(locale, 'badge.' + key)
}

export function alertDetail(locale, kind, ageMs) {
  return translate(locale, 'alert.' + kind, { dur: formatDuration(locale, ageMs) })
}

export function kpiHint(locale, key, counts) {
  if (key === 'needs_you') {
    return translate(locale, counts.needs_you === 0 ? 'hint.needs.none' : 'hint.needs.todo')
  }
  if (key === 'in_progress') {
    if (counts.in_progress === 0) return translate(locale, 'hint.progress.none')
    if (counts.stalled_progress > 0) return translate(locale, 'hint.progress.stalled', { n: counts.stalled_progress })
    return translate(locale, 'hint.progress.active')
  }
  if (key === 'waiting') {
    if (counts.waiting === 0) return translate(locale, 'hint.waiting.none')
    if (counts.overdue_wait > 0) return translate(locale, 'hint.waiting.overdue', { n: counts.overdue_wait })
    if (counts.near_wait > 0) return translate(locale, 'hint.waiting.near', { n: counts.near_wait })
    return translate(locale, 'hint.waiting.ok')
  }
  return translate(locale, counts.planned === 0 ? 'hint.planned.none' : 'hint.planned.active')
}

export function trendNote(locale, count, historyMinutes) {
  if (!count) return ''
  if (count === 1) return translate(locale, 'trend.single', { minutes: historyMinutes })
  return translate(locale, 'trend.samples', { n: count })
}

export function botCountLabel(locale, n) {
  if (locale === 'en') return n === 1 ? '1 bot' : `${n} bots`
  return `${n} 个 Bot`
}

export { STRINGS }
