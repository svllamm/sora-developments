"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { scrollState } from "@/lib/scrollRef";
import { useSceneStore } from "@/store/useSceneStore";

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Creates subtle horizontal dusk water ripple shimmer lines so reflections clearly read as liquid water. */
function createWaterRippleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const w = 512;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const x = hash01(i * 13.7 + 1.1) * w;
    const y = hash01(i * 29.3 + 4.7) * h;
    const rw = 28 + hash01(i * 7.3) * 95;
    const rh = 1 + hash01(i * 19.1) * 1.8;
    const alpha = 0.04 + hash01(i * 31.9) * 0.09;
    ctx.fillStyle = i % 5 === 0 ? `rgba(240, 168, 117, ${alpha * 1.15})` : `rgba(235, 221, 208, ${alpha})`;
    ctx.fillRect(x, y, rw, rh);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SkylineTower {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

const _obj = new THREE.Object3D();

/**
 * Twilight waterfront depth layers for Home Hero & Horizon:
 * 1. Far soft atmospheric city skyline with crisp un-fogged small lit apricot windows (InstancedMesh)
 * 2. Dark concrete seawall embankment wrapping south boulevard & west quay
 * 3. Luminous reflective twilight bay water (ABOVE ground y=0) with subtle horizontal ripple sheen
 */
export function DuskWaterfrontLayers() {
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);
  const isTouchDevice = useSceneStore((s) => s.isTouchDevice);
  const deviceTier = useSceneStore((s) => s.deviceTier);
  const enableReflector = !isTouchDevice && deviceTier !== "low";

  const rootRef = useRef<THREE.Group | null>(null);
  const skylineRef = useRef<THREE.InstancedMesh | null>(null);
  const cityLightsRef = useRef<THREE.InstancedMesh | null>(null);
  const waterWrapRef = useRef<THREE.Group | null>(null);

  const isHome = routeMode === "home";
  const isTowerContext =
    isHome ||
    ((routeMode === "projects" || routeMode === "project-detail") &&
      activeProjectSlug === "sora-one");

  const {
    boxGeo,
    rippleTex,
    skylineData,
    lightSpecs,
    bayReflector,
    westReflector,
  } = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const ripple = createWaterRippleTexture();

    // Sweeping distant metropolitan skyline with lively warm window clusters
    const towers: SkylineTower[] = [];
    const lights: Array<{ x: number; y: number; z: number; sx: number; sy: number; rotY: number }> = [];

    for (let i = 0; i < 68; i++) {
      const t = i / 67;
      const angle = THREE.MathUtils.lerp(-Math.PI * 0.98, -Math.PI * 0.02, t);
      const radius = 29 + hash01(i * 11 + 3) * 15;
      const x = Math.cos(angle) * radius + (hash01(i * 7) - 0.5) * 3.5;
      const z = Math.sin(angle) * radius - 5;
      const w = 1.5 + hash01(i * 13 + 1) * 2.5;
      const d = 1.5 + hash01(i * 17 + 5) * 2.5;
      const h = 1.5 + Math.pow(hash01(i * 23 + 9), 1.45) * 8.6;
      towers.push({ x, z, w, d, h });

      // Small crisp warm window rows facing toward the waterfront & camera
      const rows = Math.max(2, Math.floor(h * 1.9));
      const cols = Math.max(3, Math.floor(w * 1.8));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const seed = hash01(i * 97 + r * 19 + c * 7);
          if (seed > 0.62) {
            // Front (+Z) face
            lights.push({
              x: x - w * 0.38 + (c / Math.max(1, cols - 1)) * w * 0.76,
              y: 0.38 + (r / Math.max(1, rows)) * (h - 0.62),
              z: z + d * 0.515,
              sx: 0.14 + hash01(r + c * 3) * 0.12,
              sy: 0.095,
              rotY: 0,
            });
          }
          // Inner side face oriented toward center so flanking skyline towers glow too
          if (seed < 0.24 && x > 4) {
            lights.push({
              x: x - w * 0.515,
              y: 0.38 + (r / Math.max(1, rows)) * (h - 0.62),
              z: z - d * 0.35 + (c / Math.max(1, cols - 1)) * d * 0.7,
              sx: 0.14,
              sy: 0.095,
              rotY: Math.PI / 2,
            });
          }
          if (seed < 0.24 && x < -4) {
            lights.push({
              x: x + w * 0.515,
              y: 0.38 + (r / Math.max(1, rows)) * (h - 0.62),
              z: z - d * 0.35 + (c / Math.max(1, cols - 1)) * d * 0.7,
              sx: 0.14,
              sy: 0.095,
              rotY: Math.PI / 2,
            });
          }
        }
      }
    }

    // Bright reflective twilight water sitting cleanly ABOVE ground plane y=0
    let bayRefl: Reflector | null = null;
    let westRefl: Reflector | null = null;
    if (enableReflector) {
      const southGeo = new THREE.PlaneGeometry(130, 56);
      bayRefl = new Reflector(southGeo, {
        clipBias: 0.004,
        textureWidth: 512,
        textureHeight: 512,
        color: 0xa48592,
      });
      bayRefl.rotation.x = -Math.PI / 2;
      bayRefl.position.set(0, 0.018, 37.1);

      const sideGeo = new THREE.PlaneGeometry(56, 62);
      westRefl = new Reflector(sideGeo, {
        clipBias: 0.004,
        textureWidth: 512,
        textureHeight: 512,
        color: 0x9b7c8a,
      });
      westRefl.rotation.x = -Math.PI / 2;
      westRefl.position.set(-37.5, 0.019, -21.8);
    }

    return {
      boxGeo: box,
      rippleTex: ripple,
      skylineData: towers,
      lightSpecs: lights,
      bayReflector: bayRefl,
      westReflector: westRefl,
    };
  }, [enableReflector]);

  useEffect(() => {
    if (skylineRef.current) {
      for (let i = 0; i < skylineData.length; i++) {
        const s = skylineData[i];
        _obj.position.set(s.x, s.h / 2 - 0.05, s.z);
        _obj.rotation.set(0, 0, 0);
        _obj.scale.set(s.w, s.h, s.d);
        _obj.updateMatrix();
        skylineRef.current.setMatrixAt(i, _obj.matrix);
      }
      skylineRef.current.instanceMatrix.needsUpdate = true;
    }

    if (cityLightsRef.current) {
      for (let i = 0; i < lightSpecs.length; i++) {
        const l = lightSpecs[i];
        _obj.position.set(l.x, l.y, l.z);
        _obj.rotation.set(0, l.rotY, 0);
        _obj.scale.set(l.sx, l.sy, 0.03);
        _obj.updateMatrix();
        cityLightsRef.current.setMatrixAt(i, _obj.matrix);
      }
      cityLightsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [skylineData, lightSpecs]);

  useEffect(() => {
    return () => {
      boxGeo.dispose();
      rippleTex?.dispose();
      if (bayReflector) {
        bayReflector.geometry.dispose();
        bayReflector.dispose();
      }
      if (westReflector) {
        westReflector.geometry.dispose();
        westReflector.dispose();
      }
    };
  }, [boxGeo, rippleTex, bayReflector, westReflector]);

  useFrame(() => {
    if (!rootRef.current) return;
    if (!isTowerContext) {
      rootRef.current.visible = false;
      if (waterWrapRef.current) waterWrapRef.current.visible = false;
      return;
    }
    if (!isHome) {
      rootRef.current.visible = true;
      rootRef.current.position.y = 0;
      if (skylineRef.current) skylineRef.current.scale.set(1, 1, 1);
      if (cityLightsRef.current) cityLightsRef.current.scale.set(1, 1, 1);
      if (waterWrapRef.current) waterWrapRef.current.visible = true;
      return;
    }
    const p = scrollState.smoothProgress;
    // Smoothly sink waterfront & skyline into ground during 0.05..0.19 (no hard pop!)
    const retractOut = 1 - THREE.MathUtils.smoothstep(p, 0.05, 0.19);
    const returnIn = THREE.MathUtils.smoothstep(p, 0.56, 0.76);
    const amount = Math.max(retractOut, returnIn);
    const visible = amount > 0.015;
    rootRef.current.visible = visible;
    rootRef.current.position.y = -(1 - amount) * 0.45;
    if (skylineRef.current) {
      skylineRef.current.scale.set(1, Math.max(0.001, amount), 1);
    }
    if (cityLightsRef.current) {
      cityLightsRef.current.scale.set(1, Math.max(0.001, amount), 1);
    }
    if (waterWrapRef.current) {
      waterWrapRef.current.visible = visible && amount > 0.08;
    }
  });

  if (!isTowerContext) return null;

  return (
    <group ref={rootRef} name="dusk-waterfront-layers">
      {/* Lifted atmospheric city skyline silhouettes so they separate gently from sky */}
      <instancedMesh
        ref={skylineRef}
        args={[boxGeo, undefined, skylineData.length]}
        raycast={() => null}
      >
        <meshStandardMaterial color="#342433" roughness={0.94} metalness={0} />
      </instancedMesh>

      {/* Small crisp warm apricot lit windows cutting cleanly through dusk haze (fog={false}) */}
      {lightSpecs.length > 0 && (
        <instancedMesh
          ref={cityLightsRef}
          args={[boxGeo, undefined, lightSpecs.length]}
          raycast={() => null}
        >
          <meshBasicMaterial
            color="#F6CCA2"
            transparent
            opacity={0.78}
            fog={false}
          />
        </instancedMesh>
      )}

      {/* Concrete seawall embankment bordering south boulevard & west waterfront quay */}
      <mesh position={[3.2, 0.08, 9.08]} receiveShadow>
        <boxGeometry args={[28, 0.22, 0.36]} />
        <meshStandardMaterial color="#4A3847" roughness={0.76} metalness={0.08} />
      </mesh>
      <mesh position={[-9.5, 0.08, -2.2]} receiveShadow>
        <boxGeometry args={[0.36, 0.22, 22.8]} />
        <meshStandardMaterial color="#4A3847" roughness={0.76} metalness={0.08} />
      </mesh>

      {/* Warm promenade bollard lights marking the seawall water edge */}
      {[-9, -6, -3, 0, 3, 6, 9, 12].map((x) => (
        <mesh key={`seawall-dot-${x}`} position={[x, 0.24, 9.08]}>
          <boxGeometry args={[0.08, 0.11, 0.08]} />
          <meshStandardMaterial
            color="#F5C094"
            emissive="#F0A875"
            emissiveIntensity={1.45}
            toneMapped={false}
          />
        </mesh>
      ))}
      {[-12, -8, -4, 0, 4, 7].map((z) => (
        <mesh key={`quay-dot-${z}`} position={[-9.5, 0.24, z]}>
          <boxGeometry args={[0.08, 0.11, 0.08]} />
          <meshStandardMaterial
            color="#F5C094"
            emissive="#F0A875"
            emissiveIntensity={1.38}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Luminous reflective twilight bay water (ABOVE ground y=0 so real reflections shine!) */}
      {bayReflector && westReflector ? (
        <group ref={waterWrapRef}>
          <primitive object={bayReflector} />
          <primitive object={westReflector} />
          {/* Very light depth tint so sky, skyline, lamps & tower reflect vividly */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 37.1]} raycast={() => null}>
            <planeGeometry args={[130, 56]} />
            <meshBasicMaterial color="#1E131D" transparent opacity={0.14} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-37.5, 0.025, -21.8]} raycast={() => null}>
            <planeGeometry args={[56, 62]} />
            <meshBasicMaterial color="#1E131D" transparent opacity={0.14} depthWrite={false} />
          </mesh>
          {/* Subtle shimmering horizontal ripple lines reading unmistakably as water */}
          {rippleTex && (
            <>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 37.1]} raycast={() => null}>
                <planeGeometry args={[130, 56]} />
                <meshBasicMaterial
                  map={rippleTex}
                  transparent
                  opacity={0.72}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-37.5, 0.029, -21.8]} raycast={() => null}>
                <planeGeometry args={[56, 62]} />
                <meshBasicMaterial
                  map={rippleTex}
                  transparent
                  opacity={0.65}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            </>
          )}
        </group>
      ) : (
        // Mobile glossy twilight mirror water fallback with ripple shimmer
        <group ref={waterWrapRef}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 37.1]} raycast={() => null}>
            <planeGeometry args={[130, 56]} />
            <meshStandardMaterial
              color="#3B2938"
              roughness={0.07}
              metalness={0.86}
              envMapIntensity={2.3}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-37.5, 0.021, -21.8]} raycast={() => null}>
            <planeGeometry args={[56, 62]} />
            <meshStandardMaterial
              color="#3B2938"
              roughness={0.07}
              metalness={0.86}
              envMapIntensity={2.3}
            />
          </mesh>
          {rippleTex && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 37.1]} raycast={() => null}>
              <planeGeometry args={[130, 56]} />
              <meshBasicMaterial
                map={rippleTex}
                transparent
                opacity={0.68}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
