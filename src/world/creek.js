import * as THREE from "three";
import { getTerrainHeight } from "./terrain.js";

function poolWobble(a) {
  return 1.0 + 0.11 * Math.sin(2 * a - 0.4) + 0.07 * Math.cos(3 * a + 0.6);
}

// Soft radial alpha mask so edges fade cleanly into the grass/shoreline
function createFeatherAlphaMap(innerStop = 0.72) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.5 * innerStop, size / 2, size / 2, size * 0.5);
  g.addColorStop(0.0, "rgba(255,255,255,1)");
  g.addColorStop(0.75, "rgba(255,255,255,0.85)");
  g.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Subdivided organic disc conformed to getTerrainHeight() at every vertex
function createGroundedPoolGeometry(cx, cz, radiusX, radiusZ, yOffset, rings = 8, segments = 40) {
  const positions = [];
  const uvs = [];
  const alphaUvs = [];
  const indices = [];
  const rimPts = [];

  // Center vertex (index 0)
  const centerY = getTerrainHeight(cx, cz) + yOffset;
  positions.push(0, centerY, 0);
  uvs.push(0.5, 0.5);
  alphaUvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const w = poolWobble(a);
      const lx = Math.cos(a) * radiusX * w * t;
      const lz = -Math.sin(a) * radiusZ * w * t; // +sin => north (-Z)
      const wy = getTerrainHeight(cx + lx, cz + lz) + yOffset;

      positions.push(lx, wy, lz);
      uvs.push((lx / (radiusX * 2.3)) + 0.5, (-lz / (radiusZ * 2.3)) + 0.5);
      // Polar UV in [0..1] for radial alphaMap feathering
      alphaUvs.push(0.5 + Math.cos(a) * 0.5 * t, 0.5 + Math.sin(a) * 0.5 * t);

      if (r === rings) {
        rimPts.push({ x: lx, z: lz, north: Math.sin(a) });
      }
    }
  }

  // Center fan
  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments;
    indices.push(0, 1 + s, 1 + next);
  }

  // Outer rings
  for (let r = 1; r < rings; r++) {
    const ringStart = 1 + (r - 1) * segments;
    const nextRingStart = 1 + r * segments;
    for (let s = 0; s < segments; s++) {
      const next = (s + 1) % segments;
      const a = ringStart + s;
      const b = ringStart + next;
      const c = nextRingStart + s;
      const d = nextRingStart + next;
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("uv2", new THREE.Float32BufferAttribute(alphaUvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, rimPts };
}

export function buildCreek(parentGroup, assets = {}, creekBendPoints) {
  const pts3 = creekBendPoints.map((p) => new THREE.Vector3(...p));

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of pts3) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const radiusX = Math.max(2.15, (maxX - minX) * 0.58);
  const radiusZ = Math.max(1.15, (maxZ - minZ) * 0.85);

  const rimAlpha = createFeatherAlphaMap(0.62);
  const waterAlpha = createFeatherAlphaMap(0.42);

  // 1. Damp shoreline rim draped flush onto terrain
  const { geo: rimGeo } = createGroundedPoolGeometry(cx, cz, radiusX * 1.15, radiusZ * 1.18, 0.012);
  // Use radial alphaUvs on uv channel for the rim so it feathers cleanly
  rimGeo.setAttribute("uv", rimGeo.attributes.uv2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x3b4436,
    alphaMap: rimAlpha,
    transparent: true,
    opacity: 0.78,
    roughness: 0.96,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.set(cx, 0, cz);
  rimMesh.receiveShadow = true;
  // rimMesh omitted so it doesn't read as a drop shadow

  // 2. Calm forest pool water surface draped flush onto terrain
  const streamMap = assets.streamMap || new THREE.TextureLoader().load("./textures/stream.png");
  streamMap.colorSpace = THREE.SRGBColorSpace;
  streamMap.wrapS = THREE.RepeatWrapping;
  streamMap.wrapT = THREE.RepeatWrapping;
  streamMap.repeat.set(2.2, 1.4);

  const normalMap = assets.waterNormalMap || null;
  const { geo: waterGeo, rimPts } = createGroundedPoolGeometry(cx, cz, radiusX, radiusZ, 0.008);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: streamMap,
    alphaMap: waterAlpha,
    emissive: 0x3b7688,
    emissiveIntensity: 0.28,
    normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.24,
    metalness: 0.12,
    transparent: true,
    opacity: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  // Keep alphaMap aligned to the static polar mask while streamMap scrolls
  waterMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 uv2;\nvarying vec2 vPoolAlphaUv;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvPoolAlphaUv = uv2;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPoolAlphaUv;")
      .replace("#include <alphamap_fragment>", "diffuseColor.a *= texture2D( alphaMap, vPoolAlphaUv ).g;");
  };

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(cx, 0, cz);
  waterMesh.receiveShadow = true;
  parentGroup.add(waterMesh);

  // 3. Natural stones along the far (north / -Z) edge of the pool only
  const rockMaps = assets.rockMaps || [];
  if (rockMaps.length > 0) {
    const rockMats = rockMaps.map((tex) => new THREE.SpriteMaterial({
      color: 0x8d968a,
      map: tex,
      transparent: true,
      alphaTest: 0.15
    }));
    const shadowGeo = new THREE.CircleGeometry(0.24, 12);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });

    const farPts = rimPts.filter((p) => p.north > 0.25);
    const rockCount = Math.min(9, farPts.length);

    for (let i = 0; i < rockCount; i++) {
      const idx = Math.floor((i + 0.5) * (farPts.length / rockCount));
      const p = farPts[idx];
      const rx = cx + p.x * 1.04;
      const rz = cz + p.z * 1.04;
      const ry = getTerrainHeight(rx, rz);

      const texIdx = i % rockMaps.length;
      const tex = rockMaps[texIdx];
      const sprite = new THREE.Sprite(rockMats[texIdx]);
      sprite.center.set(0.5, 0.0);
      sprite.position.set(rx, ry - 0.02, rz);

      const h = 0.24 + ((i * 19) % 10) * 0.022;
      const flip = (i % 2 === 0) ? 1 : -1;
      sprite.scale.set(h * 1.45 * flip, h, 1);

      const sync = () => {
        if (tex.image && tex.image.width && tex.image.height) {
          const aspect = tex.image.width / tex.image.height;
          sprite.scale.set(h * aspect * flip, h, 1);
          return true;
        }
        return false;
      };
      if (!sync()) {
        const timer = setInterval(() => { if (sync()) clearInterval(timer); }, 120);
      }

      parentGroup.add(sprite);

      const sh = new THREE.Mesh(shadowGeo, shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(rx, ry + 0.015, rz);
      sh.scale.setScalar(h * 2.6);
      parentGroup.add(sh);
    }
  }

  return {
    waterMesh,
    update(dt) {
      streamMap.offset.x -= dt * 0.055;
      streamMap.offset.y += dt * 0.018;
      if (normalMap) {
        normalMap.offset.x -= dt * 0.08;
        normalMap.offset.y += dt * 0.03;
      }
    }
  };
}