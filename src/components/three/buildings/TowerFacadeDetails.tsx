"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createLimestonePbr } from "@/lib/proceduralTextures";

export interface FacadeFloorSpec {
  index: number;
  baseY: number;
  height: number;
  width: number;
  depth: number;
  offsetX: number;
  offsetZ: number;
  isPodium: boolean;
  isCrown: boolean;
}

export interface FacadeFloorState {
  visible: boolean;
  centerY: number;
  slabHeight: number;
  scaleYRatio: number;
  isSelected: boolean;
}

interface TowerFacadeDetailsProps {
  floorSpecs: FacadeFloorSpec[];
  floorStatesRef: React.MutableRefObject<FacadeFloorState[]>;
  goldenMode?: boolean;
}

interface InstanceMeta {
  floorIndex: number;
  lx: number;
  ly: number;
  lz: number;
  sx: number;
  sy: number;
  sz: number;
  scaleWithHeight: boolean;
  hideOnSelectedFloor: boolean;
}

const _obj = new THREE.Object3D();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * High-efficiency procedural architectural facade details for Sora One.
 * In Golden Hour mode:
 * - Procedural PBR cream limestone (#EBDDD0) with normal/roughness maps
 * - Deep plum-anodized mullions (#32212F)
 * - Unevenly lit warm apricot windows (#F0A875 emissive HDR for selective desktop bloom)
 * - Podium colonnade, cantilevered balconies, and rooftop pergola
 */
export function TowerFacadeDetails({
  floorSpecs,
  floorStatesRef,
  goldenMode = false,
}: TowerFacadeDetailsProps) {
  const glazingRef = useRef<THREE.InstancedMesh | null>(null);
  const litPaneRef = useRef<THREE.InstancedMesh | null>(null);
  const mullionRef = useRef<THREE.InstancedMesh | null>(null);
  const finRef = useRef<THREE.InstancedMesh | null>(null);
  const balconyRef = useRef<THREE.InstancedMesh | null>(null);
  const railRef = useRef<THREE.InstancedMesh | null>(null);
  const trimRef = useRef<THREE.InstancedMesh | null>(null);

  const sharedBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const limestone = useMemo(() => createLimestonePbr(2, 1), []);

  const data = useMemo(() => {
    const glazing: InstanceMeta[] = [];
    const glazingColors: THREE.Color[] = [];
    const litPanes: InstanceMeta[] = [];
    const mullions: InstanceMeta[] = [];
    const fins: InstanceMeta[] = [];
    const balconies: InstanceMeta[] = [];
    const rails: InstanceMeta[] = [];
    const trims: InstanceMeta[] = [];

    const glassShades = goldenMode
      ? ["#493A47", "#574553", "#3D303B", "#624D5C", "#4E3E4B"]
      : ["#6E7378", "#81868C", "#5E6368", "#93989E", "#767B80"];
    let paneSeed = 0;

    for (const spec of floorSpecs) {
      const { index, width, depth, height, isPodium, isCrown } = spec;
      const hw = width / 2;
      const hd = depth / 2;
      const glassInset = isPodium ? 0.24 : isCrown ? 0.28 : 0.12;
      const gW = width - glassInset * 2;
      const gD = depth - glassInset * 2;
      const gH = height * (isPodium ? 0.84 : isCrown ? 0.72 : 0.7);
      const mullionThick = 0.032;

      const bandDepth = 0.04;
      const perimBands: Array<[number, number, number, number]> = [
        [0, gD / 2 - bandDepth / 2, gW, bandDepth],
        [0, -gD / 2 + bandDepth / 2, gW, bandDepth],
        [gW / 2 - bandDepth / 2, 0, bandDepth, gD],
        [-gW / 2 + bandDepth / 2, 0, bandDepth, gD],
      ];

      for (const [lx, lz, sx, sz] of perimBands) {
        glazing.push({
          floorIndex: index,
          lx,
          ly: -0.02,
          lz,
          sx,
          sy: gH,
          sz,
          scaleWithHeight: true,
          hideOnSelectedFloor: true,
        });
        glazingColors.push(
          new THREE.Color(glassShades[paneSeed % glassShades.length])
        );
        paneSeed += 1;
      }

      // Inner dark glass box backing
      mullions.push({
        floorIndex: index,
        lx: 0,
        ly: -0.02,
        lz: 0,
        sx: gW - 0.06,
        sy: gH,
        sz: gD - 0.06,
        scaleWithHeight: true,
        hideOnSelectedFloor: true,
      });

      const nx = isPodium ? 6 : isCrown ? 4 : 5;
      const nz = isPodium ? 5 : isCrown ? 3 : 4;

      // Unevenly lit warm apricot windows (restrained glow so facade mullions & limestone stay crisp)
      if (goldenMode) {
        const bayW = gW / nx;
        const bayD = gD / nz;
        const litProb = isPodium ? 0.72 : isCrown ? 0.62 : 0.44;
        for (let b = 0; b < nx; b++) {
          const cx = -gW / 2 + bayW * (b + 0.5);
          for (const signZ of [-1, 1]) {
            if (hash01(index * 31 + b * 7 + (signZ > 0 ? 1 : 9)) < litProb) {
              litPanes.push({
                floorIndex: index,
                lx: cx,
                ly: -0.02,
                lz: signZ * (gD / 2 + 0.002),
                sx: bayW - 0.08,
                sy: gH - 0.05,
                sz: 0.015,
                scaleWithHeight: true,
                hideOnSelectedFloor: true,
              });
            }
          }
        }
        for (let b = 0; b < nz; b++) {
          const cz = -gD / 2 + bayD * (b + 0.5);
          for (const signX of [-1, 1]) {
            if (hash01(index * 47 + b * 13 + (signX > 0 ? 3 : 11)) < litProb) {
              litPanes.push({
                floorIndex: index,
                lx: signX * (gW / 2 + 0.002),
                ly: -0.02,
                lz: cz,
                sx: 0.015,
                sy: gH - 0.05,
                sz: bayD - 0.08,
                scaleWithHeight: true,
                hideOnSelectedFloor: true,
              });
            }
          }
        }
      }

      for (let i = 0; i <= nx; i++) {
        const x = -gW / 2 + (gW / nx) * i;
        for (const signZ of [-1, 1]) {
          if (isPodium) {
            trims.push({
              floorIndex: index,
              lx: x,
              ly: -0.01,
              lz: signZ * (hd - 0.06),
              sx: 0.11,
              sy: height * 0.9,
              sz: 0.11,
              scaleWithHeight: true,
              hideOnSelectedFloor: true,
            });
          } else {
            mullions.push({
              floorIndex: index,
              lx: x,
              ly: -0.02,
              lz: signZ * (gD / 2 + 0.008),
              sx: mullionThick,
              sy: gH + 0.02,
              sz: 0.045,
              scaleWithHeight: true,
              hideOnSelectedFloor: true,
            });
          }
        }
      }

      for (let j = 1; j < nz; j++) {
        const z = -gD / 2 + (gD / nz) * j;
        for (const signX of [-1, 1]) {
          if (isPodium) {
            trims.push({
              floorIndex: index,
              lx: signX * (hw - 0.06),
              ly: -0.01,
              lz: z,
              sx: 0.11,
              sy: height * 0.9,
              sz: 0.11,
              scaleWithHeight: true,
              hideOnSelectedFloor: true,
            });
          } else {
            mullions.push({
              floorIndex: index,
              lx: signX * (gW / 2 + 0.008),
              ly: -0.02,
              lz: z,
              sx: 0.045,
              sy: gH + 0.02,
              sz: mullionThick,
              scaleWithHeight: true,
              hideOnSelectedFloor: true,
            });
          }
        }
      }

      if (isPodium) {
        trims.push({
          floorIndex: index,
          lx: 0,
          ly: height * 0.34,
          lz: hd + 0.36,
          sx: 2.1,
          sy: 0.055,
          sz: 0.72,
          scaleWithHeight: false,
          hideOnSelectedFloor: true,
        });
        for (const cx of [-0.88, 0.88]) {
          mullions.push({
            floorIndex: index,
            lx: cx,
            ly: -0.02,
            lz: hd + 0.56,
            sx: 0.055,
            sy: height * 0.74,
            sz: 0.055,
            scaleWithHeight: true,
            hideOnSelectedFloor: true,
          });
        }
        continue;
      }

      if (!isCrown) {
        const finCount = 3;
        for (let k = 0; k < finCount; k++) {
          const fx =
            -hw + 0.42 + ((width - 0.84) / Math.max(1, finCount - 1)) * k;
          const parity = (index + k) % 2 === 0;
          fins.push({
            floorIndex: index,
            lx: fx,
            ly: 0,
            lz: parity ? hd + 0.045 : -hd - 0.045,
            sx: 0.055,
            sy: height * 0.96,
            sz: 0.14,
            scaleWithHeight: true,
            hideOnSelectedFloor: true,
          });
        }

        for (const signX of [-1, 1]) {
          fins.push({
            floorIndex: index,
            lx: signX * (hw + 0.045),
            ly: 0,
            lz: index % 2 === 0 ? -hd * 0.35 : hd * 0.35,
            sx: 0.14,
            sy: height * 0.96,
            sz: 0.055,
            scaleWithHeight: true,
            hideOnSelectedFloor: true,
          });
        }

        const even = index % 2 === 0;
        const bW = Math.min(1.25, width * 0.42);
        const bD = 0.28;
        const bX = even ? -hw + bW / 2 - 0.06 : hw - bW / 2 + 0.06;
        const bZ = even ? hd + bD / 2 - 0.02 : -hd - bD / 2 + 0.02;

        balconies.push({
          floorIndex: index,
          lx: bX,
          ly: -height * 0.36,
          lz: bZ,
          sx: bW,
          sy: 0.048,
          sz: bD,
          scaleWithHeight: false,
          hideOnSelectedFloor: true,
        });
        rails.push({
          floorIndex: index,
          lx: bX,
          ly: -height * 0.19,
          lz: even ? hd + bD - 0.035 : -hd - bD + 0.035,
          sx: bW - 0.02,
          sy: 0.15,
          sz: 0.02,
          scaleWithHeight: false,
          hideOnSelectedFloor: true,
        });

        const sW = 0.22;
        const sD = Math.min(1.15, depth * 0.48);
        const sSignX = even ? 1 : -1;
        balconies.push({
          floorIndex: index,
          lx: sSignX * (hw + sW / 2 - 0.02),
          ly: -height * 0.36,
          lz: 0,
          sx: sW,
          sy: 0.045,
          sz: sD,
          scaleWithHeight: false,
          hideOnSelectedFloor: true,
        });
        rails.push({
          floorIndex: index,
          lx: sSignX * (hw + sW - 0.03),
          ly: -height * 0.19,
          lz: 0,
          sx: 0.02,
          sy: 0.15,
          sz: sD - 0.02,
          scaleWithHeight: false,
          hideOnSelectedFloor: true,
        });
      }

      if (isCrown) {
        const roofY = height * 0.44;
        const pergolaY = roofY + 0.24;
        const postH = 0.26;

        for (const px of [-hw * 0.92, hw * 0.92]) {
          for (const pz of [-hd * 0.92, hd * 0.92]) {
            trims.push({
              floorIndex: index,
              lx: px,
              ly: roofY + postH / 2 - 0.02,
              lz: pz,
              sx: 0.075,
              sy: postH,
              sz: 0.075,
              scaleWithHeight: false,
              hideOnSelectedFloor: true,
            });
          }
        }

        const beamSpan = 7;
        for (let b = 0; b < beamSpan; b++) {
          const bx = -hw * 0.88 + ((hw * 1.76) / (beamSpan - 1)) * b;
          trims.push({
            floorIndex: index,
            lx: bx,
            ly: pergolaY,
            lz: 0,
            sx: 0.055,
            sy: 0.055,
            sz: depth * 1.06,
            scaleWithHeight: false,
            hideOnSelectedFloor: true,
          });
        }

        trims.push(
          {
            floorIndex: index,
            lx: 0,
            ly: pergolaY,
            lz: hd * 1.0,
            sx: width * 1.04,
            sy: 0.085,
            sz: 0.08,
            scaleWithHeight: false,
            hideOnSelectedFloor: true,
          },
          {
            floorIndex: index,
            lx: 0,
            ly: pergolaY,
            lz: -hd * 1.0,
            sx: width * 1.04,
            sy: 0.085,
            sz: 0.08,
            scaleWithHeight: false,
            hideOnSelectedFloor: true,
          },
          {
            floorIndex: index,
            lx: hw * 0.98,
            ly: pergolaY,
            lz: 0,
            sx: 0.08,
            sy: 0.085,
            sz: depth * 1.06,
            scaleWithHeight: false,
            hideOnSelectedFloor: true,
          },
          {
            floorIndex: index,
            lx: -hw * 0.98,
            ly: pergolaY,
            lz: 0,
            sx: 0.08,
            sy: 0.085,
            sz: depth * 1.06,
            scaleWithHeight: false,
            hideOnSelectedFloor: true,
          },
          {
            floorIndex: index,
            lx: -0.18,
            ly: roofY + 0.14,
            lz: -0.15,
            sx: width * 0.4,
            sy: 0.24,
            sz: depth * 0.38,
            scaleWithHeight: false,
            hideOnSelectedFloor: true,
          }
        );
      }
    }

    return { glazing, glazingColors, litPanes, mullions, fins, balconies, rails, trims };
  }, [floorSpecs, goldenMode]);

  useEffect(() => {
    const mesh = glazingRef.current;
    if (!mesh) return;
    for (let i = 0; i < data.glazingColors.length; i++) {
      mesh.setColorAt(i, data.glazingColors[i]);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [data.glazingColors]);

  useEffect(() => {
    return () => {
      sharedBox.dispose();
      limestone.dispose();
    };
  }, [sharedBox, limestone]);

  useFrame(() => {
    const states = floorStatesRef.current;

    const updateGroup = (mesh: THREE.InstancedMesh | null, list: InstanceMeta[]) => {
      if (!mesh) return;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const st = states[item.floorIndex];
        const spec = floorSpecs[item.floorIndex];

        if (
          !st ||
          !st.visible ||
          st.scaleYRatio < 0.04 ||
          (item.hideOnSelectedFloor && st.isSelected)
        ) {
          mesh.setMatrixAt(i, _zeroMat);
          continue;
        }

        // Scale glazing, mullions, fins, lit windows & columns smoothly WITH every rising floor
        // so NO bare floating slabs ever appear during Chapter 02 extrusion
        const ratio = Math.min(1, st.scaleYRatio);
        const sy = item.scaleWithHeight ? item.sy * ratio : item.sy * ratio;
        const ly = item.ly * ratio;

        _obj.position.set(
          spec.offsetX + item.lx,
          st.centerY + ly,
          spec.offsetZ + item.lz
        );
        _obj.scale.set(item.sx, Math.max(0.002, sy), item.sz);
        _obj.updateMatrix();
        mesh.setMatrixAt(i, _obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    updateGroup(glazingRef.current, data.glazing);
    updateGroup(litPaneRef.current, data.litPanes);
    updateGroup(mullionRef.current, data.mullions);
    updateGroup(finRef.current, data.fins);
    updateGroup(balconyRef.current, data.balconies);
    updateGroup(railRef.current, data.rails);
    updateGroup(trimRef.current, data.trims);
  });

  const stoneProps = goldenMode
    ? {
        color: "#FFFFFF",
        map: limestone.map,
        normalMap: limestone.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: limestone.roughnessMap,
        roughness: 1,
        metalness: 0,
      }
    : {
        color: "#ECECE7",
        roughness: 0.84,
        metalness: 0,
      };

  return (
    <group name="sora-one-facade-details">
      {/* Recessed daylight glazing */}
      <instancedMesh
        ref={glazingRef}
        args={[sharedBox, undefined, data.glazing.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#FFFFFF"
          roughness={0.16}
          metalness={goldenMode ? 0.42 : 0.34}
          envMapIntensity={goldenMode ? 1.35 : 1.45}
        />
      </instancedMesh>

      {/* Warm apricot interior windows — luminous HDR at twilight so the tower glows from within */}
      {goldenMode && data.litPanes.length > 0 && (
        <instancedMesh
          ref={litPaneRef}
          args={[sharedBox, undefined, data.litPanes.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial
            color="#F5CFA8"
            emissive="#F0A875"
            emissiveIntensity={1.58}
            toneMapped={false}
            roughness={0.32}
          />
        </instancedMesh>
      )}

      {/* Plum-anodized mullions (Golden Hour) / graphite mullions (Monochrome) */}
      <instancedMesh
        ref={mullionRef}
        args={[sharedBox, undefined, data.mullions.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial
          color={goldenMode ? "#32212F" : "#3E4042"}
          roughness={0.48}
          metalness={0.38}
        />
      </instancedMesh>

      {/* Projected vertical limestone blade fins */}
      <instancedMesh
        ref={finRef}
        args={[sharedBox, undefined, data.fins.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial {...stoneProps} />
      </instancedMesh>

      {/* Cantilevered balcony slabs */}
      <instancedMesh
        ref={balconyRef}
        args={[sharedBox, undefined, data.balconies.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial {...stoneProps} />
      </instancedMesh>

      {/* Frosted balcony balustrades */}
      <instancedMesh
        ref={railRef}
        args={[sharedBox, undefined, data.rails.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial
          color={goldenMode ? "#EEDACA" : "#C9CCCF"}
          roughness={0.2}
          metalness={0.18}
          transparent
          opacity={goldenMode ? 0.56 : 0.68}
        />
      </instancedMesh>

      {/* Podium colonnade, entrance canopy & rooftop pergola */}
      <instancedMesh
        ref={trimRef}
        args={[sharedBox, undefined, data.trims.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial {...stoneProps} />
      </instancedMesh>
    </group>
  );
}
