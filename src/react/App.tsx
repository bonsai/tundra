import { useState, useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera } from '@react-three/drei'
import HydraRenderer from 'hydra-synth'
import * as THREE from 'three'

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
}

type PatchConnection = {
  from: string
  to: string
}

function HydraPlane({ hydraCanvas }: { hydraCanvas: HTMLCanvasElement | null }) {
  const meshRef = useRef<THREE.Mesh>(null)

  useEffect(() => {
    if (!hydraCanvas || !meshRef.current) return

    const texture = new THREE.CanvasTexture(hydraCanvas)
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    
    const material = meshRef.current.material as THREE.MeshBasicMaterial
    material.map = texture
    material.needsUpdate = true

    const animate = () => {
      texture.needsUpdate = true
      requestAnimationFrame(animate)
    }
    animate()
  }, [hydraCanvas])

  return (
    <mesh ref={meshRef} rotation={[0, 0, 0]}>
      <planeGeometry args={[16, 9]} />
      <meshBasicMaterial side={THREE.DoubleSide} />
    </mesh>
  )
}

export default function App() {
  const [oscPatch, setOscPatch] = useState<OscPatch>({
    frequency: 20,
    sync: 0.1,
    offset: 0.8,
  })

  const [patchNodes, setPatchNodes] = useState<PatchNode[]>([
    { id: 'osc1', kind: 'osc', label: 'osc', x: 50, y: 80 },
    { id: 'fx1', kind: 'fx', label: 'kaleid', x: 250, y: 60 },
    { id: 'fx2', kind: 'fx', label: 'scale', x: 250, y: 160 },
    { id: 'fx3', kind: 'fx', label: 'rotate', x: 450, y: 60 },
    { id: 'fx4', kind: 'fx', label: 'pixelate', x: 450, y: 160 },
    { id: 'fx5', kind: 'fx', label: 'repeat', x: 650, y: 110 },
    { id: 'out', kind: 'out', label: 'out', x: 850, y: 110 },
  ])

  const [connections, setConnections] = useState<PatchConnection[]>([
    { from: 'osc1', to: 'fx1' },
    { from: 'fx1', to: 'fx3' },
    { from: 'osc1', to: 'fx2' },
    { from: 'fx2', to: 'fx4' },
    { from: 'fx3', to: 'fx5' },
    { from: 'fx4', to: 'fx5' },
    { from: 'fx5', to: 'out' },
  ])

  const [autoPatch, setAutoPatch] = useState(true)
  const [selectedConnection, setSelectedConnection] = useState<PatchConnection | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })

  const hydraRef = useRef<HydraRenderer | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const patchCanvasRef = useRef<HTMLDivElement | null>(null)
  const lastCodeRef = useRef('')

  const nodeWidth = 180
  const nodeHeight = 40

  const code = `osc(${oscPatch.frequency}, ${oscPatch.sync}, ${oscPatch.offset}).out()`

  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    canvasRef.current = canvas

    hydraRef.current = new HydraRenderer({
      canvas,
      detectAudio: true,
    })

    hydraRef.current.eval(code)
    lastCodeRef.current = code

    return () => {
      if (hydraRef.current) {
        hydraRef.current.hush()
      }
    }
  }, [])

  useEffect(() => {
    if (!hydraRef.current || !autoPatch || code === lastCodeRef.current) return
    hydraRef.current.eval(code)
    lastCodeRef.current = code
  }, [code, autoPatch])

  const runPatch = () => {
    if (!hydraRef.current) return
    hydraRef.current.eval(code)
    lastCodeRef.current = code
  }

  const hush = () => {
    if (!hydraRef.current) return
    hydraRef.current.hush()
  }

  const autoConnectNodes = () => {
    const connectionThreshold = 20
    const chain: PatchConnection[] = []

    for (const fromNode of patchNodes) {
      const fromRightX = fromNode.x + nodeWidth
      const fromCenterY = fromNode.y + nodeHeight / 2

      for (const toNode of patchNodes) {
        if (fromNode.id === toNode.id) continue

        const canOutput = fromNode.kind === 'osc' || fromNode.kind === 'fx'
        const canInput = toNode.kind === 'fx' || toNode.kind === 'out'
        if (!canOutput || !canInput) continue

        const toLeftX = toNode.x
        const toCenterY = toNode.y + nodeHeight / 2

        const horizontalDistance = Math.abs(toLeftX - fromRightX)
        const verticalDistance = Math.abs(toCenterY - fromCenterY)

        if (horizontalDistance <= connectionThreshold && verticalDistance <= nodeHeight) {
          const exists = chain.some((c) => c.from === fromNode.id && c.to === toNode.id)
          if (!exists) {
            chain.push({ from: fromNode.id, to: toNode.id })
          }
        }
      }
    }

    setConnections(chain)
  }

  const startDrag = (id: string, event: React.PointerEvent) => {
    if (!patchCanvasRef.current) return
    const rect = patchCanvasRef.current.getBoundingClientRect()
    const node = patchNodes.find((n) => n.id === id)
    if (!node) return
    const pointerX = event.clientX - rect.left
    const pointerY = event.clientY - rect.top
    setDragOffset({ x: pointerX - node.x, y: pointerY - node.y })
    setDraggingId(id)
  }

  const handlePointerMove = (event: React.PointerEvent) => {
    if (!patchCanvasRef.current || !draggingId) return
    const rect = patchCanvasRef.current.getBoundingClientRect()
    const pointerX = event.clientX - rect.left
    const pointerY = event.clientY - rect.top

    setPatchNodes((nodes) =>
      nodes.map((node) =>
        node.id === draggingId
          ? { ...node, x: pointerX - dragOffset.x, y: pointerY - dragOffset.y }
          : node
      )
    )
  }

  const stopDrag = () => {
    if (draggingId) {
      autoConnectNodes()
    }
    setDraggingId(null)
  }

  const deleteConnection = (link: PatchConnection) => {
    setConnections((conns) => conns.filter((c) => !(c.from === link.from && c.to === link.to)))
    setSelectedConnection(null)
  }

  return (
    <main className="app-root">
      <header className="app-header">
        <div className="app-logo">HYDRA</div>
        <div className="header-title">React Three Fiber Editor</div>
        <div className="header-actions">
          <button
            className={autoPatch ? 'auto-on' : ''}
            onClick={() => setAutoPatch(!autoPatch)}
          >
            {autoPatch ? 'Auto patch: ON' : 'Auto patch: OFF'}
          </button>
          <button onClick={autoConnectNodes}>Auto-connect nodes</button>
          {selectedConnection && (
            <button onClick={() => deleteConnection(selectedConnection)} className="delete-btn">
              Delete Connection
            </button>
          )}
          <button onClick={runPatch} disabled={autoPatch}>
            Run patch
          </button>
          <button onClick={hush}>Hush</button>
        </div>
      </header>

      <section className="app-layout">
        <div className="r3f-scene">
          <Canvas>
            <PerspectiveCamera makeDefault position={[0, 0, 12]} />
            <OrbitControls enableDamping dampingFactor={0.05} />
            <ambientLight intensity={0.5} />
            <HydraPlane hydraCanvas={canvasRef.current} />
          </Canvas>
        </div>

        <div className="patch-pane">
          <div
            className="patch-canvas"
            ref={patchCanvasRef}
            onPointerMove={handlePointerMove}
            onPointerUp={stopDrag}
            onPointerLeave={stopDrag}
          >
            <svg className="patch-connections">
              {connections.map((link) => {
                const from = patchNodes.find((n) => n.id === link.from)
                const to = patchNodes.find((n) => n.id === link.to)
                const isSelected =
                  selectedConnection?.from === link.from && selectedConnection?.to === link.to

                if (!from || !to) return null

                return (
                  <line
                    key={`${link.from}-${link.to}`}
                    x1={from.x + nodeWidth}
                    y1={from.y + nodeHeight / 2}
                    x2={to.x}
                    y2={to.y + nodeHeight / 2}
                    stroke={isSelected ? 'rgba(255,100,100,0.9)' : 'rgba(0,0,0,0.8)'}
                    strokeWidth={isSelected ? '3' : '2'}
                    className="connection-line"
                    onClick={() => setSelectedConnection(link)}
                  />
                )
              })}
            </svg>
            {patchNodes.map((node) => (
              <div
                key={node.id}
                className={`pd-node ${node.kind === 'out' ? 'pd-output' : ''}`}
                style={{ left: `${node.x}px`, top: `${node.y}px` }}
                onPointerDown={(e) => startDrag(node.id, e)}
              >
                <div className="pd-node-title">{node.label}</div>
                {node.kind === 'osc' && (
                  <>
                    <div className="pd-node-body">
                      <label>
                        freq
                        <input
                          type="range"
                          min="1"
                          max="80"
                          step="1"
                          value={oscPatch.frequency}
                          onChange={(e) =>
                            setOscPatch({ ...oscPatch, frequency: Number(e.target.value) })
                          }
                        />
                        <input
                          className="pd-number"
                          type="number"
                          min="1"
                          max="80"
                          step="1"
                          value={oscPatch.frequency}
                          onChange={(e) =>
                            setOscPatch({ ...oscPatch, frequency: Number(e.target.value) })
                          }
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
                          onChange={(e) =>
                            setOscPatch({ ...oscPatch, sync: Number(e.target.value) })
                          }
                        />
                        <input
                          className="pd-number"
                          type="number"
                          min="0"
                          max="1"
                          step="0.01"
                          value={oscPatch.sync}
                          onChange={(e) =>
                            setOscPatch({ ...oscPatch, sync: Number(e.target.value) })
                          }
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
                          onChange={(e) =>
                            setOscPatch({ ...oscPatch, offset: Number(e.target.value) })
                          }
                        />
                        <input
                          className="pd-number"
                          type="number"
                          min="0"
                          max="1"
                          step="0.01"
                          value={oscPatch.offset}
                          onChange={(e) =>
                            setOscPatch({ ...oscPatch, offset: Number(e.target.value) })
                          }
                        />
                      </label>
                    </div>
                    <div className="pd-outlet"></div>
                  </>
                )}
                {node.kind === 'out' && (
                  <>
                    <div className="pd-node-body pd-output-body">
                      <span>osc → out</span>
                    </div>
                    <div className="pd-inlet"></div>
                  </>
                )}
                {node.kind === 'fx' && (
                  <>
                    <div className="pd-node-body pd-output-body">
                      <span>effect</span>
                    </div>
                    <div className="pd-inlet"></div>
                    <div className="pd-outlet"></div>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="patch-footer">
            <div className="patch-footer-left">
              <div className="patch-code-label">hydra patch</div>
              <div className="patch-code">{code}</div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
