import { useEffect, useMemo, useRef, useState } from 'react'
import ForceGraph2D, { type ForceGraphMethods as ForceGraphMethods2D } from 'react-force-graph-2d'
import ForceGraph3D, { type ForceGraphMethods as ForceGraphMethods3D } from 'react-force-graph-3d'
import * as THREE from 'three'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Badge } from '@/components/ui/badge'
import { confidenceColor } from '@/lib/graph'
import { useStore } from '@/lib/store'
import type { GraphEdge, GraphNode } from '@/lib/types'

function looksMinified(label: string): boolean {
  if (!label) return true
  const stripped = label.replace(/\(\)$/, '').replace(/^\./, '')
  if (/^[A-Za-z_$]\d?$/.test(stripped)) return true
  if (/^[A-Za-z]{1,2}\d?\(?\)?$/.test(stripped) && stripped.length <= 3) return true
  if (/^[A-Za-z]+\(\)$/.test(stripped) && stripped.length <= 4) return true
  if (/^\$[0-9a-f]{8,}\$/.test(stripped)) return true
  if (/^O[0-9a-f]{20,}/.test(stripped)) return true
  return false
}

function useFilteredGraph() {
  const index = useStore((s) => s.index)
  const filters = useStore((s) => s.filters)
  const selectedId = useStore((s) => s.selectedId)

  return useMemo(() => {
    if (!index) {
      return {
        visibleNodes: [] as GraphNode[],
        visibleLinks: [] as GraphEdge[],
        godNodeIds: new Set<string>(),
        surprisingEdgeSet: new Set<string>(),
      }
    }

    const godIds = new Set(index.godNodes.map((g) => g.id))
    const activeCommunities = filters.activeCommunities

    const keep = new Set<string>()
    for (const n of index.data.nodes) {
      const stats = index.stats.get(n.id)
      const degree = stats?.degree ?? 0
      if (filters.showOnlyGods && !godIds.has(n.id)) continue
      if (degree < filters.minDegree && !godIds.has(n.id)) continue
      if (filters.hideMinifiedGuess && looksMinified(n.label) && !godIds.has(n.id)) continue
      if (activeCommunities && !activeCommunities.has(n.community ?? -1)) continue
      keep.add(n.id)
    }

    if (selectedId) {
      keep.add(selectedId)
      for (const e of index.edgesBySource.get(selectedId) ?? []) {
        const tid = typeof e.target === 'string' ? e.target : e.target.id
        keep.add(tid)
      }
      for (const e of index.edgesByTarget.get(selectedId) ?? []) {
        const sid = typeof e.source === 'string' ? e.source : e.source.id
        keep.add(sid)
      }
    }

    const nodes = index.data.nodes.filter((n) => keep.has(n.id))
    const links = index.data.links.filter((e) => {
      const s = typeof e.source === 'string' ? e.source : e.source.id
      const t = typeof e.target === 'string' ? e.target : e.target.id
      return keep.has(s) && keep.has(t)
    })

    const surprising = new Set(index.surprisingEdges.map((e) => {
      const s = typeof e.source === 'string' ? e.source : e.source.id
      const t = typeof e.target === 'string' ? e.target : e.target.id
      return `${s}|${t}`
    }))

    return { visibleNodes: nodes, visibleLinks: links, godNodeIds: godIds, surprisingEdgeSet: surprising }
  }, [index, filters, selectedId])
}

// Map node id -> pin position for sticky drag across 2D/3D remounts
type StickyMap = Map<string, { x?: number; y?: number; z?: number }>

