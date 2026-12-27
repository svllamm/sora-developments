"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

interface PlinthProps {
  color: string;
  edgeColor: string;
  shadowOpacity?: number;
}

/**
 * Shared architectural plinth and hairline drafting grid.
 * Built with merged BufferGeometries to keep draw calls minimal on mid-range mobile.
 */
export function Plinth({ color, edgeColor, shadowOpacity = 0.18 }: PlinthProps) {
  const { gridGeometry, borderGeometry } = useMemo(() => {
    const size = 18;
    const half = size / 2;
    const step = 1.5;
    const positions: number[] = [];

    for (let v = -half; v <= half + 0.001; v += step) {
      // Lines parallel to Z
      positions.push(v, 0.004, -half, v, 0.004, half);
      // Lines parallel to X
      positions.push(-half, 0.004, v, half, 0.004, v);
    }

    const grid = new THREE.BufferGeometry();
    grid.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

    const box = new THREE.BoxGeometry(size, 0.42, size);
    const border = new THREE.EdgesGeometry(box);
    box.dispose();

    return { gridGeometry: grid, borderGeometry: border };
  }, []);

  useEffect(() => {
    return () => {
      gridGeometry.dispose();
      borderGeometry.dispose();
    };
  }, [gridGeometry, borderGeometry]);

  return (
    <group name="architectural-plinth">
      {/* Main plinth slab (top face sits precisely at y = 0) */}
      <mesh position={[0, -0.21, 0]} receiveShadow>
        <boxGeometry args={[18, 0.42, 18]} />
        <meshStandardMaterial color={color} roughness={0.94} metalness={0} />
      </mesh>

      {/* Crisp plinth outline */}
      <lineSegments geometry={borderGeometry} position={[0, -0.21, 0]}>
        <lineBasicMaterial color={edgeColor} transparent opacity={0.28} />
      </lineSegments>

      {/* Hairline drafting grid */}
      <lineSegments geometry={gridGeometry}>
        <lineBasicMaterial color={edgeColor} transparent opacity={0.09} />
      </lineSegments>

      {/* Extended ground plane so soft shadows never clip abruptly */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.43, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <shadowMaterial transparent opacity={shadowOpacity} />
      </mesh>
    </group>
  );
}
