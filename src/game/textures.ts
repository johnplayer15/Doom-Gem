import * as THREE from 'three';

export interface ProceduralTexturePack {
  basaltColor: THREE.CanvasTexture;
  basaltNormal: THREE.CanvasTexture;
  basaltRoughness: THREE.CanvasTexture;
  uacSteelColor: THREE.CanvasTexture;
  uacSteelNormal: THREE.CanvasTexture;
  helipadColor: THREE.CanvasTexture;
  lavaColor: THREE.CanvasTexture;
  carbonFiberColor: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Deterministic pseudo-random helper
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function createHeightToNormalCanvas(heightData: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const yu = (y - 1 + size) % size;
      const yd = (y + 1) % size;
      const dx = (heightData[y * size + xr] - heightData[y * size + xl]) * strength;
      const dy = (heightData[yd * size + x] - heightData[yu * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function createProceduralTexturePack(maxAnisotropy: number): ProceduralTexturePack {
  // 1. Volcanic Basalt & Iron Dust Terrain (512x512 seamless-ish)
  const bSize = 256;
  const [bCanvas, bCtx] = makeCanvas(bSize, bSize);
  const [rCanvas, rCtx] = makeCanvas(bSize, bSize);
  const heightArr = new Float32Array(bSize * bSize);
  const bImg = bCtx.createImageData(bSize, bSize);
  const rImg = rCtx.createImageData(bSize, bSize);

  for (let y = 0; y < bSize; y++) {
    for (let x = 0; x < bSize; x++) {
      const idx = y * bSize + x;
      const v1 = Math.sin(x * 0.09) * Math.cos(y * 0.09);
      const v2 = Math.sin((x + y) * 0.18 + 1.2) * 0.5;
      const grit = hash2(x, y) * 0.45;
      const crack = Math.abs(Math.sin(x * 0.05 + Math.cos(y * 0.06) * 2.1));
      const h = (v1 * 0.35 + v2 * 0.25 + grit) + (crack < 0.08 ? -0.45 : 0);
      heightArr[idx] = h;

      const p = idx * 4;
      // Rich charred volcanic basalt + rusted Martian iron oxide
      const baseShade = 42 + h * 26;
      const rust = crack < 0.09 ? 36 : Math.max(0, v1 * 18);
      bImg.data[p] = Math.min(255, Math.max(16, Math.round(baseShade + 18 + rust)));
      bImg.data[p + 1] = Math.min(255, Math.max(14, Math.round(baseShade + 4 + rust * 0.2)));
      bImg.data[p + 2] = Math.min(255, Math.max(14, Math.round(baseShade)));
      bImg.data[p + 3] = 255;

      const rough = Math.min(255, Math.max(140, Math.round(210 - h * 35)));
      rImg.data[p] = rough;
      rImg.data[p + 1] = rough;
      rImg.data[p + 2] = rough;
      rImg.data[p + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const nCanvas = createHeightToNormalCanvas(heightArr, bSize, 2.2);

  const basaltColor = new THREE.CanvasTexture(bCanvas);
  basaltColor.colorSpace = THREE.SRGBColorSpace;
  basaltColor.wrapS = basaltColor.wrapT = THREE.RepeatWrapping;
  basaltColor.repeat.set(48, 48);
  basaltColor.anisotropy = maxAnisotropy;

  const basaltNormal = new THREE.CanvasTexture(nCanvas);
  basaltNormal.wrapS = basaltNormal.wrapT = THREE.RepeatWrapping;
  basaltNormal.repeat.set(48, 48);
  basaltNormal.anisotropy = maxAnisotropy;

  const basaltRoughness = new THREE.CanvasTexture(rCanvas);
  basaltRoughness.wrapS = basaltRoughness.wrapT = THREE.RepeatWrapping;
  basaltRoughness.repeat.set(48, 48);
  basaltRoughness.anisotropy = maxAnisotropy;

  // 2. UAC Industrial Armored Steel Paneling
  const sSize = 256;
  const [sCanvas, sCtx] = makeCanvas(sSize, sSize);
  const sHeight = new Float32Array(sSize * sSize);
  sCtx.fillStyle = '#2d333d';
  sCtx.fillRect(0, 0, sSize, sSize);

  // Brushed metal streaks & rivets
  for (let i = 0; i < 400; i++) {
    const ry = Math.floor(hash2(i, 3) * sSize);
    sCtx.fillStyle = hash2(i, 7) > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    sCtx.fillRect(0, ry, sSize, 1);
  }
  // Panel seams
  sCtx.strokeStyle = '#15181e';
  sCtx.lineWidth = 4;
  sCtx.strokeRect(4, 4, sSize - 8, sSize - 8);
  sCtx.strokeRect(128, 4, 124, sSize - 8);
  sCtx.strokeStyle = '#475569';
  sCtx.lineWidth = 1.5;
  sCtx.strokeRect(7, 7, sSize - 14, sSize - 14);

  // Hazard stripe along bottom edge
  sCtx.fillStyle = '#d97706';
  sCtx.fillRect(6, sSize - 24, sSize - 12, 16);
  sCtx.fillStyle = '#111318';
  for (let x = -20; x < sSize + 20; x += 24) {
    sCtx.beginPath();
    sCtx.moveTo(x, sSize - 24);
    sCtx.lineTo(x + 12, sSize - 24);
    sCtx.lineTo(x + 2, sSize - 8);
    sCtx.lineTo(x - 10, sSize - 8);
    sCtx.closePath();
    sCtx.fill();
  }

  // Rivets
  sCtx.fillStyle = '#64748b';
  for (let rx = 18; rx < sSize; rx += 36) {
    sCtx.beginPath();
    sCtx.arc(rx, 16, 2.5, 0, Math.PI * 2);
    sCtx.arc(rx, sSize - 34, 2.5, 0, Math.PI * 2);
    sCtx.fill();
  }

  const sImgData = sCtx.getImageData(0, 0, sSize, sSize).data;
  for (let i = 0; i < sSize * sSize; i++) {
    sHeight[i] = sImgData[i * 4] / 255;
  }
  const sNormalCanvas = createHeightToNormalCanvas(sHeight, sSize, 2.5);

  const uacSteelColor = new THREE.CanvasTexture(sCanvas);
  uacSteelColor.colorSpace = THREE.SRGBColorSpace;
  uacSteelColor.wrapS = uacSteelColor.wrapT = THREE.RepeatWrapping;
  uacSteelColor.anisotropy = maxAnisotropy;

  const uacSteelNormal = new THREE.CanvasTexture(sNormalCanvas);
  uacSteelNormal.wrapS = uacSteelNormal.wrapT = THREE.RepeatWrapping;
  uacSteelNormal.anisotropy = maxAnisotropy;

  // 3. Helipad Tarmac Texture (512x512)
  const hSize = 512;
  const [hCanvas, hCtx] = makeCanvas(hSize, hSize);
  hCtx.fillStyle = '#22262e';
  hCtx.fillRect(0, 0, hSize, hSize);
  for (let i = 0; i < 4500; i++) {
    const px = hash2(i, 11) * hSize;
    const py = hash2(i, 23) * hSize;
    hCtx.fillStyle = hash2(i, 31) > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    hCtx.fillRect(px, py, 2, 2);
  }
  // Outer circle
  hCtx.strokeStyle = '#f59e0b';
  hCtx.lineWidth = 14;
  hCtx.beginPath();
  hCtx.arc(hSize / 2, hSize / 2, 210, 0, Math.PI * 2);
  hCtx.stroke();
  // Inner dashed circle
  hCtx.strokeStyle = '#e2e8f0';
  hCtx.lineWidth = 5;
  hCtx.setLineDash([20, 14]);
  hCtx.beginPath();
  hCtx.arc(hSize / 2, hSize / 2, 165, 0, Math.PI * 2);
  hCtx.stroke();
  hCtx.setLineDash([]);
  // Giant H
  hCtx.fillStyle = '#f59e0b';
  hCtx.fillRect(hSize / 2 - 72, hSize / 2 - 86, 26, 172);
  hCtx.fillRect(hSize / 2 + 46, hSize / 2 - 86, 26, 172);
  hCtx.fillRect(hSize / 2 - 72, hSize / 2 - 14, 144, 28);

  const helipadColor = new THREE.CanvasTexture(hCanvas);
  helipadColor.colorSpace = THREE.SRGBColorSpace;
  helipadColor.anisotropy = maxAnisotropy;

  // 4. Molten Lava Vein Texture
  const lSize = 256;
  const [lCanvas, lCtx] = makeCanvas(lSize, lSize);
  const lImg = lCtx.createImageData(lSize, lSize);
  for (let y = 0; y < lSize; y++) {
    for (let x = 0; x < lSize; x++) {
      const v = Math.sin(x * 0.08 + Math.cos(y * 0.07) * 2.2) * Math.cos(y * 0.09);
      const glow = Math.pow(Math.max(0, 1 - Math.abs(v) * 2.4), 2);
      const idx = (y * lSize + x) * 4;
      lImg.data[idx] = Math.round(45 + glow * 210);
      lImg.data[idx + 1] = Math.round(12 + glow * 135);
      lImg.data[idx + 2] = Math.round(8 + glow * 25);
      lImg.data[idx + 3] = 255;
    }
  }
  lCtx.putImageData(lImg, 0, 0);
  const lavaColor = new THREE.CanvasTexture(lCanvas);
  lavaColor.colorSpace = THREE.SRGBColorSpace;
  lavaColor.wrapS = lavaColor.wrapT = THREE.RepeatWrapping;
  lavaColor.repeat.set(3, 3);
  lavaColor.anisotropy = maxAnisotropy;

  // 5. Carbon Fiber Weave for Weapons & Apache
  const cSize = 64;
  const [cCanvas, cCtx] = makeCanvas(cSize, cSize);
  cCtx.fillStyle = '#181b20';
  cCtx.fillRect(0, 0, cSize, cSize);
  for (let y = 0; y < cSize; y += 8) {
    for (let x = 0; x < cSize; x += 8) {
      cCtx.fillStyle = (x + y) % 16 === 0 ? '#272c35' : '#1f232b';
      cCtx.fillRect(x, y, 7, 7);
    }
  }
  const carbonFiberColor = new THREE.CanvasTexture(cCanvas);
  carbonFiberColor.colorSpace = THREE.SRGBColorSpace;
  carbonFiberColor.wrapS = carbonFiberColor.wrapT = THREE.RepeatWrapping;
  carbonFiberColor.repeat.set(8, 8);
  carbonFiberColor.anisotropy = maxAnisotropy;

  return {
    basaltColor,
    basaltNormal,
    basaltRoughness,
    uacSteelColor,
    uacSteelNormal,
    helipadColor,
    lavaColor,
    carbonFiberColor,
    dispose: () => {
      basaltColor.dispose();
      basaltNormal.dispose();
      basaltRoughness.dispose();
      uacSteelColor.dispose();
      uacSteelNormal.dispose();
      helipadColor.dispose();
      lavaColor.dispose();
      carbonFiberColor.dispose();
    },
  };
}
