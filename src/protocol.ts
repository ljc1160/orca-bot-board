// 面板与 worker 之间的请求契约。

import type { LoadResult } from './board'

export type BoardLoadInput = { force?: boolean }

export type BoardOpenInput = { href: string }

export type BoardOpenOutput = { opened: boolean; reason?: 'demo' }

declare module 'orca' {
  interface PluginRequests {
    'board.load': { input: BoardLoadInput; output: LoadResult }
    'board.open': { input: BoardOpenInput; output: BoardOpenOutput }
  }
}
