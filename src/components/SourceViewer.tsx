import { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Badge } from '@/components/ui/badge'
import { highlight, langForPath, plainTextLines, type HighlightLine } from '@/lib/highlighter'
import type { GraphNode } from '@/lib/types'

const MARKDOWN_EXTS = new Set(['md', 'mdx', 'markdown'])

function extOf(path: string): string {
  const m = path.toLowerCase().match(/\.([^./\\]+)$/)
  return m ? m[1] : ''
}

interface Props {
  node: GraphNode
}

const CACHE = new Map<string, string>()

// Map tree-sitter capture names -> CSS class. Using explicit classes so
// Tailwind JIT picks them up.
// Tokyonight Moon palette (from submodules/tokyonight.nvim/lua/tokyonight/colors/moon.lua)
const TN = {
  fg: '#c8d3f5',
  fgDark: '#828bb8',
  comment: '#636da6',
  blue: '#82aaff',
  blue1: '#65bcff',
  blue5: '#89ddff',
  blue6: '#b4f9f8',
  cyan: '#86e1fc',
  green: '#c3e88d',
  green1: '#4fd6be',
  magenta: '#c099ff',
  magenta2: '#ff007c',
  orange: '#ff966c',
  purple: '#fca7ea',
  red: '#ff757f',
  teal: '#4fd6be',
  yellow: '#ffc777',
  terminalBlack: '#444a73',
} as const

type Style = { color?: string; fontStyle?: 'italic'; fontWeight?: 700; textDecoration?: string; backgroundColor?: string }

// Resolved from tokyonight treesitter.lua + base.lua with the Moon palette.
// Ordered longest-prefix-first matters for lookup (see styleForCapture).
const CAPTURE_STYLE: Array<[string, Style]> = [
  // Comments
  ['comment.todo', { color: TN.yellow, fontStyle: 'italic' }],
  ['comment.note', { color: TN.teal, fontStyle: 'italic' }],
  ['comment.warning', { color: TN.orange, fontStyle: 'italic' }],
  ['comment.error', { color: TN.red, fontStyle: 'italic' }],
  ['comment', { color: TN.comment, fontStyle: 'italic' }],

  // Strings / chars
  ['string.regexp', { color: TN.blue6 }],
  ['string.regex', { color: TN.blue6 }],
  ['string.escape', { color: TN.magenta }],
  ['string.special', { color: TN.blue1 }],
  ['string.documentation', { color: TN.yellow }],
  ['string', { color: TN.green }],
  ['character.special', { color: TN.blue1 }],
  ['character', { color: TN.green }],

  // Numbers / constants / booleans
  ['number.float', { color: TN.orange }],
  ['number', { color: TN.orange }],
  ['boolean', { color: TN.orange }],
  ['constant.builtin', { color: TN.blue1 }],
  ['constant.macro', { color: TN.cyan }],
  ['constant', { color: TN.orange }],

  // Keywords — tokyonight maps @keyword to c.purple explicitly.
  // Only list @keyword.* subtypes that tokyonight itself overrides; everything
  // else falls through to @keyword (purple) via the longest-prefix match.
  ['keyword.function', { color: TN.magenta }], // tokyonight: c.magenta
  ['keyword.import', { color: TN.cyan }], // Include → PreProc
  ['keyword.directive', { color: TN.cyan }], // PreProc
  ['keyword.conditional', { color: TN.magenta }], // Conditional → Statement
  ['keyword.repeat', { color: TN.magenta }], // Repeat → Statement
  ['keyword.exception', { color: TN.magenta }], // Exception → Statement
  ['keyword.operator', { color: TN.blue5 }], // @operator
  ['keyword.debug', { color: TN.orange }], // Debug
  ['keyword.storage', { color: TN.blue1 }], // StorageClass → Type
  // @keyword.return, @keyword.coroutine, @keyword.type, @keyword.modifier
  // are NOT explicitly set by tokyonight — they inherit @keyword (purple).
  ['keyword', { color: TN.purple }],

  // Functions / methods
  ['function.builtin', { color: TN.blue1 }],
  ['function.macro', { color: TN.cyan }],
  ['function.method.call', { color: TN.blue }],
  ['function.method', { color: TN.blue }],
  ['function.call', { color: TN.blue }],
  ['function', { color: TN.blue }],
  ['method.call', { color: TN.blue }],
  ['method', { color: TN.blue }],

  // Types
  ['type.builtin', { color: TN.blue1, fontStyle: 'italic' }],
  ['type.definition', { color: TN.blue1 }],
  ['type.qualifier', { color: TN.purple }],
  ['type', { color: TN.blue1 }],
  ['constructor', { color: TN.magenta }],

  // Variables / properties / parameters
  ['variable.builtin', { color: TN.red }],
  ['variable.parameter.builtin', { color: TN.yellow, fontStyle: 'italic' }],
  ['variable.parameter', { color: TN.yellow }],
  ['variable.member', { color: TN.green1 }],
  ['variable', { color: TN.fg }],
  ['parameter', { color: TN.yellow }],
  ['property', { color: TN.green1 }],
  ['field', { color: TN.green1 }],

  // Attributes / tags (JSX/HTML)
  ['attribute.builtin', { color: TN.yellow }],
  ['attribute', { color: TN.green1 }],
  ['tag.attribute', { color: TN.green1 }],
  ['tag.delimiter', { color: TN.blue5 }],
  ['tag.builtin', { color: TN.blue1 }],
  ['tag', { color: TN.red }],

  // Namespace / module / label — tokyonight maps @module/@namespace to
  // Include → PreProc → cyan (same as @keyword.import). Authentic.
  ['namespace.builtin', { color: TN.red }],
  ['namespace', { color: TN.cyan }],
  ['module.builtin', { color: TN.red }],
  ['module', { color: TN.cyan }],
  ['label', { color: TN.blue }],

  // Punctuation / operators
  ['operator', { color: TN.blue5 }],
  ['punctuation.bracket', { color: TN.fgDark }],
  ['punctuation.delimiter', { color: TN.blue5 }],
  ['punctuation.special.markdown', { color: TN.orange }],
  ['punctuation.special', { color: TN.blue5 }],
  ['punctuation', { color: TN.fgDark }],

  // Preproc / annotation
  ['annotation', { color: TN.cyan }],

  // Markdown-specific markup
  ['markup.heading.1', { color: TN.blue, fontWeight: 700 }],
  ['markup.heading.2', { color: TN.cyan, fontWeight: 700 }],
  ['markup.heading.3', { color: TN.green1, fontWeight: 700 }],
  ['markup.heading.4', { color: TN.yellow, fontWeight: 700 }],
  ['markup.heading.5', { color: TN.magenta, fontWeight: 700 }],
  ['markup.heading.6', { color: TN.orange, fontWeight: 700 }],
  ['markup.heading', { color: TN.blue, fontWeight: 700 }],
  ['markup.strong', { fontWeight: 700 }],
  ['markup.italic', { fontStyle: 'italic' }],
  ['markup.underline', { textDecoration: 'underline' }],
  ['markup.strikethrough', { textDecoration: 'line-through' }],
  ['markup.link.url', { textDecoration: 'underline', color: TN.teal }],
  ['markup.link.label', { color: TN.blue1 }],
  ['markup.link', { color: TN.teal }],
  ['markup.list.markdown', { color: TN.orange, fontWeight: 700 }],
  ['markup.list.checked', { color: TN.green1 }],
  ['markup.list.unchecked', { color: TN.blue }],
  ['markup.list', { color: TN.blue5 }],
  ['markup.raw.markdown_inline', { color: TN.blue, backgroundColor: TN.terminalBlack }],
  ['markup.raw', { color: TN.green }],
  ['markup.quote', { color: TN.comment, fontStyle: 'italic' }],
  ['markup.math', { color: TN.blue1 }],

  // Diff
  ['diff.plus', { color: '#b8db87' }],
  ['diff.minus', { color: '#e26a75' }],
  ['diff.delta', { color: '#7ca1f2' }],
]

