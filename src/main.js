import * as THREE from "three";
import { STANDS } from "./stands/standRegistry.js";
import { solvePedestal } from "./puzzles/pedestalLogic.js";
import { buildClearingScene } from "./world/clearingScene.js";
import { loadForestAssets, createAmbientBirds } from "./world/assets.js";
import { getTerrainHeight } from "./world/terrain.js";
import { createOscar } from "./world/oscar.js";
import { createJourney } from "./world/journey.js";
import { createEPTracer } from "./puzzles/epTracer.js";
import { createInWorldPedestal } from "./puzzles/pedestalUI.js";

const canvas = document.getElementById("webgl-canvas");
const hudCanvas = document.getElementById("hud-overlay");
const standDots = Array.from(document.querySelectorAll("#stand-dots .prog-dot"));
const hudCaption = document.getElementById("hud-caption");
const hudCount = document.getElementById("hud-count");
const btnTools = document.getElementById("btn-tools");
const btnBark = document.getElementById("btn-bark");
const btnAudio = document.getElementById("btn-audio");
const btnRestart = document.getElementById("btn-restart");
const btnPedestal = document.getElementById("btn-pedestal");
const btnStump = document.getElementById("btn-stump");

// Inspector elements
const inspectorPanel = document.getElementById("inspector-panel");
const btnInspHide = document.getElementById("btn-insp-hide");
const inspStandName = document.getElementById("insp-stand-name");
const inspStandBtnsWrap = document.getElementById("insp-stand-btns");
const inspPuzzleName = document.getElementById("insp-puzzle-name");
const inspPuzzleBtnsWrap = document.getElementById("insp-puzzle-btns");
const btnInspFocus = document.getElementById("btn-insp-focus");
const btnInspSolve = document.getElementById("btn-insp-solve");
const btnInspStump = document.getElementById("btn-insp-stump");
const btnInspReset = document.getElementById("btn-insp-reset");
const btnInspFinale = document.getElementById("btn-insp-finale");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);

const assets = loadForestAssets(renderer);
const birds = createAmbientBirds();
const world = buildClearingScene(scene, assets);
const oscar = createOscar(scene, assets);
const journey = createJourney(scene, birds);

const walkRing = new THREE.Mesh(
  new THREE.RingGeometry(0.18, 0.28, 24),
  new THREE.MeshBasicMaterial({ color: 0xffd97d, side: THREE.DoubleSide, transparent: true, opacity: 0 })
);
walkRing.rotation.x = -Math.PI / 2;
walkRing.position.y = 0.03;
scene.add(walkRing);

const progress = STANDS.map(() => ({
  solvedPedestals: [null, null, null, null, null],
  epSolved: false,
  activePedestalIdx: 0
}));

let currentStandIdx = 0;
let currentStand = STANDS[0];
const SAVE_KEY="fw2_save_v1";
function saveProgress(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({currentStandIdx,progress}));}catch{}}
function loadProgress(){try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");if(!d||!Array.isArray(d.progress)||d.progress.length!==STANDS.length)return;d.progress.forEach((p,i)=>{if(p&&Array.isArray(p.solvedPedestals)){progress[i].solvedPedestals=p.solvedPedestals;progress[i].epSolved=Boolean(p.epSolved);progress[i].activePedestalIdx=Number(p.activePedestalIdx)||0;}});if(Number.isInteger(d.currentStandIdx)&&d.currentStandIdx>=0&&d.currentStandIdx<STANDS.length){currentStandIdx=d.currentStandIdx;currentStand=STANDS[currentStandIdx];}}catch{}}
loadProgress();

let inspectorPuzzleIdx = 0;
let statusOverride = "";
const defaultCaption = "Click pedestal to focus & trace · Click ground or stump to walk · Drag: Look";

const player = {
  pos: new THREE.Vector3(0, 1.7, 13.5),
  yaw: 0,
  pitch: -0.08,
  speed: 5.0,
  onStump: false,
  walkTarget: null,
  aimTarget: null,
  focusPose: null // When set, smoothly frames the 3D pedestal without locking the forest
};

const standBtns = STANDS.map((s, idx) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "insp-btn";
  b.textContent = `Z${idx + 1}`;
  b.title = s.name;
  b.addEventListener("click", () => {
    pedestalCtrl.cancelTrace();
    if (epTracer.active) epTracer.cancelTrace();
    switchStand(idx);
    journey.skipToPlaying(world);
  });
  inspStandBtnsWrap.appendChild(b);
  return b;
});

