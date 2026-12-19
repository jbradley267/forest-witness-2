import * as THREE from "three";
import {
  edgeKey,
  mirrorNode,
  getBlockedSet,
  validatePedestalPath
} from "./pedestalLogic.js";

const oscarImg = new Image();
oscarImg.src = "./textures/oscar_face.png";

export function drawPuzzleBoard(ctx, W, H, puzzle, path = [], opts = {}) {
  const { tracing = false, solved = false, errorFlash = 0, pad = Math.round(W * 0.14) } = opts;
  const cols = puzzle.cols;
  const rows = puzzle.rows;
  const cellW = (W - pad * 2) / (cols - 1);
  const cellH = (H - pad * 2) / (rows - 1);
  const blocked = getBlockedSet(puzzle);

  const gridToPx = (gx, gy) => ({
    x: pad + gx * cellW,
    y: H - pad - gy * cellH
  });

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#9ec4a3";
  ctx.fillRect(0, 0, W, H);

  // Inner sage border
  ctx.strokeStyle = "#4d6b52";
  ctx.lineWidth = Math.max(2, W * 0.009);
  ctx.strokeRect(W * 0.035, H * 0.035, W * 0.93, H * 0.93);

    const palette = {
    amber: { fill: "#e8a838", stroke: "#6b4408" },
    moss:  { fill: "#224229", stroke: "#102414" },
    slate: { fill: "#4a78a8", stroke: "#1c334d" }
  };

  // Color-separation squares
  for (const sq of puzzle.squares || []) {
    const bl = gridToPx(sq.x, sq.y);
    const cx = bl.x + cellW * 0.5;
    const cy = bl.y - cellH * 0.5;
    const sz = Math.min(cellW, cellH) * 0.42;
    const col = palette[sq.color] || palette.amber;
    ctx.fillStyle = col.fill;
    ctx.strokeStyle = col.stroke;
    ctx.lineWidth = Math.max(2, W * 0.008);
    ctx.beginPath();
    ctx.roundRect(cx - sz / 2, cy - sz / 2, sz, sz, sz * 0.22);
    ctx.fill();
    ctx.stroke();
  }

  // Paired 8-point Stars (Suns)
  for (const st of puzzle.stars || []) {
    const bl = gridToPx(st.x, st.y);
    const cx = bl.x + cellW * 0.5;
    const cy = bl.y - cellH * 0.5;
    const rOut = Math.min(cellW, cellH) * 0.26;
    const rIn = rOut * 0.52;
    const col = palette[st.color] || palette.amber;
    ctx.fillStyle = col.fill;
    ctx.strokeStyle = col.stroke;
    ctx.lineWidth = Math.max(2, W * 0.007);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const ang = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Grid tracks (segment by segment for broken edges)
  const trackW = Math.max(8, W * 0.036);
  ctx.strokeStyle = "#1b241d";
  ctx.lineWidth = trackW;
  ctx.lineCap = "round";

  const drawSegment = (ax, ay, bx, by) => {
    const p1 = gridToPx(ax, ay);
    const p2 = gridToPx(bx, by);
    if (blocked.has(edgeKey(ax, ay, bx, by))) {
      const mx1 = p1.x + (p2.x - p1.x) * 0.3;
      const my1 = p1.y + (p2.y - p1.y) * 0.3;
      const mx2 = p1.x + (p2.x - p1.x) * 0.7;
      const my2 = p1.y + (p2.y - p1.y) * 0.7;
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(mx1, my1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx2, my2); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    }
  };

  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      if (x + 1 < cols) drawSegment(x, y, x + 1, y);
      if (y + 1 < rows) drawSegment(x, y, x, y + 1);
    }
  }

  // Exit notch(es)
  const drawExit = ([ex, ey]) => {
    const p = gridToPx(ex, ey);
    const dx = ex === cols - 1 ? 1 : ex === 0 ? -1 : 0;
    const dy = ey === rows - 1 ? -1 : ey === 0 ? 1 : -1;
    const stub = W * 0.055;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + dx * stub, p.y + dy * stub);
    ctx.stroke();
  };
  drawExit(puzzle.end);
  if (puzzle.symmetry) {
    drawExit(mirrorNode(puzzle, puzzle.end));
  }

  // Start orb(s) — subtle base under Oscar; visible once tracing leaves the start node
  const startR = Math.max(9, W * 0.034);
  const startP = gridToPx(puzzle.start[0], puzzle.start[1]);
  const oscarReady = oscarImg.complete && oscarImg.naturalWidth > 0;
  if (!oscarReady || (path && path.length > 1)) {
    ctx.beginPath();
    ctx.arc(startP.x, startP.y, startR, 0, Math.PI * 2);
    ctx.fillStyle = tracing || solved ? "#ffd15c" : "#2e3d31";
    ctx.fill();
  }

  if (puzzle.symmetry) {
    const ms = mirrorNode(puzzle, puzzle.start);
    const msp = gridToPx(ms[0], ms[1]);
    ctx.beginPath();
    ctx.arc(msp.x, msp.y, startR * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = tracing || solved ? "#7ae7ff" : "#2b5260";
    ctx.fill();
  }

  // Required golden dots
  const dotR = Math.max(5, W * 0.023);
  for (const [rx, ry] of puzzle.requiredNodes || []) {
    const p = gridToPx(rx, ry);
    ctx.beginPath();
    ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
    ctx.fillStyle = "#ffca42";
    ctx.fill();
  }

  // Active or solved path
  if (path && path.length > 0) {
    const strokeLine = (pts, color, glow) => {
      ctx.save();
      ctx.beginPath();
      const p0 = gridToPx(pts[0][0], pts[0][1]);
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < pts.length; i++) {
        const pi = gridToPx(pts[i][0], pts[i][1]);
        ctx.lineTo(pi.x, pi.y);
      }
      ctx.lineWidth = Math.max(6, W * 0.025);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = glow;
      ctx.stroke();
      ctx.restore();
    };

    strokeLine(
      path,
      errorFlash > 0 ? "#ff5c4d" : "#ffe27a",
      errorFlash > 0 ? "#ff3b2f" : "#ffbe3b"
    );

    if (puzzle.symmetry) {
      const mPath = path.map((n) => mirrorNode(puzzle, n));
      strokeLine(
        mPath,
        errorFlash > 0 ? "#ff5c4d" : "#7ae7ff",
        errorFlash > 0 ? "#ff3b2f" : "#3ec8f0"
      );
    }
  }

  // Oscar sprite on trace head (ForestWitness 1 style: full cutout silhouette + soft shadow)
  if (oscarImg.complete && oscarImg.naturalWidth > 0) {
    const headNode = path && path.length > 0 ? path[path.length - 1] : puzzle.start;
    const hp = gridToPx(headNode[0], headNode[1]);
    const h = Math.max(28, W * 0.145);
    const aspect = oscarImg.naturalWidth / oscarImg.naturalHeight;
    const w = h * aspect;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.34)";
    ctx.shadowBlur = Math.max(4, W * 0.02);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(1, W * 0.006);
    ctx.drawImage(oscarImg, hp.x - w / 2, hp.y - h / 2, w, h);
    ctx.restore();
  }
}

