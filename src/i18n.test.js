import { assert, test } from 'orca/testing'
import {
  LANGUAGE_SETTINGS,
  STRINGS,
  alertDetail,
  badgeLabel,
  botCountLabel,
  errorText,
  formatCompact,
  formatDuration,
  isReliableLocaleTag,
  kpiHint,
  resolveLocale,
  statusTitle,
  translate,
  trendNote
} from './i18n.js'

const HOUR = 3600 * 1000
const MIN = 60 * 1000

test('resolveLocale：显式设置优先，Auto 跟随 Orca，zh 系列回退简中，其余英文', () => {
  assert.deepEqual(LANGUAGE_SETTINGS, ['auto', 'zh', 'en'])
  assert.equal(resolveLocale('zh', 'en-US', 'en-US'), 'zh')
  assert.equal(resolveLocale('en', 'zh-CN', 'zh-CN'), 'en')
  assert.equal(resolveLocale('auto', 'zh-CN', 'en-US'), 'zh')
  assert.equal(resolveLocale('auto', 'zh-TW', 'en-US'), 'zh')
  assert.equal(resolveLocale('auto', 'zh-Hans', 'en-US'), 'zh')
  assert.equal(resolveLocale('auto', 'zh-Hant-HK', 'en-US'), 'zh')
  assert.equal(resolveLocale('auto', 'zh', 'en-US'), 'zh')
  assert.equal(resolveLocale('auto', 'en-US', 'zh-CN'), 'en')
  assert.equal(resolveLocale('auto', 'en-GB', 'zh-CN'), 'en')
  assert.equal(resolveLocale('auto', 'ja-JP', 'zh-CN'), 'en')
  assert.equal(resolveLocale('auto', 'fr', 'zh-CN'), 'en')
  assert.equal(resolveLocale(undefined, 'zh-CN', 'en-US'), 'zh')
  assert.equal(resolveLocale('bogus', 'en-US', 'zh-CN'), 'en')
})

test('resolveLocale：Orca locale 不可靠时回退运行环境语言，均不可靠回退英文', () => {
  assert.equal(resolveLocale('auto', '', 'zh-CN'), 'zh')
  assert.equal(resolveLocale('auto', null, 'zh-TW'), 'zh')
  assert.equal(resolveLocale('auto', 'not a locale!', 'en-GB'), 'en')
  assert.equal(resolveLocale('auto', 123, 'zh-CN'), 'zh')
  assert.equal(resolveLocale('auto', undefined, 'zh-CN'), 'zh')
  assert.equal(resolveLocale('auto', '', 'en-US'), 'en')
  assert.equal(resolveLocale('auto', '', ''), 'en')
  assert.equal(resolveLocale('auto', null, null), 'en')
  assert.equal(resolveLocale('auto', 'x'.repeat(100), 'zh-CN'), 'zh')
  assert.equal(resolveLocale('auto', 'bad tag!', 'also bad!'), 'en')
})

test('isReliableLocaleTag 校验 BCP-47 形态', () => {
  assert.equal(isReliableLocaleTag('zh-CN'), true)
  assert.equal(isReliableLocaleTag('en'), true)
  assert.equal(isReliableLocaleTag('pt_BR'), true)
  assert.equal(isReliableLocaleTag('zh-Hans-CN'), true)
  assert.equal(isReliableLocaleTag(''), false)
  assert.equal(isReliableLocaleTag(' zh-CN'), true)
  assert.equal(isReliableLocaleTag('chinese'), false)
  assert.equal(isReliableLocaleTag('zh CN'), false)
  assert.equal(isReliableLocaleTag(42), false)
  assert.equal(isReliableLocaleTag(null), false)
})

test('中英文词典键与占位符完全一致，英文词条不含中文字符', () => {
  const zhKeys = Object.keys(STRINGS.zh).sort()
  const enKeys = Object.keys(STRINGS.en).sort()
  assert.deepEqual(zhKeys, enKeys)
  const placeholders = (value) => Array.from(value.matchAll(/\{(\w+)\}/g), (m) => m[1]).sort()
  for (const key of zhKeys) {
    assert.equal(typeof STRINGS.zh[key], 'string', key)
    assert.equal(typeof STRINGS.en[key], 'string', key)
    assert.ok(STRINGS.zh[key].length > 0, key)
    assert.ok(STRINGS.en[key].length > 0, key)
    assert.deepEqual(placeholders(STRINGS.zh[key]), placeholders(STRINGS.en[key]), `placeholders of ${key}`)
    if (key !== 'lang.zh') {
      assert.ok(!/[\u4e00-\u9fff]/.test(STRINGS.en[key]), `English string has CJK: ${key}`)
    }
  }
})

test('英文状态名与 Orca 自身一致', () => {
  assert.equal(statusTitle('en', 'needs_you'), 'Needs you')
  assert.equal(statusTitle('en', 'in_progress'), 'In progress')
  assert.equal(statusTitle('en', 'waiting'), 'Waiting')
  assert.equal(statusTitle('en', 'planned'), 'Planned')
  assert.equal(statusTitle('zh', 'needs_you'), '待你确认')
  assert.equal(statusTitle('zh', 'in_progress'), '进行中')
  assert.equal(statusTitle('zh', 'waiting'), '等待中')
  assert.equal(statusTitle('zh', 'planned'), '计划中')
})

