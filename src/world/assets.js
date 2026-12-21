import * as THREE from "three";

export function loadForestAssets(renderer) {
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  function loadTex(url, repeatX = 1, repeatY = 1, isColor = true) {
    const tex = loader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAniso;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function loadSingleTex(url, isColor = true) {
    const tex = loader.load(url);
    tex.anisotropy = maxAniso;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  return {
    barkMap: loadTex("./textures/bark.jpg", 2, 3, true),
    boughMap: loadTex("./textures/bough.jpg", 3, 2, true),
    groundMap: loadTex("./textures/ground.jpg", 18, 18, true),
    pebblesMap: loadTex("./textures/pebbles.jpg", 8, 2, true),
    rockMap: loadTex("./textures/rock.jpg", 2, 2, true),
    waterNormalMap: loadTex("./textures/water_normal.jpg", 8, 2, false),
    fernMap: loadSingleTex("./textures/fern.png", true),
    pedestalWoodMap: loadTex("./textures/pedestal_wood.jpg", 1, 1, true),
    oscarStandingMap: loadSingleTex("./textures/oscar_standing.png", true),
    stumpMap: loadSingleTex("./textures/stump.png", true),
    logMap: loadSingleTex("./textures/log.png", true),
    boulderMaps: [
      loadSingleTex("./textures/boulder1.png", true),
      loadSingleTex("./textures/boulder2.png", true),
      loadSingleTex("./textures/boulder3.png", true)
    ],
    rockMaps: [
      loadSingleTex("./textures/rock1.png", true),
      loadSingleTex("./textures/rock2.png", true),
      loadSingleTex("./textures/rock3.png", true)
    ]
  };
}

export function createAmbientBirds() {
  const audio = new Audio("./audio/birds.mp3");
  audio.loop = true;
  audio.volume = 0.28;
  let started = false;
  let muted = false;

  return {
    startOnce() {
      if (started || muted) return;
      started = true;
      audio.play().catch(() => { started = false; });
    },
    toggleMute() {
      muted = !muted;
      audio.muted = muted;
      if (!muted && !started) {
        started = true;
        audio.play().catch(() => { started = false; });
      }
      return !muted;
    },
    setDampened(flag) {
      audio.volume = 0.28;
    },
    get enabled() { return !muted; }
  };
}