import Parser from 'web-tree-sitter'

// Map file extensions -> grammar name (matches tree-sitter-wasms filenames)
const EXT_TO_LANG: Record<string, string> = {
  // Core deardent languages
  py: 'python',
  pyi: 'python',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'tsx',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascript', // no jsx grammar in bundle — use javascript
  rs: 'rust',
  cs: 'c_sharp',
  // Markup / web
  html: 'html',
  htm: 'html',
  css: 'css',
  // Config / data
  json: 'json',
  json5: 'json',
  jsonc: 'json',
  toml: 'toml',
  yaml: 'yaml',
  yml: 'yaml',
  // Shell scripts
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  // Extras available in tree-sitter-wasms but not currently used in deardent
  go: 'go',
  java: 'java',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  c: 'c',
  h: 'c',
  rb: 'ruby',
  lua: 'lua',
  swift: 'swift',
  kt: 'kotlin',
  scala: 'scala',
  php: 'php',
  dart: 'dart',
  ex: 'elixir',
  exs: 'elixir',
  ml: 'ocaml',
  zig: 'zig',
  sol: 'solidity',
  vue: 'vue',
  // Plain-text fallbacks (no tree-sitter grammar, will render as plain text)
  sql: 'sql',
  ps1: 'powershell',
  psm1: 'powershell',
  txt: 'text',
  log: 'text',
  ini: 'text',
  conf: 'text',
}

export function langForPath(path: string): string | null {
  const m = path.toLowerCase().match(/\.([^./\\]+)$/)
  if (!m) return null
  return EXT_TO_LANG[m[1]] ?? null
}

