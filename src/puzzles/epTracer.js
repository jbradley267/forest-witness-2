import * as THREE from "three";

export function createEPTracer({ hudCanvas, camera, onStatus, onSolve }) {
  const ctx = hudCanvas.getContext("2d");
  const raycaster = new THREE.Raycaster();

  let epConfig = null;
  let occluderGroup = null;

  const state = {
    active: false,
    solved: false,
    progress: 0, // 0..1 along screen-space polyline
    screenPts: [],
    errorFlash: 0
  };

  function resize() {
    hudCanvas.width = window.innerWidth;
    hudCanvas.height = window.innerHeight;
  }
  resize();

  function setEP(newEP, newOccluders, alreadySolved = false) {
    epConfig = newEP;
    occluderGroup = newOccluders;
    state.active = false;
    state.solved = alreadySolved;
    state.progress = alreadySolved ? 1 : 0;
    state.screenPts = [];
    state.errorFlash = 0;
  }

  function projectToScreen(pt) {
    const v = new THREE.Vector3(...pt).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * hudCanvas.width,
      y: (-v.y * 0.5 + 0.5) * hudCanvas.height,
      z: v.z
    };
  }

  function isPointOccluded(pt) {
    if (!occluderGroup) return false;
    const tgt = new THREE.Vector3(...pt);
    const dir = tgt.clone().sub(camera.position);
    const dist = dir.length();
    raycaster.set(camera.position, dir.normalize());
    raycaster.far = dist - 0.1;
    return raycaster.intersectObjects(occluderGroup.children, false).length > 0;
  }

  function checkAlignmentValid() {
    if (!epConfig) return { ok: false, reason: "No EP loaded." };
    const pLogEnd = new THREE.Vector3(...epConfig.fallenLog.end).project(camera);
    const pCreek0 = new THREE.Vector3(...epConfig.creekBend[0]).project(camera);
    const ndcGap = Math.hypot(pLogEnd.x - pCreek0.x, pLogEnd.y - pCreek0.y);
    if (ndcGap > 0.14) {
      return { ok: false, reason: "Step onto the Vantage Stump to align the fallen log with the creek." };
    }
    const allPts = [epConfig.fallenLog.start, epConfig.fallenLog.end, ...epConfig.creekBend];
    for (const pt of allPts) {
      if (isPointOccluded(pt)) {
        return { ok: false, reason: "Sightline is blocked from here." };
      }
    }
    return { ok: true };
  }

  function startTrace() {
    if (!epConfig || state.solved) return;
    const check = checkAlignmentValid();
    if (!check.ok) {
      state.errorFlash = 0.65;
      onStatus?.(check.reason);
      return;
    }
    const worldPts = [epConfig.fallenLog.start, epConfig.fallenLog.end, ...epConfig.creekBend];
    state.screenPts = worldPts.map(projectToScreen);
    state.active = true;
    state.progress = 0.02;
    onStatus?.("Tracing golden alignment — follow the log across into the creek bend...");
  }

  function cancelTrace() {
    state.active = false;
    state.progress = 0;
    onStatus?.("");
  }

  function updateMouse(mx, my) {
    if (!state.active || state.screenPts.length < 2) return;
    // Compute cumulative segment lengths
    const segLens = [];
    let totalLen = 0;
    for (let i = 0; i < state.screenPts.length - 1; i++) {
      const a = state.screenPts[i];
      const b = state.screenPts[i + 1];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      segLens.push(l);
      totalLen += l;
    }
    if (totalLen < 1) return;

    let bestDist = Infinity;
    let bestFrac = state.progress;
    let acc = 0;
    for (let i = 0; i < state.screenPts.length - 1; i++) {
      const a = state.screenPts[i];
      const b = state.screenPts[i + 1];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const lenSq = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((mx - a.x) * vx + (my - a.y) * vy) / lenSq));
      const px = a.x + vx * t;
      const py = a.y + vy * t;
      const d = Math.hypot(mx - px, my - py);
      if (d < bestDist) {
        bestDist = d;
        bestFrac = (acc + segLens[i] * t) / totalLen;
      }
      acc += segLens[i];
    }

    if (bestDist < 55 && bestFrac <= state.progress + 0.22) {
      state.progress = Math.max(0.02, Math.min(1, bestFrac));
      if (state.progress >= 0.96) {
        state.active = false;
        state.solved = true;
        state.progress = 1;
        onStatus?.("Environmental alignment solved! The 6th pedestal indicator glows.");
        onSolve?.();
      }
    }
  }

  function updateAndRender(dt) {
    ctx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
    if (state.errorFlash > 0) state.errorFlash = Math.max(0, state.errorFlash - dt);
    if (!state.active || state.screenPts.length < 2) return;

    const segLens = [];
    let totalLen = 0;
    for (let i = 0; i < state.screenPts.length - 1; i++) {
      const a = state.screenPts[i];
      const b = state.screenPts[i + 1];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      segLens.push(l);
      totalLen += l;
    }

    const drawLen = totalLen * state.progress;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(state.screenPts[0].x, state.screenPts[0].y);
    let rem = drawLen;
    let tipX = state.screenPts[0].x;
    let tipY = state.screenPts[0].y;

    for (let i = 0; i < segLens.length; i++) {
      const a = state.screenPts[i];
      const b = state.screenPts[i + 1];
      if (rem >= segLens[i]) {
        ctx.lineTo(b.x, b.y);
        tipX = b.x; tipY = b.y;
        rem -= segLens[i];
      } else {
        const t = segLens[i] > 0 ? rem / segLens[i] : 0;
        tipX = a.x + (b.x - a.x) * t;
        tipY = a.y + (b.y - a.y) * t;
        ctx.lineTo(tipX, tipY);
        break;
      }
    }

    ctx.strokeStyle = "#ffe27a";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowBlur = 16;
    ctx.shadowColor = "#ffbe3b";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tipX, tipY, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#fff6cc";
    ctx.fill();
    ctx.restore();
  }

  return {
    get active() { return state.active; },
    get solved() { return state.solved; },
    setEP,
    resize,
    startTrace,
    cancelTrace,
    updateMouse,
    updateAndRender
  };
}