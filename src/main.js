import './style.css';
import * as THREE from 'three';
import { loadGameAssets } from './assets.js';
import { ForestWorld } from './forestWorld.js';
import { ChoppableTree, TREE_SPECIES, pickNextSpecies } from './choppableTree.js';
import { FirstPersonAxe } from './axeRig.js';
import { ImpactVfx } from './impactVfx.js';
import { ChopAudioEngine } from './audioEngine.js';

const urlParams = new URLSearchParams(window.location.search);
const PROMO_MODE = urlParams.get('promo') === '1';
const promoEvents = [];
let promoElapsed = 0;

function recordPromoEvent(type, payload = {}) {
  if (!PROMO_MODE) return;
  promoEvents.push({ t: +promoElapsed.toFixed(4), type, ...payload });
}

const canvas = document.getElementById('game-canvas');
const loadingVeil = document.getElementById('loading-veil');
const swipeHint = document.getElementById('swipe-hint');
const impactVignette = document.getElementById('impact-vignette');
const soundBtn = document.getElementById('sound-btn');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const IS_MOBILE =
  !PROMO_MODE &&
  (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches));
const MAX_DPR = IS_MOBILE ? 1.5 : 2;
const MAX_QUEUED_TREES = IS_MOBILE ? 2 : 3;
const MAX_FALLEN_TREES = IS_MOBILE ? 1 : 2;

// Renderer setup (mobile caps DPR at 1.5 to prevent Retina GPU overheating & thermal throttling)
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_MOBILE,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  58,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.05,
  200
);
scene.add(camera);

const audio = new ChopAudioEngine();

// Sound mute toggle button (sole HUD control; zero scores/counters)
soundBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
soundBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.unlock();
  const muted = audio.toggleMute();
  iconSoundOn.style.display = muted ? 'none' : '';
  iconSoundOff.style.display = muted ? '' : 'none';
});

// Camera shake & physical feedback state
const camShake = {
  // Fast spring kick for chop recoil & ground drop
  posX: 0,
  velX: 0,
  posY: 0,
  velY: 0,
  rollZ: 0,
  velRollZ: 0,
  pitchX: 0,
  velPitchX: 0,
  // High-frequency trauma tremor
  trauma: 0,
  traumaFreq: 42,
  // Subtle momentary FOV punch
  fovPunch: 0,
  fovVel: 0,
  // Vignette flash timer
  vignetteAlpha: 0,
};

function addChopCameraImpulse(blowDir, radius, severed) {
  const weight = THREE.MathUtils.clamp(radius / 0.32, 0.72, 1.85);
  const sev = severed ? 1.55 : 1.0;

  camShake.velX += blowDir * 0.58 * weight * sev;
  camShake.velY -= 0.24 * weight * sev;
  camShake.velRollZ -= blowDir * 0.42 * weight * sev;
  camShake.velPitchX -= 0.22 * weight * sev;
  camShake.trauma = Math.min(1.0, camShake.trauma + (severed ? 0.62 : 0.34) * Math.sqrt(weight));
  camShake.traumaFreq = severed ? 36 : 50;
  camShake.fovVel += (severed ? 28 : 16) * Math.sqrt(weight);
  camShake.vignetteAlpha = Math.min(0.85, (severed ? 0.62 : 0.3) * Math.sqrt(weight));
}

function addGroundCrashCameraImpulse(mass) {
  const power = THREE.MathUtils.clamp(mass, 0.65, 2.35);
  camShake.velY -= 1.45 * Math.sqrt(power);
  camShake.velPitchX -= 0.46 * Math.sqrt(power);
  camShake.velRollZ += (Math.random() > 0.5 ? 1 : -1) * 0.34 * Math.sqrt(power);
  camShake.trauma = Math.min(1.0, camShake.trauma + 0.78 * Math.sqrt(power));
  camShake.traumaFreq = 24; // deep seismic earth rumble!
  camShake.fovVel += 22 * Math.sqrt(power);
  camShake.vignetteAlpha = Math.min(0.9, 0.58 * Math.sqrt(power));
}

// Game progression state (endless, zen, zero score!)
let world = null;
let axe = null;
let vfx = null;
let assets = null;