/**
 * In-world 3D pedestal board controller: traces directly on the 3D board mesh without any modal.
 */
export function createInWorldPedestal({ camera, getBoardMesh, onRedraw, onSolve, onStatus }) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const boardPlane = new THREE.Plane();
  const planeHit = new THREE.Vector3();
  const boardNormal = new THREE.Vector3();
  const boardPos = new THREE.Vector3();
  const boardQuat = new THREE.Quaternion();

  const BOARD_SIZE = 1.22;
  const PAD_FRAC = 0.14;

  const state = {
    puzzle: null,
    puzzleIndex: 0,
    solved: false,
    tracing: false,
    path: [],
    errorFlash: 0
  };

  function redraw() {
    if (!state.puzzle) return;
    onRedraw?.(state.puzzle, state.path, {
      tracing: state.tracing,
      solved: state.solved,
      errorFlash: state.errorFlash
    });
  }

  oscarImg.onload = () => redraw();

  function setPuzzle(puzzle, index, solvedPath = null) {
    state.puzzle = puzzle;
    state.puzzleIndex = index;
    state.solved = Boolean(solvedPath);
    state.tracing = false;
    state.errorFlash = 0;
    state.path = solvedPath ? solvedPath.map((p) => [p[0], p[1]]) : [];
    redraw();
  }

  function cancelTrace() {
    if (!state.tracing) return;
    state.tracing = false;
    state.path = [];
    state.errorFlash = 0;
    redraw();
    onStatus?.("");
  }

  function clientToBoardUV(clientX, clientY, useInfinitePlane = false) {
    const mesh = getBoardMesh();
    if (!mesh) return null;

    pointer.x = (clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    if (!useInfinitePlane) {
      const hits = raycaster.intersectObject(mesh, false);
      if (hits.length === 0) return null;
      const local = mesh.worldToLocal(hits[0].point.clone());
      return {
        u: local.x / BOARD_SIZE + 0.5,
        v: local.y / BOARD_SIZE + 0.5
      };
    }

    mesh.getWorldPosition(boardPos);
    mesh.getWorldQuaternion(boardQuat);
    boardNormal.set(0, 0, 1).applyQuaternion(boardQuat).normalize();
    boardPlane.setFromNormalAndCoplanarPoint(boardNormal, boardPos);

    if (!raycaster.ray.intersectPlane(boardPlane, planeHit)) return null;
    const local = mesh.worldToLocal(planeHit.clone());
    return {
      u: local.x / BOARD_SIZE + 0.5,
      v: local.y / BOARD_SIZE + 0.5
    };
  }

  function uvToNearestNode(u, v) {
    if (!state.puzzle) return null;
    const cols = state.puzzle.cols;
    const rows = state.puzzle.rows;
    const span = 1 - PAD_FRAC * 2;
    let best = null;
    let bestD = Infinity;

    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const nu = PAD_FRAC + (x / (cols - 1)) * span;
        const nv = PAD_FRAC + (y / (rows - 1)) * span;
        const d = Math.hypot(u - nu, v - nv);
        if (d < bestD) {
          bestD = d;
          best = [x, y];
        }
      }
    }
    return bestD < 0.13 ? best : null;
  }

  function handleBoardClick(clientX, clientY) {
    if (!state.puzzle || state.solved) return false;
    const uv = clientToBoardUV(clientX, clientY, state.tracing);
    if (!uv) return false;
    const node = uvToNearestNode(uv.u, uv.v);
    if (!node) return false;

    if (!state.tracing) {
      if (node[0] === state.puzzle.start[0] && node[1] === state.puzzle.start[1]) {
        state.tracing = true;
        state.path = [node];
        state.errorFlash = 0;
        redraw();
        onStatus?.(`Tracing ${state.puzzle.title} — click the exit to submit · Right-click or ESC to reset`);
        return true;
      }
      return false;
    }

    const last = state.path[state.path.length - 1];
    if (last[0] === state.puzzle.end[0] && last[1] === state.puzzle.end[1]) {
      if (validatePedestalPath(state.puzzle, state.path)) {
        state.solved = true;
        state.tracing = false;
        redraw();
        onSolve?.(state.puzzleIndex, state.path.map((p) => [p[0], p[1]]));
      } else {
        state.errorFlash = 1;
        onStatus?.("Rule not satisfied — try another path!");
        redraw();
        setTimeout(() => {
          state.errorFlash = 0;
          state.tracing = false;
          state.path = [];
          redraw();
        }, 480);
      }
      return true;
    }

    return true;
  }

  function handlePointerMove(clientX, clientY) {
    if (!state.tracing || state.solved || !state.puzzle) return;
    const uv = clientToBoardUV(clientX, clientY, true);
    if (!uv) return;
    const node = uvToNearestNode(uv.u, uv.v);
    if (!node) return;

    const last = state.path[state.path.length - 1];
    if (node[0] === last[0] && node[1] === last[1]) return;

    if (state.path.length >= 2) {
      const prev = state.path[state.path.length - 2];
      if (node[0] === prev[0] && node[1] === prev[1]) {
        state.path.pop();
        redraw();
        return;
      }
    }

    const dist = Math.abs(node[0] - last[0]) + Math.abs(node[1] - last[1]);
    if (dist !== 1) return;

    const blocked = getBlockedSet(state.puzzle);
    if (blocked.has(edgeKey(last[0], last[1], node[0], node[1]))) return;
    if (state.path.some(([px, py]) => px === node[0] && py === node[1])) return;

    if (state.puzzle.symmetry) {
      const mLast = mirrorNode(state.puzzle, last);
      const mNode = mirrorNode(state.puzzle, node);
      if (mNode[0] === node[0] && mNode[1] === node[1]) return;
      if (blocked.has(edgeKey(mLast[0], mLast[1], mNode[0], mNode[1]))) return;
      if (state.path.some(([px, py]) => px === mNode[0] && py === mNode[1])) return;
      const mVisited = state.path.map((p) => mirrorNode(state.puzzle, p));
      if (mVisited.some(([mx, my]) => mx === node[0] && my === node[1])) return;
    }

    state.path.push(node);
    redraw();
  }

  return {
    get tracing() { return state.tracing; },
    get solved() { return state.solved; },
    setPuzzle,
    cancelTrace,
    handleBoardClick,
    handlePointerMove
  };
}