"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

interface PlinthProps {
  color: string;
  edgeColor: string;
  shadowOpacity?: number;
  fullBleed?: boolean;
}

/**
 * Shared architectural plinth and hairline drafting grid.
 * On Home, the drafting grid is hidden during 00 Hero & 04 Horizon so the real
 * dusk waterfront/city environment looks photorealistic, and lights up cleanly
 * in glowing apricot for 01 Plan & 02 Extrude.
 */
export function Plinth({
  color,
  edgeColor,
  shadowOpacity = 0.18,
  fullBleed = false,
}: PlinthProps) {
  const routeMode = useSceneStore((s) => s.routeMode);
  const gridMatRef = useRef<THREE.LineBasicMaterial | null>(null);

  const { gridGeometry, borderGeometry } = useMemo(() => {
    const size = fullBleed ? 48 : 18;
    const half = size / 2;
    const step = 1.5;
    const positions: number[] = [];

    for (let v = -half; v <= half + 0.001; v += step) {
      positions.push(v, 0.004, -half, v, 0.004, half);
      positions.push(-half, 0.004, v, half, 0.004, v);
    }

    const grid = new THREE.BufferGeometry();
    grid.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

    const box = new THREE.BoxGeometry(18, 0.42, 18);
    const border = new THREE.EdgesGeometry(box);
    box.dispose();

    return { gridGeometry: grid, borderGeometry: border };
  }, [fullBleed]);

  useEffect(() => {
    return () => {
      gridGeometry.dispose();
      borderGeometry.dispose();
    };
  }, [gridGeometry, borderGeometry]);

  useFrame(() => {
    if (!gridMatRef.current) return;
    if (routeMode === "home") {
      const p = scrollState.smoothProgress;
      // Smooth continuous fade into glowing apricot grid for 01 Plan, fade out smoothly into Context/Horizon
      const fadeIn = THREE.MathUtils.smoothstep(p, 0.09, 0.21);
      const fadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.42, 0.62);
      const planPeak = 1 - THREE.MathUtils.smoothstep(p, 0.3, 0.42) * 0.48;
      gridMatRef.current.opacity = 0.17 * fadeIn * fadeOut * planPeak;
    } else if (routeMode === "contact") {
      gridMatRef.current.opacity = 0.15;
    } else if (routeMode === "about") {
      gridMatRef.current.opacity = 0.1;
    } else {
      gridMatRef.current.opacity = 0;
    }
  });

  return (
    <group name="architectural-plinth">
      {/* Main plinth / seamless full-bleed horizon ground plane (240x240 dissolves into fog) */}
      <mesh position={[0, -0.21, 0]} receiveShadow>
        <boxGeometry args={[fullBleed ? 240 : 18, 0.42, fullBleed ? 240 : 18]} />
        <meshStandardMaterial color={color} roughness={0.94} metalness={0} />
      </mesh>

      {/* Crisp plinth outline (hidden when full-bleed ground fills the viewport) */}
      {!fullBleed && (
        <lineSegments geometry={borderGeometry} position={[0, -0.21, 0]}>
          <lineBasicMaterial color={edgeColor} transparent opacity={0.28} />
        </lineSegments>
      )}

      {/* Hairline drafting grid (fades off on dusk Hero/Horizon, luminous apricot on 01 Plan) */}
      <lineSegments geometry={gridGeometry}>
        <lineBasicMaterial
          ref={gridMatRef}
          color={edgeColor}
          transparent
          opacity={routeMode === "home" ? 0 : fullBleed ? 0.11 : 0.09}
        />
      </lineSegments>

      {/* Extended shadow catcher plane */}
      {!fullBleed && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.43, 0]} receiveShadow>
          <planeGeometry args={[90, 90]} />
          <shadowMaterial transparent opacity={shadowOpacity} />
        </mesh>
      )}
    </group>
  );
}