// Minimal highlight queries for common languages. Format: (pattern) @capture
// We deliberately keep them small — finer coverage can be added per lang.
const HIGHLIGHT_QUERIES: Record<string, string> = {
  python: `
(comment) @comment
(string) @string
(integer) @number
(float) @number
(true) @constant.builtin
(false) @constant.builtin
(none) @constant.builtin
[
 "def" "class" "if" "elif" "else" "for" "while" "return" "yield" "import"
 "from" "as" "with" "try" "except" "finally" "raise" "pass" "break"
 "continue" "lambda" "and" "or" "not" "in" "is" "global" "nonlocal"
 "async" "await" "assert"
] @keyword
(function_definition name: (identifier) @function)
(call function: (identifier) @function.call)
(call function: (attribute attribute: (identifier) @method.call))
(class_definition name: (identifier) @type)
(decorator "@" @punctuation.special (identifier) @function.decorator)
(parameters (identifier) @parameter)
(keyword_argument name: (identifier) @parameter)
(type (identifier) @type)
`,
  typescript: `
(comment) @comment
(string) @string
(template_string) @string
(number) @number
(regex) @string.regex
[
 (true) (false) (null) (undefined)
] @constant.builtin
[
 "const" "let" "var" "function" "class" "interface" "type" "enum" "import"
 "export" "from" "as" "if" "else" "for" "while" "do" "return" "yield" "async"
 "await" "try" "catch" "finally" "throw" "new" "typeof" "instanceof" "in" "of"
 "extends" "implements" "public" "private" "protected" "static" "readonly"
 "abstract" "declare" "namespace" "module" "switch" "case" "default" "break"
 "continue" "this" "super" "void" "delete"
] @keyword
(function_declaration name: (identifier) @function)
(method_definition name: (property_identifier) @function.method)
(call_expression function: (identifier) @function.call)
(call_expression function: (member_expression property: (property_identifier) @method.call))
(class_declaration name: (type_identifier) @type)
(interface_declaration name: (type_identifier) @type)
(type_alias_declaration name: (type_identifier) @type)
(type_identifier) @type
(predefined_type) @type.builtin
(jsx_opening_element name: (identifier) @type)
(jsx_closing_element name: (identifier) @type)
(property_identifier) @property
`,
  tsx: `
(comment) @comment
(string) @string
(template_string) @string
(number) @number
(regex) @string.regex
[
 (true) (false) (null) (undefined)
] @constant.builtin
[
 "const" "let" "var" "function" "class" "interface" "type" "enum" "import"
 "export" "from" "as" "if" "else" "for" "while" "do" "return" "yield" "async"
 "await" "try" "catch" "finally" "throw" "new" "typeof" "instanceof" "in" "of"
 "extends" "implements" "public" "private" "protected" "static" "readonly"
 "abstract" "declare" "namespace" "module" "switch" "case" "default" "break"
 "continue" "this" "super" "void" "delete"
] @keyword
(function_declaration name: (identifier) @function)
(method_definition name: (property_identifier) @function.method)
(call_expression function: (identifier) @function.call)
(call_expression function: (member_expression property: (property_identifier) @method.call))
(class_declaration name: (type_identifier) @type)
(interface_declaration name: (type_identifier) @type)
(type_alias_declaration name: (type_identifier) @type)
(type_identifier) @type
(predefined_type) @type.builtin
(jsx_opening_element name: (identifier) @type)
(jsx_closing_element name: (identifier) @type)
(jsx_attribute (property_identifier) @property)
(property_identifier) @property
`,
  javascript: `
(comment) @comment
(string) @string
(template_string) @string
(number) @number
(regex) @string.regex
[
 (true) (false) (null) (undefined)
] @constant.builtin
[
 "const" "let" "var" "function" "class" "import" "export" "from" "as" "if"
 "else" "for" "while" "do" "return" "yield" "async" "await" "try" "catch"
 "finally" "throw" "new" "typeof" "instanceof" "in" "of" "extends" "static"
 "switch" "case" "default" "break" "continue" "this" "super" "delete" "void"
] @keyword
(function_declaration name: (identifier) @function)
(method_definition name: (property_identifier) @function.method)
(call_expression function: (identifier) @function.call)
(call_expression function: (member_expression property: (property_identifier) @method.call))
(class_declaration name: (identifier) @type)
(property_identifier) @property
`,
  rust: `
(line_comment) @comment
(block_comment) @comment
(string_literal) @string
(raw_string_literal) @string
(char_literal) @string
(integer_literal) @number
(float_literal) @number
(boolean_literal) @constant.builtin
[
 "fn" "let" "mut" "const" "static" "struct" "enum" "trait" "impl" "use" "mod"
 "pub" "crate" "self" "super" "return" "if" "else" "match" "while" "loop"
 "for" "in" "break" "continue" "as" "ref" "move" "dyn" "async" "await" "where"
 "type" "unsafe" "extern"
] @keyword
(function_item name: (identifier) @function)
(call_expression function: (identifier) @function.call)
(call_expression function: (field_expression field: (field_identifier) @method.call))
(struct_item name: (type_identifier) @type)
(enum_item name: (type_identifier) @type)
(trait_item name: (type_identifier) @type)
(type_identifier) @type
(primitive_type) @type.builtin
(field_identifier) @property
`,
  c_sharp: `
(comment) @comment
(string_literal) @string
(verbatim_string_literal) @string
(interpolated_string_expression) @string
(character_literal) @string
(integer_literal) @number
(real_literal) @number
(boolean_literal) @constant.builtin
(null_literal) @constant.builtin
[
 "class" "struct" "interface" "enum" "namespace" "using" "public" "private"
 "protected" "internal" "static" "abstract" "virtual" "override" "readonly"
 "const" "sealed" "async" "await" "return" "if" "else" "for" "foreach"
 "while" "do" "switch" "case" "default" "break" "continue" "new" "this"
 "base" "null" "true" "false" "void" "var" "in" "out" "ref" "throw" "try"
 "catch" "finally" "record"
] @keyword
(method_declaration name: (identifier) @function)
(invocation_expression (identifier) @function.call)
(invocation_expression (member_access_expression name: (identifier) @method.call))
(class_declaration name: (identifier) @type)
(interface_declaration name: (identifier) @type)
(struct_declaration name: (identifier) @type)
(enum_declaration name: (identifier) @type)
(type_identifier) @type
(predefined_type) @type.builtin
`,
  json: `
(string) @string
(number) @number
(true) @constant.builtin
(false) @constant.builtin
(null) @constant.builtin
(pair key: (string) @property)
`,
  toml: `
(comment) @comment
(string) @string
(integer) @number
(float) @number
(boolean) @constant.builtin
(bare_key) @property
(quoted_key) @property
`,
  yaml: `
(comment) @comment
(block_scalar) @string
(plain_scalar) @string
(integer_scalar) @number
(float_scalar) @number
(boolean_scalar) @constant.builtin
(null_scalar) @constant.builtin
(flow_mapping (flow_pair key: (flow_node) @property))
(block_mapping_pair key: (flow_node) @property)
`,
  html: `
(comment) @comment
(tag_name) @type
(attribute_name) @property
(attribute_value) @string
(quoted_attribute_value) @string
(doctype) @keyword
`,
  css: `
(comment) @comment
(string_value) @string
(integer_value) @number
(float_value) @number
(tag_name) @type
(class_name) @property
(id_name) @property
(property_name) @property
(plain_value) @constant
`,
  bash: `
(comment) @comment
(string) @string
(raw_string) @string
[
 "if" "then" "else" "elif" "fi" "for" "in" "do" "done" "while" "until"
 "case" "esac" "function" "return" "break" "continue" "local" "export"
 "readonly" "declare" "echo" "set" "shift"
] @keyword
(command_name) @function.call
(variable_name) @variable
(command_substitution) @string.interpolated
`,
  go: `
(comment) @comment
(interpreted_string_literal) @string
(raw_string_literal) @string
(rune_literal) @string
(int_literal) @number
(float_literal) @number
(true) @constant.builtin
(false) @constant.builtin
(nil) @constant.builtin
[
 "func" "var" "const" "type" "struct" "interface" "package" "import"
 "return" "if" "else" "for" "range" "switch" "case" "default" "break"
 "continue" "go" "defer" "chan" "map"
] @keyword
(function_declaration name: (identifier) @function)
(method_declaration name: (field_identifier) @function.method)
(call_expression function: (identifier) @function.call)
(type_identifier) @type
(field_identifier) @property
`,
}

