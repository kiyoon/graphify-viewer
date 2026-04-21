import { useEffect, useRef, useState } from 'react'
import { FilterPanel } from '@/components/FilterPanel'
import { GraphCanvas } from '@/components/GraphCanvas'
import { NodeDetails } from '@/components/NodeDetails'
import { Button } from '@/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useStore } from '@/lib/store'
import type { GraphData } from '@/lib/types'
import './App.css'

const DEFAULT_URLS = ['/graph.json']

function App() {
  const index = useStore((s) => s.index)
  const load = useStore((s) => s.load)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    async function tryLoad() {
      for (const url of DEFAULT_URLS) {
        try {
          const res = await fetch(url)
          if (!res.ok) continue
          const data = (await res.json()) as GraphData
          let labels: Record<number, string> | undefined
          try {
            const lres = await fetch('/labels.json')
            if (lres.ok) {
              const raw = (await lres.json()) as Record<string, string>
              labels = Object.fromEntries(Object.entries(raw).map(([k, v]) => [Number(k), v]))
            }
          } catch {
            // labels optional
          }
          if (cancelled) return
          load(data, labels)
          setLoading(false)
          return
        } catch {
          // try next
        }
      }
      if (!cancelled) setLoading(false)
    }
    tryLoad()
    return () => {
      cancelled = true
    }
  }, [load])

  async function onFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      const text = await f.text()
      const data = JSON.parse(text) as GraphData
      load(data)
      setErr(null)
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : String(ex))
    }
  }

  if (!index) {
    return (
      <TooltipProvider>
        <div className="h-full w-full flex items-center justify-center p-8">
          <div className="max-w-md text-center space-y-4">
            <h1 className="text-2xl font-semibold">graphify viewer</h1>
            {loading ? (
              <p className="text-muted-foreground text-sm">Loading graph…</p>
            ) : (
              <>
                <p className="text-muted-foreground text-sm">
                  No <code className="px-1 py-0.5 bg-muted rounded">graph.json</code> found at{' '}
                  <code className="px-1 py-0.5 bg-muted rounded">/graph.json</code>. Pick one to load.
                </p>
                <Button onClick={() => fileInputRef.current?.click()}>Load graph.json</Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={onFilePicked}
                />
                {err && <p className="text-destructive text-xs">{err}</p>}
                <p className="text-xs text-muted-foreground mt-8">
                  Generate one with <code>/graphify &lt;path&gt;</code>. Result lands at{' '}
                  <code>graphify-out/graph.json</code>.
                </p>
              </>
            )}
          </div>
        </div>
      </TooltipProvider>
    )
  }

  return (
    <TooltipProvider>
      <ResizablePanelGroup orientation="horizontal" className="h-full w-full">
        <ResizablePanel defaultSize="22%" minSize="14%" maxSize="40%" collapsible collapsedSize="3%" id="left">
          <FilterPanel />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="52%" minSize="30%" id="center">
          <GraphCanvas />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="26%" minSize="16%" maxSize="50%" collapsible collapsedSize="3%" id="right">
          <NodeDetails />
        </ResizablePanel>
      </ResizablePanelGroup>
    </TooltipProvider>
  )
}

export default App
