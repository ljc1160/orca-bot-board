// Orca 插件的 tsconfig 默认不带 @types/node；这里只声明 worker 用到的 Node API。

declare module 'node:child_process' {
  type ExecFileError = Error & { code?: string | number; killed?: boolean; stderr?: string }
  export function execFile(
    command: string,
    args: readonly string[],
    options: { timeout?: number; maxBuffer?: number; windowsHide?: boolean; env?: NodeJS.ProcessEnv },
    callback: (error: ExecFileError | null, stdout: unknown, stderr: unknown) => void
  ): void
  export interface ChildProcess {
    once(event: 'error', listener: (error: Error) => void): this
    once(event: 'exit', listener: (code: number | null, signal: string | null) => void): this
  }
  export function spawn(
    command: string,
    args: readonly string[],
    options?: { stdio?: 'ignore' | 'pipe' | 'inherit'; windowsHide?: boolean; detached?: boolean }
  ): ChildProcess
}

declare namespace NodeJS {
  type Platform = 'aix' | 'android' | 'darwin' | 'freebsd' | 'haiku' | 'linux' | 'openbsd' | 'sunos' | 'win32' | 'cygwin' | 'netbsd'
  interface ProcessEnv {
    [key: string]: string | undefined
  }
  interface ErrnoException extends Error {
    errno?: number
    code?: string
    path?: string
    syscall?: string
  }
  interface Process {
    env: ProcessEnv
    platform: Platform
  }
}

declare const process: NodeJS.Process