let parserReady: Promise<void> | null = null
const languageCache = new Map<string, Parser.Language>()
const queryTextCache = new Map<string, string | null>() // raw .scm text after inherits resolution
// Store in-flight Promises so concurrent highlight() calls for the same language
// share one compile pass. Resolved entry is either the Query or null.
const compiledQueryCache = new Map<string, Promise<Parser.Query | null>>()

async function ensureParser() {
  if (!parserReady) {
    parserReady = Parser.init({
      locateFile: (path: string) => {
        if (path.endsWith('.wasm')) return '/grammars/core.wasm'
        return path
      },
    }).catch((e) => {
      console.warn('[highlighter] Parser.init failed:', e)
      throw e
    })
  }
  return parserReady
}

async function loadLanguage(name: string): Promise<Parser.Language | null> {
  if (languageCache.has(name)) return languageCache.get(name) ?? null
  try {
    const lang = await Parser.Language.load(`/grammars/tree-sitter-${name}.wasm`)
    languageCache.set(name, lang)
    return lang
  } catch (e) {
    console.warn(`[highlighter] failed to load grammar for ${name}:`, e)
    return null
  }
}

async function fetchQueryText(lang: string, visited = new Set<string>()): Promise<string | null> {
  if (visited.has(lang)) return '' // avoid cycles
  visited.add(lang)
  if (queryTextCache.has(lang)) return queryTextCache.get(lang) ?? null
  try {
    const res = await fetch(`/nvts/${lang}/highlights.scm`)
    if (!res.ok) {
      queryTextCache.set(lang, null)
      return null
    }
    let text = await res.text()
    // Resolve `; inherits: a,b,c` — concatenate base languages first
    const lines = text.split('\n')
    const headerLines: string[] = []
    const inherits: string[] = []
    let i = 0
    while (i < lines.length) {
      const line = lines[i]
      const m = line.match(/^;+\s*inherits\s*:\s*(.+?)\s*$/i)
      if (m) {
        inherits.push(...m[1].split(',').map((s) => s.trim()).filter(Boolean))
        headerLines.push(line)
        i++
        continue
      }
      // stop at first non-comment / non-blank line
      if (line.trim() === '' || line.startsWith(';')) {
        headerLines.push(line)
        i++
        continue
      }
      break
    }
    const body = lines.slice(i).join('\n')
    const inheritedTexts: string[] = []
    for (const parent of inherits) {
      const t = await fetchQueryText(parent, visited)
      if (t) inheritedTexts.push(`; from ${parent}\n${t}`)
    }
    text = [...inheritedTexts, body].join('\n\n')
    // Normalize nvim-treesitter-specific predicates
    text = normalizeQuery(text)
    queryTextCache.set(lang, text)
    return text
  } catch (e) {
    console.warn(`[highlighter] failed to fetch query for ${lang}:`, e)
    queryTextCache.set(lang, null)
    return null
  }
}

