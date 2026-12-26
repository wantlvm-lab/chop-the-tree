import './style.css';
import * as THREE from 'three';
import { loadGameAssets } from './assets.js';
import { ForestWorld } from './forestWorld.js';
import { ChoppableTree, TREE_SPECIES, pickSpeciesForBiome } from './choppableTree.js';
import { FirstPersonAxe } from './axeRig.js';
import { ImpactVfx } from './impactVfx.js';
import { ChopAudioEngine } from './audioEngine.js';
import { ProgressionManager, AXE_TIERS, SKILL_DEFS, BIOMES, TREES_PER_BIOME } from './progression.js';

const urlParams = new URLSearchParams(window.location.search);
const PROMO_MODE = urlParams.get('promo') === '1';
const promoEvents = [];
let promoElapsed = 0;
let promoShowWorldBar = false;
let promoShowPopups = false;
let promoSawActive = false;
let promoSawSide = 'right';
let promoSawHitY = 1.04;

function recordPromoEvent(type, payload = {}) {
  if (!PROMO_MODE) return;
  promoEvents.push({ t: +promoElapsed.toFixed(4), type, ...payload });
}

const canvas = document.getElementById('game-canvas');
const loadingVeil = document.getElementById('loading-veil');
const swipeHint = document.getElementById('swipe-hint');
const swipeHintLabel = document.getElementById('swipe-hint-label');
const impactVignette = document.getElementById('impact-vignette');
const floatLayer = document.getElementById('float-layer');
const soundBtn = document.getElementById('sound-btn');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const hudTop = document.getElementById('hud-top');
const woodCountEl = document.getElementById('wood-count');
const felledCountEl = document.getElementById('felled-count');
const felledUnitEl = document.getElementById('felled-unit');
const biomeLabelEl = document.getElementById('biome-label');
const titanPipsEl = document.getElementById('titan-pips');
const forgeBtn = document.getElementById('forge-btn');
const forgeBtnLabel = document.getElementById('forge-btn-label');
const forgeDot = document.getElementById('forge-dot');
const firstAxeArrow = document.getElementById('first-axe-arrow');
const firstAxeArrowText = document.getElementById('first-axe-arrow-text');
const forgeBackdrop = document.getElementById('forge-backdrop');
const closeForgeBtn = document.getElementById('close-forge-btn');
const langBtn = document.getElementById('lang-btn');
const resetBtn = document.getElementById('reset-btn');
const drawerTitleEl = document.getElementById('drawer-title');
const drawerWoodEl = document.getElementById('drawer-wood');
const drawerFelledEl = document.getElementById('drawer-felled');
const biomeSectionTitleEl = document.getElementById('biome-section-title');
const biomeListEl = document.getElementById('biome-list');
const axeSectionTitleEl = document.getElementById('axe-section-title');
const skillSectionTitleEl = document.getElementById('skill-section-title');
const axeListEl = document.getElementById('axe-list');
const skillListEl = document.getElementById('skill-list');
const milestoneBanner = document.getElementById('milestone-banner');
const milestoneKicker = document.getElementById('milestone-kicker');
const milestoneTitle = document.getElementById('milestone-title');
const worldTreeBar = document.getElementById('world-tree-bar');
const worldTreeBarName = document.getElementById('world-tree-bar-name');
const worldTreeBarPct = document.getElementById('world-tree-bar-pct');
const worldTreeFill = document.getElementById('world-tree-fill');
const victoryBackdrop = document.getElementById('victory-backdrop');
const victoryKickerEl = document.getElementById('victory-kicker');
const victoryTitleEl = document.getElementById('victory-title');
const victorySubEl = document.getElementById('victory-sub');
const victoryFelledValEl = document.getElementById('victory-felled-val');
const victoryFelledLblEl = document.getElementById('victory-felled-lbl');
const victoryWoodValEl = document.getElementById('victory-wood-val');
const victoryWoodLblEl = document.getElementById('victory-wood-lbl');
const victoryContinueBtn = document.getElementById('victory-continue-btn');
const victoryRestartBtn = document.getElementById('victory-restart-btn');

const IS_MOBILE =
  !PROMO_MODE &&
  (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches));
let currentMobileDprCap = 1.55;
const MAX_QUEUED_TREES = IS_MOBILE ? 2 : 3;
const MAX_FALLEN_TREES = IS_MOBILE ? 1 : 2;

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? currentMobileDprCap : 2));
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
  360
);
scene.add(camera);

const audio = new ChopAudioEngine();
const prog = new ProgressionManager();

let drawerOpen = false;
let victoryOpen = false;
let pendingVictoryModal = false;
let bannerTimer = null;
const dismissedArrowKeys = new Set();

// Sound mute toggle
soundBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
soundBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.unlock();
  const muted = audio.toggleMute();
  iconSoundOn.style.display = muted ? 'none' : '';
  iconSoundOff.style.display = muted ? '' : 'none';
});

// ==========================================
// Minimal Progression HUD & Forge Drawer
// ==========================================
function showMilestoneBanner(kicker, title, durationMs = 2400) {
  if (PROMO_MODE) return;
  milestoneKicker.textContent = kicker;
  milestoneTitle.textContent = title;
  milestoneBanner.classList.add('show');
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    milestoneBanner.classList.remove('show');
  }, durationMs);
}