const puzzleBtns = Array.from({ length: 6 }, (_, idx) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "insp-btn";
  b.textContent = `P${idx + 1}`;
  b.addEventListener("click", () => {
    pedestalCtrl.cancelTrace();
    inspectorPuzzleIdx = idx;
    if (idx < 5) {
      const prog = progress[currentStandIdx];
      prog.activePedestalIdx = idx;
      pedestalCtrl.setPuzzle(currentStand.pedestals[idx], idx, prog.solvedPedestals[idx]);
    }
    syncStandHUDAndLights();
  });
  inspPuzzleBtnsWrap.appendChild(b);
  return b;
});

function toggleInspector(forceState = null) {
  const show = forceState !== null ? forceState : inspectorPanel.classList.contains("hidden");
  inspectorPanel.classList.toggle("hidden", !show);
  btnTools.classList.toggle("active", show);
}

btnTools.addEventListener("click", () => toggleInspector());
btnInspHide.addEventListener("click", () => toggleInspector(false));
toggleInspector(false);

function getTotalSolved() {
  let total = 0;
  for (const p of progress) {
    total += p.solvedPedestals.filter(Boolean).length + (p.epSolved ? 1 : 0);
  }
  return total;
}

function syncStandHUDAndLights() {
  saveProgress();
  const prog = progress[currentStandIdx];
  for (let i = 0; i < 5; i++) {
    const lit = Boolean(prog.solvedPedestals[i]);
    standDots[i].classList.toggle("lit", lit);
    world.setPedestalLight(i, lit);
    puzzleBtns[i].classList.toggle("solved", lit);
    puzzleBtns[i].classList.toggle("active", inspectorPuzzleIdx === i);
  }
  standDots[5].classList.toggle("lit", prog.epSolved);
  world.setPedestalLight(5, prog.epSolved);
  puzzleBtns[5].classList.toggle("solved", prog.epSolved);
  puzzleBtns[5].classList.toggle("active", inspectorPuzzleIdx === 5);

  hudCount.textContent = `${getTotalSolved()}/30`;

  standBtns.forEach((b, i) => {
    b.classList.toggle("active", i === currentStandIdx);
    const sp = progress[i];
    b.classList.toggle("solved", sp.solvedPedestals.every(Boolean) && sp.epSolved);
  });

  inspStandName.textContent = currentStand.name.replace(/^Stand\s+/, "");
  if (inspectorPuzzleIdx < 5) {
    const p = currentStand.pedestals[inspectorPuzzleIdx];
    inspPuzzleName.textContent = `${p.id}: ${p.title}`;
  } else {
    inspPuzzleName.textContent = `${currentStand.ep.id}: ${currentStand.ep.name}`;
  }
}

function focusOnPedestal() {
  const pose = world.getPedestalFocusPose();
  if (!pose) return;
  player.walkTarget = null;
  player.aimTarget = null;
  player.focusPose = pose;
  const prog = progress[currentStandIdx];
  const p = currentStand.pedestals[prog.activePedestalIdx];
  statusOverride = `${p.title} (${prog.activePedestalIdx + 1}/5) — Click Oscar on the board to trace`;
}

function getStumpAimAngles() {
  const eye = currentStand.ep.vantageStump.eyePosition;
  const tgt = currentStand.ep.vantageStump.lookTarget;
  const dir = new THREE.Vector3(tgt[0] - eye[0], tgt[1] - eye[1], tgt[2] - eye[2]).normalize();
  return { yaw: Math.atan2(-dir.x, -dir.z), pitch: Math.asin(dir.y) };
}

function goToStumpInstant() {
  pedestalCtrl.cancelTrace();
  if (epTracer.active) epTracer.cancelTrace();
  player.focusPose = null;
  const eye = currentStand.ep.vantageStump.eyePosition;
  player.pos.set(eye[0], eye[1], eye[2]);
  const angles = getStumpAimAngles();
  player.yaw = angles.yaw;
  player.pitch = angles.pitch;
  player.walkTarget = null;
  player.aimTarget = null;
  statusOverride = `On Vantage Stump — Click the golden knot on the log to trace (${currentStand.ep.name})`;
}

