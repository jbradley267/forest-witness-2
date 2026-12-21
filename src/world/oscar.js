import * as THREE from "three";
import { getTerrainHeight } from "./terrain.js";

let activeBarks = [];
let barkSeqToken = 0;
let barkSeqTimer = null;
function stopBark() {
  barkSeqToken++;
  if (barkSeqTimer) { clearTimeout(barkSeqTimer); barkSeqTimer = null; }
  for (const a of activeBarks) { try { a.pause(); a.currentTime = 0; } catch {} }
  activeBarks = [];
}
function playSoftBark(volume = 0.65, onDone = null) {
  try {
    const bark = new Audio("./audio/bark.wav");
    bark.volume = volume;
    activeBarks.push(bark);
    bark.onended = () => {
      activeBarks = activeBarks.filter((x) => x !== bark);
      if (onDone) onDone();
    };
    bark.play().catch(() => {});
  } catch {
    // Ignore if audio is blocked
  }
}
function barkTimes(count = 3, volume = 0.60, gapMs = 100) {
  stopBark();
  const token = barkSeqToken;
  const next = (remaining) => {
    if (remaining <= 0 || token !== barkSeqToken) return;
    playSoftBark(volume, () => {
      if (remaining > 1 && token === barkSeqToken) {
        barkSeqTimer = setTimeout(() => next(remaining - 1), gapMs);
      }
    });
  };
  next(count);
}

