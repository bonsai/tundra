import { useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'

interface HydraPlaneProps {
  hydraCanvas: HTMLCanvasElement | null
}

function HydraPlane({ hydraCanvas }: HydraPlaneProps) {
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

interface HydraSceneProps {
  hydraCanvas: HTMLCanvasElement | null
}

export default function HydraScene({ hydraCanvas }: HydraSceneProps) {
  return (
    <Canvas>
      <PerspectiveCamera makeDefault position={[0, 0, 12]} />
      <OrbitControls enableDamping dampingFactor={0.05} />
      <ambientLight intensity={0.5} />
      <HydraPlane hydraCanvas={hydraCanvas} />
    </Canvas>
  )
}