const pedestalCtrl = createInWorldPedestal({
  camera,
  getBoardMesh: () => world.board,
  onRedraw: (puzzle, path, opts) => {
    world.updatePedestalBoard(puzzle, path, opts);
    canvas.classList.toggle("tracing", Boolean(opts.tracing));
  },
  onStatus: (msg) => { statusOverride = msg; },
  onSolve: (idx, solvedPath) => {
    const prog = progress[currentStandIdx];
    prog.solvedPedestals[idx] = solvedPath;
    const all5 = prog.solvedPedestals.every(Boolean);

    const nextUnsolved = prog.solvedPedestals.findIndex((p) => !p);
    if (nextUnsolved !== -1) {
      statusOverride = `Solved ${currentStand.pedestals[idx].title}! Loading next puzzle...`;
      syncStandHUDAndLights();
      setTimeout(() => {
        prog.activePedestalIdx = nextUnsolved;
        inspectorPuzzleIdx = nextUnsolved;
        pedestalCtrl.setPuzzle(currentStand.pedestals[nextUnsolved], nextUnsolved, null);
        syncStandHUDAndLights();
        statusOverride = `${currentStand.pedestals[nextUnsolved].title} (${nextUnsolved + 1}/5) — Click Oscar to trace`;
      }, 650);
    } else {
      inspectorPuzzleIdx = 5;
      syncStandHUDAndLights();
      statusOverride = `${currentStand.name}: All 5 pedestal puzzles solved! Oscar is trotting to the Vantage Stump.`;
      oscar.nudgeToStump();
      setTimeout(() => {
        if (!progress[currentStandIdx].epSolved) {
          player.focusPose = null;
          const st = currentStand.ep.vantageStump;
          player.walkTarget = new THREE.Vector3(st.eyePosition[0], 0, st.eyePosition[2]);
          player.aimTarget = getStumpAimAngles();
        }
      }, 700);
    }

    if (all5 && prog.epSolved) {
      onStandCompleted();
    }
  }
});

function onStandCompleted() {
  oscar.stopBark?.();
  oscar.barkTimes(3, 0.60);
  if (currentStandIdx < STANDS.length - 1) {
    statusOverride = `${currentStand.name} Complete! Oscar picks up a fresh scent...`;
    setTimeout(() => {
      oscar.stopBark?.();
      switchStand(currentStandIdx + 1);
      journey.startSniffWalk(currentStandIdx, oscar, player, world);
      statusOverride = `Following Oscar's scent trail into ${currentStand.name}...`;
    }, 1600);
  } else {
    statusOverride = `All 5 Stands Complete! Watch Oscar run free over the horizon!`;
    setTimeout(() => {
      oscar.stopBark?.();
      journey.startFinale(oscar, player, world);
    }, 1500);
  }
}

const epTracer = createEPTracer({
  hudCanvas,
  camera,
  onStatus: (msg) => { statusOverride = msg; },
  onSolve: () => {
    const prog = progress[currentStandIdx];
    prog.epSolved = true;
    world.startOrb.material.emissiveIntensity = 1.2;
    syncStandHUDAndLights();
    if (prog.solvedPedestals.every(Boolean)) {
      onStandCompleted();
    }
  }
});

// Inspector action buttons
btnInspFocus.addEventListener("click", () => {
  if (epTracer.active) epTracer.cancelTrace();
  const prog = progress[currentStandIdx];
  const idx = inspectorPuzzleIdx < 5 ? inspectorPuzzleIdx : prog.activePedestalIdx;
  prog.activePedestalIdx = idx;
  inspectorPuzzleIdx = idx;
  pedestalCtrl.setPuzzle(currentStand.pedestals[idx], idx, prog.solvedPedestals[idx]);
  syncStandHUDAndLights();
  focusOnPedestal();
});