export function createOscar(scene, assets = {}) {
  const group = new THREE.Group();

  const oscarTex = assets.oscarStandingMap || new THREE.TextureLoader().load("./textures/oscar_standing.png");
  oscarTex.colorSpace = THREE.SRGBColorSpace;

  const spriteMat = new THREE.SpriteMaterial({
    map: oscarTex,
    color: 0xb8b0a4,
    transparent: true,
    alphaTest: 0.15,
    opacity: 1.0
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.center.set(0.5, 0.0);

  const baseHeight = 0.82;
  sprite.scale.set(baseHeight, baseHeight, 1);

  const syncAspect = () => {
    if (oscarTex.image && oscarTex.image.width && oscarTex.image.height) {
      const aspect = oscarTex.image.width / oscarTex.image.height;
      sprite.scale.set(baseHeight * aspect, baseHeight, 1);
      return true;
    }
    return false;
  };
  if (!syncAspect()) {
    const t = setInterval(() => { if (syncAspect()) clearInterval(t); }, 100);
  }
  group.add(sprite);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);
  scene.add(group);

  let stumpPos = new THREE.Vector3(0, 0, 10);
  let stumpHeight = 0.72;
  let asidePos = new THREE.Vector3(1.45, 0, 9.65);

  const state = {
    mode: "idle_pedestal",
    time: 0,
    barkedOnStump: false,
    celebrateTime: 0,
    celebrateBarks: 0,
    runStartX: 0,
    runStartZ: 0
  };

  const oscarWalkTex = new THREE.TextureLoader().load("./textures/oscar_walking.png");
  oscarWalkTex.colorSpace = THREE.SRGBColorSpace;
  let finaleObstacles = [];
  const finaleSniff = new Audio("./audio/sniff.mp3");
  finaleSniff.loop = true;
  finaleSniff.volume = 1.0;
  let finaleSniffCtx = null;
  let finaleSniffGain = null;

  function startFinaleSniff() {
    try {
      if (!finaleSniffCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          finaleSniffCtx = new AC();
          const src = finaleSniffCtx.createMediaElementSource(finaleSniff);
          finaleSniffGain = finaleSniffCtx.createGain();
          finaleSniffGain.gain.value = 1.8;
          src.connect(finaleSniffGain);
          finaleSniffGain.connect(finaleSniffCtx.destination);
        }
      }
      if (finaleSniffCtx && finaleSniffCtx.state === "suspended") finaleSniffCtx.resume();
      if (finaleSniffGain) finaleSniffGain.gain.value = 1.8;
      else finaleSniff.volume = 0.85;
      finaleSniff.currentTime = 0;
      finaleSniff.play().catch(() => {});
    } catch {}
  }

  function stopFinaleSniff() {
    try {
      finaleSniff.pause();
      finaleSniff.currentTime = 0;
    } catch {}
  }

  function applySpriteScale(tex, height) {
    if (tex && tex.image && tex.image.width && tex.image.height) {
      sprite.scale.set(height * (tex.image.width / tex.image.height), height, 1);
    } else {
      sprite.scale.set(height, height, 1);
    }
  }

  function restoreVisuals() {
    stopFinaleSniff();
    group.visible = true;
    group.scale.setScalar(1.0);
    spriteMat.map = oscarTex;
    applySpriteScale(oscarTex, baseHeight);
    spriteMat.rotation = 0;
    spriteMat.needsUpdate = true;
    spriteMat.opacity = 1.0;
    shadowMat.opacity = 0.28;
    shadow.scale.setScalar(1.0);
  }

  function resetForStand(stand, allPedestalsSolved = false, epSolved = false) {
    const pedPos = stand.pedestalPosition;
    stumpPos = new THREE.Vector3(...stand.ep.vantageStump.position);
    stumpHeight = stand.ep.vantageStump.height;
    asidePos = new THREE.Vector3(stumpPos.x + 1.45, 0, stumpPos.z - 0.35);

    const startX = pedPos[0] + 0.95;
    const startZ = pedPos[2] + 0.65;
    group.position.set(startX, getTerrainHeight(startX, startZ), startZ);
    sprite.position.y = 0;
    state.barkedOnStump = false;
    state.celebrateTime = 0;
    state.fadeStart = 0;
    state.celebrateBarks = 0;
    restoreVisuals();

    if (epSolved && allPedestalsSolved) {
      state.mode = "idle_pedestal";
    } else if (allPedestalsSolved) {
      state.mode = "trotting_to_stump";
    } else {
      state.mode = "idle_pedestal";
    }
  }

  function setIntroPose(active) {
    if (active) {
      state.mode = "intro";
      group.scale.setScalar(0.5);
      sprite.position.y = 0;
    } else {
      group.scale.setScalar(1.0);
      if (state.mode === "intro") state.mode = "idle_pedestal";
    }
  }

  function nudgeToStump() {
    if (state.mode === "intro") {
      group.position.y = getTerrainHeight(group.position.x, group.position.z);
      sprite.position.y = 0;
    } else if (state.mode === "idle_pedestal") {
      state.mode = "trotting_to_stump";
    }
  }

  function celebrate(occluderGroup = null) {
    restoreVisuals();
    if (state.mode === "gone") {
      group.position.set(asidePos.x, getTerrainHeight(asidePos.x, asidePos.z), asidePos.z);
    }
    spriteMat.map = oscarWalkTex;
    applySpriteScale(oscarWalkTex, 0.62);
    spriteMat.needsUpdate = true;
    shadowMat.opacity = 0.14;

    finaleObstacles = [{ x: stumpPos.x, z: stumpPos.z, r: 1.15 }];
    if (occluderGroup) {
      const wp = new THREE.Vector3();
      for (const child of occluderGroup.children) {
        child.getWorldPosition(wp);
        if (child.geometry && !child.geometry.boundingSphere) child.geometry.computeBoundingSphere();
        const r = child.geometry?.boundingSphere?.radius || 0.9;
        finaleObstacles.push({ x: wp.x, z: wp.z, r: r + 0.55 });
      }
    }

    state.mode = "celebrate";
    state.celebrateTime = 0;
    state.celebrateBarks = 0;
    state.runStartX = group.position.x;
    state.runStartZ = group.position.z;
    startFinaleSniff();
  }

  function update(dt, playerPos) {
    state.time += dt;

    if (state.mode === "idle_pedestal") {
      group.position.y = getTerrainHeight(group.position.x, group.position.z);
      sprite.position.y = Math.abs(Math.sin(state.time * 2.2)) * 0.02;
    } else if (state.mode === "trotting_to_stump") {
      const dx = stumpPos.x - group.position.x;
      const dz = stumpPos.z - group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.12) {
        group.position.set(stumpPos.x, stumpHeight + 0.02, stumpPos.z);
        sprite.position.y = 0;
        state.mode = "on_stump";
        if (!state.barkedOnStump) {
          state.barkedOnStump = true;
          playSoftBark();
        }
      } else {
        const step = Math.min(dist, 2.8 * dt);
        group.position.x += (dx / dist) * step;
        group.position.z += (dz / dist) * step;
        group.position.y = getTerrainHeight(group.position.x, group.position.z);
        sprite.position.y = Math.abs(Math.sin(state.time * 14)) * 0.12;
      }
    } else if (state.mode === "on_stump") {
      group.position.y = stumpHeight + 0.02;
      sprite.position.y = Math.abs(Math.sin(state.time * 3.0)) * 0.025;
      if (Math.hypot(playerPos.x - stumpPos.x, playerPos.z - stumpPos.z) < 2.2) {
        state.mode = "stepping_aside";
      }
    } else if (state.mode === "stepping_aside") {
      const dx = asidePos.x - group.position.x;
      const dz = asidePos.z - group.position.z;
      const dist = Math.hypot(dx, dz);
      const targetGroundY = getTerrainHeight(group.position.x, group.position.z);
      if (dist > 0.08) {
        const step = Math.min(dist, 3.2 * dt);
        group.position.x += (dx / dist) * step;
        group.position.z += (dz / dist) * step;
        group.position.y = THREE.MathUtils.lerp(group.position.y, targetGroundY, Math.min(1, dt * 8));
        sprite.position.y = Math.abs(Math.sin(state.time * 14)) * 0.1;
      } else {
        group.position.y = targetGroundY;
        sprite.position.y = Math.abs(Math.sin(state.time * 2.2)) * 0.02;
      }
    } else if (state.mode === "celebrate") {
      state.celebrateTime += dt;
      const t = state.celebrateTime;

      // Desired direction: leisurely stroll forward-right into the woods
      let vx = 0.48;
      let vz = -0.88;

      // Smoothly steer around trees, boulders, and the vantage stump
      for (const obs of finaleObstacles) {
        const dx = group.position.x - obs.x;
        const dz = group.position.z - obs.z;
        const dist = Math.hypot(dx, dz);
        const avoidDist = obs.r + 1.1;
        if (dist < avoidDist && dist > 0.001) {
          const push = Math.pow((avoidDist - dist) / avoidDist, 2) * 3.8;
          vx += (dx / dist) * push;
          vz += (dz / dist) * push;
        }
      }

      const len = Math.hypot(vx, vz) || 1;
      const speed = 1.65;
      const nx = group.position.x + (vx / len) * speed * dt;
      const nz = group.position.z + (vz / len) * speed * dt;
      const groundY = getTerrainHeight(nx, nz);

      const stepBob = Math.abs(Math.sin(t * 5.6)) * 0.032;
      group.position.set(nx, groundY, nz);
      sprite.position.y = -0.06 + stepBob;
      spriteMat.rotation = Math.sin(t * 5.6) * 0.04;
      shadow.scale.setScalar(0.92 - stepBob * 0.6);

      // Fade out smoothly before reaching the outer background conifer ring
      const camDist = playerPos ? group.position.distanceTo(playerPos) : Math.hypot(nx - state.runStartX, nz - state.runStartZ) + 4.0;
      const atten = Math.max(0, Math.min(1, 1.0 - (camDist - 3.5) / 34.0));
      const vol = atten * atten;
      if (finaleSniffGain) finaleSniffGain.gain.value = 1.8 * vol;
      else finaleSniff.volume = 0.85 * vol;

      const distFromCenter = Math.hypot(nx, nz);
      if (nz < -26 || t > 26.0) {
        if (!state.fadeStart) state.fadeStart = t;
        const fade = Math.max(0, 1.0 - (t - state.fadeStart) / 3.0);
        spriteMat.opacity = fade;
        shadowMat.opacity = 0.14 * fade;
        if (fade <= 0.01) {
          group.visible = false;
          state.mode = "gone";
          state.fadeStart = 0;
          stopFinaleSniff();
        }
      }
    }
  }

  return { group, resetForStand, setIntroPose, nudgeToStump, celebrate, bark: playSoftBark, barkTimes, stopBark, update };
}