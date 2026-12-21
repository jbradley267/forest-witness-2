import * as THREE from "three";
import { drawPuzzleBoard } from "../puzzles/pedestalUI.js";
import { buildTerrainMesh, getTerrainHeight } from "./terrain.js";
import { buildCreek } from "./creek.js";
import { createForestMaterials } from "./pbrMaterials.js";
import { createForestFoliage } from "./foliage.js";

function makeGroundedSprite(tex, height, x, y, z, flipX = 1, tint = 0xffffff) {
  const mat = new THREE.SpriteMaterial({
    color: tint,
    map: tex,
    transparent: true,
    alphaTest: 0.15
  });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0.0);
  sprite.position.set(x, y, z);
  sprite.scale.set(height * 1.25 * flipX, height, 1);

  const sync = () => {
    if (tex && tex.image && tex.image.width && tex.image.height) {
      const aspect = tex.image.width / tex.image.height;
      sprite.scale.set(height * aspect * flipX, height, 1);
      return true;
    }
    return false;
  };
  if (!sync()) {
    const timer = setInterval(() => { if (sync()) clearInterval(timer); }, 100);
  }
  return sprite;
}

export function buildClearingScene(scene, assets = {}) {
  const hemi = new THREE.HemisphereLight(0xe6f4ef, 0x384f2f, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4d8, 1.55);
  sun.position.set(14, 22, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 52;
  const d = 19;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  const pbr = createForestMaterials();
  const pedestalWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd8b89a,
    map: assets.pedestalWoodMap || null,
    roughness: 0.68
  });
  const pedestalTrimMat = new THREE.MeshStandardMaterial({
    color: 0x8a6446,
    map: assets.pedestalWoodMap || null,
    roughness: 0.76
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a648,
    roughness: 0.32,
    metalness: 0.7
  });
  const invisibleColliderMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });

  // Persistent terrain & background foliage
  const ground = buildTerrainMesh();
  ground.material = pbr.ground;
  ground.material.vertexColors = false;
  scene.add(ground);

  const foliage = createForestFoliage(scene, pbr);

  // Live 3D CanvasTexture for the sage-green pedestal board
  const boardCanvas = document.createElement("canvas");
  boardCanvas.width = 512;
  boardCanvas.height = 512;
  const boardCtx = boardCanvas.getContext("2d");
  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  const sageBoardMat = new THREE.MeshStandardMaterial({ map: boardTex, emissiveMap: boardTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.48, roughness: 0.46, metalness: 0.06 });

  function updatePedestalBoard(puzzle, path = [], opts = {}) {
    if (!puzzle) return;
    drawPuzzleBoard(boardCtx, 512, 512, puzzle, path || [], {
      tracing: Boolean(opts.tracing),
      solved: Boolean(opts.solved),
      errorFlash: opts.errorFlash || 0,
      pad: 72
    });
    boardTex.needsUpdate = true;
  }

  // Swappable per-stand container
  let standGroup = new THREE.Group();
  scene.add(standGroup);

  let currentCreek = null;
  let currentRefs = {
    stumpGroup: null,
    startOrb: null,
    board: null,
    pedestalLights: [],
    occluderGroup: null
  };

  function addContactShadow(parent, x, y, z, radius) {
    const sh = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(x, y + 0.02, z);
    parent.add(sh);
  }

  function setPedestalLight(index, lit) {
    const lamp = currentRefs.pedestalLights[index];
    if (!lamp) return;
    if (lit) {
      lamp.material.color.setHex(0xffe082);
      lamp.material.emissive.setHex(0xffb300);
      lamp.material.emissiveIntensity = 1.35;
    } else {
      lamp.material.color.setHex(0x10100e);
      lamp.material.emissive.setHex(0x000000);
      lamp.material.emissiveIntensity = 0.0;
    }
  }

  function loadStand(stand) {
    scene.remove(standGroup);
    standGroup = new THREE.Group();
    scene.add(standGroup);

    // Apply stand lighting & fog mood
    scene.background = new THREE.Color(stand.mood.sky);
    scene.fog = new THREE.FogExp2(stand.mood.fog, stand.mood.fogDensity);
    sun.color.setHex(stand.mood.sun);
    sun.intensity = stand.mood.sunIntensity;

    // 1. Creek
    currentCreek = buildCreek(standGroup, assets, stand.ep.creekBend);

    // 2. Vantage Stump
    const st = stand.ep.vantageStump;
    const stGroundY = getTerrainHeight(st.position[0], st.position[2]);
    const stumpGroup = new THREE.Group();
    stumpGroup.position.set(st.position[0], stGroundY, st.position[2]);

    const stumpCollider = new THREE.Mesh(
      new THREE.CylinderGeometry(st.radius, st.radius * 1.15, st.height, 14),
      invisibleColliderMat
    );
    stumpCollider.position.y = st.height / 2;
    stumpGroup.add(stumpCollider);

    if (assets.stumpMap) {
      const stumpSprite = makeGroundedSprite(assets.stumpMap, st.height * 1.25, 0, -0.14, 0, 1);
      stumpSprite.material.color.setHex(0xa8a092);
      stumpGroup.add(stumpSprite);
    }
    addContactShadow(standGroup, st.position[0], stGroundY, st.position[2], st.radius * 1.32);
    standGroup.add(stumpGroup);

    // 3. Fallen Log + Boulder Supports + Start Orb
    const log = stand.ep.fallenLog;
    const pStart = new THREE.Vector3(...log.start);
    const pEnd = new THREE.Vector3(...log.end);
    const logVec = new THREE.Vector3().subVectors(pEnd, pStart);
    const logLen = logVec.length();
    const logMid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);

    const logPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(logLen * 1.04, log.radius * 3.1),
      new THREE.MeshStandardMaterial({
        map: assets.logMap || null,
        transparent: true,
        alphaTest: 0.15,
        side: THREE.DoubleSide,
        roughness: 0.9
      })
    );
    logPlane.position.copy(logMid);
    logPlane.rotation.order = "YXZ";
    logPlane.rotation.y = Math.atan2(-logVec.z, logVec.x);
    logPlane.rotation.z = Math.atan2(logVec.y, Math.hypot(logVec.x, logVec.z));
    standGroup.add(logPlane);

    const boulderMaps = assets.boulderMaps || [];
    // Ground contact shadow under the grounded left end of the log
    const leftGroundY = getTerrainHeight(pStart.x, pStart.z);
    addContactShadow(standGroup, pStart.x, leftGroundY, pStart.z, 0.42);

    // Single right-hand support boulder propping up the elevated end of the log
    const propPt = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.80);
    const propGy = getTerrainHeight(propPt.x, propPt.z);
    if (boulderMaps.length > 0) {
      const bTex = boulderMaps[2] || boulderMaps[0];
      const supportHeight = Math.max(0.85, (propPt.y - propGy) + 0.06);
      standGroup.add(makeGroundedSprite(bTex, supportHeight, propPt.x, propGy - 0.06, propPt.z - 0.08, -1, 0xa8aca2));
      addContactShadow(standGroup, propPt.x, propGy, propPt.z - 0.08, supportHeight * 0.55);
    }

    const startOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xf4d58d,
        emissive: 0x8f6b24,
        emissiveIntensity: 0.45,
        roughness: 0.4
      })
    );
    startOrb.name = "ep_start_orb";
    startOrb.position.copy(pStart).addScaledVector(logVec.clone().normalize(), 0.18);
    standGroup.add(startOrb);

    // 4. 6-Socket Wooden Pedestal Cabinet (ForestWitness 1 proportions)
    const pedPos = stand.pedestalPosition;
    const pedGroundY = getTerrainHeight(pedPos[0], pedPos[2]);
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(pedPos[0], pedGroundY, pedPos[2]);
    pedestalGroup.rotation.y = stand.pedestalRotationY;

    // Wide sturdy base plinth
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.28, 0.62), pedestalTrimMat);
    basePlinth.position.y = 0.14;
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    pedestalGroup.add(basePlinth);

    // Main wooden cabinet body
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.84, 1.84, 0.42), pedestalWoodMat);
    cabinet.position.y = 1.20;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    pedestalGroup.add(cabinet);

    // Left & right raised vertical trim pilasters framing the center panel
    [-0.84, 0.84].forEach((px) => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.84, 0.48), pedestalTrimMat);
      pilaster.position.set(px, 1.20, 0);
      pilaster.castShadow = true;
      pedestalGroup.add(pilaster);
    });

    // Overhanging top cap / cornice
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.14, 0.56), pedestalTrimMat);
    topCap.position.y = 2.19;
    topCap.castShadow = true;
    pedestalGroup.add(topCap);

    // Brass frame & large square sage-green puzzle board filling the center panel
    const brassFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.36, 0.05), brassMat);
    brassFrame.position.set(0, 1.04, 0.205);
    pedestalGroup.add(brassFrame);

    const board = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.22, 0.06), sageBoardMat);
    board.name = "pedestal_board";
    board.position.set(0, 1.04, 0.215);
    pedestalGroup.add(board);

    // 6 circular brass-rimmed progress sockets aligned across the board width
    const pedestalLights = [];
    const socketSpacing = 0.236;
    const startX = -(5 * socketSpacing) / 2;
    const ringGeo = new THREE.TorusGeometry(0.078, 0.014, 10, 22);
    const discGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.02, 20);

    for (let i = 0; i < 6; i++) {
      const sx = startX + i * socketSpacing;
      const ring = new THREE.Mesh(ringGeo, brassMat);
      ring.position.set(sx, 1.90, 0.226);
      pedestalGroup.add(ring);

      const lamp = new THREE.Mesh(
        discGeo,
        new THREE.MeshStandardMaterial({ color: 0x10100e, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.35 })
      );
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(sx, 1.90, 0.22);
      pedestalGroup.add(lamp);
      pedestalLights.push(lamp);
    }
    standGroup.add(pedestalGroup);

    // 5. Occluders
    const occluderGroup = new THREE.Group();
    let boulderIdx = 0;
    for (const occ of stand.ep.occluders) {
      if (occ.type === "cylinder") {
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(occ.radius * 0.85, occ.radius * 1.12, occ.height, 14),
          pbr.bark
        );
        trunk.position.set(...occ.pos);
        trunk.castShadow = true;
        occluderGroup.add(trunk);
        foliage.addCanopyAt(occ.pos[0], occ.pos[2], 1.05, standGroup);
      } else if (occ.type === "sphere") {
        const collider = new THREE.Mesh(new THREE.SphereGeometry(occ.radius, 12, 12), invisibleColliderMat);
        collider.position.set(...occ.pos);
        occluderGroup.add(collider);

        const gy = getTerrainHeight(occ.pos[0], occ.pos[2]);
        if (boulderMaps.length > 0) {
          const bTex = boulderMaps[(boulderIdx + stand.index + 2) % boulderMaps.length];
          standGroup.add(makeGroundedSprite(bTex, occ.radius * 1.9, occ.pos[0], gy - 0.05, occ.pos[2], boulderIdx % 2 === 0 ? 1 : -1, 0xb8b4aa));
          addContactShadow(standGroup, occ.pos[0], gy, occ.pos[2], occ.radius * 0.95);
        }
        boulderIdx++;
      }
    }
    standGroup.add(occluderGroup);

    currentRefs = { stumpGroup, startOrb, board, pedestalGroup, pedestalLights, occluderGroup };
    return currentRefs;
  }

  let elapsed = 0;
  return {
    ground,
    loadStand,
    getPedestalFocusPose() {
      const pg = currentRefs.pedestalGroup;
      if (!pg) return null;
      const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), pg.rotation.y);
      const midY = pg.position.y + 1.13; // Exact vertical center of pedestal (base 0 -> cap 2.05)
      const target = new THREE.Vector3(pg.position.x, midY, pg.position.z);
      const pos = target.clone().addScaledVector(fwd, 3.35); // ~2/3 apparent size
      const dir = target.clone().sub(pos).normalize();
      return {
        pos,
        yaw: Math.atan2(-dir.x, -dir.z),
        pitch: Math.asin(dir.y)
      };
    },
    setPedestalLight,
    updatePedestalBoard,
    get stumpGroup() { return currentRefs.stumpGroup; },
    get startOrb() { return currentRefs.startOrb; },
    get board() { return currentRefs.board; },
    get pedestalGroup() { return currentRefs.pedestalGroup; },
    get occluderGroup() { return currentRefs.occluderGroup; },
    update(dt) {
      elapsed += dt;
      currentCreek?.update(dt);
      foliage.update(elapsed);
    }
  };
}