export function GraphCanvas() {
  const filters = useStore((s) => s.filters)
  const updateFilters = useStore((s) => s.updateFilters)
  const index = useStore((s) => s.index)
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const stickyRef = useRef<StickyMap>(new Map())

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { visibleNodes, visibleLinks, godNodeIds, surprisingEdgeSet } = useFilteredGraph()

  // Apply sticky pins on the live node objects before render
  useEffect(() => {
    for (const n of visibleNodes) {
      const pin = stickyRef.current.get(n.id)
      if (!pin) continue
      const nn = n as GraphNode & { fx?: number | null; fy?: number | null; fz?: number | null }
      if (pin.x != null) nn.fx = pin.x
      if (pin.y != null) nn.fy = pin.y
      if (pin.z != null) nn.fz = pin.z
    }
  }, [visibleNodes])

  if (!index) return null

  return (
    <div ref={containerRef} className="h-full w-full relative overflow-hidden bg-background">
      {filters.view === '2d' ? (
        <Canvas2D
          nodes={visibleNodes}
          links={visibleLinks}
          godNodeIds={godNodeIds}
          surprisingEdgeSet={surprisingEdgeSet}
          size={size}
          stickyRef={stickyRef}
        />
      ) : (
        <Canvas3D
          nodes={visibleNodes}
          links={visibleLinks}
          godNodeIds={godNodeIds}
          surprisingEdgeSet={surprisingEdgeSet}
          size={size}
          stickyRef={stickyRef}
        />
      )}

      <div className="absolute top-2 right-2 flex items-center gap-2">
        <ToggleGroup
          type="single"
          value={filters.view}
          onValueChange={(v) => v && updateFilters({ view: v as '2d' | '3d' })}
          variant="outline"
          size="sm"
          className="bg-background/80 backdrop-blur"
        >
          <ToggleGroupItem value="2d" className="text-xs px-3">2D</ToggleGroupItem>
          <ToggleGroupItem value="3d" className="text-xs px-3">3D</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="absolute bottom-2 left-2 flex items-center gap-2">
        <Badge variant="outline" className="bg-background/80 backdrop-blur text-[11px]">
          {visibleNodes.length.toLocaleString()} / {index.data.nodes.length.toLocaleString()} nodes
        </Badge>
        <Badge variant="outline" className="bg-background/80 backdrop-blur text-[11px]">
          {visibleLinks.length.toLocaleString()} / {index.data.links.length.toLocaleString()} edges
        </Badge>
      </div>
    </div>
  )
}

interface CanvasProps {
  nodes: GraphNode[]
  links: GraphEdge[]
  godNodeIds: Set<string>
  surprisingEdgeSet: Set<string>
  size: { w: number; h: number }
  stickyRef: React.MutableRefObject<StickyMap>
}

