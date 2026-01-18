<script lang="ts">
  import HydraRenderer from 'hydra-synth'
  import { onMount, tick } from 'svelte'
  import ReactWrapper from './lib/ReactWrapper.svelte'
  import HydraScene from '../react/components/HydraScene'
  import PatchNodeView from './lib/PatchNodeView.svelte'

  type OscPatch = {
    frequency: number
    sync: number
    offset: number
  }

  type PatchNodeKind = 'osc' | 'fx' | 'out'

  type PatchNode = {
    id: string
    kind: PatchNodeKind
    label: string
    x: number
    y: number
    value: number
  }

  type PatchConnection = {
    from: string
    to: string
  }

  // Hydra が描画するオフスクリーン用キャンバス
  let canvasElement: HTMLCanvasElement | null = null
  // UI 上に表示するための 2D キャンバス
  let displayCanvasElement: HTMLCanvasElement | null = null
  let patchCanvasElement: HTMLDivElement | null = null
  let hydra: HydraRenderer | null = null
  let isHydraReady: boolean = false
  let view3D: boolean = false
  let oscPatch: OscPatch = {
    frequency: 20,
    sync: 0.1,
    offset: 0.8,
  }

  // 7つのノードを初期配置（最大7つまで）
  let patchNodes: PatchNode[] = [
    { id: 'osc1', kind: 'osc', label: 'osc', x: 50, y: 80, value: 0 },
    { id: 'fx1', kind: 'fx', label: 'kaleid', x: 250, y: 60, value: 0 },
    { id: 'fx2', kind: 'fx', label: 'scale', x: 250, y: 160, value: 0 },
    { id: 'fx3', kind: 'fx', label: 'rotate', x: 450, y: 60, value: 0 },
    { id: 'fx4', kind: 'fx', label: 'pixelate', x: 450, y: 160, value: 0 },
    { id: 'fx5', kind: 'fx', label: 'repeat', x: 650, y: 110, value: 0 },
    { id: 'out', kind: 'out', label: 'out', x: 850, y: 110, value: 0 },
  ]

  // 初期接続（ユーザーが削除して使う）
  let connections: PatchConnection[] = [
    { from: 'osc1', to: 'fx1' },
    { from: 'fx1', to: 'fx3' },
    { from: 'osc1', to: 'fx2' },
    { from: 'fx2', to: 'fx4' },
    { from: 'fx3', to: 'fx5' },
    { from: 'fx4', to: 'fx5' },
    { from: 'fx5', to: 'out' },
  ]

  const nodeWidth = 180
  const nodeHeight = 40

  let draggingId: string | null = null
  let dragOffsetX: number = 0
  let dragOffsetY: number = 0

  type PatchEvent = {
    id: number
    code: string
    at: string
  }

  let events: PatchEvent[] = []
  let eventCounter = 0

  let autoPatch: boolean = true
  let lastCode: string = ''

  let orbX: number = 0
  let orbY: number = 40
  let orbDragging: boolean = false
  let orbOffsetX: number = 0
  let orbOffsetY: number = 0

  let webglSupported: boolean | null = null
  let webglError: string | null = null
  let pendingFromNodeId: string | null = null

  const buildHydraCode = () => {
    const oscNodes = patchNodes.filter(node => node.kind === 'osc')
    const startNode =
      oscNodes.find(node => !connections.some(c => c.to === node.id)) ?? oscNodes[0]

    if (!startNode) {
      return `osc(${oscPatch.frequency}, ${oscPatch.sync}, ${oscPatch.offset}).out()`
    }

    const chain: PatchNode[] = [startNode]
    let current = startNode

    while (current.kind !== 'out') {
      const outgoing = connections.filter(c => c.from === current.id)
      if (outgoing.length === 0) break

      let nextConnection = outgoing[0]
      const toOut = outgoing.find(c => getNode(c.to)?.kind === 'out')
      if (toOut) {
        nextConnection = toOut
      }

      const nextNode = getNode(nextConnection.to)
      if (!nextNode) break

      chain.push(nextNode)
      current = nextNode

      if (chain.length > patchNodes.length) break
    }

    const oscNode = chain[0]
    if (oscNode.kind !== 'osc') {
      return `osc(${oscPatch.frequency}, ${oscPatch.sync}, ${oscPatch.offset}).out()`
    }

    let expr = `osc(${oscPatch.frequency}, ${oscPatch.sync}, ${oscPatch.offset})`

    for (let i = 1; i < chain.length; i++) {
      const node = chain[i]
      if (node.kind === 'fx') {
        const v = node.value
        if (node.label === 'kaleid') {
          const sides = 1 + Math.round(v * 10)
          expr += `.kaleid(${sides})`
        } else if (node.label === 'scale') {
          const s = 1 + v
          expr += `.scale(${s})`
        } else if (node.label === 'rotate') {
          expr += `.rotate(0, ${v})`
        } else if (node.label === 'pixelate') {
          const size = 10 + v * 50
          expr += `.pixelate(${size}, ${size})`
        } else if (node.label === 'repeat') {
          const reps = 1 + Math.round(v * 4)
          expr += `.repeat(${reps}, ${reps})`
        } else {
          expr += `.${node.label}()`
        }
      }
    }

    expr += '.out()'
    return expr
  }

  $: code = buildHydraCode()

  const getNode = (id: string) => patchNodes.find(node => node.id === id)

  const updateOsc = (field: 'frequency' | 'sync' | 'offset', value: number) => {
    oscPatch = {
      ...oscPatch,
      [field]: value,
    }
  }

  const updateFxValue = (id: string, value: number) => {
    patchNodes = patchNodes.map(node =>
      node.id === id
        ? {
            ...node,
            value,
          }
        : node,
    )
    autoConnectNodes()
  }

  const autoConnectNodes = () => {
    const oscNode = patchNodes.find(node => node.kind === 'osc')
    const outNode = patchNodes.find(node => node.kind === 'out')
    if (!oscNode || !outNode) return

    const fxNodes = patchNodes
      .filter(node => node.kind === 'fx' && node.value > 0)
      .sort((a, b) => a.x - b.x)

    const chain: PatchConnection[] = []
    let currentId = oscNode.id

    for (const node of fxNodes) {
      chain.push({ from: currentId, to: node.id })
      currentId = node.id
    }

    chain.push({ from: currentId, to: outNode.id })

    connections = chain
  }

  const checkWebGLSupport = () => {
    try {
      const testCanvas = document.createElement('canvas')
      const gl =
        testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl')
      if (!gl) {
        webglSupported = false
        webglError =
          'WebGL がサポートされていない環境です。外部ブラウザ（Chrome など）で開いてください。'
        return false
      }
      webglSupported = true
      return true
    } catch (e) {
      webglSupported = false
      webglError = 'WebGL 初期化中にエラーが発生しました。'
      return false
    }
  }

  const setupHydra = () => {
    if (hydra) return

    if (!checkWebGLSupport()) return

    if (!displayCanvasElement) return

    canvasElement = displayCanvasElement

    try {
      hydra = new HydraRenderer({
        canvas: displayCanvasElement,
        detectAudio: false,
        enableStreamCapture: false,
      })

      isHydraReady = true
      hydra.eval(code)
    } catch (e) {
      console.error(e)
      hydra = null
      webglSupported = false
      webglError =
        e instanceof Error
          ? e.message
          : 'WebGL 初期化中にエラーが発生しました。ブラウザ設定やGPUドライバを確認してください。'
    }
  }

  const recordEvent = (reason: 'auto' | 'manual') => {
    events.unshift({
      id: ++eventCounter,
      code,
      at: `${reason} ${new Date().toLocaleTimeString()}`,
    })
    if (events.length > 50) {
      events.pop()
    }
  }

  const runPatch = () => {
    if (!hydra) return
    hydra.eval(code)
    lastCode = code
    recordEvent('manual')
  }

  const toggleAutoPatch = () => {
    autoPatch = !autoPatch
  }

  const toggle3DView = () => {
    view3D = !view3D
  }

  const hush = () => {
    if (!hydra) return
    hydra.hush()
  }

  const startDrag = (id: string, event: PointerEvent) => {
    if (!patchCanvasElement) return
    const rect = patchCanvasElement.getBoundingClientRect()
    const node = getNode(id)
    if (!node) return
    const pointerX = event.clientX - rect.left
    const pointerY = event.clientY - rect.top
    dragOffsetX = pointerX - node.x
    dragOffsetY = pointerY - node.y
    draggingId = id
  }

  const startOrbDrag = (event: PointerEvent) => {
    if (!patchCanvasElement) return
    const rect = patchCanvasElement.getBoundingClientRect()
    const pointerX = event.clientX - rect.left
    const pointerY = event.clientY - rect.top
    orbOffsetX = pointerX - orbX
    orbOffsetY = pointerY - orbY
    orbDragging = true
  }

  const startConnectionFrom = (id: string, event: PointerEvent) => {
    event.stopPropagation()
    pendingFromNodeId = id
  }

  const completeConnectionTo = (id: string, event: PointerEvent) => {
    event.stopPropagation()
    if (!pendingFromNodeId || pendingFromNodeId === id) {
      pendingFromNodeId = null
      return
    }
    const fromNode = getNode(pendingFromNodeId)
    const toNode = getNode(id)
    if (!fromNode || !toNode) {
      pendingFromNodeId = null
      return
    }
    const canOutput = fromNode.kind === 'osc' || fromNode.kind === 'fx'
    const canInput = toNode.kind === 'fx' || toNode.kind === 'out'
    if (!canOutput || !canInput) {
      pendingFromNodeId = null
      return
    }
    const exists = connections.some(c => c.from === pendingFromNodeId && c.to === id)
    if (!exists) {
      connections = [...connections, { from: pendingFromNodeId, to: id }]
    }
    pendingFromNodeId = null
  }

  const handlePointerMove = (event: PointerEvent) => {
    if (!patchCanvasElement) return
    const rect = patchCanvasElement.getBoundingClientRect()
    const pointerX = event.clientX - rect.left
    const pointerY = event.clientY - rect.top
    if (draggingId) {
      const node = getNode(draggingId)
      if (!node) return
      node.x = pointerX - dragOffsetX
      node.y = pointerY - dragOffsetY
    }
    if (orbDragging) {
      orbX = pointerX - orbOffsetX
      orbY = pointerY - orbOffsetY
    }
  }

  const stopDrag = () => {
    if (draggingId) {
      // Auto-connect when dropping a node
      autoConnectNodes()
    }
    draggingId = null
    orbDragging = false
  }

  let selectedConnection: PatchConnection | null = null

  const detachConnection = (link: PatchConnection) => {
    connections = connections.filter(
      c => !(c.from === link.from && c.to === link.to),
    )
    selectedConnection = null
  }

  const selectConnection = (link: PatchConnection) => {
    selectedConnection = link
  }

  $: {
    if (hydra && autoPatch && code !== lastCode) {
      hydra.eval(code)
      lastCode = code
      recordEvent('auto')
    }
  }

  onMount(async () => {
    autoConnectNodes()
    if (patchCanvasElement) {
      const rect = patchCanvasElement.getBoundingClientRect()
      const orbDiameter = Math.min(rect.width * 0.35, 360)
      orbX = rect.width - orbDiameter - 24
      orbY = rect.height / 2 - orbDiameter / 2
    }
    await tick()
    if (!hydra) {
      setupHydra()
    }
  })

  // Reactコンポーネントに渡すprops
  $: hydraSceneProps = { hydraCanvas: canvasElement }
