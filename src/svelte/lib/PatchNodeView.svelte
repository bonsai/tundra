<script lang="ts">
  type OscPatch = {
    frequency: number
    sync: number
    offset: number
  }

  type PatchNodeKind = 'osc' | 'fx' | 'out'

  type PatchNodeModel = {
    id: string
    kind: PatchNodeKind
    label: string
    x: number
    y: number
    value: number
  }

  export let node: PatchNodeModel
  export let oscPatch: OscPatch
  export let startDrag: (id: string, event: PointerEvent) => void
  export let startConnectionFrom: (id: string, event: PointerEvent) => void
  export let completeConnectionTo: (id: string, event: PointerEvent) => void
  export let updateOsc: (field: 'frequency' | 'sync' | 'offset', value: number) => void
  export let updateFxValue: (id: string, value: number) => void

  const handleDrag = (event: PointerEvent) => {
    startDrag(node.id, event)
  }

  const handleOutlet = (event: PointerEvent) => {
    startConnectionFrom(node.id, event)
  }

  const handleInlet = (event: PointerEvent) => {
    completeConnectionTo(node.id, event)
  }

  const handleFxInput = (event: Event) => {
    const target = event.currentTarget as HTMLInputElement
    updateFxValue(node.id, Number(target.value))
  }

  const handleOscInput = (field: 'frequency' | 'sync' | 'offset', event: Event) => {
    const target = event.currentTarget as HTMLInputElement
    updateOsc(field, Number(target.value))
  }
</script>

<div
  class="pd-node {node.kind === 'out' ? 'pd-output' : ''}"
  style={`left: ${node.x}px; top: ${node.y}px;`}
  onpointerdown={handleDrag}
>
  <div class="pd-node-title">{node.label}</div>
  {#if node.kind === 'osc'}
    <div class="pd-node-body">
      <label>
        freq
        <input
          type="range"
          min="1"
          max="80"
          step="1"
          value={oscPatch.frequency}
          oninput={(event) => handleOscInput('frequency', event)}
        />
        <input
          class="pd-number"
          type="number"
          min="1"
          max="80"
          step="1"
          value={oscPatch.frequency}
          oninput={(event) => handleOscInput('frequency', event)}
        />
      </label>
      <label>
        sync
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={oscPatch.sync}
          oninput={(event) => handleOscInput('sync', event)}
        />
        <input
          class="pd-number"
          type="number"
          min="0"
          max="1"
          step="0.01"
          value={oscPatch.sync}
          oninput={(event) => handleOscInput('sync', event)}
        />
      </label>
      <label>
        offset
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={oscPatch.offset}
          oninput={(event) => handleOscInput('offset', event)}
        />
        <input
          class="pd-number"
          type="number"
          min="0"
          max="1"
          step="0.01"
          value={oscPatch.offset}
          oninput={(event) => handleOscInput('offset', event)}
        />
      </label>
    </div>
    <div class="pd-outlet" onpointerdown={handleOutlet}></div>
  {:else if node.kind === 'out'}
    <div class="pd-node-body pd-output-body">
      <span>osc → out</span>
    </div>
    <div class="pd-inlet" onpointerdown={handleInlet}></div>
  {:else}
    <div class="pd-node-body pd-output-body">
      <label>
        {#if node.label === 'rotate'}
          speed
        {:else}
          amount
        {/if}
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={node.value}
          oninput={handleFxInput}
        />
        <input
          class="pd-number"
          type="number"
          min="0"
          max="1"
          step="0.01"
          value={node.value}
          oninput={handleFxInput}
        />
      </label>
    </div>
    <div class="pd-inlet" onpointerdown={handleInlet}></div>
    <div class="pd-outlet" onpointerdown={handleOutlet}></div>
  {/if}
</div>
