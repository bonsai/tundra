# Hydra Svelte Editor – Node Patch GUI Spec

## Overview

This document specifies the current behavior and near‑term tasks for the
Pure Data–style node GUI used to control the Hydra video synth in
`App.svelte`.

The GUI is a single‑patch workspace containing:

- Draggable processing nodes (oscillator, effects, output)
- A draggable round “orb” Hydra preview
- Auto‑patching behavior that connects compatible nodes
- Manual connection management (auto‑connect button, line detach)
- Auto/Manual execution toggle wired to the Hydra engine

## Node Model

### Node kinds

Nodes are represented in `App.svelte` as:

```ts
type PatchNodeKind = 'osc' | 'fx' | 'out'

type PatchNode = {
  id: string
  kind: PatchNodeKind
  label: string
  x: number
  y: number
}
```

Initial nodes:

- `osc` (kind: `osc`)
  - Has UI controls for `freq`, `sync`, `offset`
- `fx1` (kind: `fx`, label: `kaleid`)
- `fx2` (kind: `fx`, label: `scale`)
- `out` (kind: `out`)

### Connections

Connections are directed edges between nodes:

```ts
type PatchConnection = {
  from: string
  to: string
}

let connections: PatchConnection[] = $state([...])
```

Rendering:

- Connections are rendered as SVG `<line>` elements.
- Each line is anchored at the right side of the `from` node and the left
  side of the `to` node using the shared `nodeWidth` / `nodeHeight`
  constants.
- Lines can be clicked to detach/remove that connection.

Behavioral expectations:

- No duplicate connections (`from/to` pair is unique).
- No explicit prevention of cycles yet, but auto‑patching always creates a
  simple chain.

## Auto‑Connect Behavior

### Definition of “connectable”

Auto‑connect links only “compatible” nodes based on `kind`:

- `osc` → first `fx` or first `out`
  - Source for the chain.
- `fx` → next `fx` (left‑to‑right sorted)
  - Intermediate processing steps.
- last `fx` → first `out`
  - Terminates at an output node.

### Algorithm

The auto‑connect function is:

1. Partition nodes into three lists: `oscNodes`, `fxNodes`, `outNodes`.
2. Sort each list by `x` (left‑to‑right on screen).
3. Build the `chain`:
   - If there is at least one `osc`:
     - If there is at least one `fx`, connect `osc[0] → fx[0]`.
     - Else, if there is at least one `out`, connect `osc[0] → out[0]`.
   - For each consecutive pair in `fxNodes`, connect `fx[i] → fx[i+1]`.
   - If there is at least one `fx` and one `out`, connect
     `lastFx → out[0]`.
4. Replace `connections` with this `chain`.

### When auto‑connect runs

- On mount:
  - `onMount` calls `autoConnectNodes()` once so the initial patch is
    always fully connected.
- On demand:
  - “Auto‑connect nodes” header button re‑runs the algorithm using the
    current node positions and kinds.

Manual edits:

- Clicking a connection line calls `detachConnection`, which removes that
  specific `from/to` pair from `connections`.
- Auto‑connect will overwrite `connections` according to the algorithm,
  so it is treated as a “reset to default chain” operation.

## Drag and Drop

### Node dragging

- Each node `div` listens to `pointerdown` to start dragging:
  - The patch canvas captures pointer movement (`onpointermove`).
  - Node position is updated by subtracting `dragOffsetX/Y` from the
    pointer location in canvas coordinates.
- Drag is ended by `pointerup`/`pointerleave` on the patch canvas.
- Connections read positions from `patchNodes`, so wires follow nodes
  automatically.

### Orb (video preview) dragging

- The orb is the circular preview around the Hydra `<canvas>`.
- It is implemented as a positioned `.preview-wrapper` with `orbX/orbY`
  state.
- `pointerdown` on the orb starts “orb dragging”; `pointermove` updates
  `orbX/orbY`; `pointerup`/`pointerleave` stops dragging.
- `onMount` computes a default orb position near the right edge and
  vertically centered, based on the patch canvas size.

## Hydra Execution Model

### Patch → code

- Current code string is derived from oscillator parameters:

  - `osc(freq, sync, offset).out()`

- Future: extend this to reflect the presence/order of `fx` nodes
  (e.g., `osc(...).kaleid().scale().out()`).

### Auto patch vs Run patch

- `autoPatch` flag (default `true`):
  - When `true`, Svelte `$effect` re‑evals Hydra code whenever `code`
    changes and logs an “auto” event.
  - When `false`, automatic evaluation is disabled and the “Run patch”
    button is enabled.
- “Run patch”:
  - Calls `hydra.eval(code)`, updates `lastCode`, and records a “manual”
    event.

## Event Log

- `events` state holds up to 50 recent patch runs:

  - `id` (incrementing)
  - `code` string
  - `at` label: `"auto HH:MM:SS"` or `"manual HH:MM:SS"`

- Events are displayed in the footer as small tags on the right.

## Open Tasks / PR TODOs

1. **Node–code integration**
   - Map `PatchNode` chain into actual Hydra code:
     - `osc` as source.
     - Each `fx` node mapped to Hydra functions (e.g., `kaleid()`,
       `scale()`), respecting chain order.
     - `out` as final `.out()` call.
   - Ensure `code` reflects current `connections`, not just `oscPatch`.

2. **Connection interaction UX**
   - Replace clickable `<line>` with a more accessible control:
     - For example, overlay transparent `<button>` at midpoints.
   - Add visual feedback when hovering a detachable connection.

3. **Node add/remove API**
   - Implement UI controls to:
     - Add new `fx` nodes (with selectable effect type).
     - Remove nodes and update `patchNodes` / `connections` safely.
   - Extend `autoConnectNodes` to handle dynamic node counts.

4. **Persistence**
   - Add serialization for patch state:
     - `patchNodes`, `connections`, `oscPatch`, orb position.
   - Implement load/save (localStorage or JSON import/export).

5. **Snapping and grid**
   - Optional grid or snapping behavior for nodes.
   - Visual grid in `patch-canvas` to improve alignment.

6. **Keyboard accessibility**
   - Provide keyboard equivalents for:
     - Selecting nodes.
     - Moving nodes.
     - Deleting connections.
   - Address current accessibility warnings for clickable SVG lines.

7. **Testing**
   - Add unit tests for:
     - `autoConnectNodes` behavior for different node layouts.
     - `detachConnection` logic.
     - Derived code generation when chained `fx` nodes are introduced.