btnInspSolve.addEventListener("click", () => {
  const prog = progress[currentStandIdx];
  if (inspectorPuzzleIdx < 5) {
    const idx = inspectorPuzzleIdx;
    const puzzle = currentStand.pedestals[idx];
    const sol = solvePedestal(puzzle);
    if (!sol) return;
    prog.solvedPedestals[idx] = sol;
    prog.activePedestalIdx = idx;
    pedestalCtrl.setPuzzle(puzzle, idx, sol);

    const all5 = prog.solvedPedestals.every(Boolean);
    if (all5 && !prog.epSolved) {
      statusOverride = `${currentStand.name}: All 5 pedestal puzzles solved! Oscar is trotting to the Vantage Stump.`;
      oscar.nudgeToStump();
      setTimeout(() => {
        if (!progress[currentStandIdx].epSolved) {
          player.focusPose = null;
          const st = currentStand.ep.vantageStump;
          player.walkTarget = new THREE.Vector3(st.eyePosition[0], 0, st.eyePosition[2]);
          player.aimTarget = getStumpAimAngles();
        }
      }, 700);
    } else if (all5 && prog.epSolved) {
      onStandCompleted();
    } else {
      statusOverride = `Solved ${puzzle.id}: ${puzzle.title}`;
    }
    syncStandHUDAndLights();
  } else {
    prog.epSolved = true;
    world.startOrb.material.emissiveIntensity = 1.2;
    epTracer.setEP(currentStand.ep, world.occluderGroup, true);
    if (prog.solvedPedestals.every(Boolean)) {
      onStandCompleted();
    } else {
      statusOverride = `Solved ${currentStand.ep.id}: ${currentStand.ep.name}`;
    }
    syncStandHUDAndLights();
  }
});

btnInspStump.addEventListener("click", () => {
  inspectorPuzzleIdx = 5;
  goToStumpInstant();
  syncStandHUDAndLights();
});

btnInspReset.addEventListener("click", () => {
  pedestalCtrl.cancelTrace();
  if (epTracer.active) epTracer.cancelTrace();
  progress[currentStandIdx] = {
    solvedPedestals: [null, null, null, null, null],
    epSolved: false,
    activePedestalIdx: 0
  };
  inspectorPuzzleIdx = 0;
  statusOverride = `${currentStand.name} reset.`;
  world.startOrb.material.emissiveIntensity = 0.45;
  epTracer.setEP(currentStand.ep, world.occluderGroup, false);
  pedestalCtrl.setPuzzle(currentStand.pedestals[0], 0, null);
  oscar.resetForStand(currentStand, false, false);
  syncStandHUDAndLights();
});

btnInspFinale.addEventListener("click", () => {
  pedestalCtrl.cancelTrace();
  if (epTracer.active) epTracer.cancelTrace();
  const prog = progress[currentStandIdx];
  for (let i = 0; i < 5; i++) {
    if (!prog.solvedPedestals[i]) {
      prog.solvedPedestals[i] = solvePedestal(currentStand.pedestals[i]);
    }
  }
  prog.epSolved = true;
  world.startOrb.material.emissiveIntensity = 1.2;
  epTracer.setEP(currentStand.ep, world.occluderGroup, true);
  const idx = prog.activePedestalIdx;
  pedestalCtrl.setPuzzle(currentStand.pedestals[idx], idx, prog.solvedPedestals[idx]);
  syncStandHUDAndLights();
  statusOverride = `${currentStand.name} Finale! All 6 pedestal indicators glow (${getTotalSolved()}/30 total).`;
  oscar.celebrate();
});

function switchStand(idx) {
  currentStandIdx = idx;
  currentStand = STANDS[idx];
  statusOverride = "";

  const refs = world.loadStand(currentStand);
  const prog = progress[currentStandIdx];
  inspectorPuzzleIdx = prog.activePedestalIdx;
  epTracer.setEP(currentStand.ep, refs.occluderGroup, prog.epSolved);
  pedestalCtrl.setPuzzle(
    currentStand.pedestals[prog.activePedestalIdx],
    prog.activePedestalIdx,
    prog.solvedPedestals[prog.activePedestalIdx]
  );
  oscar.resetForStand(currentStand, prog.solvedPedestals.every(Boolean), prog.epSolved);

  player.focusPose = null;
  player.pos.set(0, getTerrainHeight(0, 13.5) + 1.7, 13.5);
  player.yaw = 0;
  player.pitch = -0.08;
  player.walkTarget = null;
  player.aimTarget = null;

  syncStandHUDAndLights();
}

btnBark.addEventListener("click", () => { birds.startOnce(); oscar.bark(); });
btnAudio.addEventListener("click", () => {
  btnAudio.textContent = birds.toggleMute() ? "Audio: On" : "Audio: Off";
});

