import * as THREE from "three";

/** Deterministic PRNG so procedural PBR maps never shimmer or vary across reloads. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function heightToNormalCanvas(
  heightData: Float32Array,
  size: number,
  strength: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightData[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Warm cream architectural limestone (#EBDDD0) with subtle ashlar courses & micro grain. */
export function createLimestonePbr(repeatX = 2, repeatY = 1): PbrTextureSet {
  const size = 256;
  const rng = mulberry32(101);
  const height = new Float32Array(size * size);

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  cCtx.fillStyle = "#F3E9DE";
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "rgb(208,208,208)";
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal stone ashlar courses (bright crisp cream #F3E9DE)
  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 2 + (r % 2);
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const shade = Math.round((rng() - 0.5) * 10);
      const R = Math.min(255, Math.max(0, 243 + shade));
      const G = Math.min(255, Math.max(0, 233 + shade));
      const B = Math.min(255, Math.max(0, 222 + shade));
      cCtx.fillStyle = `rgb(${R},${G},${B})`;
      cCtx.fillRect(c * colW + offset + 1, r * rowH + 1, colW - 2, rowH - 2);

      const rough = Math.round(198 + rng() * 34);
      rCtx.fillStyle = `rgb(${rough},${rough},${rough})`;
      rCtx.fillRect(c * colW + offset + 1, r * rowH + 1, colW - 2, rowH - 2);
    }
  }

  // Fine stone grain
  const cImg = cCtx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const isHJoint = y % Math.round(rowH) < 2;
    for (let x = 0; x < size; x++) {
      const grain = (rng() - 0.5) * 0.25;
      const idx = y * size + x;
      height[idx] = isHJoint ? -0.6 : 0.5 + grain;
      const p = idx * 4;
      const d = Math.round((rng() - 0.5) * 9);
      cImg.data[p] = Math.min(255, Math.max(0, cImg.data[p] + d - (isHJoint ? 18 : 0)));
      cImg.data[p + 1] = Math.min(255, Math.max(0, cImg.data[p + 1] + d - (isHJoint ? 16 : 0)));
      cImg.data[p + 2] = Math.min(255, Math.max(0, cImg.data[p + 2] + d - (isHJoint ? 14 : 0)));
    }
  }
  cCtx.putImageData(cImg, 0, 0);

  const normalCanvas = heightToNormalCanvas(height, size, 1.35);
  const map = configureTexture(colorCanvas, repeatX, repeatY, true);
  const normalMap = configureTexture(normalCanvas, repeatX, repeatY, false);
  const roughnessMap = configureTexture(roughCanvas, repeatX, repeatY, false);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Textured warm plum-charcoal asphalt road aggregate with subtle tire-track sheen. */
export function createAsphaltPbr(repeatX = 6, repeatY = 2): PbrTextureSet {
  const size = 256;
  const rng = mulberry32(202);
  const height = new Float32Array(size * size);

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;
  const cImg = cCtx.createImageData(size, size);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    // Subtle polished tire wear bands running horizontally along the avenue
    const ny = y / size;
    const laneWear =
      Math.exp(-Math.pow((ny - 0.28) * 9, 2)) +
      Math.exp(-Math.pow((ny - 0.72) * 9, 2));

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const n = rng();
      const speckle = n > 0.92 ? 24 : n < 0.08 ? -16 : (n - 0.5) * 20;
      height[idx] = n * 0.8 + (n > 0.9 ? 0.3 : 0);

      const baseR = 52 + speckle - laneWear * 6;
      const baseG = 42 + speckle - laneWear * 5;
      const baseB = 50 + speckle - laneWear * 5;
      const p = idx * 4;
      cImg.data[p] = Math.min(255, Math.max(0, Math.round(baseR)));
      cImg.data[p + 1] = Math.min(255, Math.max(0, Math.round(baseG)));
      cImg.data[p + 2] = Math.min(255, Math.max(0, Math.round(baseB)));
      cImg.data[p + 3] = 255;

      const rough = Math.min(255, Math.max(120, Math.round(215 - laneWear * 52 + (rng() - 0.5) * 26)));
      rImg.data[p] = rough;
      rImg.data[p + 1] = rough;
      rImg.data[p + 2] = rough;
      rImg.data[p + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = heightToNormalCanvas(height, size, 1.9);
  const map = configureTexture(colorCanvas, repeatX, repeatY, true);
  const normalMap = configureTexture(normalCanvas, repeatX, repeatY, false);
  const roughnessMap = configureTexture(roughCanvas, repeatX, repeatY, false);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Warm cream sidewalk pavers with crisp tile joints. */
export function createPaverPbr(repeatX = 12, repeatY = 12): PbrTextureSet {
  const size = 256;
  const rng = mulberry32(303);
  const height = new Float32Array(size * size);

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;

  const grid = 4;
  const tile = size / grid;

  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const tone = Math.round((rng() - 0.5) * 14);
      cCtx.fillStyle = `rgb(${222 + tone},${207 + tone},${192 + tone})`;
      cCtx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
      const rg = Math.round(200 + rng() * 34);
      rCtx.fillStyle = `rgb(${rg},${rg},${rg})`;
      rCtx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
    }
  }

  for (let y = 0; y < size; y++) {
    const jy = y % tile < 2 || y % tile > tile - 2;
    for (let x = 0; x < size; x++) {
      const jx = x % tile < 2 || x % tile > tile - 2;
      height[y * size + x] = jx || jy ? 0 : 0.7 + (rng() - 0.5) * 0.16;
    }
  }

  const normalCanvas = heightToNormalCanvas(height, size, 1.5);
  const map = configureTexture(colorCanvas, repeatX, repeatY, true);
  const normalMap = configureTexture(normalCanvas, repeatX, repeatY, false);
  const roughnessMap = configureTexture(roughCanvas, repeatX, repeatY, false);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/** Soft radial apricot ground glow decal for street lamps (avoids costly PointLights). */
export function createWarmGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(240, 168, 117, 0.78)");
  grad.addColorStop(0.35, "rgba(240, 168, 117, 0.32)");
  grad.addColorStop(0.7, "rgba(240, 168, 117, 0.08)");
  grad.addColorStop(1, "rgba(240, 168, 117, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft plum-tinted radial contact shadow decal for ambient grounding beneath props. */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(38, 22, 34, 0.44)");
  grad.addColorStop(0.55, "rgba(38, 22, 34, 0.16)");
  grad.addColorStop(1, "rgba(38, 22, 34, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Tileable fine multi-directional water wave normal map (zero texture stretching when repeat
 * matches physical world meters: repeatX = width/tileSize, repeatY = depth/tileSize).
 */
export function createWaterNormalMap(repeatX: number, repeatY: number): THREE.CanvasTexture {
  const size = 256;
  const height = new Float32Array(size * size);
  const TWO_PI = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const v = (y / size) * TWO_PI;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * TWO_PI;
      // Seamless periodic wave superposition across multiple frequencies & angles
      const w1 = Math.sin(u * 3 + v * 2) * 0.34;
      const w2 = Math.sin(u * 6 - v * 4 + 1.2) * 0.2;
      const w3 = Math.sin(u * 10 + v * 7 + 2.7) * 0.11;
      const w4 = Math.sin(-u * 4 + v * 9 + 0.5) * 0.14;
      const w5 = Math.sin(u * 15 - v * 11 + 4.1) * 0.06;
      height[y * size + x] = w1 + w2 + w3 + w4 + w5;
    }
  }

  const normalCanvas = heightToNormalCanvas(height, size, 2.2);
  return configureTexture(normalCanvas, repeatX, repeatY, false);
}