const treeQueue = []; // upcoming + active standing trees
const fallenTrees = []; // recently felled trees kept behind player
let activeTree = null;
let spawnedCount = 0;
let lastSpeciesId = null;
let nextSpawnZ = -3.4;

// Player position & natural first-person head orientation state
const playerPos = new THREE.Vector3(0, 1.56, 0);
let currentYaw = 0;
let currentPitch = -0.09;
let targetYaw = 0;
let targetPitch = -0.09;
let gamePhase = 'chopping'; // 'chopping' | 'watching_fall' | 'walking'
let fallWatchTimer = 0;
let treeHasCrashed = false;
const walkStartPos = new THREE.Vector3();
const walkEndPos = new THREE.Vector3();
let walkSideArc = 0;
let walkProgress = 0;
let walkDuration = 1.15;
let lastFootstepBucket = -1;

camera.rotation.order = 'YXZ';

function computeAimAngles(fromPos, toX, toY, toZ) {
  const dx = toX - fromPos.x;
  const dy = toY - fromPos.y;
  const dz = toZ - fromPos.z;
  const horiz = Math.max(0.001, Math.hypot(dx, dz));
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, horiz),
  };
}

function dampAngle(cur, target, lambda, dt) {
  const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
  return cur + diff * (1 - Math.exp(-lambda * dt));
}

// Input & hint state
let totalSwingsEver = 0;
let bufferedChop = null; // { side, hitY }
let lastAltSide = 'right';
let isPortrait = window.innerHeight > window.innerWidth * 1.05;
let baseFov = isPortrait ? 65 : 55;

// Raycaster & reusable objects to map ANY touch/mouse vertical screen coordinate to exact trunk height!
const aimRaycaster = new THREE.Raycaster();
const aimNdc = new THREE.Vector2();
const aimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const aimHitPt = new THREE.Vector3();

function screenYToTrunkHitY(clientY) {
  if (!activeTree) return 1.04;
  const rect = canvas.getBoundingClientRect();
  const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  aimNdc.set(0, THREE.MathUtils.clamp(ndcY, -0.96, 0.96));
  aimRaycaster.setFromCamera(aimNdc, camera);

  // Intersect vertical plane passing through the front-center of the active trunk
  const planeZ = activeTree.group.position.z + activeTree.radius * 0.35;
  aimPlane.constant = -planeZ;
  if (aimRaycaster.ray.intersectPlane(aimPlane, aimHitPt)) {
    const maxY = Math.min(activeTree.height * 0.44, 2.08);
    return THREE.MathUtils.clamp(aimHitPt.y, 0.34, maxY);
  }
  return 1.04;
}

function updateCameraProjection() {
  const w = window.innerWidth;
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  isPortrait = aspect < 0.92;
  baseFov = isPortrait ? THREE.MathUtils.lerp(68, 60, THREE.MathUtils.clamp((aspect - 0.44) / 0.48, 0, 1)) : 55;
  camera.aspect = aspect;
  camera.fov = baseFov + camShake.fovPunch;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));

  // Re-adjust standing distance softly if orientation changed while standing
  if (activeTree && gamePhase === 'chopping') {
    const dist = activeTree.getStandDistance(aspect);
    playerPos.z = activeTree.group.position.z + dist;
    playerPos.x = activeTree.group.position.x;
  }
}

window.addEventListener('resize', updateCameraProjection);

function spawnNextTreeInQueue() {
  let species;
  if (PROMO_MODE) {
    // Curated showcase lineup for 9:16 promo: Pine -> Oak -> Birch -> Ancient Redwood -> Maple
    const promoSeq = [1, 3, 0, 5, 2];
    species = TREE_SPECIES[promoSeq[spawnedCount % promoSeq.length]];
  } else {
    species = pickNextSpecies(spawnedCount, lastSpeciesId);
  }
  lastSpeciesId = species.id;
  const xOff = spawnedCount === 0 ? 0 : PROMO_MODE ? (spawnedCount % 2 === 0 ? -0.35 : 0.35) : (Math.random() - 0.5) * 0.95;
  const pos = new THREE.Vector3(xOff, 0, nextSpawnZ);
  const tree = new ChoppableTree(species, pos, assets);
  // Make showcase pacing super crisp in promo mode
  if (PROMO_MODE) {
    const fixedChops = { young_pine: 3, woodland_oak: 6, sapling_birch: 2, ancient_redwood: 9, autumn_maple: 5 };
    if (fixedChops[species.id]) tree.totalChops = fixedChops[species.id];
  }
  scene.add(tree.group);
  treeQueue.push(tree);
  spawnedCount += 1;

  // Natural spacing down the sunlit clearing path
  const spacing = 8.4 + species.maxR * 4.5 + (PROMO_MODE ? 0.6 : Math.random() * 2.2);
  nextSpawnZ -= spacing;
}

