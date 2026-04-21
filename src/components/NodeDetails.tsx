import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { confidenceColor, neighborsOf } from '@/lib/graph'
import { useStore } from '@/lib/store'
import { SourceViewer } from './SourceViewer'

export function NodeDetails() {
  const index = useStore((s) => s.index)
  const selectedId = useStore((s) => s.selectedId)
  const selectNode = useStore((s) => s.selectNode)
  const goBack = useStore((s) => s.goBack)
  const goForward = useStore((s) => s.goForward)
  const history = useStore((s) => s.history)
  const future = useStore((s) => s.future)
  const [tab, setTab] = useState<string>('info')

  const node = useMemo(() => {
    if (!index || !selectedId) return null
    return index.nodesById.get(selectedId) ?? null
  }, [index, selectedId])

  const { markdown, communityColor, communityLabel } = useMemo(() => {
    if (!index || !node) return { markdown: '', communityColor: undefined, communityLabel: '' }
    const stats = index.stats.get(node.id)
    const commLabel = node.community != null
      ? (index.communityLabels.get(node.community) ?? `Community ${node.community}`)
      : '—'
    const commColor = node.community != null ? index.communityColors.get(node.community) : undefined
    const sourceLine = node.source_file
      ? `${node.source_file}${node.source_location ? ':' + String(node.source_location).replace(/^L/, '') : ''}`
      : null
    const lines = [
      `# \`${node.label}\``,
      '',
      node.file_type ? `**Type:** \`${node.file_type}\`` : '',
      sourceLine ? `**Source:** \`${sourceLine}\`` : '',
      stats ? `**Degree:** ${stats.degree} total — ${stats.extractedEdges} extracted · ${stats.inferredEdges} inferred · ${stats.ambiguousEdges} ambiguous` : '',
      '',
      '---',
      '',
      `**ID:** \`${node.id}\``,
    ].filter(Boolean)
    return { markdown: lines.join('\n'), communityColor: commColor, communityLabel: commLabel }
  }, [index, node])

  const neighbors = useMemo(() => {
    if (!index || !selectedId) return []
    return neighborsOf(index, selectedId).sort((a, b) => {
      const confRank = (c?: string) => (c === 'EXTRACTED' ? 0 : c === 'INFERRED' ? 1 : 2)
      const dc = confRank(a.edge.confidence) - confRank(b.edge.confidence)
      if (dc !== 0) return dc
      return a.neighbor.label.localeCompare(b.neighbor.label)
    })
  }, [index, selectedId])

  if (!index) return <aside className="h-full bg-sidebar border-l" />

  if (!node) {
    return (
      <aside className="h-full bg-sidebar border-l p-4 text-sm text-muted-foreground">
        <p>Click a node to inspect it.</p>
        <p className="mt-4 text-xs">
          Tip: use the <span className="text-foreground">Gods</span> /{' '}
          <span className="text-foreground">Surprising</span> /{' '}
          <span className="text-foreground">Groups</span> tabs on the left to jump to interesting starting points.
        </p>
      </aside>
    )
  }

  return (
    <aside className="h-full bg-sidebar border-l flex flex-col">
      <div className="border-b px-3 py-2 flex items-center gap-1 shrink-0">
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={history.length === 0}
          onClick={goBack}
          title={history.length > 0 ? `Back to ${index.nodesById.get(history[history.length - 1])?.label ?? '…'}` : 'Back'}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={future.length === 0}
          onClick={goForward}
          title={future.length > 0 ? `Forward to ${index.nodesById.get(future[future.length - 1])?.label ?? '…'}` : 'Forward'}
        >
          <ArrowRight className="size-4" />
        </Button>
        <span className="text-xs text-muted-foreground truncate flex-1 font-mono ml-1">{node.id}</span>
        <Button size="icon-sm" variant="ghost" onClick={() => selectNode(null)} title="Clear selection">
          <X className="size-4" />
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="flex flex-col flex-1 min-h-0 gap-0 overflow-hidden">
        <TabsList className="w-full flex-wrap justify-start gap-1 rounded-none bg-transparent border-b px-1 py-1 shrink-0 group-data-[orientation=horizontal]/tabs:h-auto">
          <TabsTrigger value="info" className="h-8 flex-1 basis-[4rem] min-w-[4rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60">Info</TabsTrigger>
          <TabsTrigger value="source" className="h-8 flex-1 basis-[4.5rem] min-w-[4.5rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60">Source</TabsTrigger>
          <TabsTrigger value="connections" className="h-8 flex-1 basis-[7rem] min-w-[7rem] grow text-xs data-[state=active]:bg-primary/20 dark:data-[state=active]:bg-primary/20 data-[state=active]:text-foreground dark:data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:border-primary/60 dark:data-[state=active]:border-primary/60">
            Connections
            <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0 rounded-full">{neighbors.length}</Badge>
          </TabsTrigger>
        </TabsList>

        <div className="relative flex-1 min-h-0">

        <TabsContent value="info" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <ScrollArea className="h-full">
            <div className="p-4 prose-markdown text-sm">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
              {node.community != null && (
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground font-semibold">Community:</span>
                  <span className="w-3 h-3 rounded-sm" style={{ background: communityColor }} />
                  <span className="text-foreground">{communityLabel}</span>
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="source" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <SourceViewer node={node} />
        </TabsContent>

        <TabsContent value="connections" className="absolute inset-0 overflow-hidden mt-0 data-[state=inactive]:hidden">
          <ScrollArea className="h-full">
            <div className="p-3 space-y-1">
              {neighbors.map((nb, i) => {
                const color = index.communityColors.get(nb.neighbor.community ?? -1) ?? '#666'
                return (
                  <button
                    type="button"
                    key={`${nb.neighbor.id}-${i}`}
                    onClick={() => selectNode(nb.neighbor.id)}
                    className="w-full text-left bg-card hover:bg-accent rounded px-2 py-1.5 border border-border/40 transition-colors"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground shrink-0 font-mono text-[10px]">
                        {nb.direction === 'out' ? '→' : '←'}
                      </span>
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
                      <span className="flex-1 truncate font-mono">{nb.neighbor.label}</span>
                    </div>
                    <div className="flex items-center gap-2 pl-5 mt-0.5 text-[10px] text-muted-foreground">
                      <span>{nb.edge.relation ?? '—'}</span>
                      <span style={{ color: confidenceColor(nb.edge.confidence) }}>{nb.edge.confidence}</span>
                      {nb.edge.confidence_score != null && <span>· {nb.edge.confidence_score.toFixed(2)}</span>}
                    </div>
                  </button>
                )
              })}
              {neighbors.length === 0 && <p className="text-xs text-muted-foreground">No connections.</p>}
            </div>
          </ScrollArea>
        </TabsContent>

        </div>
      </Tabs>
    </aside>
  )
}
