import { useMemo, useState } from 'react'
import { Search, Sparkles, Network, Filter as FilterIcon, Layers, Info, Type } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useStore } from '@/lib/store'
import type { GraphEdge } from '@/lib/types'

const MAX_RESULTS = 200

export function FilterPanel() {
  const index = useStore((s) => s.index)
  const filters = useStore((s) => s.filters)
  const updateFilters = useStore((s) => s.updateFilters)
  const toggleCommunity = useStore((s) => s.toggleCommunity)
  const setAllCommunities = useStore((s) => s.setAllCommunities)
  const selectNode = useStore((s) => s.selectNode)
  const [tab, setTab] = useState<string>('search')
  const [searchInput, setSearchInput] = useState('')

  const sortedCommunities = useMemo(() => {
    if (!index) return []
    return [...index.communitySizes.entries()].sort((a, b) => b[1] - a[1])
  }, [index])

  const searchResults = useMemo(() => {
    if (!index) return []
    const q = searchInput.trim().toLowerCase()
    if (!q) return []
    const results: Array<{ id: string; label: string; source: string; score: number; degree: number; community: number | undefined }> = []
    for (const n of index.data.nodes) {
      const label = n.label?.toLowerCase() ?? ''
      const idLower = n.id.toLowerCase()
      let score = 0
      if (label === q) score = 100
      else if (label.startsWith(q)) score = 80
      else if (label.includes(q)) score = 60
      else if (idLower.includes(q)) score = 30
      else continue
      const deg = index.stats.get(n.id)?.degree ?? 0
      results.push({
        id: n.id,
        label: n.label,
        source: n.source_file ?? '',
        score: score + Math.log10(deg + 1) * 3,
        degree: deg,
        community: n.community,
      })
    }
    results.sort((a, b) => b.score - a.score)
    return results.slice(0, MAX_RESULTS)
  }, [index, searchInput])

  if (!index) return null

  const activeSet = filters.activeCommunities ?? new Set(index.communitySizes.keys())

  return (
    <aside className="h-full bg-sidebar border-r flex flex-col">
      <Tabs value={tab} onValueChange={setTab} className="flex flex-col flex-1 min-h-0 gap-0 overflow-hidden">
        <TabsList className="w-full flex-wrap justify-start gap-1 rounded-none bg-transparent border-b px-1 py-1 shrink-0 group-data-[orientation=horizontal]/tabs:h-auto">
          <TabsTrigger value="search" className="h-8 flex-1 basis-[4.5rem] min-w-[4.5rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60"><Search className="size-3.5" />Search</TabsTrigger>
          <TabsTrigger value="filters" className="h-8 flex-1 basis-[4.5rem] min-w-[4.5rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60"><FilterIcon className="size-3.5" />Filters</TabsTrigger>
          <TabsTrigger value="gods" className="h-8 flex-1 basis-[4.5rem] min-w-[4.5rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60"><Sparkles className="size-3.5" />Gods</TabsTrigger>
          <TabsTrigger value="surprising" className="h-8 flex-1 basis-[5.5rem] min-w-[5.5rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60"><Network className="size-3.5" />Surprising</TabsTrigger>
          <TabsTrigger value="hyperedges" className="h-8 flex-1 basis-[4.5rem] min-w-[4.5rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60"><Layers className="size-3.5" />Groups</TabsTrigger>
          <TabsTrigger value="properties" className="h-8 flex-1 basis-[5.5rem] min-w-[5.5rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60"><Info className="size-3.5" />Properties</TabsTrigger>
        </TabsList>

        <div className="relative flex-1 min-h-0">

        <TabsContent value="search" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <div className="p-3 space-y-2 h-full flex flex-col">
            <Input
              autoFocus
              placeholder="search label or id…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-8 text-xs"
            />
            {searchInput.trim() && (
              <p className="text-[11px] text-muted-foreground">
                {searchResults.length === MAX_RESULTS
                  ? `${MAX_RESULTS}+ matches — refine to narrow`
                  : `${searchResults.length} match${searchResults.length === 1 ? '' : 'es'}`}
              </p>
            )}
            <ScrollArea className="flex-1 min-h-0 -mx-1">
              <div className="px-1 space-y-0.5">
                {searchResults.map((r) => {
                  const color = index.communityColors.get(r.community ?? -1) ?? '#666'
                  return (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => selectNode(r.id)}
                      className="w-full text-left bg-card hover:bg-accent rounded px-2 py-1.5 border border-border/40 transition-colors"
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
                        <span className="flex-1 truncate font-mono">{r.label}</span>
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{r.degree}</Badge>
                      </div>
                      {r.source && <div className="pl-4 text-[10px] text-muted-foreground truncate">{r.source}</div>}
                    </button>
                  )
                })}
                {searchInput.trim() && searchResults.length === 0 && (
                  <p className="text-xs text-muted-foreground px-2 py-1">No matches.</p>
                )}
              </div>
            </ScrollArea>
          </div>
        </TabsContent>

        <TabsContent value="filters" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs uppercase tracking-wide text-muted-foreground">
                  <span>Min degree</span>
                  <span className="font-mono text-foreground">{filters.minDegree}</span>
                </div>
                <Slider
                  min={0}
                  max={30}
                  step={1}
                  value={[filters.minDegree]}
                  onValueChange={(v) => updateFilters({ minDegree: v[0] })}
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <CheckboxRow
                  label="Hide minified-looking labels"
                  checked={filters.hideMinifiedGuess}
                  onChange={(v) => updateFilters({ hideMinifiedGuess: v })}
                />
                <CheckboxRow
                  label="Show only god nodes"
                  checked={filters.showOnlyGods}
                  onChange={(v) => updateFilters({ showOnlyGods: v })}
                />
                <CheckboxRow
                  label="Highlight INFERRED edges"
                  checked={filters.highlightInferred}
                  onChange={(v) => updateFilters({ highlightInferred: v })}
                />
                <CheckboxRow
                  label="Highlight surprising connections"
                  checked={filters.highlightSurprising}
                  onChange={(v) => updateFilters({ highlightSurprising: v })}
                />
              </div>

              <Separator />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">Communities</span>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={() => setAllCommunities(true)}>all</Button>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={() => setAllCommunities(false)}>none</Button>
                  </div>
                </div>
                <div className="space-y-0.5">
                  {sortedCommunities.map(([cid, size]) => {
                    const active = activeSet.has(cid)
                    const color = index.communityColors.get(cid)
                    const label = index.communityLabels.get(cid) ?? `Community ${cid}`
                    return (
                      <button
                        type="button"
                        key={cid}
                        onClick={() => toggleCommunity(cid)}
                        className={`w-full flex items-center gap-2 px-2 py-1 rounded text-left text-xs transition-opacity ${
                          active ? 'opacity-100' : 'opacity-35 hover:opacity-60'
                        } hover:bg-accent`}
                      >
                        <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: color }} />
                        <span className="flex-1 truncate">{label}</span>
                        <span className="text-muted-foreground shrink-0">{size}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="gods" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-1">
              <p className="text-xs text-muted-foreground mb-2">Most-connected nodes — likely core abstractions.</p>
              {index.godNodes.map((g) => (
                <button
                  type="button"
                  key={g.id}
                  onClick={() => selectNode(g.id)}
                  className="w-full text-left bg-card hover:bg-accent rounded px-2 py-1.5 border border-border/40 flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="truncate text-xs font-mono">{g.label}</span>
                  <Badge variant="secondary" className="text-[10px] text-amber-300 bg-amber-500/10 border-amber-500/30">
                    {g.degree}
                  </Badge>
                </button>
              ))}
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="surprising" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-2">
              <p className="text-xs text-muted-foreground mb-1">
                Cross-community INFERRED edges — the model's non-obvious connections.
              </p>
              {index.surprisingEdges.map((e, i) => {
                const sid = typeof e.source === 'string' ? e.source : (e.source as { id: string }).id
                const tid = typeof e.target === 'string' ? e.target : (e.target as { id: string }).id
                const sn = index.nodesById.get(sid)
                const tn = index.nodesById.get(tid)
                if (!sn || !tn) return null
                return (
                  <div key={`${sid}-${tid}-${i}`} className="bg-card rounded p-2 text-xs space-y-1 border border-border/40">
                    <button type="button" onClick={() => selectNode(sn.id)} className="font-mono truncate text-left hover:text-primary block w-full">
                      {sn.label}
                    </button>
                    <div className="text-[10px] text-pink-400 pl-2">↳ {(e as GraphEdge).relation}</div>
                    <button type="button" onClick={() => selectNode(tn.id)} className="font-mono truncate text-left hover:text-primary block w-full">
                      {tn.label}
                    </button>
                  </div>
                )
              })}
              {index.surprisingEdges.length === 0 && <p className="text-xs text-muted-foreground">None found.</p>}
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="hyperedges" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-2">
              <p className="text-xs text-muted-foreground mb-1">Groups of 3+ nodes sharing a concept.</p>
              {index.hyperedges.map((h) => {
                const members = h.members ?? h.nodes ?? h.participants ?? []
                return (
                  <div key={h.id} className="bg-card rounded p-2 border border-border/40 text-xs">
                    <div className="font-medium text-foreground mb-1">{h.label ?? h.name ?? h.id}</div>
                    {h.description && <div className="text-[11px] text-muted-foreground mb-1.5">{h.description}</div>}
                    <div className="flex items-center gap-1 mb-1.5">
                      <Badge variant="outline" className="text-[10px]">{h.relation ?? h.type ?? '—'}</Badge>
                      {h.confidence && <Badge variant="outline" className="text-[10px]">{h.confidence}</Badge>}
                    </div>
                    <div className="space-y-0.5">
                      {members.map((m) => {
                        const n = index.nodesById.get(m)
                        return (
                          <button
                            type="button"
                            key={m}
                            onClick={() => n && selectNode(n.id)}
                            className="block w-full text-left px-1.5 py-0.5 bg-muted hover:bg-accent rounded font-mono truncate text-[11px]"
                          >
                            {n ? n.label : m}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="properties" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs uppercase tracking-wide text-muted-foreground mb-1.5">
                  <span className="flex items-center gap-1"><Type className="size-3" /> Label text size</span>
                  <span className="font-mono text-foreground">{filters.textScale.toFixed(2)}×</span>
                </div>
                <Slider
                  min={0.5}
                  max={3}
                  step={0.05}
                  value={[filters.textScale]}
                  onValueChange={(v) => updateFilters({ textScale: v[0] })}
                />
                <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                  <span>small</span>
                  <button type="button" onClick={() => updateFilters({ textScale: 1 })} className="hover:text-foreground underline">reset</button>
                  <span>large</span>
                </div>
              </div>

              <Separator />

              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Graph stats</div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <StatCard label="Nodes" value={index.data.nodes.length.toLocaleString()} />
                  <StatCard label="Edges" value={index.data.links.length.toLocaleString()} />
                  <StatCard label="Communities" value={index.communitySizes.size.toLocaleString()} />
                  <StatCard
                    label="≥5 nodes"
                    value={[...index.communitySizes.values()].filter((s) => s >= 5).length.toLocaleString()}
                  />
                  <StatCard label="God nodes" value={index.godNodes.length.toLocaleString()} />
                  <StatCard label="Surprising" value={index.surprisingEdges.length.toLocaleString()} />
                  <StatCard label="Hyperedges" value={index.hyperedges.length.toLocaleString()} />
                  <StatCard
                    label="Avg degree"
                    value={(index.data.links.length * 2 / Math.max(1, index.data.nodes.length)).toFixed(1)}
                  />
                </div>
              </div>

              <Separator />

              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">File type mix</div>
                <div className="space-y-1">
                  {Object.entries(
                    index.data.nodes.reduce<Record<string, number>>((acc, n) => {
                      const t = n.file_type ?? 'unknown'
                      acc[t] = (acc[t] ?? 0) + 1
                      return acc
                    }, {})
                  )
                    .sort((a, b) => b[1] - a[1])
                    .map(([t, n]) => (
                      <div key={t} className="flex items-center justify-between text-xs">
                        <span className="font-mono">{t}</span>
                        <span className="text-muted-foreground">{n.toLocaleString()}</span>
                      </div>
                    ))}
                </div>
              </div>

              <Separator />

              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Edge confidence</div>
                <div className="space-y-1">
                  {Object.entries(
                    index.data.links.reduce<Record<string, number>>((acc, e) => {
                      const c = e.confidence ?? 'unknown'
                      acc[c] = (acc[c] ?? 0) + 1
                      return acc
                    }, {})
                  )
                    .sort((a, b) => b[1] - a[1])
                    .map(([c, n]) => (
                      <div key={c} className="flex items-center justify-between text-xs">
                        <span className="font-mono">{c}</span>
                        <span className="text-muted-foreground">{n.toLocaleString()}</span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </ScrollArea>
        </TabsContent>

        </div>
      </Tabs>
    </aside>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card border border-border/40 rounded px-2 py-1.5">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</div>
      <div className="font-mono text-sm">{value}</div>
    </div>
  )
}

function CheckboxRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs cursor-pointer">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(!!v)} />
      <span>{label}</span>
    </label>
  )
}