let restartArmed = false;
let restartTimer = null;
btnRestart.addEventListener("click", () => {
  if (!restartArmed) {
    restartArmed = true;
    btnRestart.textContent = "Confirm?";
    btnRestart.classList.add("confirm");
    restartTimer = setTimeout(() => {
      restartArmed = false;
      btnRestart.textContent = "Restart";
      btnRestart.classList.remove("confirm");
    }, 3000);
  } else {
    clearTimeout(restartTimer);
    window.location.reload();
  }
});

btnPedestal?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (journey.mode !== "PLAYING_STAND") return;
  pedestalCtrl.cancelTrace();
  if (epTracer.active) epTracer.cancelTrace();
  focusOnPedestal();
});

btnStump?.addEventListener("click", (e) => {
  e.stopPropagation();
  if (journey.mode !== "PLAYING_STAND") return;
  goToStumpInstant();
});

function applyCameraTransform() {
  camera.position.copy(player.pos);
  camera.quaternion.setFromEuler(new THREE.Euler(player.pitch, player.yaw, 0, "YXZ"));
  camera.updateMatrixWorld(true);
}

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const drag = { active: false, moved: false, startX: 0, startY: 0, lastX: 0, lastY: 0, button: 0 };

canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (pedestalCtrl.tracing) { pedestalCtrl.cancelTrace(); return; }
  if (epTracer.active) { epTracer.cancelTrace(); return; }
  if (player.focusPose) { player.focusPose = null; statusOverride = ""; }
});

canvas.addEventListener("mousedown", (e) => {
  birds.startOnce();
  if (pedestalCtrl.tracing) {
    if (e.button === 0) pedestalCtrl.handleBoardClick(e.clientX, e.clientY);
    return;
  }
  if (e.button === 0 && journey.mode === "PLAYING_STAND" && !epTracer.active && world.startOrb && world.startOrb.visible !== false) {
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const orbHits = raycaster.intersectObject(world.startOrb, false);
    const orbProj = world.startOrb.position.clone().project(camera);
    const nearOrb2D = orbProj.z < 1 && Math.hypot(orbProj.x - ndcX, orbProj.y - ndcY) < 0.09;
    if (orbHits.length > 0 || nearOrb2D) {
      player.focusPose = null;
      player.walkTarget = null;
      player.aimTarget = null;
      epTracer.startTrace();
      return;
    }
  }
  if (epTracer.active) {
    if (e.button === 2) epTracer.cancelTrace();
    return;
  }
  if (e.button !== 0 && e.button !== 2) return;
  drag.active = true;
  drag.moved = false;
  drag.button = e.button;
  drag.startX = drag.lastX = e.clientX;
  drag.startY = drag.lastY = e.clientY;
});

window.addEventListener("mousemove", (e) => {
  if (pedestalCtrl.tracing) {
    pedestalCtrl.handlePointerMove(e.clientX, e.clientY);
    return;
  }
  if (epTracer.active) { epTracer.updateMouse(e.clientX, e.clientY); return; }
  if (!drag.active) return;
  const dx = e.clientX - drag.lastX;
  const dy = e.clientY - drag.lastY;
  drag.lastX = e.clientX;
  drag.lastY = e.clientY;

  if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) {
    drag.moved = true;
    player.focusPose = null;
    canvas.classList.add("dragging");
  }
  if (drag.moved) {
    player.yaw -= dx * 0.0042;
    player.pitch = THREE.MathUtils.clamp(player.pitch - dy * 0.0042, -Math.PI / 2 + 0.08, Math.PI / 2 - 0.08);
    player.aimTarget = null;
  }
});

window.addEventListener("mouseup", (e) => {
  if (pedestalCtrl.tracing || epTracer.active || !drag.active) return;
  const wasClick = !drag.moved && drag.button === 0;
  drag.active = false;
  canvas.classList.remove("dragging");
  if (wasClick) handleSceneClick(e.clientX, e.clientY);
});

canvas.addEventListener("wheel", (e) => {
  if (pedestalCtrl.tracing || epTracer.active) return;
  e.preventDefault();
  player.focusPose = null;
  const step = e.deltaY < 0 ? 0.9 : -0.9;
  const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  player.pos.x = THREE.MathUtils.clamp(player.pos.x + fwd.x * step, -12, 12);
  player.pos.z = THREE.MathUtils.clamp(player.pos.z + fwd.z * step, -12, 16);
  player.walkTarget = null;
}, { passive: false });