test('翻译与占位符替换、未知键回退', () => {
  assert.equal(translate('zh', 'top.total', { n: 6 }), '· 6 项开放')
  assert.equal(translate('en', 'top.total', { n: 6 }), '· 6 open')
  assert.equal(translate('en', 'brand.title'), 'Workbench Board')
  assert.equal(translate('zh', 'brand.title'), '工作台看板')
  assert.equal(translate('en', 'missing.key'), 'missing.key')
  assert.equal(translate('fr', 'brand.title'), 'Workbench Board')
  assert.equal(translate('zh', 'top.total', {}), '· {n} 项开放')
})

test('错误提示按错误码本地化且只给稳定简洁提示', () => {
  const zh = errorText('zh', 'cli_unavailable')
  assert.equal(zh.message, '未找到 orca CLI')
  assert.match(zh.hint, /Orca CLI 路径/)
  assert.ok(!zh.message.includes('/'))
  const en = errorText('en', 'cli_unavailable')
  assert.equal(en.message, 'Orca CLI not found')
  assert.match(en.hint, /Orca CLI path/)
  assert.equal(errorText('en', 'cli_failed').message, 'orca command failed')
  assert.equal(errorText('en', 'cli_invalid_output').message, 'orca returned unexpected output')
  assert.equal(errorText('en', 'cli_error').message, 'orca command returned an error')
  assert.equal(errorText('en', 'action_failed').message, 'Failed to load board data')
  assert.equal(errorText('en', 'invalid_params').message, 'Invalid item link')
  assert.equal(errorText('en', 'not_in_orca').message, 'This panel must be opened inside Orca.')
  assert.equal(errorText('en', 'something_new').message, 'Unknown error')
  assert.equal(errorText('zh', 'something_new').message, '未知错误')
  assert.equal(errorText('en', 'cli_failed').hint, undefined)
  const enAll = Object.keys(STRINGS.en).filter((k) => k.startsWith('error.'))
  for (const key of enAll) {
    assert.ok(!/[\u4e00-\u9fff]/.test(STRINGS.en[key]), key)
  }
})

test('时长与紧凑格式中英文正确', () => {
  assert.equal(formatDuration('zh', 30 * 1000), '刚刚')
  assert.equal(formatDuration('zh', 5 * MIN), '5 分钟')
  assert.equal(formatDuration('zh', 2 * HOUR), '2 小时')
  assert.equal(formatDuration('zh', 26 * HOUR), '1 天 2 小时')
  assert.equal(formatDuration('en', 30 * 1000), 'just now')
  assert.equal(formatDuration('en', 5 * MIN), '5 min')
  assert.equal(formatDuration('en', 2 * HOUR), '2 hr')
  assert.equal(formatDuration('en', 26 * HOUR), '1d 2h')

  assert.deepEqual(formatCompact('zh', 20 * 1000), { num: '刚刚', unit: '' })
  assert.deepEqual(formatCompact('en', 20 * 1000), { num: 'now', unit: '' })
  assert.deepEqual(formatCompact('zh', 5 * MIN), { num: '5', unit: 'm' })
  assert.deepEqual(formatCompact('en', 90 * MIN), { num: '1.5', unit: 'h' })
  assert.deepEqual(formatCompact('en', 50 * HOUR), { num: '2.1', unit: 'd' })
})

test('KPI 提示、告警、徽标、趋势说明与 Bot 数量本地化', () => {
  const counts = { needs_you: 1, in_progress: 2, waiting: 2, planned: 1, overdue_wait: 1, near_wait: 0, stalled_progress: 1 }
  assert.equal(kpiHint('zh', 'needs_you', counts), '需你处理')
  assert.equal(kpiHint('en', 'needs_you', counts), 'Your call')
  assert.equal(kpiHint('en', 'in_progress', counts), '1 stalled')
  assert.equal(kpiHint('en', 'waiting', counts), '1 overdue')
  assert.equal(kpiHint('zh', 'waiting', counts), '1 项超时')
  assert.equal(kpiHint('en', 'planned', counts), 'Queued')
  assert.equal(kpiHint('en', 'planned', { ...counts, planned: 0 }), 'Nothing planned')
  assert.equal(kpiHint('zh', 'planned', { ...counts, planned: 0 }), '无排期')

  assert.equal(badgeLabel('zh', 'overdue'), '超时')
  assert.equal(badgeLabel('en', 'overdue'), 'Overdue')
  assert.equal(badgeLabel('en', 'near'), 'Near timeout')
  assert.equal(badgeLabel('en', 'stalled'), 'Stalled')
  assert.equal(badgeLabel('en', 'your_call'), 'Your call')

  assert.equal(alertDetail('zh', 'waiting_overdue', 26 * HOUR), '等待超时（1 天 2 小时）')
  assert.equal(alertDetail('en', 'waiting_overdue', 26 * HOUR), 'Waiting overdue (1d 2h)')
  assert.equal(alertDetail('zh', 'progress_stalled', 5 * HOUR), '执行停滞（5 小时）')
  assert.equal(alertDetail('en', 'progress_stalled', 5 * HOUR), 'Stalled (5 hr)')
  assert.equal(alertDetail('en', 'waiting_near', 21 * HOUR), 'Near timeout (21 hr)')

  assert.equal(trendNote('zh', 0, 30), '')
  assert.equal(trendNote('zh', 1, 30), '已记录 1 次快照，每 30 分钟自动累积曲线')
  assert.equal(trendNote('en', 1, 30), '1 snapshot recorded; next point every 30 min')
  assert.equal(trendNote('zh', 12, 30), '近 12 次采样')
  assert.equal(trendNote('en', 12, 30), 'Last 12 samples')

  assert.equal(botCountLabel('zh', 4), '4 个 Bot')
  assert.equal(botCountLabel('en', 4), '4 bots')
  assert.equal(botCountLabel('en', 1), '1 bot')
})
