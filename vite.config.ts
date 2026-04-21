import { readFile, stat } from 'node:fs/promises'
import path, { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SOURCE_ROOT = resolve(
  process.env.GRAPHIFY_SOURCE_ROOT || resolve(__dirname, '..', 'deardent')
)
const WASM_GRAMMARS_DIR = resolve(__dirname, 'node_modules', 'tree-sitter-wasms', 'out')
const WASM_CORE_PATH = resolve(__dirname, 'node_modules', 'web-tree-sitter', 'tree-sitter.wasm')
const NVTS_QUERIES_DIR = resolve(__dirname, 'submodules', 'nvim-treesitter', 'runtime', 'queries')

function sourceFilesPlugin(): Plugin {
  const MAX_BYTES = 2 * 1024 * 1024
  return {
    name: 'graphify-source-files',
    configureServer(server) {
      server.middlewares.use('/src-files', async (req, res) => {
        try {
          const url = new URL(req.url ?? '', 'http://localhost')
          const rawPath = decodeURIComponent(url.pathname).replace(/^\/+/, '')
          if (!rawPath || rawPath.includes('\0')) {
            res.statusCode = 400
            return res.end('bad path')
          }
          const abs = resolve(SOURCE_ROOT, rawPath)
          if (!abs.startsWith(SOURCE_ROOT + '/') && abs !== SOURCE_ROOT) {
            res.statusCode = 403
            return res.end('outside source root')
          }
          const s = await stat(abs)
          if (!s.isFile()) {
            res.statusCode = 404
            return res.end('not a file')
          }
          if (s.size > MAX_BYTES) {
            res.statusCode = 413
            return res.end(`file too large (${s.size} bytes, max ${MAX_BYTES})`)
          }
          const buf = await readFile(abs)
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(buf)
        } catch (ex) {
          res.statusCode = 404
          res.end(ex instanceof Error ? ex.message : 'error')
        }
      })

      server.middlewares.use('/grammars', async (req, res) => {
        try {
          const url = new URL(req.url ?? '', 'http://localhost')
          const name = decodeURIComponent(url.pathname).replace(/^\/+/, '')
          // Special name `core.wasm` serves the tree-sitter runtime itself.
          if (name === 'core.wasm') {
            const buf = await readFile(WASM_CORE_PATH)
            res.setHeader('Content-Type', 'application/wasm')
            res.setHeader('Cache-Control', 'public, max-age=86400')
            return res.end(buf)
          }
          if (!/^[a-z0-9_-]+\.wasm$/.test(name)) {
            res.statusCode = 400
            return res.end('bad grammar name')
          }
          const abs = resolve(WASM_GRAMMARS_DIR, name)
          if (!abs.startsWith(WASM_GRAMMARS_DIR + '/')) {
            res.statusCode = 403
            return res.end('blocked')
          }
          const buf = await readFile(abs)
          res.setHeader('Content-Type', 'application/wasm')
          res.setHeader('Cache-Control', 'public, max-age=86400')
          res.end(buf)
        } catch {
          res.statusCode = 404
          res.end('not found')
        }
      })

      server.middlewares.use('/nvts', async (req, res) => {
        try {
          const url = new URL(req.url ?? '', 'http://localhost')
          const rawPath = decodeURIComponent(url.pathname).replace(/^\/+/, '')
          if (!/^[a-z0-9_-]+\/[a-z_]+\.scm$/.test(rawPath)) {
            res.statusCode = 400
            return res.end('bad query path')
          }
          const abs = resolve(NVTS_QUERIES_DIR, rawPath)
          if (!abs.startsWith(NVTS_QUERIES_DIR + '/')) {
            res.statusCode = 403
            return res.end('blocked')
          }
          const buf = await readFile(abs)
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.setHeader('Cache-Control', 'public, max-age=86400')
          res.end(buf)
        } catch {
          res.statusCode = 404
          res.end('not found')
        }
      })

      server.middlewares.use('/src-root', (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ root: SOURCE_ROOT }))
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), sourceFilesPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: { port: 5173 },
})