function styleForCapture(capture: string | undefined): Style {
  if (!capture) return {}
  let best = ''
  let bestStyle: Style = {}
  for (const [prefix, style] of CAPTURE_STYLE) {
    if (capture === prefix || capture.startsWith(prefix + '.')) {
      if (prefix.length > best.length) {
        best = prefix
        bestStyle = style
      }
    }
  }
  return bestStyle
}

export function SourceViewer({ node }: Props) {
  const [raw, setRaw] = useState<string | null>(null)
  const [lines, setLines] = useState<HighlightLine[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const sourceFile = node.source_file
  const targetLine = useMemo(() => {
    if (!node.source_location) return null
    const loc = String(node.source_location)
    const match = loc.match(/L?(\d+)/)
    return match ? Number(match[1]) : null
  }, [node.source_location])

  // Fetch raw source
  useEffect(() => {
    let cancelled = false
    setRaw(null)
    setLines(null)
    setError(null)
    if (!sourceFile) {
      setError('No source file recorded for this node.')
      return
    }
    const cached = CACHE.get(sourceFile)
    if (cached) {
      setRaw(cached)
      return
    }
    setLoading(true)
    fetch(`/src-files/${sourceFile.split('/').map(encodeURIComponent).join('/')}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
        return r.text()
      })
      .then((text) => {
        if (cancelled) return
        CACHE.set(sourceFile, text)
        setRaw(text)
      })
      .catch((e) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [sourceFile])

  // Highlight whenever raw changes
  useEffect(() => {
    if (!raw || !sourceFile) {
      setLines(null)
      return
    }
    let cancelled = false
    const lang = langForPath(sourceFile)
    // Safety timeout: only trip if the highlight pipeline is truly stuck.
    // First-time compilation of a large nvim-treesitter query (300-600 patterns,
    // many dropped per-pattern) can legitimately take a few seconds; subsequent
    // calls hit the compiledQueryCache and are instant.
    const fallbackTimer = window.setTimeout(() => {
      if (cancelled) return
      console.warn('[SourceViewer] highlight timeout (30s) — showing plain text')
      setLines(plainTextLines(raw))
    }, 30000)
    highlight(raw, lang)
      .then((result) => {
        if (cancelled) return
        window.clearTimeout(fallbackTimer)
        setLines(result)
      })
      .catch((e) => {
        if (cancelled) return
        window.clearTimeout(fallbackTimer)
        console.warn('[SourceViewer] highlight error:', e)
        setLines(plainTextLines(raw))
      })
    return () => {
      cancelled = true
      window.clearTimeout(fallbackTimer)
    }
  }, [raw, sourceFile])

  // Scroll to target line when lines render
  useEffect(() => {
    if (!lines || targetLine == null || !scrollRef.current) return
    const el = scrollRef.current.querySelector<HTMLDivElement>(`[data-line="${targetLine}"]`)
    if (el) {
      const top = el.offsetTop - scrollRef.current.clientHeight / 3
      scrollRef.current.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
    }
  }, [lines, targetLine])

  if (!sourceFile) {
    return <p className="p-4 text-xs text-slate-500">No source file recorded for this node.</p>
  }

  const isMarkdown = MARKDOWN_EXTS.has(extOf(sourceFile))

  if (isMarkdown) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-3 py-1.5 border-b text-xs flex items-center gap-2 shrink-0">
          <span className="font-mono truncate flex-1">{sourceFile}</span>
          {targetLine != null && <span className="text-muted-foreground">line {targetLine}</span>}
          <Badge variant="outline" className="text-[10px] uppercase">markdown</Badge>
        </div>
        <div className="flex-1 overflow-auto scroll-panel bg-card min-h-0">
          {loading && <p className="p-4 text-xs text-muted-foreground">Loading source…</p>}
          {error && <p className="p-4 text-xs text-destructive">Could not load: {error}</p>}
          {raw && (
            <div className="p-4 prose-markdown text-sm max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{raw}</ReactMarkdown>
            </div>
          )}
        </div>
      </div>
    )
  }

  const lineNoWidth = lines ? String(lines.length).length : 3

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-1.5 border-b text-xs flex items-center gap-2 shrink-0">
        <span className="font-mono truncate flex-1">{sourceFile}</span>
        {targetLine != null && <span className="text-muted-foreground">line {targetLine}</span>}
        <Badge variant="outline" className="text-[10px] uppercase">{langForPath(sourceFile) ?? 'text'}</Badge>
      </div>
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto scroll-panel min-h-0"
        style={{ backgroundColor: '#222436', color: '#c8d3f5' }}
      >
        {loading && <p className="p-4 text-xs text-muted-foreground">Loading source…</p>}
        {error && <p className="p-4 text-xs text-destructive">Could not load: {error}</p>}
        {raw && !lines && !error && (
          <div className="p-4 text-xs text-muted-foreground space-y-1">
            <p>Highlighting…</p>
            <p className="text-[10px] opacity-70">
              First pass for <code>{langForPath(sourceFile) ?? 'text'}</code> builds the tree-sitter query. Subsequent files are instant.
            </p>
          </div>
        )}
        {lines && (
          <pre className="font-mono text-[12px] leading-[1.55] py-1 w-max min-w-full">
            {lines.map((line, i) => {
              const lineNo = i + 1
              const isTarget = targetLine === lineNo
              return (
                <div
                  key={lineNo}
                  data-line={lineNo}
                  className={`flex min-w-full w-max ${isTarget ? 'bg-amber-500/15' : ''}`}
                  style={{ backgroundColor: isTarget ? undefined : undefined }}
                >
                  <span
                    className="shrink-0 select-none text-right pr-3 pl-2 border-r sticky left-0"
                    style={{ minWidth: `${lineNoWidth + 2}ch`, backgroundColor: '#1e2030', color: '#545c7e', borderColor: '#2f334d' }}
                  >
                    {lineNo}
                  </span>
                  <span className="pl-3 pr-2 whitespace-pre">
                    {line.tokens.length === 0 ? (
                      <span>{' '}</span>
                    ) : (
                      line.tokens.map((tok, j) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: tokens are positional
                        <span key={j} style={styleForCapture(tok.capture)}>
                          {tok.text}
                        </span>
                      ))
                    )}
                  </span>
                </div>
              )
            })}
          </pre>
        )}
      </div>
    </div>
  )
}
