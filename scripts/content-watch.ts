import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'

/** A fresh process sees transitive edits, including new and deleted packs. */
export function watchContent(): Plugin {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const run = promisify(execFile)
  const rebuild = () => run(process.execPath, ['--import', 'tsx', 'scripts/generate-content.ts'], { cwd: root })
  return {
    name: 'content-catalog',
    apply: 'serve',
    async configureServer(server) {
      await rebuild()
      let timer: ReturnType<typeof setTimeout>
      let running = false, dirty = false, closed = false
      async function refresh() {
        if (running || closed) return
        running = true
        try {
          while (dirty && !closed) {
            dirty = false
            try {
              await rebuild()
            } catch (error) {
              const message = String(error)
              server.config.logger.error(message)
              server.ws.send({ type: 'error', err: { message, stack: '', plugin: 'content-catalog' } })
            }
          }
        } finally {
          running = false
        }
      }
      const changed = (event: string, file: string) => {
        const path = file.replaceAll('\\', '/')
        if (!['add', 'unlink', 'change'].includes(event) || !path.includes('/src/') ||
          path.includes('/knowledge/generated/') || !/\.tsx?$/.test(path) || /\.test\.tsx?$/.test(path)) return
        dirty = true
        clearTimeout(timer)
        timer = setTimeout(() => { void refresh() }, 100)
      }
      server.watcher.on('all', changed)
      server.httpServer?.once('close', () => {
        closed = true
        clearTimeout(timer)
        server.watcher.off('all', changed)
      })
    },
  }
}