function advanceToNextTree() {
  const prevFallX = activeTree ? activeTree.fallDirXZ.x : 1;
  if (activeTree) {
    // Drop shadow casting on the felled tree immediately as we walk past it
    activeTree.disableShadows();
    fallenTrees.push(activeTree);
    // Keep strictly at most MAX_FALLEN_TREES behind camera & dispose GPU buffers immediately!
    while (fallenTrees.length > MAX_FALLEN_TREES) {
      const old = fallenTrees.shift();
      scene.remove(old.group);
      old.dispose();
    }
  }

  while (treeQueue.length < MAX_QUEUED_TREES) {
    spawnNextTreeInQueue();
  }

  activeTree = treeQueue.shift();
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const standDist = activeTree.getStandDistance(aspect);

  walkStartPos.copy(playerPos);
  walkEndPos.set(activeTree.group.position.x, 1.56, activeTree.group.position.z + standDist);

  // Gently step slightly to the open side past the felled stump along the trail
  walkSideArc = (prevFallX >= 0 ? -1 : 1) * 0.42;

  walkProgress = 0;
  const dist = walkStartPos.distanceTo(walkEndPos);
  walkDuration = THREE.MathUtils.clamp(0.95 + dist * 0.038, 1.02, 1.38);
  lastFootstepBucket = -1;
  gamePhase = 'walking';
  bufferedChop = null;
}

function requestChop(side, hitY = 1.04) {
  audio.unlock();

  // If tree already crashed and settled a moment, swiping lets you briskly step up to the next tree!
  if (gamePhase === 'watching_fall') {
    if (treeHasCrashed && fallWatchTimer > 0.35) {
      advanceToNextTree();
    }
    return;
  }

  // Allow tiny early buffer in the final stretch of walking up to the next tree
  if (gamePhase === 'walking') {
    if (walkProgress > 0.78) {
      bufferedChop = { side, hitY };
    }
    return;
  }

  if (!activeTree || activeTree.severed) return;

  if (axe.isSwinging) {
    if (axe.canAcceptBuffer) {
      bufferedChop = { side, hitY };
    }
    return;
  }

  executeChop(side, hitY);
}

function executeChop(side, hitY = 1.04) {
  if (!activeTree || activeTree.severed) return;

  totalSwingsEver += 1;
  if (totalSwingsEver >= 2 && swipeHint && !swipeHint.classList.contains('hidden')) {
    swipeHint.classList.add('hidden');
  }

  audio.playWhoosh(side);
  recordPromoEvent('whoosh', { side });

  // Thicker trees give a slightly meatier hitstop bite freeze!
  const biteDur = THREE.MathUtils.clamp(0.034 + activeTree.radius * 0.042, 0.036, 0.062);
  // Normalize target height relative to waist/chest baseline (1.05m) so axe physically aims high or low!
  const heightNorm = THREE.MathUtils.clamp((hitY - 1.05) / 0.82, -1.0, 1.15);

  axe.startSwing(side, biteDur, heightNorm, (impactSide) => {
    if (!activeTree || activeTree.severed) return;

    const info = activeTree.applyChop(impactSide, hitY, (crashPos, mass, _height, fallDirXZ) => {
      // Tree slammed onto the forest floor!
      treeHasCrashed = true;
      fallWatchTimer = 0;
      addGroundCrashCameraImpulse(mass);
      audio.playGroundCrash(mass);
      recordPromoEvent('crash', { mass });
      vfx.spawnGroundCrash(activeTree, crashPos, mass, fallDirXZ);
    });

    if (!info) return;

    // Synchronized impact feedback: camera shake, haptics, wood audio, flying chips & shaken leaves!
    addChopCameraImpulse(info.blowDir, info.radius, info.severed);
    audio.playChopImpact(info);
    recordPromoEvent('chop', {
      side: info.side,
      radius: info.radius,
      severed: info.severed,
      creaking: info.creaking,
      remainingRatio: info.remainingRatio,
    });
    vfx.spawnChopBurst(activeTree, info);

    if (info.severed) {
      gamePhase = 'watching_fall';
      fallWatchTimer = 0;
      treeHasCrashed = false;
      bufferedChop = null;
    }
  });
}