function handleSceneClick(clientX, clientY) {
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  // 0. Intro Oscar or Clue interaction
  if (journey.mode === "INTRO_OSCAR") {
    if (journey.raycastOscar(raycaster, oscar)) {
      journey.startSniffWalk(currentStandIdx, oscar, player, world);
      statusOverride = `Following Oscar's scent trail into ${currentStand.name}...`;
    }
    return;
  }
  if (journey.mode === "SNIFF_WALK" || journey.mode === "FINALE") return;
  if (journey.mode === "CLUE_FOUND") {
    if (journey.raycastClue(raycaster)) {
      const prog = progress[currentStandIdx];
      journey.revealPedestalFromClue(oscar, world, currentStand, prog, focusOnPedestal);
      statusOverride = `${currentStand.name} pedestal revealed — click Oscar to trace`;
    }
    return;
  }

  // 1. Clicking the 3D wooden pedestal board
  if (raycaster.intersectObject(world.board, false).length > 0) {
    // If already close/focused, allow immediate direct tracing on the start node
    const pose = world.getPedestalFocusPose();
    focusOnPedestal();
    pedestalCtrl.handleBoardClick(clientX, clientY);
    return;
  }

  // 2. Clicking the Environmental Puzzle Start Orb
  const orbHits = raycaster.intersectObject(world.startOrb, false);
  const orbProj = world.startOrb.position.clone().project(camera);
  const orbSx = (orbProj.x * 0.5 + 0.5) * window.innerWidth;
  const orbSy = (-orbProj.y * 0.5 + 0.5) * window.innerHeight;
  const nearOrb2D = orbProj.z < 1 && Math.hypot(orbSx - clientX, orbSy - clientY) < 28;

  if (orbHits.length > 0 || nearOrb2D) {
    player.focusPose = null;
    player.walkTarget = null;
    player.aimTarget = null;
    epTracer.startTrace();
    return;
  }

  // 3. Clicking the Vantage Stump
  if (raycaster.intersectObject(world.stumpGroup, true).length > 0) {
    player.focusPose = null;
    const st = currentStand.ep.vantageStump;
    player.walkTarget = new THREE.Vector3(st.eyePosition[0], 0, st.eyePosition[2]);
    player.aimTarget = getStumpAimAngles();
    walkRing.position.set(st.eyePosition[0], st.height + 0.03, st.eyePosition[2]);
    walkRing.material.opacity = 0.85;
    return;
  }

  // 4. Clicking the Forest Ground
  // Prevent stray clicks near the pedestal or on the Vantage Stump from walking into the forest
  if (player.focusPose || player.onStump) return;
  const nearFocusPose = world.getPedestalFocusPose();
  if (nearFocusPose) {
    const dx = player.pos.x - nearFocusPose.pos.x;
    const dz = player.pos.z - nearFocusPose.pos.z;
    if (Math.hypot(dx, dz) <= 2.5) return;
  }

  const groundHits = raycaster.intersectObject(world.ground, false);
  if (groundHits.length > 0) {
    player.focusPose = null;
    statusOverride = "";
    const pt = groundHits[0].point;
    const tx = THREE.MathUtils.clamp(pt.x, -12, 12);
    const tz = THREE.MathUtils.clamp(pt.z, -12, 16);
    player.walkTarget = new THREE.Vector3(tx, 0, tz);
    player.aimTarget = null;
    walkRing.position.set(tx, getTerrainHeight(tx, tz) + 0.03, tz);
    walkRing.material.opacity = 0.85;
  }
}

const keys = new Set();
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyH" && !e.repeat) {
    toggleInspector();
    return;
  }
  if (e.code === "Escape") {
    if (e.repeat || journey.mode !== "PLAYING_STAND") return;
    if (pedestalCtrl.tracing) { pedestalCtrl.cancelTrace(); return; }
    if (epTracer.active) { epTracer.cancelTrace(); return; }
    if (player.focusPose) { player.focusPose = null; statusOverride = ""; return; }
    focusOnPedestal();
    return;
  }
  keys.add(e.code);
  if (e.code === "KeyE" && !e.repeat && journey.mode === "PLAYING_STAND" && !epTracer.active && !pedestalCtrl.tracing) {
    goToStumpInstant();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  epTracer.resize();
});

switchStand(currentStandIdx);
journey.startIntro(oscar, player, world);
birds.startOnce();
window.addEventListener("pointerdown", () => birds.startOnce(), { once: true });
window.addEventListener("keydown", () => birds.startOnce(), { once: true });
statusOverride = "Click Oscar to follow his scent trail into the forest";