function normalizeQuery(text: string): string {
  // Replace nvim-specific predicates with standard ones where possible.
  // These don't exist in web-tree-sitter:
  //   #lua-match?, #vim-match?  → #match? (lua/vim patterns ≠ regex but common cases work)
  //   #contains?                → drop (no great equivalent)
  //   #has-ancestor?, #has-parent? → drop
  //   #set! ... for injections  → ignored by the query engine
  text = text.replace(/#(lua-match|vim-match)\?/g, '#match?')
  // Drop any predicate expressions that use unsupported predicate names.
  // A predicate looks like `(#name ... )` — we replace them with `(#match? @_nop "^$")` which always fails,
  // effectively disabling those patterns but keeping the query compilable.
  text = text.replace(
    /\(#(?:contains|has-ancestor|has-parent|not-has-ancestor|not-has-parent|not-contains)\?[^()]*\)/g,
    ''
  )
  return text
}

// Superseded by splitQueryPatterns() + per-pattern compile. Retained in case
// we want per-name surgical stripping later.
// @ts-expect-error unused
// deno-lint-ignore no-unused-vars
function _stripUnknownNode(text: string, badName: string): string {
  let out = text

  // (1) s-expr patterns starting with `(badName ...)` — strip balanced parens.
  const open = `(${badName}`
  for (;;) {
    const idx = out.indexOf(open)
    if (idx === -1) break
    // Require that the char after badName isn't an identifier continuation.
    const next = out[idx + open.length]
    if (next && /[A-Za-z0-9_]/.test(next)) break
    let depth = 0
    let end = idx
    for (let i = idx; i < out.length; i++) {
      const ch = out[i]
      if (ch === '(') depth++
      else if (ch === ')') {
        depth--
        if (depth === 0) { end = i + 1; break }
      }
    }
    if (end === idx) break
    out = out.slice(0, idx) + out.slice(end)
  }

  // (2) quoted-token occurrences: `"badName"`. Escape regex specials.
  const escaped = badName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  out = out.replace(new RegExp(`"${escaped}"`, 'g'), '')

  // (3) field prefix: `badName:` before a node means the grammar lacks that
  // field. Drop only the prefix so the underlying pattern remains.
  out = out.replace(new RegExp(`\\b${escaped}:\\s*`, 'g'), '')

  // (4) cleanup: any `[ ... ]` alternation list that became empty should be
  // removed along with its trailing capture(s) and quantifier, otherwise the
  // query has a syntax error like `[] @cap`.
  for (;;) {
    const before = out
    out = out.replace(/\[\s*\](\s*@[\w.]+(\s*@[\w.]+)*)?[*+?]?/g, '')
    if (out === before) break
  }

  return out
}

// Split a tree-sitter query text into top-level patterns. Each pattern is a
// balanced s-expr `(...)`, alternation `[...]`, or quoted literal `"..."`,
// optionally followed by captures like `@foo @bar` and quantifiers `*`, `+`, `?`.
// Comments (`; ...`) between patterns are preserved with the following pattern.
function splitQueryPatterns(text: string): string[] {
  const patterns: string[] = []
  let i = 0
  while (i < text.length) {
    // skip whitespace
    while (i < text.length && /\s/.test(text[i])) i++
    if (i >= text.length) break
    // comment line (attach to next pattern)
    let commentPrefix = ''
    while (text[i] === ';') {
      const nl = text.indexOf('\n', i)
      const end = nl === -1 ? text.length : nl + 1
      commentPrefix += text.slice(i, end)
      i = end
      while (i < text.length && /\s/.test(text[i]) && text[i] !== '\n') i++
    }
    if (i >= text.length) break
    const start = i
    const ch = text[i]
    if (ch === '(' || ch === '[') {
      // Balanced parens/brackets, respecting strings
      const openCh = ch
      const closeCh = ch === '(' ? ')' : ']'
      let depth = 0
      let inStr = false
      for (; i < text.length; i++) {
        const c = text[i]
        if (inStr) {
          if (c === '\\') { i++; continue }
          if (c === '"') inStr = false
          continue
        }
        if (c === '"') { inStr = true; continue }
        if (c === openCh || (openCh === '(' && c === '[') || (openCh === '[' && c === '(')) {
          depth++
        } else if (c === closeCh || (closeCh === ')' && c === ']') || (closeCh === ']' && c === ')')) {
          depth--
          if (depth === 0) { i++; break }
        }
      }
    } else if (ch === '"') {
      // Bare quoted literal
      i++
      while (i < text.length) {
        if (text[i] === '\\') { i += 2; continue }
        if (text[i] === '"') { i++; break }
        i++
      }
    } else {
      // Unknown char — skip to next whitespace so we don't infinite-loop
      i++
      continue
    }
    // Consume trailing captures, predicates (parenthesised), and quantifiers
    while (i < text.length) {
      while (i < text.length && /[ \t]/.test(text[i])) i++
      const c = text[i]
      if (c === '@') {
        i++
        while (i < text.length && /[\w.]/.test(text[i])) i++
      } else if (c === '*' || c === '+' || c === '?') {
        i++
      } else if (c === '(') {
        // predicate or nested — include balanced
        let depth = 0
        let inStr = false
        for (; i < text.length; i++) {
          const cc = text[i]
          if (inStr) {
            if (cc === '\\') { i++; continue }
            if (cc === '"') inStr = false
            continue
          }
          if (cc === '"') { inStr = true; continue }
          if (cc === '(') depth++
          else if (cc === ')') { depth--; if (depth === 0) { i++; break } }
        }
      } else {
        break
      }
    }
    patterns.push(commentPrefix + text.slice(start, i))
  }
  return patterns
}

function getCompiledQuery(lang: string, language: Parser.Language): Promise<Parser.Query | null> {
  const cached = compiledQueryCache.get(lang)
  if (cached) return cached
  const task = (async () => {
    const dropCacheIfNull = (q: Parser.Query | null) => {
      // Only cache successful compiles. Null failures could be transient
      // (wasm heap pressure, etc.) — let the next highlight() retry.
      if (q == null) compiledQueryCache.delete(lang)
      return q
    }
    const inner = async (): Promise<Parser.Query | null> => {
    const t0 = performance.now()
    const text = await fetchQueryText(lang)
    if (!text) return null

    // Fast path: full query compiles as-is.
    try {
      const q = language.query(text)
      console.info(`[highlighter] ${lang}: compiled in ${(performance.now() - t0).toFixed(0)}ms (fast path)`)
      return q
    } catch {
      /* fall through to slow path */
    }

    // Slow path: split into patterns and keep only those that compile.
    const patterns = splitQueryPatterns(text)
    const good: string[] = []
    let dropped = 0
    for (const p of patterns) {
      try {
        const q = language.query(p)
        q.delete()
        good.push(p)
      } catch {
        dropped++
      }
    }
    if (good.length === 0) {
      console.warn(`[highlighter] ${lang}: every nvim-treesitter pattern failed to compile against bundled grammar`)
      const fallback = HIGHLIGHT_QUERIES[lang]
      if (fallback) {
        try {
          const q = language.query(fallback)
          return q
        } catch {
          /* ignore */
        }
      }
      return null
    }
    try {
      const q = language.query(good.join('\n\n'))
      console.info(`[highlighter] ${lang}: compiled in ${(performance.now() - t0).toFixed(0)}ms — kept ${good.length}/${patterns.length} patterns (dropped ${dropped})`)
      return q
    } catch (e) {
      console.warn(`[highlighter] ${lang}: joined patterns failed to compile`, e)
      return null
    }
    }
    return dropCacheIfNull(await inner())
  })()
  compiledQueryCache.set(lang, task)
  return task
}

export interface Token {
  text: string
  capture?: string
  isNewline?: boolean
}

export interface HighlightLine {
  tokens: Token[]
}

// Languages without a tree-sitter grammar in the bundle (e.g. SQL, PowerShell)
// render as plain text. A regex fallback was previously wired up but produced
// false positives (colouring keywords inside strings / identifiers). If you
// need highlighting for one of these, add a tree-sitter grammar wasm + the
// nvim-treesitter query — don't reintroduce regex.

export async function highlight(
  code: string,
  langName: string | null
): Promise<HighlightLine[]> {
  if (!langName) return plainTextLines(code)

  let parser: Parser | null = null
  let tree: Parser.Tree | null = null
  try {
    await ensureParser()
    const language = await loadLanguage(langName)
    if (!language) {
      console.warn(`[highlighter] no grammar loaded for ${langName}, falling back to plain text`)
      return plainTextLines(code)
    }

    parser = new Parser()
    parser.setLanguage(language)
    tree = parser.parse(code)
    if (!tree) return plainTextLines(code)

    const query = await getCompiledQuery(langName, language)
    if (!query) return plainTextLines(code)
    const rawCaptures = query.captures(tree.rootNode)
    // nvim-treesitter attaches metadata captures (@spell, @nospell, @none) that
    // aren't meant for colouring. They share byte ranges with real captures like
    // @comment / @string and otherwise clobber them in the byte→capture map.
    // Drop them so the meaningful capture wins.
    const IGNORED = new Set(['spell', 'nospell', 'none', 'conceal'])
    const captures = rawCaptures.filter((c) => {
      if (IGNORED.has(c.name)) return false
      if (c.name.startsWith('_')) return false // private/helper captures
      return true
    })

    // Build ranges: byte offsets -> capture. Later captures on the same span win
    // only if the range is *tighter* (more specific).
    const ranges: Array<{ start: number; end: number; capture: string }> = []
    for (const cap of captures) {
      const node = cap.node
      ranges.push({ start: node.startIndex, end: node.endIndex, capture: cap.name })
    }
    // Sort by start asc, end desc — outermost first
    ranges.sort((a, b) => a.start - b.start || b.end - a.end)

    // For each byte, pick the innermost capture (last one that covers it)
    const captureAt = new Uint32Array(code.length)
    const captureNames: Array<string | undefined> = [undefined]
    const nameToId = new Map<string, number>()
    for (const r of ranges) {
      let id = nameToId.get(r.capture)
      if (id == null) {
        id = captureNames.length
        captureNames.push(r.capture)
        nameToId.set(r.capture, id)
      }
      // Write innermost: later-sorted (tighter) wins — but we sort outermost first,
      // so innermost captures overwrite at the end of this loop only if their
      // range is a subset. Since ranges from the query aren't strictly nested,
      // we write unconditionally — later capture wins for overlapping spans.
      for (let i = r.start; i < r.end; i++) {
        captureAt[i] = id
      }
    }

    // Note: `query` is cached across calls (compiledQueryCache) — don't delete it.
    return buildLines(code, captureAt, captureNames)
  } catch (err) {
    console.warn(`[highlighter] highlight failed for ${langName}:`, err)
    return plainTextLines(code)
  } finally {
    // Always free per-call wasm objects. If we skipped this the wasm heap
    // would fill up after enough node clicks and subsequent parses would
    // silently fail, leaving highlighting permanently broken for the session.
    try { tree?.delete() } catch { /* ignore */ }
    try { parser?.delete() } catch { /* ignore */ }
  }
}

export function plainTextLines(code: string): HighlightLine[] {
  const lines: HighlightLine[] = []
  for (const line of code.split('\n')) {
    lines.push({ tokens: line.length ? [{ text: line }] : [] })
  }
  return lines
}

function buildLines(
  code: string,
  captureAt: Uint32Array,
  captureNames: Array<string | undefined>
): HighlightLine[] {
  const lines: HighlightLine[] = []
  let currentTokens: Token[] = []
  let segStart = 0
  let segCapture = captureAt[0] ?? 0

  const pushSeg = (end: number) => {
    if (end <= segStart) return
    const text = code.slice(segStart, end)
    if (!text) return
    // Split on newlines so each line gets its own tokens
    const parts = text.split('\n')
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      if (part.length) currentTokens.push({ text: part, capture: captureNames[segCapture] })
      if (i < parts.length - 1) {
        lines.push({ tokens: currentTokens })
        currentTokens = []
      }
    }
  }

  for (let i = 1; i <= code.length; i++) {
    const cap = i < code.length ? captureAt[i] : -1
    if (cap !== segCapture) {
      pushSeg(i)
      segStart = i
      segCapture = cap
    }
  }
  if (currentTokens.length || lines.length === 0) lines.push({ tokens: currentTokens })
  return lines
}
