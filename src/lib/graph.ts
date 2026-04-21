import { interpolateSinebow, schemeCategory10, schemeSet3 } from 'd3-scale-chromatic'
import type { GraphData, GraphEdge, GraphNode, Hyperedge, NodeStats } from './types'

export interface GraphIndex {
  data: GraphData
  nodesById: Map<string, GraphNode>
  edgesBySource: Map<string, GraphEdge[]>
  edgesByTarget: Map<string, GraphEdge[]>
  stats: Map<string, NodeStats>
  communitySizes: Map<number, number>
  communityColors: Map<number, string>
  communityLabels: Map<number, string>
  godNodes: Array<{ id: string; label: string; degree: number }>
  surprisingEdges: GraphEdge[]
  hyperedges: Hyperedge[]
}

const FIXED_COLORS: Record<number, string> = {}

export function buildIndex(data: GraphData, communityLabels?: Record<number, string>): GraphIndex {
  const nodesById = new Map<string, GraphNode>()
  for (const n of data.nodes) nodesById.set(n.id, n)

  const edgesBySource = new Map<string, GraphEdge[]>()
  const edgesByTarget = new Map<string, GraphEdge[]>()
  const stats = new Map<string, NodeStats>()

  const getStats = (id: string): NodeStats => {
    let s = stats.get(id)
    if (!s) {
      s = { degree: 0, inferredEdges: 0, extractedEdges: 0, ambiguousEdges: 0 }
      stats.set(id, s)
    }
    return s
  }

  for (const e of data.links) {
    const src = typeof e.source === 'string' ? e.source : e.source.id
    const tgt = typeof e.target === 'string' ? e.target : e.target.id
    if (!nodesById.has(src) || !nodesById.has(tgt)) continue

    if (!edgesBySource.has(src)) edgesBySource.set(src, [])
    edgesBySource.get(src)!.push(e)
    if (!edgesByTarget.has(tgt)) edgesByTarget.set(tgt, [])
    edgesByTarget.get(tgt)!.push(e)

    const ss = getStats(src)
    const ts = getStats(tgt)
    ss.degree++
    ts.degree++
    if (e.confidence === 'INFERRED') {
      ss.inferredEdges++
      ts.inferredEdges++
    } else if (e.confidence === 'EXTRACTED') {
      ss.extractedEdges++
      ts.extractedEdges++
    } else if (e.confidence === 'AMBIGUOUS') {
      ss.ambiguousEdges++
      ts.ambiguousEdges++
    }
  }

  const communitySizes = new Map<number, number>()
  for (const n of data.nodes) {
    const c = n.community ?? -1
    communitySizes.set(c, (communitySizes.get(c) ?? 0) + 1)
  }

  const communityColors = new Map<number, string>()
  const sortedComms = [...communitySizes.entries()].sort((a, b) => b[1] - a[1])
  const palette = [...schemeCategory10, ...schemeSet3]
  sortedComms.forEach(([cid], idx) => {
    if (FIXED_COLORS[cid]) communityColors.set(cid, FIXED_COLORS[cid])
    else if (idx < palette.length) communityColors.set(cid, palette[idx])
    else communityColors.set(cid, interpolateSinebow((idx - palette.length) / Math.max(1, sortedComms.length - palette.length)))
  })

  const labelsMap = new Map<number, string>()
  if (communityLabels) {
    for (const [k, v] of Object.entries(communityLabels)) {
      labelsMap.set(Number(k), v)
    }
  }

  const godNodes = [...stats.entries()]
    .map(([id, s]) => ({ id, label: nodesById.get(id)?.label ?? id, degree: s.degree }))
    .sort((a, b) => b.degree - a.degree)
    .slice(0, 25)

  const surprisingEdges = data.links
    .filter((e) => {
      if (e.confidence !== 'INFERRED') return false
      const src = typeof e.source === 'string' ? e.source : e.source.id
      const tgt = typeof e.target === 'string' ? e.target : e.target.id
      const ns = nodesById.get(src)
      const nt = nodesById.get(tgt)
      if (!ns || !nt) return false
      if (ns.community === nt.community) return false
      if ((ns.file_type && nt.file_type) && ns.file_type !== nt.file_type) return true
      return e.relation === 'semantically_similar_to' || e.relation === 'rationale_for'
    })
    .slice(0, 50)

  const hyperedges: Hyperedge[] = data.graph?.hyperedges ?? data.hyperedges ?? []

  return {
    data,
    nodesById,
    edgesBySource,
    edgesByTarget,
    stats,
    communitySizes,
    communityColors,
    communityLabels: labelsMap,
    godNodes,
    surprisingEdges,
    hyperedges,
  }
}

export function neighborsOf(index: GraphIndex, nodeId: string): Array<{ edge: GraphEdge; neighbor: GraphNode; direction: 'out' | 'in' }> {
  const result: Array<{ edge: GraphEdge; neighbor: GraphNode; direction: 'out' | 'in' }> = []
  for (const e of index.edgesBySource.get(nodeId) ?? []) {
    const tid = typeof e.target === 'string' ? e.target : e.target.id
    const n = index.nodesById.get(tid)
    if (n) result.push({ edge: e, neighbor: n, direction: 'out' })
  }
  for (const e of index.edgesByTarget.get(nodeId) ?? []) {
    const sid = typeof e.source === 'string' ? e.source : e.source.id
    const n = index.nodesById.get(sid)
    if (n) result.push({ edge: e, neighbor: n, direction: 'in' })
  }
  return result
}

export function confidenceColor(confidence?: string): string {
  if (confidence === 'EXTRACTED') return '#34d399'
  if (confidence === 'INFERRED') return '#fbbf24'
  if (confidence === 'AMBIGUOUS') return '#f87171'
  return '#94a3b8'
}
