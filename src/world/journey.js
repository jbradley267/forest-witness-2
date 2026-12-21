import * as THREE from "three";
import { getTerrainHeight } from "./terrain.js";

export const STAND_CLUES = [
  { file: "./textures/flower.png", name: "forest flower", pos: [-4.6, 0, 10.2], start: [-0.8, 15.8], lookOffset: [0.45, 0.08], size: 0.48, tint: 0xf2eee4 },
  { file: "./textures/animal_fur.png", name: "tuft of animal fur", pos: [4.8, 0, 8.6], start: [1.2, 15.6], lookOffset: [-0.48, 0.05], size: 0.152 },
  { file: "./textures/mushroom_patch.png", name: "hidden mushroom patch", pos: [-3.8, 0, 6.8], start: [-2.2, 14.8], lookOffset: [0.42, 0.06], size: 0.16 },
  { file: "./textures/leaf_litter.png", name: "disturbed leaf litter", pos: [3.6, 0, 11.4], start: [-0.5, 16.0], lookOffset: [-0.40, 0.07], size: 0.168 },
  { file: "./textures/moss_patch.png", name: "glowing moss patch", pos: [-2.4, 0, 7.6], start: [2.4, 15.2], lookOffset: [0.38, 0.05], size: 0.16 }
];

export function createJourney(scene, birds = null) {
  const loader = new THREE.TextureLoader();
  const clueGroup = new THREE.Group();
  clueGroup.visible = false;

  const spriteMat = new THREE.SpriteMaterial({ color: 0xa8a092, transparent: true, alphaTest: 0.12 });
  const clueSprite = new THREE.Sprite(spriteMat);
  clueSprite.center.set(0.5, 0.0);
  clueGroup.add(clueSprite);
  scene.add(clueGroup);

  const sniffAudio = new Audio("./audio/sniff.mp3");
  sniffAudio.loop = true;
  sniffAudio.volume = 1.0;
  let sniffCtx = null;
  let sniffGain = null;

  function ensureSniffBoost() {
    if (sniffCtx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      sniffCtx = new AC();
      const src = sniffCtx.createMediaElementSource(sniffAudio);
      sniffGain = sniffCtx.createGain();
      sniffGain.gain.value = 2.5;
      src.connect(sniffGain);
      sniffGain.connect(sniffCtx.destination);
    } catch {}
  }

  function startSniff() {
    birds?.setDampened?.(true);
    try {
      ensureSniffBoost();
      if (sniffCtx && sniffCtx.state === "suspended") sniffCtx.resume();
      sniffAudio.currentTime = 0;
      sniffAudio.play().catch(() => {});
    } catch {}
  }

  function stopSniff() {
    birds?.setDampened?.(false);
    try {
      sniffAudio.pause();
      sniffAudio.currentTime = 0;
    } catch {}
  }

  const state = {
    mode: "INTRO_OSCAR", // INTRO_OSCAR | SNIFF_WALK | CLUE_FOUND | PLAYING_STAND | FINALE
    standIdx: 0,
    walkT: 0,
    walkDuration: 4.4,
    startPos: new THREE.Vector3(0, 0, 15.8),
    endPos: new THREE.Vector3(0, 0, 11.4),
    cluePos: new THREE.Vector3(0, 0, 9.4),
    lookTarget: new THREE.Vector3(0, 0, 9.4),
    barkTimers: []
  };

  function clearBarks(oscar) {
    for (const id of state.barkTimers) clearTimeout(id);
    state.barkTimers = [];
    oscar?.stopBark?.();
  }

  function setPedestalVisible(world, visible) {
    if (world.pedestalGroup) world.pedestalGroup.visible = visible;
  }

  function loadClueVisual(idx) {
    const info = STAND_CLUES[idx % STAND_CLUES.length];
    const tex = loader.load(info.file, (t) => {
      if (t.image && t.image.width && t.image.height) {
        const aspect = t.image.width / t.image.height;
        clueSprite.scale.set(info.size * aspect, info.size, 1);
      }
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    spriteMat.map = tex;
    spriteMat.color.setHex(info.tint ?? 0xa8a092);
    spriteMat.needsUpdate = true;
    clueSprite.scale.set(info.size, info.size, 1);

    const cx = info.pos[0];
    const cz = info.pos[2];
    const cy = getTerrainHeight(cx, cz);
    state.cluePos.set(cx, cy, cz);
    state.lookTarget.set(cx + info.lookOffset[0], cy + 0.08 + info.lookOffset[1], cz);
    clueGroup.position.set(cx, cy, cz);
    clueGroup.visible = true;
    return info;
  }

  function startIntro(oscar, player, world) {
    stopSniff();
    clearBarks(oscar);
    state.mode = "INTRO_OSCAR";
    clueGroup.visible = false;
    setPedestalVisible(world, false);

    const ox = 0;
    const oz = 10.8;
    oscar.group.visible = true;
    oscar.setIntroPose?.(true);
    oscar.group.position.set(ox, getTerrainHeight(ox, oz), oz);

    player.focusPose = null;
    player.walkTarget = null;
    player.aimTarget = null;
    player.pos.set(0, getTerrainHeight(0, 13.8) + 1.35, 13.8);
    player.yaw = 0;
    player.pitch = -0.10;
  }

  function startSniffWalk(standIdx, oscar, player, world) {
    clearBarks(oscar);
    state.mode = "SNIFF_WALK";
    state.standIdx = standIdx;
    state.walkT = 0;
    setPedestalVisible(world, false);
    oscar.setIntroPose?.(false);
    oscar.group.visible = false;

    const info = loadClueVisual(standIdx);
    state.startPos.set(info.start[0], 0, info.start[1]);
    state.endPos.set(info.pos[0] + info.lookOffset[0] * 0.5, 0, info.pos[2] + 2.15);

    player.focusPose = null;
    player.walkTarget = null;
    player.aimTarget = null;
    startSniff();
    return info;
  }

  function revealPedestalFromClue(oscar, world, currentStand, prog, focusOnPedestal) {
    stopSniff();
    clearBarks(oscar);
    state.mode = "PLAYING_STAND";
    clueGroup.visible = false;
    setPedestalVisible(world, true);
    oscar.resetForStand(currentStand, prog.solvedPedestals.every(Boolean), prog.epSolved);
    focusOnPedestal();
  }

  function startFinale(oscar, player, world) {
    stopSniff();
    clearBarks(oscar);
    state.mode = "FINALE";
    clueGroup.visible = false;
    setPedestalVisible(world, true);

    player.focusPose = null;
    player.walkTarget = null;
    player.aimTarget = null;
    player.pos.set(0, getTerrainHeight(0, 14.5) + 1.9, 14.5);
    player.yaw = 0;
    player.pitch = -0.05;

    oscar.setIntroPose?.(false);
    oscar.group.visible = true;
    oscar.group.position.set(0, getTerrainHeight(0, 10.6), 10.6);
    oscar.celebrate(world.occluderGroup);
  }

  function skipToPlaying(world) {
    stopSniff();
    state.mode = "PLAYING_STAND";
    clueGroup.visible = false;
    setPedestalVisible(world, true);
  }

  function update(dt, player, oscar) {
    if (state.mode === "INTRO_OSCAR") {
      oscar.group.visible = true;
      return null;
    }

    if (state.mode === "SNIFF_WALK") {
      oscar.group.visible = false;
      state.walkT = Math.min(state.walkDuration, state.walkT + dt);
      const u = state.walkT / state.walkDuration;
      const ease = u * u * (3 - 2 * u);

      const sway = Math.sin(u * Math.PI * 2.2) * 0.85 * (1 - u);
      const x = THREE.MathUtils.lerp(state.startPos.x, state.endPos.x, ease) + sway;
      const z = THREE.MathUtils.lerp(state.startPos.z, state.endPos.z, ease);
      const groundY = getTerrainHeight(x, z);
      const sniffBob = Math.abs(Math.sin(state.walkT * 7.5)) * 0.065;

      player.pos.set(x, groundY + 0.72 + sniffBob, z);

      const dx = state.lookTarget.x - x;
      const dz = state.lookTarget.z - z;
      const dy = state.lookTarget.y - player.pos.y;
      const horiz = Math.hypot(dx, dz) || 1;
      player.yaw = Math.atan2(-dx, -dz);
      player.pitch = Math.atan2(dy, horiz);

      if (u >= 1) {
        stopSniff();
        state.mode = "CLUE_FOUND";
        clearBarks(oscar);
        oscar.barkTimes(3, 0.60);
        const info = STAND_CLUES[state.standIdx % STAND_CLUES.length];
        return { arrivedAtClue: true, clueName: info.name };
      }
      return null;
    }

    if (state.mode === "CLUE_FOUND") {
      oscar.group.visible = false;
      return null;
    }

    return null;
  }

  function raycastClue(raycaster) {
    if (state.mode !== "CLUE_FOUND" || !clueGroup.visible) return false;
    return raycaster.intersectObject(clueSprite, false).length > 0;
  }

  function raycastOscar(raycaster, oscar) {
    if (state.mode !== "INTRO_OSCAR" || !oscar.group.visible) return false;
    return raycaster.intersectObjects(oscar.group.children, true).length > 0;
  }

  return {
    get mode() { return state.mode; },
    startIntro,
    startSniffWalk,
    revealPedestalFromClue,
    startFinale,
    skipToPlaying,
    update,
    raycastClue,
    raycastOscar
  };
}