// ==========================================
// Touch, Swipe, Tap, Long-Press & Keyboard Controls
// ==========================================
let pointerActive = false;
let pointerId = null;
let startX = 0;
let startY = 0;
let currentX = 0;
let currentY = 0;
let startTime = 0;
let hasSwiped = false;
let isLongPressing = false;
let lastSwipeDir = 0; // +1 (L->R) or -1 (R->L)
let heldKeySide = null; // 'left' | 'right' | 'alt' | null

const SWIPE_THRESHOLD = 30; // responsive on mobile thumbs & mouse drag
const LONG_PRESS_MS = 210; // hold >= 210ms enters continuous rhythmic chopping!

canvas.addEventListener('pointerdown', (e) => {
  if (pointerActive && e.pointerId !== pointerId) return;
  audio.unlock();
  pointerActive = true;
  pointerId = e.pointerId;
  startX = e.clientX;
  startY = e.clientY;
  currentX = e.clientX;
  currentY = e.clientY;
  startTime = performance.now();
  hasSwiped = false;
  isLongPressing = false;
  lastSwipeDir = 0;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointerActive || e.pointerId !== pointerId) return;
  currentX = e.clientX;
  currentY = e.clientY;

  // During long-press, moving finger smoothly shifts chopping height & left/right side live!
  if (isLongPressing) return;

  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  if (axe && !axe.isSwinging) {
    axe.setDragPreview(dx / 85);
  }

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (!hasSwiped) {
    if (absX >= SWIPE_THRESHOLD && absX >= absY * 0.7) {
      const dir = dx > 0 ? 1 : -1;
      const midY = (startY + e.clientY) * 0.5;
      const hitY = screenYToTrunkHitY(midY);
      // Swipe Left -> Right (dx > 0) swings from left into the left side ('left')
      // Swipe Right -> Left (dx < 0) swings from right into the right side ('right')
      requestChop(dir > 0 ? 'left' : 'right', hitY);
      hasSwiped = true;
      lastSwipeDir = dir;
      startX = e.clientX;
      startY = e.clientY;
    }
  } else {
    // Allow fluid continuous back-and-forth thumb chopping at ANY height without lifting finger!
    const reverseThreshold = 46;
    if (lastSwipeDir > 0 && dx <= -reverseThreshold) {
      const hitY = screenYToTrunkHitY((startY + e.clientY) * 0.5);
      requestChop('right', hitY);
      lastSwipeDir = -1;
      startX = e.clientX;
      startY = e.clientY;
    } else if (lastSwipeDir < 0 && dx >= reverseThreshold) {
      const hitY = screenYToTrunkHitY((startY + e.clientY) * 0.5);
      requestChop('left', hitY);
      lastSwipeDir = 1;
      startX = e.clientX;
      startY = e.clientY;
    }
  }
});

function handlePointerEnd(e) {
  if (!pointerActive || e.pointerId !== pointerId) return;
  const elapsedMs = performance.now() - startTime;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  // Quick tap / click on left or right half of screen chops RIGHT at that vertical height!
  if (!hasSwiped && !isLongPressing && elapsedMs < 340 && Math.hypot(dx, dy) < SWIPE_THRESHOLD) {
    const side = e.clientX < window.innerWidth * 0.5 ? 'left' : 'right';
    const hitY = screenYToTrunkHitY(e.clientY);
    requestChop(side, hitY);
  }

  pointerActive = false;
  pointerId = null;
  isLongPressing = false;
  if (axe) axe.setDragPreview(0);
}

