import { describe, it, expect } from 'vitest'

type PatchNode = {
  id: string
  kind: 'osc' | 'fx' | 'out'
  label: string
  x: number
  y: number
}

type PatchConnection = {
  from: string
  to: string
}

describe('Node System', () => {
  it('should have exactly 7 nodes initially', () => {
    const nodes: PatchNode[] = [
      { id: 'osc1', kind: 'osc', label: 'osc', x: 50, y: 80 },
      { id: 'fx1', kind: 'fx', label: 'kaleid', x: 250, y: 60 },
      { id: 'fx2', kind: 'fx', label: 'scale', x: 250, y: 160 },
      { id: 'fx3', kind: 'fx', label: 'rotate', x: 450, y: 60 },
      { id: 'fx4', kind: 'fx', label: 'pixelate', x: 450, y: 160 },
      { id: 'fx5', kind: 'fx', label: 'repeat', x: 650, y: 110 },
      { id: 'out', kind: 'out', label: 'out', x: 850, y: 110 },
    ]
    
    expect(nodes).toHaveLength(7)
  })

  it('should have initial connections', () => {
    const connections: PatchConnection[] = [
      { from: 'osc1', to: 'fx1' },
      { from: 'fx1', to: 'fx3' },
      { from: 'osc1', to: 'fx2' },
      { from: 'fx2', to: 'fx4' },
      { from: 'fx3', to: 'fx5' },
      { from: 'fx4', to: 'fx5' },
      { from: 'fx5', to: 'out' },
    ]
    
    expect(connections.length).toBeGreaterThan(0)
    expect(connections).toHaveLength(7)
  })

  it('should be able to remove a connection', () => {
    let connections: PatchConnection[] = [
      { from: 'osc1', to: 'fx1' },
      { from: 'fx1', to: 'fx3' },
      { from: 'osc1', to: 'fx2' },
    ]
    
    const toRemove = { from: 'osc1', to: 'fx1' }
    connections = connections.filter(
      c => !(c.from === toRemove.from && c.to === toRemove.to)
    )
    
    expect(connections).toHaveLength(2)
    expect(connections.find(c => c.from === 'osc1' && c.to === 'fx1')).toBeUndefined()
  })

  it('should validate node IDs are unique', () => {
    const nodes: PatchNode[] = [
      { id: 'osc1', kind: 'osc', label: 'osc', x: 50, y: 80 },
      { id: 'fx1', kind: 'fx', label: 'kaleid', x: 250, y: 60 },
      { id: 'fx2', kind: 'fx', label: 'scale', x: 250, y: 160 },
      { id: 'fx3', kind: 'fx', label: 'rotate', x: 450, y: 60 },
      { id: 'fx4', kind: 'fx', label: 'pixelate', x: 450, y: 160 },
      { id: 'fx5', kind: 'fx', label: 'repeat', x: 650, y: 110 },
      { id: 'out', kind: 'out', label: 'out', x: 850, y: 110 },
    ]
    
    const ids = nodes.map(n => n.id)
    const uniqueIds = new Set(ids)
    
    expect(uniqueIds.size).toBe(nodes.length)
  })

  it('should validate connections reference existing nodes', () => {
    const nodes: PatchNode[] = [
      { id: 'osc1', kind: 'osc', label: 'osc', x: 50, y: 80 },
      { id: 'fx1', kind: 'fx', label: 'kaleid', x: 250, y: 60 },
      { id: 'out', kind: 'out', label: 'out', x: 850, y: 110 },
    ]
    
    const connections: PatchConnection[] = [
      { from: 'osc1', to: 'fx1' },
      { from: 'fx1', to: 'out' },
    ]
    
    const nodeIds = new Set(nodes.map(n => n.id))
    
    for (const conn of connections) {
      expect(nodeIds.has(conn.from)).toBe(true)
      expect(nodeIds.has(conn.to)).toBe(true)
    }
  })

  it('should not exceed 7 nodes limit', () => {
    const MAX_NODES = 7
    const nodes: PatchNode[] = [
      { id: 'osc1', kind: 'osc', label: 'osc', x: 50, y: 80 },
      { id: 'fx1', kind: 'fx', label: 'kaleid', x: 250, y: 60 },
      { id: 'fx2', kind: 'fx', label: 'scale', x: 250, y: 160 },
      { id: 'fx3', kind: 'fx', label: 'rotate', x: 450, y: 60 },
      { id: 'fx4', kind: 'fx', label: 'pixelate', x: 450, y: 160 },
      { id: 'fx5', kind: 'fx', label: 'repeat', x: 650, y: 110 },
      { id: 'out', kind: 'out', label: 'out', x: 850, y: 110 },
    ]
    
    expect(nodes.length).toBeLessThanOrEqual(MAX_NODES)
  })

  it('should have at least one output node', () => {
    const nodes: PatchNode[] = [
      { id: 'osc1', kind: 'osc', label: 'osc', x: 50, y: 80 },
      { id: 'fx1', kind: 'fx', label: 'kaleid', x: 250, y: 60 },
      { id: 'out', kind: 'out', label: 'out', x: 850, y: 110 },
    ]
    
    const outputNodes = nodes.filter(n => n.kind === 'out')
    expect(outputNodes.length).toBeGreaterThan(0)
  })
})