function spawnFloatingPop(text, worldPos, kind = 'timber') {
  if ((PROMO_MODE && !promoShowPopups) || !floatLayer) return;
  const p = worldPos.clone().project(camera);
  const x = THREE.MathUtils.clamp(((p.x + 1) * 0.5) * window.innerWidth, 56, window.innerWidth - 56);
  const y = THREE.MathUtils.clamp(((-p.y + 1) * 0.5) * window.innerHeight, 90, window.innerHeight - 90);
  const el = document.createElement('div');
  el.className = `float-pop ${kind}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 820);
}

function refreshHud() {
  if (PROMO_MODE) return;
  const lang = prog.lang;
  document.title = prog.t('title');
  forgeBtnLabel.textContent = prog.t('forgeBtn');
  soundBtn.setAttribute('aria-label', prog.t('soundLabel'));
  swipeHintLabel.textContent = prog.t('hint');
  woodCountEl.textContent = String(prog.state.wood);
  const prevFelled = felledCountEl.textContent;
  const nextFelled = String(prog.state.treesFelled);
  felledCountEl.textContent = nextFelled;
  felledUnitEl.textContent = lang === 'zh' ? '棵' : '';
  if (prevFelled !== nextFelled && prog.state.treesFelled > 0) {
    const stat = felledCountEl.parentElement;
    stat.classList.remove('pop');
    void stat.offsetWidth;
    stat.classList.add('pop');
  }

  const biome = prog.currentBiome;
  const isBossNow = activeTree && activeTree.isBoss;
  const biomeRow = biomeLabelEl.parentElement;
  biomeRow.classList.toggle('boss-active', Boolean(isBossNow));
  biomeLabelEl.textContent = isBossNow
    ? `${prog.t('bossPrefix')} · ${activeTree.bossName ? activeTree.bossName[lang] : biome.bossName[lang]}`
    : biome.name[lang];

  // Update 5-pip boss progress indicator (aligned to current biome stretch!)
  const mod = prog.stretchProgress;
  const pips = titanPipsEl.children;
  for (let i = 0; i < pips.length; i++) {
    const pip = pips[i];
    pip.classList.toggle('filled', i < mod);
    pip.classList.toggle('active', i === TREES_PER_BIOME - 1 && mod === TREES_PER_BIOME - 1);
  }

  const canBuy = prog.canAffordAnything();
  forgeBtn.classList.toggle('can-upgrade', canBuy);
  forgeDot.hidden = !canBuy;

  // Show pointing arrow right under Forge whenever player has enough wood for a new axe/chainsaw OR skill upgrade!
  // Dismisses cleanly once the player opens Forge to inspect it, until the next new upgrade milestone unlocks.
  if (firstAxeArrow) {
    const prompt = prog.getForgeArrowPrompt();
    if (prompt && !drawerOpen && !victoryOpen && !dismissedArrowKeys.has(prompt.key)) {
      firstAxeArrowText.textContent = prompt.text;
      firstAxeArrow.hidden = false;
    } else {
      firstAxeArrow.hidden = true;
    }
  }

  if (drawerOpen) renderForgeDrawer();
  updateWorldTreeBar();
}

function updateWorldTreeBar() {
  if (!worldTreeBar) return;
  const show =
    (!PROMO_MODE || promoShowWorldBar) &&
    !victoryOpen &&
    Boolean(activeTree && activeTree.species.id === 'world_tree' && !activeTree.severed);
  worldTreeBar.hidden = !show;
  worldTreeBar.style.display = show ? '' : 'none';
  if (!show) return;
  const pct = Math.max(1, Math.min(100, Math.ceil(activeTree.remainingRatio * 100)));
  worldTreeBarName.textContent = prog.lang === 'zh' ? '黄金世界之树' : 'The Golden World Tree';
  worldTreeBarPct.textContent = `${pct}%`;
  worldTreeFill.style.width = `${(activeTree.remainingRatio * 100).toFixed(1)}%`;
}

function notifyNextAxeReady() {
  if (PROMO_MODE) return;
  const nextAxe = prog.nextAxeToBuy;
  const nextBiome = prog.nextLockedBiome;
  if (!nextAxe) return;
  audio.playForgeUnlock(false);
  const sub = nextBiome
    ? prog.t('readyForgeSub')(nextAxe.name[prog.lang], nextBiome.name[prog.lang])
    : nextAxe.name[prog.lang];
  showMilestoneBanner(prog.t('readyForgeKicker'), sub, 3000);
}

function notifySkillUpgradeReady() {
  if (PROMO_MODE || prog.canAffordNextAxe()) return;
  const sk = prog.cheapestAffordableSkill;
  if (!sk) return;
  showMilestoneBanner(
    prog.t('readySkillKicker'),
    prog.t('readySkillSub')(sk.skill.name[prog.lang]),
    2400
  );
}

const AXE_SWATCHES = ['#7a7874', '#d8e7f2', '#d4a652', '#ff9933', '#60f2cc', '#ff5a1f'];

function renderForgeDrawer() {
  const lang = prog.lang;
  drawerTitleEl.textContent = prog.t('forgeTitle');
  drawerWoodEl.textContent = `${prog.t('woodUnit')} ${prog.state.wood}`;
  drawerFelledEl.textContent = `${prog.t('treesFelled')} ${prog.state.treesFelled}`;
  biomeSectionTitleEl.textContent = prog.t('biomesSection');
  axeSectionTitleEl.textContent = prog.t('axeSection');
  skillSectionTitleEl.textContent = prog.t('skillsSection');
  langBtn.textContent = lang === 'zh' ? 'EN' : '中文';
  resetBtn.textContent = prog.t('reset');

  // 6 Biome Cards — strictly locked until player forges the corresponding Axe Tier!
  biomeListEl.innerHTML = '';
  const curBiomeId = prog.currentBiome.id;
  BIOMES.forEach((b, idx) => {
    const unlocked = prog.isBiomeUnlocked(idx);
    const isCur = b.id === curBiomeId;
    const reqAxe = AXE_TIERS[idx];
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `biome-chip${isCur ? ' active' : ''}${unlocked ? '' : ' locked'}`;
    chip.dataset.biomeIdx = String(idx);
    chip.disabled = !unlocked;
    const tagText = !unlocked
      ? prog.t('lockedNeed')(reqAxe ? reqAxe.name[lang] : '')
      : isCur
        ? `${prog.t('currentBiomeTag')} · ${b.hardnessTag[lang]}`
        : b.hardnessTag[lang];
    chip.innerHTML = `
      <div class="biome-chip-top">
        <span class="tier-swatch" style="background:${b.swatch}"></span>
        <span class="biome-chip-name">${b.name[lang]}</span>
      </div>
      <div class="biome-chip-tag">${tagText}</div>
    `;
    biomeListEl.appendChild(chip);
  });

  // 5 Axe Evolution Cards
  axeListEl.innerHTML = '';
  AXE_TIERS.forEach((tier, idx) => {
    const unlocked = idx <= prog.state.unlockedAxeTier;
    const equipped = idx === prog.state.equippedAxeTier;
    const isNext = idx === prog.state.unlockedAxeTier + 1;
    const canAfford = isNext && prog.state.wood >= tier.cost;

    const card = document.createElement('div');
    card.className = `upgrade-card${equipped ? ' equipped' : ''}${canAfford ? ' next-ready' : ''}${!unlocked && !isNext ? ' locked' : ''}`;

    const btnHtml = equipped
      ? `<button type="button" class="card-action state-tag" disabled>${prog.t('owned')}</button>`
      : unlocked
        ? `<button type="button" class="card-action" data-axe="${idx}">${prog.t('equip')}</button>`
        : isNext
          ? `<button type="button" class="card-action${canAfford ? ' ready' : ''}" data-axe="${idx}" ${canAfford ? '' : 'disabled'}>${prog.t('forge')} · ${tier.cost}</button>`
          : `<button type="button" class="card-action" disabled>🔒 ${tier.cost}</button>`;

    card.innerHTML = `
      <div class="card-info">
        <div class="card-title-row">
          <span class="tier-swatch" style="background:${AXE_SWATCHES[idx]}"></span>
          <span class="card-name">${tier.name[lang]}</span>
        </div>
        <div class="card-desc">${tier.desc[lang]}</div>
      </div>
      ${btnHtml}
    `;
    axeListEl.appendChild(card);
  });

  // 3 Tactile Craft Skill Cards
  skillListEl.innerHTML = '';
  SKILL_DEFS.forEach((sk) => {
    const lv = prog.state.skills[sk.id];
    const maxed = lv >= sk.maxLevel;
    const cost = maxed ? 0 : sk.costs[lv];
    const canAfford = !maxed && prog.state.wood >= cost;

    let pipsHtml = '';
    for (let i = 0; i < sk.maxLevel; i++) {
      pipsHtml += `<span class="skill-pip${i < lv ? ' on' : ''}"></span>`;
    }

    const card = document.createElement('div');
    card.className = 'upgrade-card';
    card.innerHTML = `
      <div class="card-info">
        <div class="card-title-row">
          <span class="card-name">${sk.name[lang]}</span>
        </div>
        <div class="card-desc">${sk.desc[lang]}</div>
        <div class="skill-pips">${pipsHtml}</div>
      </div>
      ${
        maxed
          ? `<button type="button" class="card-action state-tag" disabled>${prog.t('maxed')}</button>`
          : `<button type="button" class="card-action${canAfford ? ' ready' : ''}" data-skill="${sk.id}" ${canAfford ? '' : 'disabled'}>${prog.t('upgrade')} · ${cost}</button>`
      }
    `;
    skillListEl.appendChild(card);
  });
}

function openForgeDrawer() {
  if (victoryOpen) return;
  audio.unlock();
  stopChainsawSawing();
  drawerOpen = true;
  pointerActive = false;
  isLongPressing = false;
  // Opening Forge acknowledges the current upgrade nudge (so it won't nag repeatedly if saving up!)
  const curPrompt = prog.getForgeArrowPrompt();
  if (curPrompt) dismissedArrowKeys.add(curPrompt.key);
  if (firstAxeArrow) firstAxeArrow.hidden = true;
  renderForgeDrawer();
  forgeBackdrop.hidden = false;
}

function closeForgeDrawer() {
  drawerOpen = false;
  forgeBackdrop.hidden = true;
  refreshHud();
}

function showVictoryOverlay() {
  if (PROMO_MODE || victoryOpen) return;
  stopChainsawSawing(true);
  if (drawerOpen) {
    drawerOpen = false;
    forgeBackdrop.hidden = true;
  }
  if (milestoneBanner) milestoneBanner.classList.remove('show');
  victoryOpen = true;
  pendingVictoryModal = false;
  pointerActive = false;
  isLongPressing = false;
  heldKeySide = null;
  if (firstAxeArrow) firstAxeArrow.hidden = true;

  victoryKickerEl.textContent = prog.t('worldTreeFallenKicker');
  victoryTitleEl.textContent = prog.t('worldTreeFallenTitle');
  victorySubEl.textContent = prog.t('victorySub');
  victoryFelledValEl.textContent =
    prog.lang === 'zh' ? `${prog.state.treesFelled} 棵` : String(prog.state.treesFelled);
  victoryFelledLblEl.textContent = prog.t('victoryFelledLbl');
  victoryWoodValEl.textContent = String(prog.state.wood);
  victoryWoodLblEl.textContent = prog.t('victoryWoodLbl');
  victoryContinueBtn.textContent = prog.t('victoryContinue');
  victoryRestartBtn.textContent = prog.t('victoryRestart');

  victoryBackdrop.hidden = false;
  audio.playVictoryFanfare();
}

function closeVictoryOverlay() {
  victoryOpen = false;
  victoryBackdrop.hidden = true;
  if (gamePhase === 'watching_fall') {
    advanceToNextTree();
  }
  refreshHud();
}

victoryContinueBtn.addEventListener('click', closeVictoryOverlay);
victoryRestartBtn.addEventListener('click', () => {
  prog.reset();
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete('try');
  cleanUrl.searchParams.delete('biome');
  window.location.href = cleanUrl.toString();
});

forgeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
forgeBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (drawerOpen) closeForgeDrawer();
  else openForgeDrawer();
});

if (firstAxeArrow) {
  firstAxeArrow.addEventListener('pointerdown', (e) => e.stopPropagation());
  firstAxeArrow.addEventListener('click', (e) => {
    e.stopPropagation();
    openForgeDrawer();
  });
}

closeForgeBtn.addEventListener('click', closeForgeDrawer);
forgeBackdrop.addEventListener('click', (e) => {
  if (e.target === forgeBackdrop) closeForgeDrawer();
});

langBtn.addEventListener('click', () => {
  prog.toggleLang();
  refreshHud();
});

resetBtn.addEventListener('click', () => {
  if (window.confirm(prog.t('resetConfirm'))) {
    prog.reset();
    window.location.reload();
  }
});

axeListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-axe]');
  if (!btn || btn.disabled) return;
  const idx = Number(btn.dataset.axe);
  const nextTreeStart = activeTree && !activeTree.severed ? prog.state.treesFelled + 1 : prog.state.treesFelled;
  const res = prog.buyOrEquipAxe(idx, nextTreeStart);
  if (res) {
    const tier = prog.currentAxe;
    stopChainsawSawing();
    if (axe) axe.applyTier(tier, res.status === 'forged');
    if (tier.isChainsaw) {
      audio.playChainsawStartup();
    } else {
      audio.playForgeUnlock(res.status === 'forged');
    }
    if (res.status === 'forged' && res.unlockedBiomeIdx !== null) {
      // Smooth natural transition: keep current standing tree, gently blend sky/mist & queue new biome trees ahead!
      const unlockedBiome = BIOMES[res.unlockedBiomeIdx];
      queueSmoothBiomeAhead(unlockedBiome, nextTreeStart);
      closeForgeDrawer();
      refreshHud();
      showMilestoneBanner(
        prog.t('unlockComboKicker'),
        prog.t('unlockComboTitle')(unlockedBiome.name[prog.lang]),
        2800
      );
    } else {
      refreshHud();
      if (res.status === 'forged') {
        closeForgeDrawer();
        showMilestoneBanner(prog.t('axeUnlock'), tier.name[prog.lang], 2200);
      }
    }
  }
});

skillListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-skill]');
  if (!btn || btn.disabled) return;
  const ok = prog.buySkill(btn.dataset.skill);
  if (ok) {
    audio.playForgeUnlock(false);
    refreshHud();
  }
});

biomeListEl.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-biome-idx]');
  if (!chip || chip.disabled) return;
  const idx = Number(chip.dataset.biomeIdx);
  travelToBiomeAndRefresh(idx);
});

// ==========================================
// Camera Shake & Physical Feedback State
// ==========================================
const camShake = {
  posX: 0,
  velX: 0,
  posY: 0,
  velY: 0,
  rollZ: 0,
  velRollZ: 0,
  pitchX: 0,
  velPitchX: 0,
  trauma: 0,
  traumaFreq: 42,
  fovPunch: 0,
  fovVel: 0,
  vignetteAlpha: 0,
};

function addChopCameraImpulse(blowDir, radius, severed, isCrit = false) {
  const weight = THREE.MathUtils.clamp(radius / 0.32, 0.72, 1.85);
  const sev = (severed ? 1.55 : 1.0) * (isCrit ? 1.32 : 1.0);

  camShake.velX += blowDir * 0.58 * weight * sev;
  camShake.velY -= 0.24 * weight * sev;
  camShake.velRollZ -= blowDir * 0.42 * weight * sev;
  camShake.velPitchX -= 0.22 * weight * sev;
  camShake.trauma = Math.min(1.0, camShake.trauma + (severed ? 0.62 : isCrit ? 0.46 : 0.34) * Math.sqrt(weight));
  camShake.traumaFreq = severed ? 36 : 50;
  camShake.fovVel += (severed ? 28 : isCrit ? 24 : 16) * Math.sqrt(weight);
  camShake.vignetteAlpha = Math.min(0.85, (severed ? 0.62 : isCrit ? 0.44 : 0.3) * Math.sqrt(weight));
}

function addGroundCrashCameraImpulse(mass) {
  const power = THREE.MathUtils.clamp(mass, 0.65, 2.55);
  camShake.velY -= 1.45 * Math.sqrt(power);
  camShake.velPitchX -= 0.46 * Math.sqrt(power);
  camShake.velRollZ += (Math.random() > 0.5 ? 1 : -1) * 0.34 * Math.sqrt(power);
  camShake.trauma = Math.min(1.0, camShake.trauma + 0.78 * Math.sqrt(power));
  camShake.traumaFreq = 24;
  camShake.fovVel += 22 * Math.sqrt(power);
  camShake.vignetteAlpha = Math.min(0.9, 0.58 * Math.sqrt(power));
}

// ==========================================
// Game Progression & Trail State
// ==========================================
let world = null;
let axe = null;
let vfx = null;
let assets = null;

const treeQueue = [];
const fallenTrees = [];
let activeTree = null;
let baseTreeIndex = prog.state.treesFelled;
let spawnedCount = 0;
let lastSpeciesId = null;
let nextSpawnZ = -3.4;

// Dramatic slow-mo snap timer for Milestone Titan Trees!
let slowMoTimer = 0;
let isChainsawSawingNow = false;
let sawTickTimer = 0;
let chainsawBurstTimer = 0;
let chainsawBurstSide = 'right';
let chainsawBurstHitY = 1.04;
let chainsawTriggerDown = false;
let lastSawCritAudioAt = 0;
let lastSawPopAt = 0;
let pendingSawPopWood = 0;
let lastSawVibeAt = 0;
let lastSawHudAt = 0;

function stopChainsawSawing(clearBurst = true) {
  if (clearBurst) {
    chainsawBurstTimer = 0;
    chainsawTriggerDown = false;
  }
  if (isChainsawSawingNow) {
    isChainsawSawingNow = false;
    sawTickTimer = 0;
    pendingSawPopWood = 0;
    if (axe) axe.setChainsawSawing(false);
    audio.stopChainsawLoop();
  }
}

// Player position & smooth first-person head orientation state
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

  const planeZ =
    activeTree.group.position.z +
    activeTree.radius * (activeTree.species.id === 'world_tree' ? 1.32 : 0.35);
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
  baseFov = isPortrait
    ? THREE.MathUtils.lerp(68, 60, THREE.MathUtils.clamp((aspect - 0.44) / 0.48, 0, 1))
    : 55;
  camera.aspect = aspect;
  camera.fov = baseFov + camShake.fovPunch;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? currentMobileDprCap : 2));

  if (activeTree && gamePhase === 'chopping') {
    const dist = activeTree.getStandDistance(aspect);
    playerPos.z = activeTree.group.position.z + dist;
    playerPos.x = activeTree.group.position.x;
  }
}

window.addEventListener('resize', updateCameraProjection);

function spawnNextTreeInQueue() {
  const globalTreeIdx = PROMO_MODE ? spawnedCount : baseTreeIndex + spawnedCount;
  const biome = prog.getBiomeForTree(globalTreeIdx);
  const isBoss = !PROMO_MODE && prog.isBossTree(globalTreeIdx);

  let species;
  if (PROMO_MODE) {
    const promoSeq = [1, 3, 0, 5, 2];
    species = TREE_SPECIES[promoSeq[spawnedCount % promoSeq.length]];
  } else {
    species = pickSpeciesForBiome(globalTreeIdx, biome, lastSpeciesId, isBoss);
  }
  lastSpeciesId = species.id;

  const xOff =
    spawnedCount === 0 || species.id === 'world_tree'
      ? 0
      : PROMO_MODE
        ? spawnedCount % 2 === 0
          ? -0.35
          : 0.35
        : (Math.random() - 0.5) * 0.95;
  const pos = new THREE.Vector3(xOff, 0, nextSpawnZ);

  const tree = new ChoppableTree(species, pos, assets, {
    isBoss,
    bossName: isBoss ? biome.bossName : null,
    toughness: PROMO_MODE ? 1.0 : prog.getToughnessMultiplier(globalTreeIdx),
    disableWeakSpot: PROMO_MODE,
    isMobile: IS_MOBILE,
  });

  if (PROMO_MODE) {
    const fixedChops = { young_pine: 3, woodland_oak: 6, sapling_birch: 2, ancient_redwood: 9, autumn_maple: 5 };
    if (fixedChops[species.id]) tree.totalChops = fixedChops[species.id];
  }

  scene.add(tree.group);
  treeQueue.push(tree);
  spawnedCount += 1;

  const spacing =
    species.id === 'world_tree'
      ? 36.0
      : 8.4 + species.maxR * 4.5 + (PROMO_MODE ? 0.6 : Math.random() * 2.2);
  nextSpawnZ -= spacing;
}

function syncWorldTreeSoloVista() {
  const solo = activeTree && activeTree.species.id === 'world_tree' && !activeTree.severed;
  for (const t of treeQueue) {
    t.group.visible = !solo;
  }
}

function advanceToNextTree() {
  const prevFallX = activeTree ? activeTree.fallDirXZ.x : 1;
  if (activeTree) {
    activeTree.disableShadows();
    fallenTrees.push(activeTree);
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
  activeTree.group.visible = true;
  syncWorldTreeSoloVista();
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const standDist = activeTree.getStandDistance(aspect);

  walkStartPos.copy(playerPos);
  walkEndPos.set(activeTree.group.position.x, 1.56, activeTree.group.position.z + standDist);
  walkSideArc = (prevFallX >= 0 ? -1 : 1) * 0.42;

  walkProgress = 0;
  const dist = walkStartPos.distanceTo(walkEndPos);
  walkDuration = THREE.MathUtils.clamp(0.95 + dist * 0.038, 1.02, 1.38);
  lastFootstepBucket = -1;
  gamePhase = 'walking';
  bufferedChop = null;

  // Failsafe sync: guarantee the atmosphere & surrounding forest smoothly match the active biome!
  if (!PROMO_MODE && world && world.targetBiome?.id !== prog.currentBiome.id) {
    world.setBiome(prog.currentBiome, false);
  }

  refreshHud();

  // Announce Monumental Titan Boss Tree cleanly as you approach it!
  if (activeTree.isBoss && !PROMO_MODE) {
    const title = activeTree.bossName ? activeTree.bossName[prog.lang] : prog.t('bossNow');
    showMilestoneBanner(prog.t('bossNow'), title, 2600);
  }
}

/**
 * Smoothly prepares the newly unlocked / selected biome right ahead on the trail:
 * - Leaves the current `activeTree` untouched (ZERO jarring teleport or scene pop!)
 * - Replaces only distant queued trees ahead with the new biome's pure species
 * - Starts gently cross-fading distant sky, lighting, and mist trees toward the new biome!
 */
function queueSmoothBiomeAhead(newBiome, nextTreeStart) {
  if (!newBiome) return;

  while (treeQueue.length > 0) {
    const t = treeQueue.shift();
    scene.remove(t.group);
    t.dispose();
  }

  baseTreeIndex = nextTreeStart;
  spawnedCount = 0;
  lastSpeciesId = null;
  if (activeTree) {
    const gap =
      activeTree.species.id === 'world_tree'
        ? 16.5 + activeTree.species.maxR * 4.2
        : 8.4 + activeTree.species.maxR * 4.5 + 1.2;
    nextSpawnZ = activeTree.group.position.z - gap;
  } else {
    nextSpawnZ = playerPos.z - 3.4;
  }

  for (let i = 0; i < MAX_QUEUED_TREES; i++) {
    spawnNextTreeInQueue();
  }
  syncWorldTreeSoloVista();

  // Smooth non-immediate atmospheric cross-fade (sky, fog, light, distant background trees blend gradually!)
  world.setBiome(newBiome, false);
}

function travelToBiomeAndRefresh(targetIdx) {
  if (!prog.isBiomeUnlocked(targetIdx)) return;
  if (BIOMES[targetIdx]?.id === prog.currentBiome.id) {
    closeForgeDrawer();
    return;
  }
  const nextTreeStart = activeTree && !activeTree.severed ? prog.state.treesFelled + 1 : prog.state.treesFelled;
  const newBiome = prog.travelToBiome(targetIdx, false, nextTreeStart);
  if (!newBiome) return;

  queueSmoothBiomeAhead(newBiome, nextTreeStart);
  audio.playBiomeFanfare();
  closeForgeDrawer();
  refreshHud();
  showMilestoneBanner(prog.t('zoneUnlock'), prog.t('unlockComboTitle')(newBiome.name[prog.lang]), 2600);
}

function requestChop(side, hitY = 1.04) {
  if (drawerOpen || victoryOpen) return;
  audio.unlock();

  if (gamePhase === 'watching_fall') {
    if (!pendingVictoryModal && treeHasCrashed && fallWatchTimer > 0.35) {
      advanceToNextTree();
    }
    return;
  }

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

function processImpact(impactSide, hitY, powerMult = 1.0, isContinuousSaw = false) {
  if (!activeTree || activeTree.severed) return;
  const currentTier = prog.currentAxe;
  const nowMs = performance.now();

  const info = activeTree.applyChop(
    impactSide,
    hitY,
    (crashPos, mass, _height, fallDirXZ, materialType) => {
      treeHasCrashed = true;
      fallWatchTimer = 0;
      addGroundCrashCameraImpulse(mass);
      audio.playGroundCrash(mass, materialType);
      recordPromoEvent('crash', { mass, materialType, isWorldTree: activeTree?.species.id === 'world_tree' });
      vfx.spawnGroundCrash(activeTree, crashPos, mass, fallDirXZ);
    },
    {
      power: (PROMO_MODE ? 1.0 : prog.chopPower) * powerMult,
      critMultiplier: prog.critMultiplier,
      isContinuousSaw,
    }
  );

  if (!info) return;

  if (isContinuousSaw) {
    // High-frequency continuous sawing rumble & throttled haptic buzz (prevents mobile main-thread jank!)
    camShake.trauma = Math.min(0.62, Math.max(camShake.trauma, info.severed ? 0.62 : 0.3));
    camShake.traumaFreq = 58;
    camShake.velX += info.blowDir * 0.16;
    if (info.severed) {
      addChopCameraImpulse(info.blowDir, info.radius, true, info.isCrit);
      audio.playChopImpact(info);
    } else if (nowMs - lastSawVibeAt >= 180) {
      lastSawVibeAt = nowMs;
      audio.vibrate(14);
    }
  } else {
    addChopCameraImpulse(info.blowDir, info.radius, info.severed, info.isCrit);
    audio.playChopImpact(info);
  }

  recordPromoEvent('chop', {
    side: info.side,
    radius: info.radius,
    severed: info.severed,
    creaking: info.creaking,
    remainingRatio: info.remainingRatio,
    materialType: info.materialType,
    isCrit: info.isCrit,
    isSaw: isContinuousSaw,
    isWorldTree: activeTree?.species.id === 'world_tree',
  });
  vfx.spawnChopBurst(activeTree, info, isContinuousSaw);

  if (activeTree?.species.id === 'world_tree') {
    updateWorldTreeBar();
  }

  // Sweet-Spot Critical Cleave reward & fiery/celestial/chainsaw sparks!
  if (info.isCrit) {
    if (!isContinuousSaw || nowMs - lastSawCritAudioAt >= 230) {
      lastSawCritAudioAt = nowMs;
      audio.playCritChime();
    }
    vfx.spawnCritBurst(info.impactWorld, info.blowDir, currentTier.sparkColor, !isContinuousSaw);
    if (PROMO_MODE && promoShowPopups) {
      const critLabel =
        info.materialType === 'iron'
          ? prog.t('ironCritWord')
          : info.materialType === 'stone'
            ? prog.t('stoneCritWord')
            : prog.t('critWord');
      if (!isContinuousSaw || activeTree.chopsDone % 3 === 1) {
        spawnFloatingPop(critLabel, info.impactWorld, 'crit');
      }
    } else if (!PROMO_MODE) {
      const bonus = prog.critWoodBonus;
      const { gained, justAffordedNextAxe, justAffordedSkill } = prog.addWood(bonus);
      const critLabel =
        info.materialType === 'iron'
          ? prog.t('ironCritWord')
          : info.materialType === 'stone'
            ? prog.t('stoneCritWord')
            : prog.t('critWord');
      if (!isContinuousSaw) {
        spawnFloatingPop(`${critLabel} +${gained}`, info.impactWorld, 'crit');
        refreshHud();
      } else {
        pendingSawPopWood += gained;
        woodCountEl.textContent = String(prog.state.wood);
        if (nowMs - lastSawPopAt >= 260) {
          lastSawPopAt = nowMs;
          spawnFloatingPop(`${critLabel} +${pendingSawPopWood}`, info.impactWorld, 'crit');
          pendingSawPopWood = 0;
        }
        if (justAffordedNextAxe || justAffordedSkill || nowMs - lastSawHudAt >= 280) {
          lastSawHudAt = nowMs;
          refreshHud();
        }
      }
      if (justAffordedNextAxe) notifyNextAxeReady();
      else if (justAffordedSkill) notifySkillUpgradeReady();
    }
  } else if (currentTier.embers && info.materialType === 'wood' && (!isContinuousSaw || info.severed)) {
    vfx.spawnCritBurst(info.impactWorld, info.blowDir, currentTier.sparkColor, false);
  }

  if (info.severed) {
    stopChainsawSawing();
    gamePhase = 'watching_fall';
    fallWatchTimer = 0;
    treeHasCrashed = false;
    bufferedChop = null;

    if (PROMO_MODE && activeTree?.species.id === 'world_tree') {
      slowMoTimer = 0.45;
      vfx.spawnCritBurst(info.impactWorld, info.blowDir, 0xffd75e, true);
      vfx.spawnCritBurst(info.impactWorld, -info.blowDir, 0xfff2a8, true);
      updateWorldTreeBar();
    }

    if (!PROMO_MODE) {
      const wasWorldTree = activeTree?.species.id === 'world_tree';
      if (wasWorldTree) {
        slowMoTimer = 0.55;
        vfx.spawnCritBurst(info.impactWorld, info.blowDir, 0xffd75e, true);
        vfx.spawnCritBurst(info.impactWorld, -info.blowDir, 0xfff2a8, true);
        // Reveal trail ahead smoothly as the fallen World Tree opens the horizon
        for (const t of treeQueue) t.group.visible = true;
      } else if (info.isBoss) {
        slowMoTimer = 0.28;
        vfx.spawnCritBurst(info.impactWorld, info.blowDir, 0xffd378, true);
      }

      const reward = info.woodReward;
      const { gained, justAffordedNextAxe, justAffordedSkill, biomeChanged, newBiome, blockedByLockedAxe } = prog.recordTreeFelled(reward);
      const multTag = prog.woodMultiplier > 1 ? ` (×${prog.woodMultiplier})` : '';
      spawnFloatingPop(`+${gained} ${prog.t('woodUnit')}${multTag}`, info.impactWorld, 'timber');
      refreshHud();
      if (wasWorldTree) {
        pendingVictoryModal = true;
        world.setBiome(newBiome, false);
        audio.playBiomeFanfare();
        showMilestoneBanner(prog.t('worldTreeFallenKicker'), prog.t('worldTreeFallenTitle'), 3600);
      } else if (biomeChanged) {
        // Automatically transition into the next unlocked biome stretch cleanly!
        world.setBiome(newBiome, false);
        audio.playBiomeFanfare();
        showMilestoneBanner(prog.t('zoneUnlock'), newBiome.name[prog.lang], 3000);
      } else if (justAffordedNextAxe) {
        notifyNextAxeReady();
      } else if (justAffordedSkill) {
        notifySkillUpgradeReady();
      } else if (blockedByLockedAxe) {
        const nextAxe = prog.nextAxeToBuy;
        const nextBiome = prog.nextLockedBiome;
        if (nextAxe && nextBiome) {
          showMilestoneBanner(
            prog.t('bossNeedAxeKicker'),
            prog.t('bossNeedAxeTitle')(nextAxe.name[prog.lang], nextBiome.name[prog.lang]),
            3000
          );
        }
      }
    }
  }
}

function executeChop(side, hitY = 1.04) {
  if (!activeTree || activeTree.severed) return;

  totalSwingsEver += 1;
  if (totalSwingsEver === 2 && swipeHint && !PROMO_MODE) {
    swipeHintLabel.textContent = prog.t('hintKnot');
  } else if (totalSwingsEver >= 4 && swipeHint && !swipeHint.classList.contains('hidden')) {
    swipeHint.classList.add('hidden');
  }

  const currentTier = prog.currentAxe;
  if (currentTier.isChainsaw) {
    // True Chainsaw thrust-burst on tap/swipe: thrusts straight into the cut & rips 3 rapid bites (NO axe swing!)
    chainsawBurstTimer = 0.28;
    chainsawBurstSide = side;
    chainsawBurstHitY = hitY;
    if (!isChainsawSawingNow) {
      sawTickTimer = 0.085;
    }
    return;
  }

  audio.playWhoosh(side);
  recordPromoEvent('whoosh', { side });

  const biteDur = THREE.MathUtils.clamp(0.034 + activeTree.radius * 0.042, 0.036, 0.062);
  const heightNorm = THREE.MathUtils.clamp((hitY - 1.05) / 0.82, -1.0, 1.15);
  const swingSpeed = PROMO_MODE ? 1.0 : prog.swingSpeed;

  axe.startSwing(side, biteDur, heightNorm, swingSpeed, (impactSide) => {
    processImpact(impactSide, hitY, 1.0, false);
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
let lastSwipeDir = 0;
let heldKeySide = null;

const SWIPE_THRESHOLD = 30;
const LONG_PRESS_MS = 210;

canvas.addEventListener('pointerdown', (e) => {
  if (drawerOpen || victoryOpen) return;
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

  // Chainsaw responds INSTANTLY on finger-down like squeezing a real throttle trigger!
  if (prog.currentAxe.isChainsaw) {
    if (!pendingVictoryModal && gamePhase === 'watching_fall' && treeHasCrashed && fallWatchTimer > 0.35) {
      advanceToNextTree();
    } else if (gamePhase === 'chopping' && activeTree && !activeTree.severed) {
      chainsawTriggerDown = true;
      chainsawBurstTimer = 0.24;
      chainsawBurstSide = e.clientX < window.innerWidth * 0.5 ? 'left' : 'right';
      chainsawBurstHitY = screenYToTrunkHitY(e.clientY);
      if (!isChainsawSawingNow) {
        sawTickTimer = 0.085;
      }
      totalSwingsEver += 1;
      if (totalSwingsEver === 2 && swipeHint && !PROMO_MODE) {
        swipeHintLabel.textContent = prog.t('hintKnot');
      } else if (totalSwingsEver >= 4 && swipeHint && !swipeHint.classList.contains('hidden')) {
        swipeHint.classList.add('hidden');
      }
    }
  }

  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (drawerOpen || !pointerActive || e.pointerId !== pointerId) return;
  currentX = e.clientX;
  currentY = e.clientY;

  // When Chainsaw is equipped, finger movement directly guides the live roaring saw bar (no axe swipe triggers!)
  if (prog.currentAxe.isChainsaw) {
    if (chainsawTriggerDown) {
      chainsawBurstSide = e.clientX < window.innerWidth * 0.5 ? 'left' : 'right';
      chainsawBurstHitY = screenYToTrunkHitY(e.clientY);
    }
    return;
  }

  if (isLongPressing) return;

  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  if (axe && !axe.isSwinging && !prog.currentAxe.isChainsaw) {
    axe.setDragPreview(dx / 85);
  }

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (!hasSwiped) {
    if (absX >= SWIPE_THRESHOLD && absX >= absY * 0.7) {
      const dir = dx > 0 ? 1 : -1;
      const midY = (startY + e.clientY) * 0.5;
      const hitY = screenYToTrunkHitY(midY);
      requestChop(dir > 0 ? 'left' : 'right', hitY);
      hasSwiped = true;
      lastSwipeDir = dir;
      startX = e.clientX;
      startY = e.clientY;
    }
  } else {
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

  const wasLongPressing = isLongPressing;
  if (prog.currentAxe.isChainsaw) {
    // Smooth coast-down grace window (0.22s): rapid taps stay locked seamlessly in the cut without recoiling!
    chainsawTriggerDown = false;
    if (isChainsawSawingNow && gamePhase === 'chopping' && activeTree && !activeTree.severed) {
      chainsawBurstTimer = Math.max(chainsawBurstTimer, 0.22);
    }
  } else if (!drawerOpen && !victoryOpen && !hasSwiped && !isLongPressing && elapsedMs < 340 && Math.hypot(dx, dy) < SWIPE_THRESHOLD) {
    const side = e.clientX < window.innerWidth * 0.5 ? 'left' : 'right';
    const hitY = screenYToTrunkHitY(e.clientY);
    requestChop(side, hitY);
  }

  pointerActive = false;
  pointerId = null;
  isLongPressing = false;
  if (wasLongPressing && !prog.currentAxe.isChainsaw) {
    stopChainsawSawing(true);
  }
  if (axe) axe.setDragPreview(0);
}

canvas.addEventListener('pointerup', handlePointerEnd);
canvas.addEventListener('pointercancel', handlePointerEnd);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && drawerOpen) {
    closeForgeDrawer();
    return;
  }
  if (drawerOpen || victoryOpen) return;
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
    ((e.code === 'KeyA' || e.code === 'ArrowLeft') && heldKeySide === 'left') ||
    ((e.code === 'KeyD' || e.code === 'ArrowRight') && heldKeySide === 'right') ||
    (e.code === 'Space' && heldKeySide === 'alt')
  ) {
    heldKeySide = null;
    if (chainsawBurstTimer <= 0) stopChainsawSawing(false);
  }
});

// ==========================================
// Main Animation & Physics Loop
// ==========================================
const timer = new THREE.Timer();
timer.connect(document);

function updateCameraShake(dt, elapsed) {
  const safeDt = Math.min(dt, 0.05);
  const subSteps = Math.max(1, Math.ceil(safeDt / (1 / 120)));
  const h = safeDt / subSteps;
  const kPos = 220;
  const dPos = 18;
  for (let s = 0; s < subSteps; s++) {
    camShake.velX += (-kPos * camShake.posX - dPos * camShake.velX) * h;
    camShake.posX += camShake.velX * h;

    camShake.velY += (-180 * camShake.posY - 15 * camShake.velY) * h;
    camShake.posY += camShake.velY * h;

    camShake.velRollZ += (-210 * camShake.rollZ - 17 * camShake.velRollZ) * h;
    camShake.rollZ += camShake.velRollZ * h;

    camShake.velPitchX += (-195 * camShake.pitchX - 16 * camShake.velPitchX) * h;
    camShake.pitchX += camShake.velPitchX * h;

    camShake.fovVel += (-260 * camShake.fovPunch - 20 * camShake.fovVel) * h;
    camShake.fovPunch += camShake.fovVel * h;
  }

  camShake.posX = THREE.MathUtils.clamp(camShake.posX, -0.22, 0.22);
  camShake.posY = THREE.MathUtils.clamp(camShake.posY, -0.22, 0.22);
  camShake.rollZ = THREE.MathUtils.clamp(camShake.rollZ, -0.18, 0.18);
  camShake.pitchX = THREE.MathUtils.clamp(camShake.pitchX, -0.16, 0.16);
  camShake.fovPunch = THREE.MathUtils.clamp(camShake.fovPunch, -4, 6);

  camShake.trauma = Math.max(0, camShake.trauma - safeDt * 2.15);
  const shakePow = camShake.trauma * camShake.trauma;

  const hfX = Math.sin(elapsed * camShake.traumaFreq * 1.13) * 0.042 * shakePow;
  const hfY = Math.cos(elapsed * camShake.traumaFreq * 1.37) * 0.048 * shakePow;
  const hfRoll = Math.sin(elapsed * camShake.traumaFreq * 0.91 + 1.3) * 0.036 * shakePow;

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

function stepFrame(rawDt, elapsed) {
  // Brief cinematic slow-motion snap on Milestone Boss Titan felling!
  let dt = rawDt;
  if (slowMoTimer > 0) {
    slowMoTimer = Math.max(0, slowMoTimer - rawDt);
    dt = rawDt * 0.34;
  }

  if (assets && assets.foliageWindUniform) {
    assets.foliageWindUniform.value = elapsed;
  }

  // Long-press continuous chopping OR instant-throttle Chainsaw live sawing!
  const chainsawEquipped = Boolean(prog.currentAxe.isChainsaw);
  let wantsContinuousSaw = false;
  let sawSide = 'right';
  let sawHitY = 1.04;

  const modalOpen = drawerOpen || victoryOpen;
  if (PROMO_MODE && promoSawActive && chainsawEquipped && gamePhase === 'chopping' && activeTree && !activeTree.severed) {
    wantsContinuousSaw = true;
    sawSide = promoSawSide;
    sawHitY = promoSawHitY;
  } else if (chainsawEquipped) {
    if (!modalOpen && (chainsawTriggerDown || pointerActive) && gamePhase === 'chopping' && activeTree && !activeTree.severed) {
      wantsContinuousSaw = true;
      sawSide = currentX < window.innerWidth * 0.5 ? 'left' : 'right';
      sawHitY = screenYToTrunkHitY(currentY);
      chainsawBurstSide = sawSide;
      chainsawBurstHitY = sawHitY;
    } else if (!modalOpen && heldKeySide && gamePhase === 'chopping' && activeTree && !activeTree.severed) {
      wantsContinuousSaw = true;
      sawSide = heldKeySide === 'alt' ? 'right' : heldKeySide;
      sawHitY = 1.04;
      chainsawBurstSide = sawSide;
      chainsawBurstHitY = sawHitY;
    } else if (!modalOpen && !pendingVictoryModal && pointerActive && gamePhase === 'watching_fall' && treeHasCrashed && fallWatchTimer > 0.5) {
      advanceToNextTree();
    }
  } else if (!modalOpen && pointerActive && !hasSwiped) {
    if (!isLongPressing && performance.now() - startTime >= LONG_PRESS_MS) {
      isLongPressing = true;
      if (axe) axe.setDragPreview(0);
    }
    if (isLongPressing) {
      const holdSide = currentX < window.innerWidth * 0.5 ? 'left' : 'right';
      const holdHitY = screenYToTrunkHitY(currentY);
      if (gamePhase === 'chopping' && activeTree && !activeTree.severed) {
        if (axe && !axe.isSwinging) {
          executeChop(holdSide, holdHitY);
        }
      } else if (!pendingVictoryModal && gamePhase === 'watching_fall' && treeHasCrashed && fallWatchTimer > 0.5) {
        advanceToNextTree();
      }
    }
  } else if (!modalOpen && heldKeySide && gamePhase === 'chopping' && activeTree && !activeTree.severed && axe && !axe.isSwinging) {
    const kSide =
      heldKeySide === 'alt'
        ? (lastAltSide = lastAltSide === 'left' ? 'right' : 'left')
        : heldKeySide;
    executeChop(kSide, 1.04);
  }

  // Tick active Chainsaw tap/swipe thrust-burst timer
  if (chainsawBurstTimer > 0) {
    chainsawBurstTimer = Math.max(0, chainsawBurstTimer - rawDt);
    if (!wantsContinuousSaw && chainsawEquipped && !modalOpen && gamePhase === 'chopping' && activeTree && !activeTree.severed) {
      wantsContinuousSaw = true;
      sawSide = chainsawBurstSide;
      sawHitY = chainsawBurstHitY;
    }
  }

  if (wantsContinuousSaw && activeTree && !activeTree.severed) {
    const heightNorm = THREE.MathUtils.clamp((sawHitY - 1.05) / 0.82, -1.0, 1.15);
    if (!isChainsawSawingNow) {
      isChainsawSawingNow = true;
      sawTickTimer = 0.085; // immediate first bite!
      audio.startChainsawLoop(activeTree.materialType);
    }
    if (axe) axe.setChainsawSawing(true, sawSide, heightNorm);
    const tempoMult = 1 + prog.state.skills.tempo * 0.08;
    const tickInterval = 0.095 / tempoMult;
    sawTickTimer += rawDt;
    if (sawTickTimer >= tickInterval) {
      sawTickTimer -= tickInterval;
      processImpact(sawSide, sawHitY, 1.0, true);
    }
  } else {
    stopChainsawSawing(false);
  }

  if (bufferedChop && gamePhase === 'chopping' && axe && !axe.isSwinging) {
    const next = bufferedChop;
    bufferedChop = null;
    executeChop(next.side, next.hitY);
  }

  if (activeTree) activeTree.update(dt, elapsed);
  for (const t of treeQueue) t.update(dt, elapsed);
  for (const t of fallenTrees) t.update(dt, elapsed);

  let walkBobY = 0;
  let walkBobX = 0;
  let walkRoll = 0;

  if (gamePhase === 'watching_fall') {
    fallWatchTimer += dt;
    if (pendingVictoryModal) {
      // Wait for the colossal Golden World Tree to crash onto the earth, then present the Victory screen!
      if ((treeHasCrashed && fallWatchTimer > 1.35) || fallWatchTimer > 4.2) {
        showVictoryOverlay();
      }
    } else if (!victoryOpen && ((treeHasCrashed && fallWatchTimer > 1.05) || fallWatchTimer > 3.2)) {
      advanceToNextTree();
    }
  } else if (gamePhase === 'walking') {
    walkProgress = Math.min(1, walkProgress + dt / walkDuration);
    const t = walkProgress;
    const ease = t * t * t * (t * (t * 6 - 15) + 10);

    playerPos.lerpVectors(walkStartPos, walkEndPos, ease);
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

  if (axe) {
    axe.setWalkBob(gamePhase === 'walking', dt);
    axe.update(dt, elapsed, isPortrait);
  }

  if (vfx) vfx.update(dt, elapsed);
  if (world) world.update(playerPos.z, elapsed, rawDt);

  const sh = updateCameraShake(rawDt, elapsed);
  const breathY = Math.sin(elapsed * 1.8) * 0.006;

  camera.position.set(
    playerPos.x + walkBobX + sh.offX,
    playerPos.y + breathY + walkBobY + sh.offY,
    playerPos.z
  );

  if (activeTree) {
    const focusY =
      activeTree.species.id === 'world_tree'
        ? (isPortrait ? 6.2 : 2.65)
        : 1.28 + Math.min(0.62, activeTree.radius * 0.42);
    const baseAim = computeAimAngles(
      playerPos,
      activeTree.group.position.x,
      focusY,
      activeTree.group.position.z
    );

    if (gamePhase === 'watching_fall') {
      const leanTrack = Math.min(1, activeTree.fallAngle / 1.45);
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

    const turnLambda =
      gamePhase === 'watching_fall' ? 3.8 : gamePhase === 'walking' ? 3.4 : 7.0;
    currentYaw = dampAngle(currentYaw, targetYaw, turnLambda, rawDt);
    currentPitch = THREE.MathUtils.damp(currentPitch, targetPitch, turnLambda, rawDt);
  }

  camera.rotation.y = currentYaw;
  camera.rotation.x = currentPitch + sh.pitch;
  camera.rotation.z = walkRoll + sh.roll;

  const targetFov = baseFov + camShake.fovPunch;
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }

  renderer.render(scene, camera);
}

// Automatic mobile thermal / FPS guard: smoothly trims pixel ratio if GPU ever gets hot!
let perfWindowSec = 0;
let perfFrames = 0;

function animate() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const elapsed = timer.getElapsed();
  if (IS_MOBILE && !drawerOpen && !victoryOpen) {
    perfWindowSec += dt;
    perfFrames += 1;
    if (perfWindowSec >= 2.0) {
      const avgFps = perfFrames / perfWindowSec;
      if (avgFps < 38 && currentMobileDprCap > 1.15) {
        currentMobileDprCap = Math.max(1.15, +(currentMobileDprCap - 0.15).toFixed(2));
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentMobileDprCap));
      } else if (avgFps > 55 && currentMobileDprCap < 1.55) {
        currentMobileDprCap = Math.min(1.55, +(currentMobileDprCap + 0.1).toFixed(2));
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentMobileDprCap));
      }
      perfWindowSec = 0;
      perfFrames = 0;
    }
  }
  stepFrame(dt, elapsed);
}

// ==========================================
// Bootstrap & Asset Init
// ==========================================
async function init() {
  assets = await loadGameAssets(renderer, {
    onHdriReady: (env) => {
      scene.environment = env;
    },
    onAxeReady: (axeScene) => {
      if (axe) axe.setBaseModel(axeScene);
    },
  });
  world = new ForestWorld(scene, assets, IS_MOBILE);
  vfx = new ImpactVfx(scene, assets, IS_MOBILE);
  axe = new FirstPersonAxe(camera, assets.axeScene, assets.barkMaterials.iron_steel);

  // Optional deep-link ?biome=stone|iron and ?try=chainsaw for instant testing!
  if (!PROMO_MODE) {
    const qBiome = (urlParams.get('biome') || '').toLowerCase();
    if (qBiome) {
      const matchIdx = BIOMES.findIndex((b) => b.id === qBiome || b.id.startsWith(qBiome));
      if (matchIdx >= 0) prog.travelToBiome(matchIdx, true);
    }
    const qTry = (urlParams.get('try') || '').toLowerCase();
    if (qTry === 'chainsaw') {
      const csIdx = AXE_TIERS.findIndex((t) => t.isChainsaw);
      if (csIdx >= 0) {
        prog.state.unlockedAxeTier = Math.max(prog.state.unlockedAxeTier, csIdx);
        prog.state.equippedAxeTier = csIdx;
      }
    }
    world.setBiome(prog.currentBiome, true);
    axe.applyTier(prog.currentAxe, false);
  }

  for (let i = 0; i < MAX_QUEUED_TREES + 1; i++) {
    spawnNextTreeInQueue();
  }

  activeTree = treeQueue.shift();
  activeTree.group.visible = true;
  syncWorldTreeSoloVista();
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const standDist = activeTree.getStandDistance(aspect);
  playerPos.set(activeTree.group.position.x, 1.56, activeTree.group.position.z + standDist);
  const initAim = computeAimAngles(
    playerPos,
    activeTree.group.position.x,
    activeTree.species.id === 'world_tree'
      ? (aspect < 0.92 ? 6.2 : 2.65)
      : 1.28 + Math.min(0.62, activeTree.radius * 0.42),
    activeTree.group.position.z
  );
  currentYaw = targetYaw = initAim.yaw;
  currentPitch = targetPitch = initAim.pitch;

  updateCameraProjection();
  refreshHud();

  window.__CHOP_GAME__ = {
    chop: (side, hitY) => requestChop(side, hitY),
    getState: () => ({
      phase: gamePhase,
      species: activeTree?.species.id,
      isBoss: activeTree?.isBoss,
      weakSpot: activeTree?.weakSpot,
      radius: activeTree?.radius,
      totalChops: activeTree?.totalChops,
      chopsDone: activeTree?.chopsDone,
      dL: activeTree?.dL,
      dR: activeTree?.dR,
      severed: activeTree?.severed,
      fallAngle: activeTree?.fallAngle,
      treeState: activeTree?.state,
      wood: prog.state.wood,
      treesFelled: prog.state.treesFelled,
      biome: prog.currentBiome.id,
      axeTier: prog.currentAxe.id,
      yaw: currentYaw,
      pitch: currentPitch,
      walkProgress,
      spawnedCount,
    }),
  };

  if (PROMO_MODE) {
    if (swipeHint) swipeHint.style.display = 'none';
    if (soundBtn) soundBtn.style.display = 'none';
    if (hudTop) hudTop.style.display = 'none';
    if (forgeBtn) forgeBtn.style.display = 'none';
    if (firstAxeArrow) firstAxeArrow.style.display = 'none';
    if (worldTreeBar) worldTreeBar.style.display = 'none';
    if (victoryBackdrop) victoryBackdrop.style.display = 'none';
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
      setSaw: (active, side = 'right', hitY = 1.04) => {
        promoSawActive = Boolean(active);
        promoSawSide = side;
        promoSawHitY = hitY;
        if (!active) stopChainsawSawing(true);
      },
      setStage: ({
        biomeId = 'morning_pine',
        axeId = 'iron',
        speciesId = 'young_pine',
        totalChops = null,
        enableWeakSpot = true,
        showWorldBar = false,
        showPopups = true,
      } = {}) => {
        stopChainsawSawing(true);
        promoSawActive = false;
        promoShowWorldBar = Boolean(showWorldBar);
        promoShowPopups = Boolean(showPopups);
        victoryOpen = false;
        if (victoryBackdrop) {
          victoryBackdrop.hidden = true;
          victoryBackdrop.style.display = 'none';
        }

        const bIdx = Math.max(0, BIOMES.findIndex((b) => b.id === biomeId));
        const biome = BIOMES[bIdx];
        prog.travelToBiome(bIdx, true);
        world.setBiome(biome, true);

        const aIdx = Math.max(0, AXE_TIERS.findIndex((t) => t.id === axeId));
        prog.state.unlockedAxeTier = Math.max(prog.state.unlockedAxeTier, aIdx);
        prog.state.equippedAxeTier = aIdx;
        axe.applyTier(prog.currentAxe, false);

        if (activeTree) {
          scene.remove(activeTree.group);
          activeTree.dispose();
          activeTree = null;
        }
        while (treeQueue.length > 0) {
          const old = treeQueue.shift();
          scene.remove(old.group);
          old.dispose();
        }
        while (fallenTrees.length > 0) {
          const old = fallenTrees.shift();
          scene.remove(old.group);
          old.dispose();
        }

        const sp = TREE_SPECIES.find((s) => s.id === speciesId) || TREE_SPECIES[1];
        const treePos = new THREE.Vector3(0, 0, -3.4);
        activeTree = new ChoppableTree(sp, treePos, assets, {
          isBoss: sp.id === 'world_tree' || sp.id === 'iron_titan' || sp.id === 'quartz_colossus',
          bossName: biome.bossName,
          toughness: 1.0,
          disableWeakSpot: !enableWeakSpot,
          isMobile: false,
        });
        if (totalChops !== null) activeTree.totalChops = totalChops;
        scene.add(activeTree.group);
        nextSpawnZ = -18;
        gamePhase = 'chopping';
        fallWatchTimer = 0;
        treeHasCrashed = false;
        bufferedChop = null;
        slowMoTimer = 0;

        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const standDist = activeTree.getStandDistance(aspect);
        playerPos.set(0, 1.56, treePos.z + standDist);
        const aim = computeAimAngles(
          playerPos,
          0,
          sp.id === 'world_tree'
            ? (aspect < 0.92 ? 6.2 : 2.65)
            : 1.28 + Math.min(0.62, activeTree.radius * 0.42),
          treePos.z
        );
        currentYaw = targetYaw = aim.yaw;
        currentPitch = targetPitch = aim.pitch;
        updateCameraProjection();
        updateWorldTreeBar();
        stepFrame(1 / 60, promoElapsed);
        return window.__CHOP_GAME__.getState();
      },
      showForgeDrawer: (show = true, wood = 650, unlockedTier = 4) => {
        if (!forgeBackdrop) return;
        if (show) {
          prog.state.wood = wood;
          prog.state.treesFelled = 18;
          prog.state.unlockedAxeTier = unlockedTier;
          prog.state.equippedAxeTier = unlockedTier;
          renderForgeDrawer();
          forgeBackdrop.hidden = false;
          forgeBackdrop.style.display = 'flex';
        } else {
          forgeBackdrop.hidden = true;
          forgeBackdrop.style.display = 'none';
        }
      },
      showVictoryCard: (treesFelled = 24, wood = 960) => {
        if (!victoryBackdrop) return;
        victoryOpen = true;
        victoryKickerEl.textContent = prog.t('worldTreeFallenKicker');
        victoryTitleEl.textContent = prog.t('worldTreeFallenTitle');
        victorySubEl.textContent = prog.t('victorySub');
        victoryFelledValEl.textContent = String(treesFelled);
        victoryFelledLblEl.textContent = prog.t('victoryFelledLbl');
        victoryWoodValEl.textContent = String(wood);
        victoryWoodLblEl.textContent = prog.t('victoryWoodLbl');
        victoryContinueBtn.textContent = prog.t('victoryContinue');
        victoryRestartBtn.textContent = prog.t('victoryRestart');
        victoryBackdrop.hidden = false;
        victoryBackdrop.style.display = 'flex';
        updateWorldTreeBar();
      },
      getState: () => window.__CHOP_GAME__.getState(),
      getEvents: () => promoEvents.slice(),
    };
  } else {
    renderer.setAnimationLoop(animate);

    const dismissVeil = () => {
      if (!loadingVeil || !loadingVeil.parentNode) return;
      loadingVeil.classList.add('done');
      setTimeout(() => loadingVeil.remove(), 650);
    };
    requestAnimationFrame(dismissVeil);
    setTimeout(dismissVeil, 300);
  }
}

init().catch((err) => {
  console.error('Failed to initialize Chop the Tree:', err);
  if (loadingVeil) {
    loadingVeil.innerHTML =
      '<div style="color:#f5ebd6;font-size:14px;text-align:center;padding:24px;">加载遇到波动，请点击刷新页面重试</div>';
    loadingVeil.style.pointerEvents = 'auto';
    loadingVeil.addEventListener('click', () => window.location.reload());
  }
});