canvas.addEventListener('pointerup', handlePointerEnd);
canvas.addEventListener('pointercancel', handlePointerEnd);

// Prevent accidental iOS double-tap zoom or context menu
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
    heldKeySide = 'left';
    if (!e.repeat) requestChop('left');
  } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
    heldKeySide = 'right';
    if (!e.repeat) requestChop('right');
  } else if (e.code === 'Space') {
    e.preventDefault();
    heldKeySide = 'alt';
    if (!e.repeat) {
      lastAltSide = lastAltSide === 'left' ? 'right' : 'left';
      requestChop(lastAltSide);
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (
    (e.code === 'KeyA' || e.code === 'ArrowLeft') && heldKeySide === 'left' ||
    (e.code === 'KeyD' || e.code === 'ArrowRight') && heldKeySide === 'right' ||
    e.code === 'Space' && heldKeySide === 'alt'
  ) {
    heldKeySide = null;
  }
});

// ==========================================
// Main Animation & Physics Loop
// ==========================================
const timer = new THREE.Timer();
timer.connect(document);

function updateCameraShake(dt, elapsed) {
  const kPos = 220;
  const dPos = 18;
  camShake.velX += (-kPos * camShake.posX - dPos * camShake.velX) * dt;
  camShake.posX += camShake.velX * dt;

  camShake.velY += (-180 * camShake.posY - 15 * camShake.velY) * dt;
  camShake.posY += camShake.velY * dt;

  camShake.velRollZ += (-210 * camShake.rollZ - 17 * camShake.velRollZ) * dt;
  camShake.rollZ += camShake.velRollZ * dt;

  camShake.velPitchX += (-195 * camShake.pitchX - 16 * camShake.velPitchX) * dt;
  camShake.pitchX += camShake.velPitchX * dt;

  camShake.fovVel += (-260 * camShake.fovPunch - 20 * camShake.fovVel) * dt;
  camShake.fovPunch += camShake.fovVel * dt;

  camShake.trauma = Math.max(0, camShake.trauma - dt * 2.15);
  const shakePow = camShake.trauma * camShake.trauma;

  const hfX = Math.sin(elapsed * camShake.traumaFreq * 1.13) * 0.042 * shakePow;
  const hfY = Math.cos(elapsed * camShake.traumaFreq * 1.37) * 0.048 * shakePow;
  const hfRoll = Math.sin(elapsed * camShake.traumaFreq * 0.91 + 1.3) * 0.036 * shakePow;

  // Vignette visual feedback pulse
  if (camShake.vignetteAlpha > 0.005) {
    camShake.vignetteAlpha = THREE.MathUtils.damp(camShake.vignetteAlpha, 0, 10, dt);
    impactVignette.style.opacity = camShake.vignetteAlpha.toFixed(3);
  } else if (impactVignette.style.opacity !== '0') {
    impactVignette.style.opacity = '0';
  }

  return {
    offX: camShake.posX + hfX,
    offY: camShake.posY + hfY,
    roll: camShake.rollZ + hfRoll,
    pitch: camShake.pitchX,
  };
}

