import * as THREE from "three";
import { CLEARING_01 } from "../world/clearingData.js";
import { EP_LOG_CREEK } from "../puzzles/epData.js";
import { PEDESTAL_01, solvePedestalBFS, validatePedestalPath } from "../puzzles/pedestalLogic.js";

let failures = 0;
function assert(condition, label) {
  if (condition) {
    console.log(`  [PASS] ${label}`);
  } else {
    console.error(`  [FAIL] ${label}`);
    failures++;
  }
}

function buildOccluderMeshes(occluders) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial();
  for (const occ of occluders) {
    let geo;
    if (occ.type === "cylinder") {
      geo = new THREE.CylinderGeometry(occ.radius, occ.radius, occ.height, 12);
    } else if (occ.type === "sphere") {
      geo = new THREE.SphereGeometry(occ.radius, 12, 12);
    } else {
      continue;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = occ.id;
    mesh.position.set(...occ.pos);
    mesh.updateMatrixWorld(true);
    group.add(mesh);
  }
  return group;
}

function projectToNDC(pointArr, camera) {
  const v = new THREE.Vector3(...pointArr).project(camera);
  return { x: v.x, y: v.y, z: v.z };
}

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

console.log("\n=== ForestWitness 2: Headless Verification ===\n");

console.log("1. Wooden Pedestal Grid Verification");
const solution = solvePedestalBFS(PEDESTAL_01);
assert(solution !== null, `BFS found valid solution (${solution ? solution.length : 0} nodes)`);
assert(validatePedestalPath(PEDESTAL_01, solution), "Solution passes strict validator");

const badPath = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3]];
assert(!validatePedestalPath(PEDESTAL_01, badPath), "Validator rejects path missing required nodes");

console.log("\n2. Environmental Puzzle 3D Sightline Verification");
const cam = new THREE.PerspectiveCamera(EP_LOG_CREEK.cameraFov, EP_LOG_CREEK.cameraAspect, 0.1, 100);
cam.position.set(...EP_LOG_CREEK.vantageEye);
cam.lookAt(...EP_LOG_CREEK.lookTarget);
cam.updateMatrixWorld(true);
cam.updateProjectionMatrix();

let allInFrustum = true;
for (const seg of EP_LOG_CREEK.segments) {
  for (const pt of seg.points) {
    const ndc = projectToNDC(pt, cam);
    if (Math.abs(ndc.x) > 0.95 || Math.abs(ndc.y) > 0.95 || ndc.z < -1 || ndc.z > 1) {
      allInFrustum = false;
      console.error(`    Out of frustum: ${seg.id} point [${pt}] -> NDC (${ndc.x.toFixed(3)}, ${ndc.y.toFixed(3)})`);
    }
  }
}
assert(allInFrustum, "All EP anchor points project cleanly inside camera frustum");

const logEnd = EP_LOG_CREEK.segments[0].points.at(-1);
const creekStart = EP_LOG_CREEK.segments[1].points[0];
const bridgeGap = dist2D(projectToNDC(logEnd, cam), projectToNDC(creekStart, cam));
assert(
  bridgeGap < EP_LOG_CREEK.alignmentToleranceNDC,
  `Perspective bridge aligns from Vantage Stump (gap=${bridgeGap.toFixed(4)} NDC < ${EP_LOG_CREEK.alignmentToleranceNDC})`
);

const occluderGroup = buildOccluderMeshes(CLEARING_01.occluders);
const raycaster = new THREE.Raycaster();
const eyeVec = new THREE.Vector3(...EP_LOG_CREEK.vantageEye);
let occludedHit = null;

for (const seg of EP_LOG_CREEK.segments) {
  for (let i = 0; i < seg.points.length - 1; i++) {
    const pA = new THREE.Vector3(...seg.points[i]);
    const pB = new THREE.Vector3(...seg.points[i + 1]);
    for (let s = 0; s <= 10; s++) {
      const sample = new THREE.Vector3().lerpVectors(pA, pB, s / 10);
      const dir = new THREE.Vector3().subVectors(sample, eyeVec);
      const dist = dir.length();
      raycaster.set(eyeVec, dir.normalize());
      raycaster.far = dist - 0.05;
      const hits = raycaster.intersectObjects(occluderGroup.children, false);
      if (hits.length > 0) {
        occludedHit = `${seg.id} blocked by ${hits[0].object.name}`;
        break;
      }
    }
    if (occludedHit) break;
  }
  if (occludedHit) break;
}
assert(occludedHit === null, occludedHit ? `Sightline clear (${occludedHit})` : "Sightline completely clear of tree/boulder occluders");

const offCam = cam.clone();
offCam.position.set(EP_LOG_CREEK.vantageEye[0] + 2.5, EP_LOG_CREEK.vantageEye[1], EP_LOG_CREEK.vantageEye[2]);
offCam.lookAt(...EP_LOG_CREEK.lookTarget);
offCam.updateMatrixWorld(true);
const offGap = dist2D(projectToNDC(logEnd, offCam), projectToNDC(creekStart, offCam));
assert(
  offGap > EP_LOG_CREEK.alignmentToleranceNDC,
  `Off-stump negative test breaks alignment (gap=${offGap.toFixed(4)} NDC > ${EP_LOG_CREEK.alignmentToleranceNDC})`
);

console.log(`\nResult: ${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}\n`);
process.exit(failures === 0 ? 0 : 1);