</script>

<main class="app-root">
  <header class="app-header">
    <div class="app-logo">HYDRA</div>
    <div class="header-title">Svelte + React Three Fiber</div>
    <div class="header-actions">
      <button class:auto-on={view3D} onclick={toggle3DView}>
        {view3D ? '3D View' : '2D View'}
      </button>
      <button class:auto-on={autoPatch} onclick={toggleAutoPatch}>
        {autoPatch ? 'Auto patch: ON' : 'Auto patch: OFF'}
      </button>
      <button onclick={autoConnectNodes}>Auto-connect nodes</button>
      {#if selectedConnection}
        <button onclick={() => detachConnection(selectedConnection!)} class="delete-btn">
          Delete Connection
        </button>
      {/if}
      <button onclick={runPatch} disabled={!isHydraReady || autoPatch}>Run patch</button>
      <button onclick={hush} disabled={!isHydraReady}>Hush</button>
    </div>
  </header>

  <section class="app-layout">
    <div class="patch-pane">
      <div
        class="patch-canvas"
        bind:this={patchCanvasElement}
        onpointermove={handlePointerMove}
        onpointerup={stopDrag}
        onpointerleave={stopDrag}
      >
        {#if view3D}
          <div class="r3f-scene">
            <ReactWrapper component={HydraScene} props={hydraSceneProps} />
          </div>
        {:else}
          <div class="preview-overlay">
            <div
              class="preview-wrapper"
              style={`left: ${orbX}px; top: ${orbY}px;`}
              onpointerdown={startOrbDrag}
            >
              <canvas bind:this={displayCanvasElement} width="1280" height="720"></canvas>
            </div>
          </div>
        {/if}
        <svg class="patch-connections">
          {#each connections as link (link.from + '-' + link.to)}
            {@const from = getNode(link.from)}
            {@const to = getNode(link.to)}
            {@const isSelected = selectedConnection?.from === link.from && selectedConnection?.to === link.to}
            {#if from && to}
              <line
                x1={from.x + nodeWidth}
                y1={from.y + nodeHeight / 2}
                x2={to.x}
                y2={to.y + nodeHeight / 2}
                stroke={isSelected ? 'rgba(255,100,100,0.9)' : 'rgba(0,0,0,0.8)'}
                stroke-width={isSelected ? '3' : '2'}
                class="connection-line"
                role="button"
                tabindex="0"
                onclick={() => selectConnection(link)}
                onkeydown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    selectConnection(link)
                  }
                }}
              />
            {/if}
          {/each}
        </svg>
        {#each patchNodes as node}
          <PatchNodeView
            {node}
            {oscPatch}
            startDrag={startDrag}
            startConnectionFrom={startConnectionFrom}
            completeConnectionTo={completeConnectionTo}
            updateOsc={updateOsc}
            updateFxValue={updateFxValue}
          />
        {/each}
      </div>
      <div class="patch-footer">
        <div class="patch-footer-left">
          <div class="patch-code-label">hydra patch</div>
          <div class="patch-code">{code}</div>
        </div>
        {#if webglSupported === false && webglError}
          <div class="patch-events">
            <div class="patch-event-item">{webglError}</div>
          </div>
        {:else}
        <div class="patch-events">
          {#each events as event}
            <div class="patch-event-item">{event.at}</div>
          {/each}
        </div>
        {/if}
      </div>
    </div>
  </section>
</main>
