"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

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
}

interface InstanceMeta {
  floorIndex: number;
  /** Local position relative to floor center (y=0 is floor vertical mid) */
  lx: number;
  ly: number;
  lz: number;
  sx: number;
  sy: number;
  sz: number;
  /** For glass panes / mullions: scale vertically with slab extrusion */
  scaleWithHeight: boolean;
  /** Hide when its floor is the actively sliced open floor so units remain crystal clear */
  hideOnSelectedFloor: boolean;
}

const _obj = new THREE.Object3D();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * High-efficiency procedural architectural facade details for Sora One.
 * Uses InstancedMesh (~6 total draw calls for the ENTIRE 14-story tower):
 * - Recessed monochrome glazing bands with subtle pane-to-pane reflection variation
 * - Fine anodized vertical mullions
 * - Projected limestone blade fins
 * - Cantilevered balcony slabs + thin frosted balustrades
 * - Ground podium stone colonnade + entrance canopy
 * - Penthouse crown rooftop pergola louvres + parapet
 */
export function TowerFacadeDetails({
  floorSpecs,
  floorStatesRef,
}: TowerFacadeDetailsProps) {
  const glazingRef = useRef<THREE.InstancedMesh | null>(null);
  const mullionRef = useRef<THREE.InstancedMesh | null>(null);
  const finRef = useRef<THREE.InstancedMesh | null>(null);
  const balconyRef = useRef<THREE.InstancedMesh | null>(null);
  const railRef = useRef<THREE.InstancedMesh | null>(null);
  const trimRef = useRef<THREE.InstancedMesh | null>(null);

  const sharedBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);

  const data = useMemo(() => {
    const glazing: InstanceMeta[] = [];
    const glazingColors: THREE.Color[] = [];
    const mullions: InstanceMeta[] = [];
    const fins: InstanceMeta[] = [];
    const balconies: InstanceMeta[] = [];
    const rails: InstanceMeta[] = [];
    const trims: InstanceMeta[] = [];

    // Luminous silver-graphite monochrome daylight glazing (never crushes to pitch black)
    const glassShades = ["#6E7378", "#81868C", "#5E6368", "#93989E", "#767B80"];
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

      // 1. Recessed glazed curtain wall volume per floor (4 perimeter bands)
      const bandDepth = 0.04;
      const perimBands: Array<[number, number, number, number]> = [
        [0, gD / 2 - bandDepth / 2, gW, bandDepth], // +Z front
        [0, -gD / 2 + bandDepth / 2, gW, bandDepth], // -Z back
        [gW / 2 - bandDepth / 2, 0, bandDepth, gD], // +X right
        [-gW / 2 + bandDepth / 2, 0, bandDepth, gD], // -X left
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

      // Inner dark glass box cap so angles looking into gaps never look hollow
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

      // 2. Vertical mullions along front/back and left/right facades
      const nx = isPodium ? 6 : isCrown ? 4 : 5;
      const nz = isPodium ? 5 : isCrown ? 3 : 4;

      for (let i = 0; i <= nx; i++) {
        const x = -gW / 2 + (gW / nx) * i;
        for (const signZ of [-1, 1]) {
          if (isPodium) {
            // Stone colonnade columns on the ground podium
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

      // Podium entrance canopy projecting over +Z arrival court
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
        // Two slender canopy support columns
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

      // 3. Projected architectural vertical limestone fins (residential shaft)
      if (!isCrown) {
        const finCount = 3;
        for (let k = 0; k < finCount; k++) {
          const fx =
            -hw + 0.42 + ((width - 0.84) / Math.max(1, finCount - 1)) * k;
          const parity = (index + k) % 2 === 0;
          if (parity) {
            fins.push({
              floorIndex: index,
              lx: fx,
              ly: 0,
              lz: hd + 0.045,
              sx: 0.055,
              sy: height * 0.96,
              sz: 0.14,
              scaleWithHeight: true,
              hideOnSelectedFloor: true,
            });
          } else {
            fins.push({
              floorIndex: index,
              lx: fx,
              ly: 0,
              lz: -hd - 0.045,
              sx: 0.055,
              sy: height * 0.96,
              sz: 0.14,
              scaleWithHeight: true,
              hideOnSelectedFloor: true,
            });
          }
        }

        // Side rhythm fins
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
      }

      // 4. Cantilevered corner balconies + thin glass balustrades (alternating floors)
      if (!isCrown) {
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

        // Opposite side slim Juliet terrace slab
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

      // 5. Penthouse crown parapet, mechanical screen & supported slatted pergola canopy
      if (isCrown) {
        const roofY = height * 0.44;
        const pergolaY = roofY + 0.24;
        const postH = 0.26;

        // 4 slender architectural columns anchoring the pergola canopy cleanly onto the L14 slab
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
        // Perimeter parapet fascia beams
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
          }
        );
        // Subtle recessed crown mechanical enclosure sitting flush on the L14 slab
        trims.push({
          floorIndex: index,
          lx: -0.18,
          ly: roofY + 0.14,
          lz: -0.15,
          sx: width * 0.4,
          sy: 0.24,
          sz: depth * 0.38,
          scaleWithHeight: false,
          hideOnSelectedFloor: true,
        });
      }
    }

    return { glazing, glazingColors, mullions, fins, balconies, rails, trims };
  }, [floorSpecs]);

  // Apply subtle per-pane monochrome reflection tint on the glazing InstancedMesh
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
    };
  }, [sharedBox]);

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
          st.scaleYRatio < 0.32 ||
          (item.hideOnSelectedFloor && st.isSelected)
        ) {
          mesh.setMatrixAt(i, _zeroMat);
          continue;
        }

        const sy = item.scaleWithHeight
          ? item.sy * Math.min(1, st.scaleYRatio)
          : item.sy;
        const ly = item.scaleWithHeight ? item.ly * Math.min(1, st.scaleYRatio) : item.ly;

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
    updateGroup(mullionRef.current, data.mullions);
    updateGroup(finRef.current, data.fins);
    updateGroup(balconyRef.current, data.balconies);
    updateGroup(railRef.current, data.rails);
    updateGroup(trimRef.current, data.trims);
  });

  return (
    <group name="sora-one-facade-details">
      {/* Recessed silver-graphite daylight glazing (catches soft monochrome studio sky) */}
      <instancedMesh
        ref={glazingRef}
        args={[sharedBox, undefined, data.glazing.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#FFFFFF"
          roughness={0.18}
          metalness={0.34}
          envMapIntensity={1.45}
        />
      </instancedMesh>

      {/* Medium-dark anodized mullions & recessed backing */}
      <instancedMesh
        ref={mullionRef}
        args={[sharedBox, undefined, data.mullions.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial color="#3E4042" roughness={0.5} metalness={0.35} />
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
        <meshStandardMaterial color="#F2F2EE" roughness={0.84} metalness={0} />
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
        <meshStandardMaterial color="#ECECE7" roughness={0.86} metalness={0} />
      </instancedMesh>

      {/* Frosted monochrome balcony balustrades */}
      <instancedMesh
        ref={railRef}
        args={[sharedBox, undefined, data.rails.length]}
        frustumCulled={false}
        raycast={() => null}
      >
        <meshStandardMaterial
          color="#C9CCCF"
          roughness={0.22}
          metalness={0.18}
          transparent
          opacity={0.68}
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
        <meshStandardMaterial color="#E6E6E1" roughness={0.82} metalness={0.04} />
      </instancedMesh>
    </group>
  );
}