function stepFrame(dt, elapsed) {
  // Drive subtle GPU wind shimmer across all tree leaves
  if (assets && assets.foliageWindUniform) {
    assets.foliageWindUniform.value = elapsed;
  }

  // Long-press continuous chopping (mobile touch, mouse hold, or held keyboard key!)
  if (pointerActive && !hasSwiped) {
    if (!isLongPressing && performance.now() - startTime >= LONG_PRESS_MS) {
      isLongPressing = true;
      if (axe) axe.setDragPreview(0);
    }
    if (isLongPressing) {
      const holdSide = currentX < window.innerWidth * 0.5 ? 'left' : 'right';
      const holdHitY = screenYToTrunkHitY(currentY);
      if (gamePhase === 'chopping' && axe && !axe.isSwinging) {
        executeChop(holdSide, holdHitY);
      } else if (gamePhase === 'watching_fall' && treeHasCrashed && fallWatchTimer > 0.5) {
        advanceToNextTree();
      }
    }
  } else if (heldKeySide && gamePhase === 'chopping' && axe && !axe.isSwinging) {
    const kSide =
      heldKeySide === 'alt'
        ? (lastAltSide = lastAltSide === 'left' ? 'right' : 'left')
        : heldKeySide;
    executeChop(kSide, 1.04);
  }

  // Execute buffered swing smoothly as soon as axe finishes recovery
  if (bufferedChop && gamePhase === 'chopping' && axe && !axe.isSwinging) {
    const next = bufferedChop;
    bufferedChop = null;
    executeChop(next.side, next.hitY);
  }

  // Update active + upcoming + recently felled trees
  if (activeTree) activeTree.update(dt, elapsed);
  for (const t of treeQueue) t.update(dt, elapsed);
  for (const t of fallenTrees) t.update(dt, elapsed);

  // State machine: watching felled tree crash & naturally striding forward to next tree
  let walkBobY = 0;
  let walkBobX = 0;
  let walkRoll = 0;

  if (gamePhase === 'watching_fall') {
    fallWatchTimer += dt;
    // Enjoy the crash & dust settle for ~1.05s before casually walking onward
    if ((treeHasCrashed && fallWatchTimer > 1.05) || fallWatchTimer > 3.2) {
      advanceToNextTree();
    }
  } else if (gamePhase === 'walking') {
    walkProgress = Math.min(1, walkProgress + dt / walkDuration);
    // C2-continuous quintic smootherstep (zero acceleration jerk at start & stop!)
    const t = walkProgress;
    const ease = t * t * t * (t * (t * 6 - 15) + 10);

    playerPos.lerpVectors(walkStartPos, walkEndPos, ease);
    // Subtle natural arc stepping around the old stump on the trail
    const arcEnvelope = Math.sin(t * Math.PI);
    playerPos.x += arcEnvelope * arcEnvelope * walkSideArc;

    const stepEnvelope = Math.pow(arcEnvelope, 1.35);
    const stepPhase = t * Math.PI * 3.0;
    walkBobY = Math.abs(Math.sin(stepPhase)) * 0.048 * stepEnvelope;
    walkBobX = Math.cos(stepPhase) * 0.022 * stepEnvelope;
    walkRoll = Math.sin(stepPhase) * 0.011 * stepEnvelope;

    const stepBucket = Math.floor(t * 3.15);
    if (stepBucket !== lastFootstepBucket && stepBucket < 3) {
      lastFootstepBucket = stepBucket;
      audio.playFootstep();
      recordPromoEvent('step');
    }

    if (walkProgress >= 1) {
      gamePhase = 'chopping';
    }
  }

  // Update axe viewmodel
  if (axe) {
    axe.setWalkBob(gamePhase === 'walking', dt);
    axe.update(dt, elapsed, isPortrait);
  }

  // Update pooled 3D wood chips, leaves & dust VFX
  if (vfx) vfx.update(dt, elapsed);

  // Update endless sunlit forest world centered around player
  if (world) world.update(playerPos.z, elapsed);

  // Compose final first-person camera transform with breathing + stride + impact shake
  const sh = updateCameraShake(dt, elapsed);
  const breathY = Math.sin(elapsed * 1.8) * 0.006;

  camera.position.set(
    playerPos.x + walkBobX + sh.offX,
    playerPos.y + breathY + walkBobY + sh.offY,
    playerPos.z
  );

  // Continuous natural first-person head aim (smooth spherical yaw/pitch damping — ZERO snap!)
  if (activeTree) {
    const focusY = 1.28 + Math.min(0.28, activeTree.radius * 0.42);
    const baseAim = computeAimAngles(
      playerPos,
      activeTree.group.position.x,
      focusY,
      activeTree.group.position.z
    );

    if (gamePhase === 'watching_fall') {
      const leanTrack = Math.min(1, activeTree.fallAngle / 1.45);
      // After crash settles for a moment, naturally start easing gaze softly back toward trail ahead
      const relaxBack = treeHasCrashed
        ? THREE.MathUtils.smoothstep(fallWatchTimer, 0.45, 1.15)
        : 0;
      const glanceWeight = 1 - relaxBack * 0.55;
      targetYaw = baseAim.yaw - activeTree.fallDirXZ.x * leanTrack * 0.24 * glanceWeight;
      targetPitch =
        baseAim.pitch + (Math.sin(leanTrack * Math.PI) * 0.08 - leanTrack * 0.05) * glanceWeight;
    } else {
      targetYaw = baseAim.yaw;
      targetPitch = baseAim.pitch;
    }

    // Gentle organic head turn speed: unhurried while walking & watching, responsive when arriving
    const turnLambda =
      gamePhase === 'watching_fall' ? 3.8 : gamePhase === 'walking' ? 3.4 : 7.0;
    currentYaw = dampAngle(currentYaw, targetYaw, turnLambda, dt);
    currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, turnLambda, dt);
  }

  camera.rotation.y = currentYaw;
  camera.rotation.x = currentPitch + sh.pitch;
  camera.rotation.z = walkRoll + sh.roll;

  // Apply momentary impact FOV compression punch
  const targetFov = baseFov + camShake.fovPunch;
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }

  renderer.render(scene, camera);
}

