# graphify-viewer

A web viewer for knowledge graphs produced by [graphify](https://github.com/safishamsi/graphify).

Graphify turns any input (code, docs, papers) into a `graph.json` of nodes, edges, communities, and hyperedges. This viewer renders it interactively.

## Features

- **2D / 3D force-directed graph** — toggle between views, nodes colored by community.
- **Search** — fuzzy match on label or id, ranked by degree.
- **Filters** — min degree, hide minified-looking labels, show only god nodes, highlight `INFERRED` or surprising edges, toggle communities.
- **Gods** — ranked list of most-connected nodes (likely core abstractions).
- **Surprising** — cross-community inferred edges: the model's non-obvious connections.
- **Groups** — hyperedges that bundle 3+ nodes sharing a concept.
- **Node details** — markdown sidebar with source file + line, syntax-highlighted via tree-sitter (WASM).
- **Stats** — nodes/edges/communities, file-type mix, edge-confidence breakdown.

## Usage

1. Generate a graph with graphify:
   ```
   /graphify <path>
   ```
   Output lands at `graphify-out/graph.json` (plus optional `labels.json`).

2. Drop the files into `public/` as `graph.json` and `labels.json`, or use the file picker on the landing screen.

3. Run the viewer:
   ```
   bun install
   bun run dev
   ```

## Build

```
bun run build
bun run preview
```
