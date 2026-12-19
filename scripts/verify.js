import * as THREE from "three";
import { STANDS } from "../src/stands/standRegistry.js";
import { countSolutions, validatePedestalPath } from "../src/puzzles/pedestalLogic.js";

function projectPoint(pt, camera) {
  const v = new THREE.Vector3(...pt).project(camera);
  return { x: v.x, y: v.y, z: v.z };
}

function makeCamera(eye, target, fov) {
  const cam = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 100);
  cam.position.set(...eye);
  cam.lookAt(...target);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

function buildOccluderMeshes(occluders) {
  const group = new THREE.Group();
  for (const occ of occluders) {
    let mesh;
    if (occ.type === "cylinder") {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(occ.radius, occ.radius, occ.height, 12));
    } else {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(occ.radius, 12, 12));
    }
    mesh.position.set(...occ.pos);
    mesh.updateMatrixWorld(true);
    group.add(mesh);
  }
  return group;
}

function verifyEP(ep) {
  const cam = makeCamera(ep.vantageStump.eyePosition, ep.vantageStump.lookTarget, ep.cameraFov);
  const offCam = makeCamera(ep.offStumpTestEye, ep.vantageStump.lookTarget, ep.cameraFov);

  const keyPts = [ep.fallenLog.start, ep.fallenLog.end, ...ep.creekBend];
  for (const pt of keyPts) {
    const p = projectPoint(pt, cam);
    if (p.z < -1 || p.z > 1 || Math.abs(p.x) > 0.98 || Math.abs(p.y) > 0.98) {
      return { ok: false, reason: `Point [${pt.join(",")}] outside frustum` };
    }
  }

  // Perspective bridge gap check (logEnd -> creekBend[0] in NDC)
  const pLogEnd = projectPoint(ep.fallenLog.end, cam);
  const pCreek0 = projectPoint(ep.creekBend[0], cam);
  const ndcGap = Math.hypot(pLogEnd.x - pCreek0.x, pLogEnd.y - pCreek0.y);
  if (ndcGap > 0.25) {
    return { ok: false, reason: `On-stump bridge gap too large (${ndcGap.toFixed(3)} NDC)` };
  }

  // Off-stump negative check: alignment should break noticeably when off the stump
  const offLogEnd = projectPoint(ep.fallenLog.end, offCam);
  const offCreek0 = projectPoint(ep.creekBend[0], offCam);
  const offGap = Math.hypot(offLogEnd.x - offCreek0.x, offLogEnd.y - offCreek0.y);
  if (offGap <= ndcGap + 0.04) {
    return { ok: false, reason: `Off-stump parallax too weak (on=${ndcGap.toFixed(3)}, off=${offGap.toFixed(3)})` };
  }

  // Raycast occlusion check from Vantage Stump eye to all key points
  const occGroup = buildOccluderMeshes(ep.occluders);
  const raycaster = new THREE.Raycaster();
  const eyeVec = new THREE.Vector3(...ep.vantageStump.eyePosition);
  for (const pt of keyPts) {
    const tgt = new THREE.Vector3(...pt);
    const dir = tgt.clone().sub(eyeVec);
    const dist = dir.length();
    raycaster.set(eyeVec, dir.normalize());
    raycaster.far = dist - 0.1;
    const hits = raycaster.intersectObjects(occGroup.children, false);
    if (hits.length > 0) {
      return { ok: false, reason: `Sightline to [${pt.join(",")}] occluded` };
    }
  }

  return { ok: true, ndcGap, offGap };
}

console.log("=== ForestWitness 2 — 5-Stand / 30-Puzzle Headless Verifier ===\n");
let passed = 0;
let total = 0;
let failed = false;

for (const stand of STANDS) {
  console.log(`[${stand.name}] (${stand.ruleSummary})`);
  for (const p of stand.pedestals) {
    total++;
    const { count, sample } = countSolutions(p, 50);
    if (count > 0 && sample && validatePedestalPath(p, sample)) {
      passed++;
      const tag = count >= 50 ? "50+" : String(count);
      console.log(`  PASS  ${p.id} (${p.title}) — ${p.cols}x${p.rows}, solutions=${tag}, sample=${sample.length} nodes`);
    } else {
      failed = true;
      console.error(`  FAIL  ${p.id} (${p.title}) — no valid solution found!`);
    }
  }

  total++;
  const epRes = verifyEP(stand.ep);
  if (epRes.ok) {
    passed++;
    console.log(`  PASS  ${stand.ep.id} (${stand.ep.name}) — gap=${epRes.ndcGap.toFixed(3)}, off=${epRes.offGap.toFixed(3)}`);
  } else {
    failed = true;
    console.error(`  FAIL  ${stand.ep.id} (${stand.ep.name}) — ${epRes.reason}`);
  }
}

console.log(`\nSummary: ${passed}/${total} puzzles verified.`);
if (failed || passed !== 30) {
  process.exit(1);
}
console.log("ALL 30/30 CHECKS PASSED!");