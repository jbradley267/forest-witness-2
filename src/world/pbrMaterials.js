import * as THREE from 'three';

// Deterministic pseudo-random helper for repeatable procedural textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Converts any color canvas/image into a grayscale bump + roughness canvas
function deriveMapsFromCanvas(srcCanvas, invertRoughness = false) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const srcData = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(w, h);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(w, h);

  for (let i = 0; i < srcData.length; i += 4) {
    const lum = 0.299 * srcData[i] + 0.587 * srcData[i + 1] + 0.114 * srcData[i + 2];
    // Bump: high-contrast luminance
    const bVal = Math.max(0, Math.min(255, (lum - 128) * 1.4 + 128));
    bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bVal;
    bImg.data[i + 3] = 255;

    // Roughness: keep forest surfaces mostly matte (155..245)
    const rNorm = invertRoughness ? 255 - lum : lum;
    const rVal = Math.round(155 + (rNorm / 255) * 90);
    rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
    rImg.data[i + 3] = 255;
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return { bumpCanvas, roughCanvas };
}

function makeProceduralCanvas(type, size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(type === 'ground' ? 101 : type === 'bark' ? 202 : 303);

  if (type === 'ground') {
    ctx.fillStyle = '#3f522e';
    ctx.fillRect(0, 0, size, size);
    // Dappled soil, moss patches, and fallen pine needles
    for (let i = 0; i < 4500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 7;
      const roll = rand();
      ctx.fillStyle =
        roll < 0.45 ? 'rgba(72, 92, 46, 0.45)' :
        roll < 0.78 ? 'rgba(66, 52, 36, 0.45)' :
                      'rgba(104, 86, 52, 0.4)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pine needles / leaf litter streaks
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 1200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 4 + rand() * 10;
      ctx.strokeStyle = rand() < 0.5 ? 'rgba(115, 88, 52, 0.55)' : 'rgba(55, 76, 36, 0.55)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  } else if (type === 'bark') {
    ctx.fillStyle = '#4a3222';
    ctx.fillRect(0, 0, size, size);
    // Vertical bark ridges and dark crevices
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 2 + rand() * 10;
      const h = 30 + rand() * 120;
      ctx.fillStyle = rand() < 0.5 ? 'rgba(38, 24, 16, 0.55)' : 'rgba(102, 72, 48, 0.42)';
      ctx.fillRect(x, y, w, h);
    }
  } else if (type === 'rock') {
    ctx.fillStyle = '#5e645c';
    ctx.fillRect(0, 0, size, size);
    // Granular granite + mossy pockets
    for (let i = 0; i < 3800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.5 + rand() * 9;
      const roll = rand();
      ctx.fillStyle =
        roll < 0.5 ? 'rgba(122, 128, 120, 0.35)' :
        roll < 0.85 ? 'rgba(56, 60, 55, 0.4)' :
                      'rgba(74, 102, 52, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return canvas;
}

function configureTex(tex, repeatX, repeatY, isColor = false) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function buildPBRMaterial({ type, photoUrl, repeat = [1, 1], bumpScale = 0.08, tint = 0xffffff }) {
  const baseCanvas = makeProceduralCanvas(type);
  const { bumpCanvas, roughCanvas } = deriveMapsFromCanvas(baseCanvas, true);

  const mat = new THREE.MeshStandardMaterial({
    color: tint,
    map: configureTex(new THREE.CanvasTexture(baseCanvas), repeat[0], repeat[1], true),
    bumpMap: configureTex(new THREE.CanvasTexture(bumpCanvas), repeat[0], repeat[1]),
    bumpScale,
    roughnessMap: configureTex(new THREE.CanvasTexture(roughCanvas), repeat[0], repeat[1]),
    roughness: 1.0,
    metalness: 0.02,
  });

  // Optional auto-upgrade: if user drops a real photo into public/textures/*.jpg, load & derive maps
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    c.getContext('2d').drawImage(img, 0, 0, 512, 512);
    const derived = deriveMapsFromCanvas(c, true);

    mat.map = configureTex(new THREE.CanvasTexture(c), repeat[0], repeat[1], true);
    mat.bumpMap = configureTex(new THREE.CanvasTexture(derived.bumpCanvas), repeat[0], repeat[1]);
    mat.roughnessMap = configureTex(new THREE.CanvasTexture(derived.roughCanvas), repeat[0], repeat[1]);
    mat.needsUpdate = true;
    console.log(`[PBR] Loaded custom photo texture: ${photoUrl}`);
  };
  img.onerror = () => {
    // Photo not provided yet — silently keep the procedural PBR material
  };
  img.src = photoUrl;

  return mat;
}

export function createForestMaterials() {
  return {
    ground: buildPBRMaterial({ type: 'ground', photoUrl: './textures/ground.jpg', repeat: [18, 18], bumpScale: 0.14 }),
    bark:   buildPBRMaterial({ type: 'bark',   photoUrl: './textures/bark.jpg',   repeat: [2, 4],   bumpScale: 0.12 }),
    birch:  buildPBRMaterial({ type: 'bark',   photoUrl: './textures/birch.jpg',  repeat: [2, 4],   bumpScale: 0.08, tint: 0xe6e0d4 }),
    rock:   buildPBRMaterial({ type: 'rock',   photoUrl: './textures/rock.jpg',   repeat: [3, 3],   bumpScale: 0.18 }),
    log:    buildPBRMaterial({ type: 'bark',   photoUrl: './textures/bark.jpg',   repeat: [2, 5],   bumpScale: 0.14, tint: 0xb87a62 }),
  };
}