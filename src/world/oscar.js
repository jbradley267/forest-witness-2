import * as THREE from "three";
import { getTerrainHeight } from "./terrain.js";

function playSoftBark(volume = 0.65) {
  try {
    const bark = new Audio("./audio/bark.wav");
    bark.volume = volume;
    bark.play().catch(() => {});
  } catch {
    // Ignore if audio is blocked
  }
}

export function createOscar(scene, assets = {}) {
  const group = new THREE.Group();

  const oscarTex = assets.oscarStandingMap || new THREE.TextureLoader().load("./textures/oscar_standing.png");
  oscarTex.colorSpace = THREE.SRGBColorSpace;

  const spriteMat = new THREE.SpriteMaterial({
    map: oscarTex,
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

  function restoreVisuals() {
    group.visible = true;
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

  function nudgeToStump() {
    if (state.mode === "idle_pedestal") {
      state.mode = "trotting_to_stump";
    }
  }

  function celebrate() {
    restoreVisuals();
    // If Oscar already vanished in an earlier preview, bring him back near the stump to launch
    if (state.mode === "gone") {
      group.position.set(asidePos.x, getTerrainHeight(asidePos.x, asidePos.z), asidePos.z);
    }
    state.mode = "celebrate";
    state.celebrateTime = 0;
    state.celebrateBarks = 1;
    state.runStartX = group.position.x;
    state.runStartZ = group.position.z;
    playSoftBark(0.68);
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

      // Two follow-up barks as he bounds deeper into the woods
      if (t >= 1.15 && state.celebrateBarks < 2) {
        state.celebrateBarks = 2;
        playSoftBark(0.50);
      } else if (t >= 3.1 && state.celebrateBarks < 3) {
        state.celebrateBarks = 3;
        playSoftBark(0.24);
      }

      if (t < 0.75) {
        // Excited in-place hops before taking off
        const hop = Math.abs(Math.sin(t * 9.0)) * 0.34;
        group.position.y = getTerrainHeight(group.position.x, group.position.z);
        sprite.position.y = hop;
        shadow.scale.setScalar(Math.max(0.55, 1.0 - hop * 0.7));
      } else {
        // Bound north (-Z) through the forest and over the distant ridge
        const runT = t - 0.75;
        const speed = 7.6;
        const nx = state.runStartX + Math.sin(runT * 1.15) * 2.8 + runT * 0.45;
        const nz = state.runStartZ - runT * speed;
        const groundY = getTerrainHeight(nx, nz);

        const leap = Math.abs(Math.sin(runT * 5.2)) * 0.72;
        group.position.set(nx, groundY, nz);
        sprite.position.y = leap;
        shadow.scale.setScalar(Math.max(0.42, 1.0 - leap * 0.65));

        // Fade out cleanly as he crests the horizon (6.2s -> 8.2s)
        if (t > 6.2) {
          const fade = Math.max(0, 1.0 - (t - 6.2) / 2.0);
          spriteMat.opacity = fade;
          shadowMat.opacity = 0.28 * fade;
          if (fade <= 0.01) {
            group.visible = false;
            state.mode = "gone";
          }
        }
      }
    }
  }

  return { group, resetForStand, nudgeToStump, celebrate, bark: playSoftBark, update };
}