const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const move = new THREE.Vector3();

function lerpAngle(current, target, t) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const jEvt = journey.update(dt, player, oscar);
  if (jEvt && jEvt.arrivedAtClue) {
    statusOverride = `Oscar found a ${jEvt.clueName}! Click it to reveal the pedestal.`;
  }
  const journeyLocked = journey.mode !== "PLAYING_STAND";
  if (!journeyLocked && !pedestalCtrl.tracing && !epTracer.active) {
    move.set(0, 0, 0);
    forward.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    if (keys.has("KeyW") || keys.has("ArrowUp")) move.add(forward);
    if (keys.has("KeyS") || keys.has("ArrowDown")) move.sub(forward);
    if (keys.has("KeyD") || keys.has("ArrowRight")) move.add(right);
    if (keys.has("KeyA") || keys.has("ArrowLeft")) move.sub(right);

    if (move.lengthSq() > 0) {
      player.focusPose = null;
      player.walkTarget = null;
      move.normalize().multiplyScalar(player.speed * dt);
      player.pos.x = THREE.MathUtils.clamp(player.pos.x + move.x, -12, 12);
      player.pos.z = THREE.MathUtils.clamp(player.pos.z + move.z, -12, 16);
    } else if (player.focusPose) {
      const t = Math.min(1, dt * 6.5);
      player.pos.lerp(player.focusPose.pos, t);
      player.yaw = lerpAngle(player.yaw, player.focusPose.yaw, t);
      player.pitch = THREE.MathUtils.lerp(player.pitch, player.focusPose.pitch, t);
    } else if (player.walkTarget) {
      const dx = player.walkTarget.x - player.pos.x;
      const dz = player.walkTarget.z - player.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.06) {
        player.pos.x = player.walkTarget.x;
        player.pos.z = player.walkTarget.z;
        player.walkTarget = null;
      } else {
        const step = Math.min(dist, player.speed * dt);
        player.pos.x += (dx / dist) * step;
        player.pos.z += (dz / dist) * step;
      }
    }

    if (player.aimTarget) {
      const t = Math.min(1, dt * 6);
      player.yaw = lerpAngle(player.yaw, player.aimTarget.yaw, t);
      player.pitch = THREE.MathUtils.lerp(player.pitch, player.aimTarget.pitch, t);
      if (Math.abs(player.pitch - player.aimTarget.pitch) < 0.003) player.aimTarget = null;
    }
  } else if (pedestalCtrl.tracing && player.focusPose) {
    const t = Math.min(1, dt * 6.5);
    player.pos.lerp(player.focusPose.pos, t);
    player.yaw = lerpAngle(player.yaw, player.focusPose.yaw, t);
    player.pitch = THREE.MathUtils.lerp(player.pitch, player.focusPose.pitch, t);
  }

  if (walkRing.material.opacity > 0) {
    walkRing.material.opacity = Math.max(0, walkRing.material.opacity - dt * 1.4);
  }

  if (!journeyLocked && !player.focusPose) {
    const st = currentStand.ep.vantageStump;
    const distToStump = Math.hypot(player.pos.x - st.position[0], player.pos.z - st.position[2]);
    player.onStump = distToStump <= st.radius + 0.2;
    const groundY = getTerrainHeight(player.pos.x, player.pos.z);
    const targetY = player.onStump ? st.eyePosition[1] : groundY + 1.7;
    player.pos.y = THREE.MathUtils.lerp(player.pos.y, targetY, Math.min(1, dt * 10));
  } else {
    player.onStump = false;
  }

  if (journey.mode === "PLAYING_STAND") oscar.group.visible = !player.focusPose;
  oscar.update(dt, player.pos);
  world.update(dt);

  if (statusOverride) {
    hudCaption.textContent = statusOverride;
    hudCaption.classList.add("highlight");
  } else if (player.onStump) {
    hudCaption.textContent = `On Vantage Stump — Click the golden knot on the log to trace (${currentStand.ep.name})`;
    hudCaption.classList.add("highlight");
  } else {
    hudCaption.textContent = `${currentStand.name} (${currentStand.ruleSummary}) · ${defaultCaption}`;
    hudCaption.classList.remove("highlight");
  }

  applyCameraTransform();
  renderer.render(scene, camera);
  epTracer.updateAndRender(dt);
}

animate();