import { assert, test } from 'orca/testing'
import { BoardError, collectOpenItems, makeCliRunner, resolveCliCommand, type RunOrca } from './cli'

const NOW = 1000000

test('resolveCliCommand 优先设置，其次环境变量，最后 orca', () => {
  assert.equal(resolveCliCommand('', {}), 'orca')
  assert.equal(resolveCliCommand('  /opt/orca  ', { ORCA_CLI_COMMAND: '/env/orca' }), '/opt/orca')
  assert.equal(resolveCliCommand('', { ORCA_CLI_COMMAND: '/env/orca' }), '/env/orca')
})

test('collectOpenItems 读取全部 Bot 并分页、过滤关闭状态', async () => {
  const calls: string[][] = []
  const run: RunOrca = async (args) => {
    calls.push(args)
    if (args[0] === 'bot' && args[1] === 'list') {
      return { bots: [{ name: '示例·甲' }, { name: '示例·乙' }, { nope: true }] }
    }
    if (args[2] === 'list' && args[4] === '示例·甲') {
      const cursorIndex = args.indexOf('--cursor')
      if (cursorIndex === -1) {
        return {
          items: [
            { status: 'waiting', number: 1, title: '等待一', owner: { name: '示例·甲', botId: 'bot-a' }, wait: { at: 10 } },
            { status: 'done', number: 2, title: '已完成', owner: { name: '示例·甲', botId: 'bot-a' } }
          ],
          nextCursor: 'cur-2'
        }
      }
      return { items: [{ status: 'needs_you', number: 3, title: '待确认', owner: { name: '示例·甲', botId: 'bot-a' }, lastActivityAt: 20 }] }
    }
    return { items: [{ status: 'in_progress', number: 4, title: '进行中', owner: { name: '示例·乙', botId: 'bot-b' }, lastActivityAt: 30 }] }
  }

  const res = await collectOpenItems(run, NOW)
  assert.equal(res.botCount, 2)
  assert.equal(res.failedBots, 0)
  assert.deepEqual(res.items.map((i) => i.number), [1, 3, 4])
  assert.equal(res.items[1].status, 'needs_you')
  assert.ok(calls.some((c) => c.includes('--cursor') && c.includes('cur-2')))
  assert.ok(calls.every((c) => !c.includes('nope')))
  assert.ok(calls.every((c) => !c.includes('--all')))
})

test('collectOpenItems 单个 Bot 失败时继续且不泄露 Bot 名与原始错误', async () => {
  const run: RunOrca = async (args) => {
    if (args[1] === 'list') return { bots: [{ name: '私有 Bot 甲' }, { name: '示例·乙' }] }
    if (args[4] === '私有 Bot 甲') throw new BoardError('cli_error', 'stderr 原文 SENSITIVE_PATH_SENTINEL/orca bot item list')
    return { items: [{ status: 'planned', number: 9, title: '计划', owner: { name: '示例·乙', botId: 'bot-b' }, createdAt: 5 }] }
  }
  const res = await collectOpenItems(run, NOW)
  assert.equal(res.items.length, 1)
  assert.equal(res.failedBots, 1)
  const serialized = JSON.stringify(res)
  assert.ok(!serialized.includes('私有 Bot 甲'))
  assert.ok(!serialized.includes('stderr'))
  assert.ok(!serialized.includes('SENSITIVE_PATH_SENTINEL'))
  assert.ok(!serialized.includes('读取失败'))
})

test('collectOpenItems 在 bot list 失败时抛出错误', async () => {
  const run: RunOrca = async () => {
    throw new BoardError('cli_unavailable', '未找到 orca CLI')
  }
  await assert.rejects(
    () => collectOpenItems(run, NOW),
    (e: unknown) => e instanceof BoardError && e.code === 'cli_unavailable'
  )
})

test('makeCliRunner 在命令不存在时给出 cli_unavailable 与提示，且不暴露路径', async () => {
  const runner = makeCliRunner('/nonexistent/orca-bot-board-cli')
  await assert.rejects(
    () => runner(['bot', 'list', '--json']),
    (e: unknown) =>
      e instanceof BoardError &&
      e.code === 'cli_unavailable' &&
      e.message === '未找到 orca CLI' &&
      !e.message.includes('/nonexistent') &&
      typeof e.hint === 'string'
  )
})

test('makeCliRunner 对失败命令净化：不包含本机路径、命令行参数、Bot 名与 stderr', async () => {
  const runner = makeCliRunner('/bin/sh')
  await assert.rejects(
    () => runner(['bot', 'item', 'list', '--bot', '私有 Bot 名', '--json']),
    (e: unknown) => {
      if (!(e instanceof BoardError)) return false
      assert.equal(e.code, 'cli_failed')
      assert.equal(e.message, 'orca 命令执行失败')
      assert.ok(!e.message.includes('/bin/sh'))
      assert.ok(!e.message.includes('私有 Bot 名'))
      assert.ok(!e.message.includes('bot'))
      assert.ok(!e.message.includes('No such'))
      assert.equal(e.hint, undefined)
      return true
    }
  )
})

test('makeCliRunner 对非 JSON 输出给出稳定的 cli_invalid_output', async () => {
  const runner = makeCliRunner('/bin/echo')
  await assert.rejects(
    () => runner(['not-json SENSITIVE_PATH_SENTINEL 私有 Bot 名']),
    (e: unknown) => {
      if (!(e instanceof BoardError)) return false
      assert.equal(e.code, 'cli_invalid_output')
      assert.equal(e.message, 'orca 命令输出格式异常')
      assert.ok(!e.message.includes('SENSITIVE'))
      assert.ok(!e.message.includes('私有'))
      return true
    }
  )
})

test('makeCliRunner 对 CLI 返回的错误对象只给稳定提示，不透传原始错误内容', async () => {
  const runner = makeCliRunner('/bin/echo')
  await assert.rejects(
    () => runner(['{"ok":false,"error":{"message":"stderr: SENSITIVE_PATH_SENTINEL 私有 Bot 名 泄露"}}']),
    (e: unknown) => {
      if (!(e instanceof BoardError)) return false
      assert.equal(e.code, 'cli_error')
      assert.equal(e.message, 'orca 命令返回失败')
      assert.ok(!e.message.includes('SENSITIVE'))
      assert.ok(!e.message.includes('私有'))
      assert.ok(!e.message.includes('stderr'))
      return true
    }
  )
})
