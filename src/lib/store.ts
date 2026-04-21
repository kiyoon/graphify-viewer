import { create } from 'zustand'
import { buildIndex, type GraphIndex } from './graph'
import type { GraphData } from './types'

interface Filters {
  minDegree: number
  hideMinifiedGuess: boolean
  activeCommunities: Set<number> | null
  highlightInferred: boolean
  highlightSurprising: boolean
  showOnlyGods: boolean
  search: string
  view: '2d' | '3d'
  textScale: number
}

interface State {
  index: GraphIndex | null
  loading: boolean
  error: string | null
  selectedId: string | null
  history: string[]
  future: string[]
  filters: Filters
  load: (data: GraphData, communityLabels?: Record<number, string>) => void
  selectNode: (id: string | null) => void
  goBack: () => void
  goForward: () => void
  updateFilters: (patch: Partial<Filters>) => void
  toggleCommunity: (cid: number) => void
  setAllCommunities: (active: boolean) => void
}

const defaultFilters: Filters = {
  minDegree: 3,
  hideMinifiedGuess: true,
  activeCommunities: null,
  highlightInferred: false,
  highlightSurprising: true,
  showOnlyGods: false,
  search: '',
  view: '2d',
  textScale: 1,
}

export const useStore = create<State>((set, get) => ({
  index: null,
  loading: false,
  error: null,
  selectedId: null,
  history: [],
  future: [],
  filters: defaultFilters,
  load: (data, labels) => {
    const index = buildIndex(data, labels)
    set({ index, loading: false, error: null, history: [], future: [], filters: { ...defaultFilters, activeCommunities: null } })
  },
  selectNode: (id) => {
    const s = get()
    if (s.selectedId === id) return
    // Fresh navigation clears the forward stack
    if (s.selectedId) {
      set({ selectedId: id, history: [...s.history, s.selectedId].slice(-50), future: [] })
    } else {
      set({ selectedId: id, future: [] })
    }
  },
  goBack: () => {
    const s = get()
    const prev = s.history[s.history.length - 1]
    if (!prev) return
    set({
      selectedId: prev,
      history: s.history.slice(0, -1),
      future: s.selectedId ? [...s.future, s.selectedId].slice(-50) : s.future,
    })
  },
  goForward: () => {
    const s = get()
    const next = s.future[s.future.length - 1]
    if (!next) return
    set({
      selectedId: next,
      future: s.future.slice(0, -1),
      history: s.selectedId ? [...s.history, s.selectedId].slice(-50) : s.history,
    })
  },
  updateFilters: (patch) => set({ filters: { ...get().filters, ...patch } }),
  toggleCommunity: (cid) => {
    const s = get()
    const active = new Set(s.filters.activeCommunities ?? s.index?.communitySizes.keys() ?? [])
    if (active.has(cid)) active.delete(cid)
    else active.add(cid)
    set({ filters: { ...s.filters, activeCommunities: active } })
  },
  setAllCommunities: (on) => {
    const s = get()
    if (!s.index) return
    const all = on ? new Set(s.index.communitySizes.keys()) : new Set<number>()
    set({ filters: { ...s.filters, activeCommunities: all } })
  },
}))
