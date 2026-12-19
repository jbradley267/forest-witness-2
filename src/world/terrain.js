import * as THREE from "three";
import { CLEARING_01 } from "./clearingData.js";

function distToSegment2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return Math.hypot(px - cx, pz - cz);
}

export function distToCreek2D(x, z, creekPoints = CLEARING_01.creekBend) {
  let minD = Infinity;
  for (let i = 0; i < creekPoints.length - 1; i++) {
    const a = creekPoints[i];
    const b = creekPoints[i + 1];
    const d = distToSegment2D(x, z, a[0], a[2], b[0], b[2]);
    if (d < minD) minD = d;
  }
  return minD;
}

export function getTerrainHeight(x, z) {
  const ripple =
    Math.sin(x * 0.22 + 0.5) * Math.cos(z * 0.19 - 0.3) * 0.14 +
    Math.sin(x * 0.55 - z * 0.45) * 0.05;

  const distCenter = Math.hypot(x, z - 4.0);
  const clearingFlatness = Math.max(0, Math.min(1, (distCenter - 6.5) / 6.0));
  const bowl = Math.max(0, (distCenter - 11.5) * 0.24);

  let h = ripple * clearingFlatness + bowl;

  const dCreek = distToCreek2D(x, z);
  if (dCreek < 1.6) {
    const t = 1 - dCreek / 1.6;
    const smooth = t * t * (3 - 2 * t);
    h -= smooth * 0.28;
  }

  return h;
}

export function buildTerrainMesh(groundMap = null) {
  const size = 58;
  const segs = 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(0x9ab38d);
  const cMoss = new THREE.Color(0x7d9973);
  const cBank = new THREE.Color(0x8c826e);
  const cPebble = new THREE.Color(0x6e685c);
  const cHill = new THREE.Color(0x6e8765);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const dCreek = distToCreek2D(x, z);
    if (dCreek < 0.75) {
      tmp.copy(cPebble);
    } else if (dCreek < 1.45) {
      tmp.copy(cPebble).lerp(cBank, (dCreek - 0.75) / 0.7);
    } else if (dCreek < 2.2) {
      tmp.copy(cBank).lerp(cMoss, (dCreek - 1.45) / 0.75);
    } else {
      const hillBlend = Math.min(1, Math.max(0, y / 2.2));
      const patch = 0.5 + 0.5 * Math.sin(x * 0.4) * Math.cos(z * 0.35);
      tmp.copy(cGrass).lerp(cMoss, patch * 0.45).lerp(cHill, hillBlend * 0.5);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: groundMap,
    roughness: 0.94,
    metalness: 0.02
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "terrain_ground";
  mesh.receiveShadow = true;
  return mesh;
}