// 合成演示数据：全部为虚构角色与虚构任务，不含任何真实 Bot 配置或业务数据。

import { localMinuteKey, localShortLabel, type HistoryPoint, type RawOpenItem } from './board'

const MIN = 60 * 1000
const HOUR = 60 * MIN

export function demoItems(now: number): RawOpenItem[] {
  return [
    {
      owner: '示例·产品助手',
      botId: 'demo-product',
      number: 12,
      title: '确认新版发布说明的措辞',
      status: 'needs_you',
      waitAt: now - 25 * MIN,
      lastActivityAt: now - 25 * MIN,
      createdAt: now - 3 * HOUR
    },
    {
      owner: '示例·设计助手',
      botId: 'demo-design',
      number: 7,
      title: '选择主视觉配色方案',
      status: 'needs_you',
      waitAt: now - 2 * HOUR,
      lastActivityAt: now - 2 * HOUR,
      createdAt: now - 5 * HOUR
    },
    {
      owner: '示例·研发助手',
      botId: 'demo-dev',
      number: 31,
      title: '接入订单导出接口',
      status: 'in_progress',
      waitAt: 0,
      lastActivityAt: now - 1.8 * HOUR,
      createdAt: now - 6 * HOUR
    },
    {
      owner: '示例·运营助手',
      botId: 'demo-ops',
      number: 18,
      title: '整理季度回访记录',
      status: 'in_progress',
      waitAt: 0,
      lastActivityAt: now - 5.5 * HOUR,
      createdAt: now - 10 * HOUR
    },
    {
      owner: '示例·运营助手',
      botId: 'demo-ops',
      number: 22,
      title: '等待法务审核合作模板',
      status: 'waiting',
      waitAt: now - 26 * HOUR,
      lastActivityAt: now - 26 * HOUR,
      createdAt: now - 30 * HOUR
    },
    {
      owner: '示例·研发助手',
      botId: 'demo-dev',
      number: 35,
      title: '等待第三方沙箱开通',
      status: 'waiting',
      waitAt: now - 21 * HOUR,
      lastActivityAt: now - 21 * HOUR,
      createdAt: now - 28 * HOUR
    },
    {
      owner: '示例·产品助手',
      botId: 'demo-product',
      number: 40,
      title: '规划年度复盘模板',
      status: 'planned',
      waitAt: 0,
      lastActivityAt: now - 3 * HOUR,
      createdAt: now - 3 * HOUR
    },
    {
      owner: '示例·设计助手',
      botId: 'demo-design',
      number: 41,
      title: '设计新手引导流程',
      status: 'planned',
      waitAt: 0,
      lastActivityAt: now - 8 * HOUR,
      createdAt: now - 8 * HOUR
    }
  ]
}

// 固定纹理的合成趋势，避免演示时出现空白曲线。
const SERIES: Array<[number, number, number, number]> = [
  [1, 3, 1, 2],
  [1, 2, 2, 2],
  [2, 2, 2, 2],
  [2, 3, 1, 2],
  [2, 2, 2, 2],
  [1, 3, 2, 2],
  [1, 2, 2, 1],
  [2, 2, 2, 2],
  [2, 3, 1, 2],
  [2, 2, 2, 2],
  [2, 2, 2, 2],
  [2, 2, 2, 2]
]

export function demoHistory(now: number): HistoryPoint[] {
  const step = 30 * MIN
  const total = SERIES.length
  return SERIES.map(([needs, progress, waiting, planned], i) => {
    const ts = now - (total - 1 - i) * step
    return {
      ts,
      key: localMinuteKey(ts),
      label: localShortLabel(ts),
      total: needs + progress + waiting + planned,
      needs_you: needs,
      in_progress: progress,
      waiting,
      planned
    }
  })
}