function animate() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const elapsed = timer.getElapsed();
  stepFrame(dt, elapsed);
}

// ==========================================
// Bootstrap & Asset Init
// ==========================================
async function init() {
  assets = await loadGameAssets(renderer);
  world = new ForestWorld(scene, assets, IS_MOBILE);
  vfx = new ImpactVfx(scene, assets, IS_MOBILE);
  axe = new FirstPersonAxe(camera, assets.axeScene);

  // Spawn only the active tree + tight upcoming queue (constant GPU load from tree #1 to #1000!)
  for (let i = 0; i < MAX_QUEUED_TREES + 1; i++) {
    spawnNextTreeInQueue();
  }

  // Position player directly in front of the first tree ready to swing!
  activeTree = treeQueue.shift();
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const standDist = activeTree.getStandDistance(aspect);
  playerPos.set(activeTree.group.position.x, 1.56, activeTree.group.position.z + standDist);
  const initAim = computeAimAngles(
    playerPos,
    activeTree.group.position.x,
    1.28 + Math.min(0.28, activeTree.radius * 0.42),
    activeTree.group.position.z
  );
  currentYaw = targetYaw = initAim.yaw;
  currentPitch = targetPitch = initAim.pitch;

  updateCameraProjection();

  // Expose minimal debug hooks only for automated inspection (no UI clutter)
  window.__CHOP_GAME__ = {
    chop: (side, hitY) => requestChop(side, hitY),
    getState: () => ({
      phase: gamePhase,
      species: activeTree?.species.id,
      radius: activeTree?.radius,
      totalChops: activeTree?.totalChops,
      chopsDone: activeTree?.chopsDone,
      dL: activeTree?.dL,
      dR: activeTree?.dR,
      severed: activeTree?.severed,
      fallAngle: activeTree?.fallAngle,
      treeState: activeTree?.state,
      yaw: currentYaw,
      pitch: currentPitch,
      walkProgress,
      spawnedCount,
    }),
  };

  if (PROMO_MODE) {
    // Hide default UI elements in promo capture mode (clean custom promo overlays take over)
    if (swipeHint) swipeHint.style.display = 'none';
    if (soundBtn) soundBtn.style.display = 'none';
    if (loadingVeil) loadingVeil.remove();

    stepFrame(1 / 60, 0);
    window.__promoApi = {
      ready: true,
      step: (dt) => {
        promoElapsed += dt;
        stepFrame(dt, promoElapsed);
        return window.__CHOP_GAME__.getState();
      },
      chop: (side, hitY) => requestChop(side, hitY),
      advance: () => advanceToNextTree(),
      getState: () => window.__CHOP_GAME__.getState(),
      getEvents: () => promoEvents.slice(),
    };
  } else {
    renderer.setAnimationLoop(animate);

    // Smoothly reveal the sunlit forest
    requestAnimationFrame(() => {
      loadingVeil.classList.add('done');
      setTimeout(() => loadingVeil.remove(), 650);
    });
  }
}

init().catch((err) => {
  console.error('Failed to initialize Chop the Tree:', err);
});
