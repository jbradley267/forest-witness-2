import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CLEARING_01 } from "./clearingData.js";
import { getTerrainHeight, distToCreek2D } from "./terrain.js";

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

function softenFoliageNormals(geo, upWeight = 0.8) {
  const norm = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < norm.count; i++) {
    v.set(norm.getX(i), norm.getY(i), norm.getZ(i));
    v.lerp(new THREE.Vector3(0, 1, 0), upWeight).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  norm.needsUpdate = true;
  return geo;
}

function tryLoadFoliagePhoto(material, urls, { rotateDeg = 0, keyLightBg = true } = {}) {
  let idx = 0;
  function attemptNext() {
    if (idx >= urls.length) return;
    const url = urls[idx++];
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      const size = 512;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");

      ctx.save();
      ctx.translate(size * 0.5, size * 0.5);
      if (rotateDeg !== 0) ctx.rotate((rotateDeg * Math.PI) / 180);
      const aspect = img.width / img.height;
      const drawW = aspect >= 1 ? size : size * aspect;
      const drawH = aspect >= 1 ? size / aspect : size;
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();

      const isJpg = url.toLowerCase().endsWith(".jpg") || url.toLowerCase().endsWith(".jpeg");
      if (isJpg && keyLightBg) {
        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          if (lum > 170 && sat < 0.22 && g < r + 18) {
            d[i + 3] = 0;
          } else if (lum > 145 && sat < 0.25 && g < r + 22) {
            const keep = 1 - (lum - 145) / 25;
            d[i + 3] = Math.round(keep * 255);
            d[i] = Math.round(r * 0.65);
            d[i + 1] = Math.round(g * 0.78);
            d[i + 2] = Math.round(b * 0.6);
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      ctx.clearRect(0, 0, size, 6);
      ctx.clearRect(0, size - 6, size, 6);
      ctx.clearRect(0, 0, 6, size);
      ctx.clearRect(size - 6, 0, 6, size);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;

      material.map = tex;
      material.needsUpdate = true;
    };

    img.onerror = () => attemptNext();
    img.src = url;
  }
  attemptNext();
}

function makePineBoughTexture(size = 256) {
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const rand = mulberry32(701);
  ctx.strokeStyle = "#3b281c";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(size * 0.5, size * 0.96); ctx.lineTo(size * 0.5, size * 0.14); ctx.stroke();
  for (let i = 0; i < 420; i++) {
    const t = rand();
    const y = size * (0.92 - t * 0.8);
    const spread = (1 - t * 0.65) * size * 0.44;
    const side = rand() < 0.5 ? -1 : 1;
    const x0 = size * 0.5 + (rand() - 0.5) * 10;
    const x1 = x0 + side * (12 + rand() * spread);
    const y1 = y - (8 + rand() * 26);
    const g = Math.round(78 + rand() * 52);
    const r = Math.round(32 + rand() * 26);
    const b = Math.round(24 + rand() * 20);
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = 2 + rand() * 2.5;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y1); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeFernTexture(size = 256) {
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const rand = mulberry32(802);
  ctx.strokeStyle = "#4a702c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.98);
  ctx.quadraticCurveTo(size * 0.52, size * 0.5, size * 0.5, size * 0.06);
  ctx.stroke();
  const pairs = 15;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = size * (0.88 - t * 0.78);
    const len = Math.sin(t * Math.PI * 0.85 + 0.25) * size * 0.36;
    const width = (1 - t * 0.45) * 9;
    for (const side of [-1, 1]) {
      const shade = Math.round(105 + rand() * 48);
      ctx.fillStyle = `rgb(${Math.round(shade * 0.48)}, ${shade}, ${Math.round(shade * 0.32)})`;
      ctx.beginPath();
      ctx.ellipse(size * 0.5 + side * (len * 0.52), y - len * 0.14, len * 0.55, width, side * -0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeGrassTexture(size = 256) {
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const rand = mulberry32(903);
  for (let i = 0; i < 14; i++) {
    const x0 = size * (0.2 + rand() * 0.6);
    const h = size * (0.45 + rand() * 0.5);
    const lean = (rand() - 0.5) * size * 0.42;
    const w = 4 + rand() * 5;
    const g = Math.round(108 + rand() * 56);
    ctx.fillStyle = `rgb(${Math.round(g * 0.54)}, ${g}, ${Math.round(g * 0.3)})`;
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.5, size);
    ctx.quadraticCurveTo(x0 + lean * 0.35, size - h * 0.55, x0 + lean, size - h);
    ctx.quadraticCurveTo(x0 + lean * 0.35 + w * 0.5, size - h * 0.55, x0 + w * 0.5, size);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function attachWindSway(material, windUniforms, strength = 0.14) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = { value: strength };
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
      uniform float uTime;
      uniform float uWindStrength;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 wPos = instanceMatrix[3].xz;
      #else
        vec2 wPos = modelMatrix[3].xz;
      #endif
      float swayFactor = uv.y * uv.y;
      float gust = sin(uTime * 1.9 + wPos.x * 0.45 + wPos.y * 0.35) * 0.7
                 + sin(uTime * 3.4 + wPos.x * 0.9) * 0.3;
      transformed.x += gust * uWindStrength * swayFactor;
      transformed.z += gust * uWindStrength * 0.5 * swayFactor;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      `#include <normal_fragment_begin>
      if (!gl_FrontFacing) { normal = -normal; }`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      if (!gl_FrontFacing) { diffuseColor.rgb *= 0.85; }`
    );
  };
}

function buildConiferCanopyGeometry() {
  const parts = [];
  const tiers = [
    { y: 3.85, count: 6, w: 3.4, h: 2.3, tilt: 0.62, r: 0.82 },
    { y: 4.95, count: 6, w: 3.0, h: 2.2, tilt: 0.54, r: 0.70 },
    { y: 6.05, count: 5, w: 2.4, h: 2.0, tilt: 0.45, r: 0.52 },
    { y: 7.15, count: 4, w: 1.7, h: 1.7, tilt: 0.34, r: 0.34 },
    { y: 8.15, count: 3, w: 1.1, h: 1.5, tilt: 0.22, r: 0.15 },
  ];
  tiers.forEach((tier, tIdx) => {
    for (let i = 0; i < tier.count; i++) {
      const ang = (i / tier.count) * Math.PI * 2 + tIdx * 0.65 + ((i % 2) ? 0.14 : -0.14);
      const yJitter = ((i % 3) - 1) * 0.16;
      const tiltJitter = ((i % 2) ? 0.1 : -0.08);
      const g = new THREE.PlaneGeometry(tier.w, tier.h);
      g.translate(0, tier.h * 0.45, 0);
      g.rotateX(tier.tilt + tiltJitter);
      g.rotateY(ang);
      g.translate(Math.sin(ang) * tier.r, tier.y + yJitter, Math.cos(ang) * tier.r);
      parts.push(g);
    }
  });
  return softenFoliageNormals(mergeGeometries(parts, false), 0.75);
}

function buildCrossedCardGeometry(width, height, planes = 3) {
  const parts = [];
  for (let i = 0; i < planes; i++) {
    const g = new THREE.PlaneGeometry(width, height);
    g.translate(0, height * 0.48, 0);
    g.rotateY((i / planes) * Math.PI);
    parts.push(g);
  }
  return softenFoliageNormals(mergeGeometries(parts, false), 0.88);
}

function buildFernClusterGeometry() {
  const parts = [];
  const fronds = 5;
  for (let i = 0; i < fronds; i++) {
    const ang = (i / fronds) * Math.PI * 2 + (i % 2) * 0.25;
    const g = new THREE.PlaneGeometry(0.75, 1.05);
    g.translate(0, 0.5, 0);
    g.rotateX(0.68);
    g.rotateY(ang);
    parts.push(g);
  }
  return softenFoliageNormals(mergeGeometries(parts, false), 0.85);
}

function isTooCloseToClearingProps(x, z) {
  // Keep creek bed & sightline corridor clear
  if (distToCreek2D(x, z) < 1.15) return true;
  // Keep Vantage Stump, Pedestal, Totem, and Fallen Log clear
  const st = CLEARING_01.vantageStump.position;
  if (Math.hypot(x - st[0], z - st[2]) < 2.2) return true;
  const ped = CLEARING_01.pedestal.position;
  if (Math.hypot(x - ped[0], z - ped[2]) < 1.8) return true;
  const tot = CLEARING_01.totem.position;
  if (Math.hypot(x - tot[0], z - tot[2]) < 1.5) return true;
  if (x > -4.2 && x < 0.5 && z > 0.2 && z < 4.0) return true;
  return false;
}

export function createForestFoliage(scene, mats) {
  const windUniforms = { uTime: { value: 0 } };

  const boughMat = new THREE.MeshStandardMaterial({
    map: makePineBoughTexture(),
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
    emissive: new THREE.Color(0x162912),
    emissiveIntensity: 0.45,
  });
  attachWindSway(boughMat, windUniforms, 0.09);
  tryLoadFoliagePhoto(boughMat, ["./textures/bough.png", "./textures/bough.jpg"], { rotateDeg: 25 });

  const fernMat = new THREE.MeshStandardMaterial({
    map: makeFernTexture(),
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.84,
    emissive: new THREE.Color(0x1a3014),
    emissiveIntensity: 0.5,
  });
  attachWindSway(fernMat, windUniforms, 0.12);
  tryLoadFoliagePhoto(fernMat, ["./textures/fern.png", "./textures/fern.jpg"]);

  const grassMat = new THREE.MeshStandardMaterial({
    map: makeGrassTexture(),
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.88,
    emissive: new THREE.Color(0x1c3014),
    emissiveIntensity: 0.45,
  });
  attachWindSway(grassMat, windUniforms, 0.16);
  tryLoadFoliagePhoto(grassMat, ["./textures/grass.png", "./textures/grass.jpg"]);

  const canopyGeo = buildConiferCanopyGeometry();

  // 1. Background Conifer Ring (85 instanced trees with feathery bough cards)
  const bgCount = 85;
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.46, 7.6, 7),
    mats.bark,
    bgCount
  );
  const canopyInst = new THREE.InstancedMesh(canopyGeo, boughMat, bgCount);
  canopyInst.castShadow = true;
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const rand = mulberry32(4242);
  for (let i = 0; i < bgCount; i++) {
    const angle = (i / bgCount) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const r = 14.5 + (i % 5) * 3.8 + rand() * 2.0;
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r + 2.0;
    const ty = getTerrainHeight(tx, tz);
    const s = 0.85 + rand() * 0.55;
    const rotY = rand() * Math.PI * 2;

    dummy.position.set(tx, ty + 3.5 * s, tz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty - 0.2, tz);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(trunkInst, canopyInst);

  // 2. Instanced 5-Frond Ferns
  const fernGeo = buildFernClusterGeometry();
  const fernMax = 300;
  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernMax);
  fernInst.receiveShadow = true;
  let fCount = 0;
  for (let tries = 0; tries < 2200 && fCount < fernMax; tries++) {
    const x = (rand() - 0.5) * 42;
    const z = (rand() - 0.5) * 42 + 2.0;
    if (Math.hypot(x, z - 2.0) > 21 || isTooCloseToClearingProps(x, z)) continue;
    const s = 0.65 + rand() * 0.65;
    dummy.position.set(x, getTerrainHeight(x, z) - 0.04, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    fernInst.setMatrixAt(fCount++, dummy.matrix);
  }
  fernInst.count = fCount;
  scene.add(fernInst);

  // 3. Instanced Grass Tufts
  const grassGeo = buildCrossedCardGeometry(0.68, 0.52, 2);
  const grassMax = 1200;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassMax);
  grassInst.receiveShadow = true;
  let gCount = 0;
  for (let tries = 0; tries < 4800 && gCount < grassMax; tries++) {
    const x = (rand() - 0.5) * 40;
    const z = (rand() - 0.5) * 40 + 2.0;
    if (Math.hypot(x, z - 2.0) > 20 || isTooCloseToClearingProps(x, z)) continue;
    const s = 0.6 + rand() * 0.75;
    dummy.position.set(x, getTerrainHeight(x, z) - 0.03, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.8 + rand() * 0.4), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gCount++, dummy.matrix);
  }
  grassInst.count = gCount;
  scene.add(grassInst);

  function addCanopyAt(x, z, scale = 1.0, parent = scene) {
    const y0 = getTerrainHeight(x, z);
    const canopy = new THREE.Mesh(canopyGeo, boughMat);
    canopy.scale.setScalar(scale);
    canopy.position.set(x, y0 - 0.15, z);
    canopy.castShadow = true;
    parent.add(canopy);
    return canopy;
  }

  return {
    addCanopyAt,
    update(timeSec) {
      windUniforms.uTime.value = timeSec;
    }
  };
}