function Canvas2D({ nodes, links, godNodeIds, surprisingEdgeSet, size, stickyRef }: CanvasProps) {
  const index = useStore((s) => s.index)
  const filters = useStore((s) => s.filters)
  const selectedId = useStore((s) => s.selectedId)
  const selectNode = useStore((s) => s.selectNode)
  const fgRef = useRef<ForceGraphMethods2D<GraphNode, GraphEdge> | undefined>(undefined)

  useEffect(() => {
    if (!selectedId || !fgRef.current) return
    const node = nodes.find((n) => n.id === selectedId) as (GraphNode & { x?: number; y?: number }) | undefined
    if (node && typeof node.x === 'number' && typeof node.y === 'number') {
      fgRef.current.centerAt(node.x, node.y, 600)
      fgRef.current.zoom(3, 600)
    }
  }, [selectedId, nodes])

  if (!index) return null

  return (
    <ForceGraph2D
      ref={fgRef as unknown as React.MutableRefObject<ForceGraphMethods2D<GraphNode, GraphEdge>>}
      graphData={{ nodes, links }}
      width={size.w || 800}
      height={size.h || 600}
      backgroundColor="transparent"
      nodeId="id"
      nodeLabel={(n) => `${(n as GraphNode).label}\n[${(n as GraphNode).file_type ?? '?'}]`}
      linkDirectionalArrowLength={4}
      linkDirectionalArrowRelPos={0.9}
      linkWidth={(l) => {
        const s = typeof (l as GraphEdge).source === 'string' ? (l as GraphEdge).source : ((l as GraphEdge).source as GraphNode).id
        const t = typeof (l as GraphEdge).target === 'string' ? (l as GraphEdge).target : ((l as GraphEdge).target as GraphNode).id
        const key = `${s}|${t}`
        if (filters.highlightSurprising && surprisingEdgeSet.has(key)) return 2.2
        if (selectedId && (s === selectedId || t === selectedId)) return 1.8
        return 0.35
      }}
      linkColor={(l) => {
        const s = typeof (l as GraphEdge).source === 'string' ? (l as GraphEdge).source : ((l as GraphEdge).source as GraphNode).id
        const t = typeof (l as GraphEdge).target === 'string' ? (l as GraphEdge).target : ((l as GraphEdge).target as GraphNode).id
        const key = `${s}|${t}`
        if (filters.highlightSurprising && surprisingEdgeSet.has(key)) return '#f472b6'
        if (selectedId && (s === selectedId || t === selectedId)) return '#fde68a'
        if (filters.highlightInferred) return confidenceColor((l as GraphEdge).confidence)
        return selectedId ? 'rgba(148, 163, 184, 0.4)' : 'rgba(148, 163, 184, 0.55)'
      }}
      nodeCanvasObject={(node, ctx, globalScale) => {
        const n = node as GraphNode & { x: number; y: number }
        const stats = index.stats.get(n.id)
        const degree = stats?.degree ?? 0
        const isGod = godNodeIds.has(n.id)
        const isSelected = n.id === selectedId
        const color = index.communityColors.get(n.community ?? -1) ?? '#666'

        const baseRadius = isGod ? 6 : Math.min(5, 1.5 + Math.log2(Math.max(1, degree)))
        const radius = isSelected ? baseRadius + 3 : baseRadius

        ctx.beginPath()
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()

        if (isSelected) {
          ctx.lineWidth = 2.5
          ctx.strokeStyle = '#fff'
          ctx.stroke()
        } else if (isGod) {
          ctx.lineWidth = 1.5
          ctx.strokeStyle = '#fde68a'
          ctx.stroke()
        }

        if (isSelected || isGod || globalScale > 2.0 / Math.max(0.2, filters.textScale)) {
          const fontSize = Math.max(9, 11 / Math.max(1, globalScale * 0.6)) * filters.textScale
          ctx.font = `${fontSize}px ui-sans-serif, system-ui`
          ctx.fillStyle = isSelected ? '#fff' : isGod ? '#fde68a' : '#cbd5e1'
          ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          const trimmed = n.label.length > 42 ? n.label.slice(0, 40) + '…' : n.label
          ctx.fillText(trimmed, n.x + radius + 2, n.y)
        }
      }}
      onNodeClick={(node) => selectNode((node as GraphNode).id)}
      onBackgroundClick={() => selectNode(null)}
      onNodeDragEnd={(node) => {
        const n = node as GraphNode & { x?: number; y?: number; fx?: number | null; fy?: number | null }
        n.fx = n.x
        n.fy = n.y
        stickyRef.current.set(n.id, { x: n.x, y: n.y })
      }}
      cooldownTicks={100}
      d3AlphaDecay={0.025}
      d3VelocityDecay={0.35}
    />
  )
}

