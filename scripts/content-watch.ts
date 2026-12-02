import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'

/** A fresh process sees every transitive authoring change, including newly added or deleted packs. */
export function watchContent(): Plugin {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const rebuild = () => execFileSync(process.execPath, ['--import', 'tsx', 'scripts/generate-content.ts'], { cwd: root, stdio: 'pipe' })
  return {
    name: 'content-catalog',
    apply: 'serve',
    configureServer(server) {
      rebuild()
      let timer: ReturnType<typeof setTimeout>
      const changed = (event: string, file: string) => {
        const path = file.replaceAll('\\', '/')
        if (!['add', 'unlink', 'change'].includes(event) || !path.includes('/src/') ||
          path.includes('/knowledge/generated/') || !/\.tsx?$/.test(path) || /\.test\.tsx?$/.test(path)) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          try {
            rebuild()
          } catch (error) {
            const message = String(error)
            server.config.logger.error(message)
            server.ws.send({ type: 'error', err: { message, stack: '', plugin: 'content-catalog' } })
          }
        }, 100)
      }
      server.watcher.on('all', changed)
      server.httpServer?.once('close', () => { clearTimeout(timer); server.watcher.off('all', changed) })
    },
  }
}
