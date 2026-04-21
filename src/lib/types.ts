export interface GraphNode {
  id: string
  label: string
  file_type?: string
  source_file?: string
  source_location?: string | null
  community?: number
  norm_label?: string
  [k: string]: unknown
}

export interface GraphEdge {
  source: string | GraphNode
  target: string | GraphNode
  relation?: string
  confidence?: 'EXTRACTED' | 'INFERRED' | 'AMBIGUOUS' | string
  confidence_score?: number
  source_file?: string
  source_location?: string | null
  weight?: number
}

export interface Hyperedge {
  id: string
  label?: string
  name?: string
  description?: string
  members?: string[]
  nodes?: string[]
  participants?: string[]
  relation?: string
  type?: string
  confidence?: string
  confidence_score?: number
  source_file?: string
}

export interface GraphData {
  directed: boolean
  multigraph: boolean
  nodes: GraphNode[]
  links: GraphEdge[]
  graph?: { hyperedges?: Hyperedge[] }
  hyperedges?: Hyperedge[]
}

export interface NodeStats {
  degree: number
  inferredEdges: number
  extractedEdges: number
  ambiguousEdges: number
}