function Canvas3D({ nodes, links, godNodeIds, surprisingEdgeSet, size, stickyRef }: CanvasProps) {
  const index = useStore((s) => s.index)
  const filters = useStore((s) => s.filters)
  const selectedId = useStore((s) => s.selectedId)
  const selectNode = useStore((s) => s.selectNode)
  const fgRef = useRef<ForceGraphMethods3D<GraphNode, GraphEdge> | undefined>(undefined)

  useEffect(() => {
    if (!selectedId || !fgRef.current) return
    const n = nodes.find((x) => x.id === selectedId) as (GraphNode & { x?: number; y?: number; z?: number }) | undefined
    if (n && typeof n.x === 'number' && typeof n.y === 'number' && typeof n.z === 'number') {
      const dist = 120
      const distRatio = 1 + dist / Math.hypot(n.x, n.y, n.z || 1)
      fgRef.current.cameraPosition({ x: n.x * distRatio, y: n.y * distRatio, z: (n.z ?? 0) * distRatio }, n as any, 800)
    }
  }, [selectedId, nodes])

  if (!index) return null

  return (
    <ForceGraph3D
      ref={fgRef as unknown as React.MutableRefObject<ForceGraphMethods3D<GraphNode, GraphEdge>>}
      graphData={{ nodes, links }}
      width={size.w || 800}
      height={size.h || 600}
      backgroundColor="rgba(0,0,0,0)"
      nodeId="id"
      nodeLabel={(n) => `${(n as GraphNode).label}\n[${(n as GraphNode).file_type ?? '?'}]`}
      nodeColor={(n) => index.communityColors.get((n as GraphNode).community ?? -1) ?? '#888'}
      nodeVal={(n) => {
        const id = (n as GraphNode).id
        const isGod = godNodeIds.has(id)
        const isSelected = id === selectedId
        const deg = index.stats.get(id)?.degree ?? 1
        return isSelected ? 12 : isGod ? 8 : Math.min(6, 1 + Math.log2(deg))
      }}
      nodeOpacity={0.95}
      linkWidth={(l) => {
        const s = typeof (l as GraphEdge).source === 'string' ? (l as GraphEdge).source : ((l as GraphEdge).source as GraphNode).id
        const t = typeof (l as GraphEdge).target === 'string' ? (l as GraphEdge).target : ((l as GraphEdge).target as GraphNode).id
        const key = `${s}|${t}`
        if (filters.highlightSurprising && surprisingEdgeSet.has(key)) return 1.2
        if (selectedId && (s === selectedId || t === selectedId)) return 1.0
        return 0.3
      }}
      linkColor={(l) => {
        const s = typeof (l as GraphEdge).source === 'string' ? (l as GraphEdge).source : ((l as GraphEdge).source as GraphNode).id
        const t = typeof (l as GraphEdge).target === 'string' ? (l as GraphEdge).target : ((l as GraphEdge).target as GraphNode).id
        const key = `${s}|${t}`
        if (filters.highlightSurprising && surprisingEdgeSet.has(key)) return '#f472b6'
        if (selectedId && (s === selectedId || t === selectedId)) return '#fde68a'
        if (filters.highlightInferred) return confidenceColor((l as GraphEdge).confidence)
        return 'rgba(148, 163, 184, 0.5)'
      }}
      linkOpacity={0.4}
      linkDirectionalArrowLength={3}
      linkDirectionalArrowRelPos={0.9}
      onNodeClick={(node) => selectNode((node as GraphNode).id)}
      onBackgroundClick={() => selectNode(null)}
      onNodeDragEnd={(node) => {
        const n = node as GraphNode & { x?: number; y?: number; z?: number; fx?: number | null; fy?: number | null; fz?: number | null }
        n.fx = n.x
        n.fy = n.y
        n.fz = n.z
        stickyRef.current.set(n.id, { x: n.x, y: n.y, z: n.z })
      }}
      nodeThreeObject={(node) => {
        const n = node as GraphNode
        const isGod = godNodeIds.has(n.id)
        const isSelected = n.id === selectedId
        if (!isGod && !isSelected) return null as unknown as THREE.Object3D
        // Add a small label sprite for god/selected nodes
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        if (!ctx) return null as unknown as THREE.Object3D
        const text = n.label.length > 40 ? n.label.slice(0, 38) + '…' : n.label
        ctx.font = 'bold 24px ui-sans-serif, system-ui'
        const metrics = ctx.measureText(text)
        canvas.width = Math.ceil(metrics.width) + 16
        canvas.height = 32
        const ctx2 = canvas.getContext('2d')!
        ctx2.font = 'bold 24px ui-sans-serif, system-ui'
        ctx2.fillStyle = isSelected ? '#ffffff' : '#fde68a'
        ctx2.textBaseline = 'middle'
        ctx2.fillText(text, 8, 16)
        const texture = new THREE.CanvasTexture(canvas)
        texture.minFilter = THREE.LinearFilter
        const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
        const sprite = new THREE.Sprite(material)
        const scale = 0.15 * filters.textScale
        sprite.scale.set(canvas.width * scale, canvas.height * scale, 1)
        sprite.position.set(10, 0, 0)
        return sprite
      }}
      nodeThreeObjectExtend
    />
  )
}
