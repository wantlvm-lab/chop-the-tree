import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Curated species & size catalog — ranges from thin 2-3 hit saplings to massive 13-15 hit ancient trees.
 */
export const TREE_SPECIES = [
  {
    id: 'sapling_birch',
    tier: 'small',
    minR: 0.14,
    maxR: 0.19,
    minH: 5.8,
    maxH: 7.4,
    minChops: 2,
    maxChops: 3,
    woodBase: 2,
    barkKey: 'birch',
    woodKey: 'birch',
    canopyType: 'broadleaf',
    leafColors: [0x6da63e, 0x82ba48, 0x99ca58],
    chipColor: 0xf4e3be,
    barkChipColor: 0xd8cfc2,
    whipFreq: 4.5,
    whipAmp: 0.125,
    mass: 0.55,
  },
  {
    id: 'young_pine',
    tier: 'small',
    minR: 0.18,
    maxR: 0.24,
    minH: 6.8,
    maxH: 8.8,
    minChops: 3,
    maxChops: 4,
    woodBase: 3,
    barkKey: 'pine',
    woodKey: 'pine',
    canopyType: 'conifer',
    leafColors: [0x2f5a30, 0x3c6d38, 0x4b7f41],
    chipColor: 0xedd39e,
    barkChipColor: 0x5c4635,
    whipFreq: 4.0,
    whipAmp: 0.105,
    mass: 0.72,
  },
  {
    id: 'autumn_maple',
    tier: 'medium',
    minR: 0.27,
    maxR: 0.36,
    minH: 9.2,
    maxH: 11.8,
    minChops: 5,
    maxChops: 6,
    woodBase: 4,
    barkKey: 'maple',
    woodKey: 'maple',
    canopyType: 'maple',
    leafColors: [0xc45a28, 0xd9802c, 0xe8aa38],
    chipColor: 0xefd7b2,
    barkChipColor: 0x766c61,
    whipFreq: 3.3,
    whipAmp: 0.082,
    mass: 1.05,
  },
  {
    id: 'woodland_oak',
    tier: 'medium',
    minR: 0.31,
    maxR: 0.41,
    minH: 10.2,
    maxH: 13.0,
    minChops: 6,
    maxChops: 7,
    woodBase: 5,
    barkKey: 'oak',
    woodKey: 'oak',
    canopyType: 'broadleaf',
    leafColors: [0x477330, 0x5c8939, 0x6f9b42],
    chipColor: 0xe3c28a,
    barkChipColor: 0x4f4338,
    whipFreq: 3.0,
    whipAmp: 0.072,
    mass: 1.25,
  },
  {
    id: 'tall_cedar',
    tier: 'large',
    minR: 0.44,
    maxR: 0.55,
    minH: 13.8,
    maxH: 16.8,
    minChops: 9,
    maxChops: 11,
    woodBase: 6,
    barkKey: 'cedar',
    woodKey: 'cedar',
    canopyType: 'conifer',
    leafColors: [0x294d2c, 0x356035, 0x45743f],
    chipColor: 0xe4ad7c,
    barkChipColor: 0x6f4733,
    whipFreq: 2.55,
    whipAmp: 0.056,
    mass: 1.75,
  },
  {
    id: 'ancient_redwood',
    tier: 'giant',
    minR: 0.6,
    maxR: 0.74,
    minH: 17.5,
    maxH: 21.2,
    minChops: 12,
    maxChops: 15,
    woodBase: 9,
    barkKey: 'redwood',
    woodKey: 'redwood',
    canopyType: 'conifer',
    leafColors: [0x26482b, 0x325b34, 0x3f6e3c],
    chipColor: 0xd98f66,
    barkChipColor: 0x613524,
    whipFreq: 2.15,
    whipAmp: 0.044,
    mass: 2.45,
  },
  {
    id: 'spirit_titan',
    tier: 'mythic',
    materialType: 'wood',
    minR: 0.66,
    maxR: 0.78,
    minH: 18.5,
    maxH: 22.0,
    minChops: 16,
    maxChops: 20,
    woodBase: 28,
    barkKey: 'spirit',
    woodKey: 'spirit',
    canopyType: 'broadleaf',
    leafColors: [0x4be3c4, 0x7ef7dc, 0xbefcf0],
    chipColor: 0x9ef7e4,
    barkChipColor: 0x34464f,
    whipFreq: 2.05,
    whipAmp: 0.04,
    mass: 2.65,
  },
  // === STONE FOREST SPECIES (Petrified Granite, Basalt & Quartz — very durable!) ===
  {
    id: 'stone_pillar',
    tier: 'stone',
    materialType: 'stone',
    minR: 0.25,
    maxR: 0.34,
    minH: 8.4,
    maxH: 11.2,
    minChops: 14,
    maxChops: 18,
    woodBase: 8,
    barkKey: 'stone_granite',
    woodKey: 'stone_granite',
    canopyType: 'broadleaf',
    leafColors: [0x6f847c, 0x8ea29b, 0xb2c2bc],
    chipColor: 0xc2c8cc,
    barkChipColor: 0x6f757a,
    whipFreq: 6.2,
    whipAmp: 0.022,
    mass: 2.35,
  },
  {
    id: 'basalt_monolith',
    tier: 'stone',
    materialType: 'stone',
    minR: 0.36,
    maxR: 0.48,
    minH: 11.2,
    maxH: 14.5,
    minChops: 20,
    maxChops: 26,
    woodBase: 11,
    barkKey: 'stone_basalt',
    woodKey: 'stone_basalt',
    canopyType: 'conifer',
    leafColors: [0x4c665d, 0x678278, 0x82998e],
    chipColor: 0x7a848a,
    barkChipColor: 0x3b4246,
    whipFreq: 5.8,
    whipAmp: 0.018,
    mass: 2.95,
  },
  {
    id: 'quartz_colossus',
    tier: 'stone_boss',
    materialType: 'stone',
    minR: 0.54,
    maxR: 0.66,
    minH: 15.6,
    maxH: 19.0,
    minChops: 28,
    maxChops: 35,
    woodBase: 16,
    barkKey: 'stone_quartz',
    woodKey: 'stone_quartz',
    canopyType: 'broadleaf',
    leafColors: [0x8cd0d6, 0xb7e4e8, 0xdcf4f7],
    chipColor: 0xd4ecee,
    barkChipColor: 0x8d959b,
    whipFreq: 5.2,
    whipAmp: 0.015,
    mass: 3.55,
  },
  // === IRON FOREST SPECIES (Forged Cast-Iron, Steel & Molten-Core — ultra-tough!) ===
  {
    id: 'iron_sapling',
    tier: 'iron',
    materialType: 'iron',
    minR: 0.26,
    maxR: 0.36,
    minH: 9.0,
    maxH: 12.0,
    minChops: 22,
    maxChops: 28,
    woodBase: 12,
    barkKey: 'iron_cast',
    woodKey: 'iron_cast',
    canopyType: 'conifer',
    leafColors: [0x7e8a96, 0x9aa7b3, 0xbcc7d2],
    chipColor: 0xd9e4ee,
    barkChipColor: 0x474f57,
    whipFreq: 7.5,
    whipAmp: 0.015,
    mass: 3.1,
  },
  {
    id: 'steel_spire',
    tier: 'iron',
    materialType: 'iron',
    minR: 0.38,
    maxR: 0.5,
    minH: 12.6,
    maxH: 16.0,
    minChops: 32,
    maxChops: 40,
    woodBase: 16,
    barkKey: 'iron_steel',
    woodKey: 'iron_steel',
    canopyType: 'broadleaf',
    leafColors: [0x9eb2c4, 0xc3d4e3, 0xe0ebf5],
    chipColor: 0xe6f1fa,
    barkChipColor: 0x5c6873,
    whipFreq: 7.0,
    whipAmp: 0.013,
    mass: 3.7,
  },
  {
    id: 'iron_titan',
    tier: 'iron_boss',
    materialType: 'iron',
    minR: 0.56,
    maxR: 0.68,
    minH: 16.4,
    maxH: 20.0,
    minChops: 42,
    maxChops: 52,
    woodBase: 24,
    barkKey: 'iron_forge',
    woodKey: 'iron_forge',
    canopyType: 'conifer',
    leafColors: [0xc47d4e, 0xe8a463, 0xffd088],
    chipColor: 0xffb366,
    barkChipColor: 0x3b3533,
    whipFreq: 6.4,
    whipAmp: 0.011,
    mass: 4.2,
  },
  // === FINAL STAGE: THE ONE COLOSSAL GOLDEN WORLD TREE (黄金世界之树 / Erdtree × Yggdrasil!) ===
  {
    id: 'world_tree',
    tier: 'world_tree',
    materialType: 'wood',
    minR: 2.65,
    maxR: 2.85,
    minH: 60.0,
    maxH: 66.0,
    minChops: 620,
    maxChops: 680,
    woodBase: 320,
    barkKey: 'world_tree',
    woodKey: 'world_tree',
    canopyType: 'broadleaf',
    leafColors: [0xffd86b, 0xffec99, 0xfff7cc],
    chipColor: 0xffe694,
    barkChipColor: 0x9c6d24,
    whipFreq: 1.25,
    whipAmp: 0.008,
    mass: 6.5,
  },
];

const SPECIES_BY_ID = Object.fromEntries(TREE_SPECIES.map((s) => [s.id, s]));

/**
 * Picks next species weighted by current biome, or spawns the Biome's Monumental Boss Titan!
 */
export function pickSpeciesForBiome(treeNumber, biome, prevId, isBoss = false) {
  if (isBoss && biome && biome.bossSpecies && SPECIES_BY_ID[biome.bossSpecies]) {
    return SPECIES_BY_ID[biome.bossSpecies];
  }
  if (biome?.id === 'morning_pine') {
    if (treeNumber === 0) return SPECIES_BY_ID.young_pine;
    if (treeNumber === 1) return SPECIES_BY_ID.sapling_birch;
    if (treeNumber === 2) return SPECIES_BY_ID.woodland_oak;
  }

  const pool = biome?.speciesPool || [
    { id: 'sapling_birch', w: 0.22 },
    { id: 'young_pine', w: 0.24 },
    { id: 'autumn_maple', w: 0.18 },
    { id: 'woodland_oak', w: 0.2 },
    { id: 'tall_cedar', w: 0.16 },
  ];
  const totalW = pool.reduce((sum, p) => sum + p.w, 0);

  for (let tries = 0; tries < 6; tries++) {
    let r = Math.random() * totalW;
    let pick = SPECIES_BY_ID[pool[0].id];
    for (const entry of pool) {
      r -= entry.w;
      if (r <= 0) {
        pick = SPECIES_BY_ID[entry.id] || pick;
        break;
      }
    }
    if (pick && (pick.id !== prevId || pool.length <= 1)) return pick;
  }
  return SPECIES_BY_ID[pool[treeNumber % pool.length].id] || TREE_SPECIES[0];
}

/**
 * Smart natural sequence picker:
 * First tree is a friendly small tree (fast gratifying first fell),
 * second tree is medium/large (immediate size contrast),
 * then varied mix across small, medium, large, and occasional giant trees.
 */
export function pickNextSpecies(index, prevId) {
  if (index === 0) return TREE_SPECIES[1]; // young_pine (3-4 chops)
  if (index === 1) return TREE_SPECIES[3]; // woodland_oak (6-7 chops)
  if (index === 2) return TREE_SPECIES[0]; // sapling_birch (2-3 chops, quick!)
  if (index === 3) return TREE_SPECIES[4]; // tall_cedar (9-11 chops, big!)

  // Weighted pool favoring rich variety
  const weights = [0.2, 0.2, 0.18, 0.18, 0.14, 0.1];
  for (let tries = 0; tries < 6; tries++) {
    let r = Math.random();
    let pick = TREE_SPECIES[0];
    for (let i = 0; i < TREE_SPECIES.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        pick = TREE_SPECIES[i];
        break;
      }
    }
    if (pick.id !== prevId) return pick;
  }
  return TREE_SPECIES[(index * 5) % TREE_SPECIES.length];
}

/**
 * A single real-time choppable 3D tree with:
 * - Dynamic dual-sided (left & right) carved V-notch wedge geometry exposing inner wood rings
 * - Exact split into rooted stump + upper trunk & canopy pivoted at the wood hinge
 * - 2-stage damped spring trunk whip + lagging canopy shudder on every axe blow
 * - Pre-fall tension lean, jagged fracture splinters, and realistic inverted-pendulum topple + ground bounce
 */
export class ChoppableTree {
  constructor(species, position, assets, options = {}) {
    this.species = species;
    this.materialType = species.materialType || 'wood'; // 'wood' | 'stone' | 'iron'
    this.assets = assets;
    this.seed = Math.random() * 1000;
    this.isBoss = Boolean(options.isBoss);
    this.bossName = options.bossName || null;
    this.toughness = Math.max(1.0, Number(options.toughness) || 1.0);
    this.isMobile = Boolean(options.isMobile);
    this._lastGeoRebuildAt = 0;

    const isWorldTree = species.id === 'world_tree';
    const bossScale = this.isBoss ? (isWorldTree ? 1.04 : 1.24) : 1.0;
    const maxR = isWorldTree ? 3.15 : 0.84;
    this.radius = Math.min(maxR, THREE.MathUtils.lerp(species.minR, species.maxR, Math.random()) * bossScale);
    this.height = THREE.MathUtils.lerp(species.minH, species.maxH, Math.random()) * (this.isBoss && !isWorldTree ? 1.14 : 1.0);

    const baseChops = THREE.MathUtils.lerp(species.minChops, species.maxChops, Math.random());
    // Effective resistance scales gently with biome depth & boss status (World Tree already has epic base durability!)
    this.totalChops = Math.max(2, baseChops * (isWorldTree ? 1.0 : this.toughness * (this.isBoss ? 1.45 : 1.0)));
    this.woodReward = Math.round(
      (species.woodBase || Math.max(2, Math.round(species.minChops * 0.75))) *
        (this.isBoss ? 2.1 : 1.0) *
        (1 + Math.min(1.5, (this.toughness - 1) * 0.2))
    );
    this.cutY = 1.04;

    // Multiple independent horizontal cut bands anywhere along the trunk!
    // Each entry: { y, dL, dR, chops, rAtCut }
    this.cuts = [];
    this.severCut = null;
    this.dL = 0;
    this.dR = 0;
    this.chopsDone = 0;
    this.lastSide = 'left';
    this.hingeX = 0;
    this.severed = false;
    this.state = 'standing'; // 'standing' | 'falling' | 'fallen'

    // Subtle organic trunk personality
    this.rootPhase = Math.random() * Math.PI * 2;
    this.curveX = (Math.random() - 0.5) * 0.35;
    this.curveZ = (Math.random() - 0.5) * 0.25;
    this.bumpSeed = Math.random() * 100;

    // Materials (shared PBR bark + species inner heartwood + realistic botanical foliage)
    this.barkMat = assets.barkMaterials[species.barkKey];
    this.woodMat = assets.heartwoodMaterials[species.woodKey];
    this.foliageMat = assets.foliageMaterials[species.barkKey] || assets.foliageMaterials.oak;
    this.trunkMats = [this.barkMat, this.woodMat];

    // Root container placed in forest world
    this.group = new THREE.Group();
    this.group.position.copy(position);

    // Unbroken single-piece standing tree group (pivots from ground root so ZERO crack can ever appear before sever!)
    this.standingFlexGroup = new THREE.Group();
    this.group.add(this.standingFlexGroup);

    this.standingMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.trunkMats);
    this.standingMesh.castShadow = true;
    this.standingMesh.receiveShadow = true;
    this.standingFlexGroup.add(this.standingMesh);

    // Anchor at y=0 inside standingFlexGroup (canopy built in world-Y so reparenting works at ANY sever height!)
    this.standingCanopyAnchor = new THREE.Group();
    this.standingFlexGroup.add(this.standingCanopyAnchor);

    // Secondary canopy spring wrapper for lagging treetop shudder (reparented into upperFlexGroup on sever)
    this.canopySpringGroup = new THREE.Group();
    this.standingCanopyAnchor.add(this.canopySpringGroup);

    // Split stump + falling upper trunk (kept hidden until the exact severing blow!)
    this.lowerGroup = new THREE.Group();
    this.lowerGroup.visible = false;
    this.group.add(this.lowerGroup);

    this.upperPivot = new THREE.Group();
    this.upperPivot.position.set(0, this.cutY, 0);
    this.upperPivot.visible = false;
    this.group.add(this.upperPivot);

    this.upperFlexGroup = new THREE.Group();
    this.upperPivot.add(this.upperFlexGroup);

    this.lowerMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.trunkMats);
    this.lowerMesh.castShadow = true;
    this.lowerMesh.receiveShadow = true;
    this.lowerGroup.add(this.lowerMesh);

    this.upperMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.trunkMats);
    this.upperMesh.castShadow = true;
    this.upperMesh.receiveShadow = true;
    this.upperFlexGroup.add(this.upperMesh);

    // Splinter groups attached on sever
    this.lowerSplinters = new THREE.Group();
    this.lowerGroup.add(this.lowerSplinters);
    this.upperSplinters = new THREE.Group();
    this.upperFlexGroup.add(this.upperSplinters);

    // Contact shadow blob right under roots
    this._addGroundContactShadow();

    // Build branches & lush canopy
    this._buildCanopy();

    // Build initial unbroken continuous trunk geometry
    // Throttle full trunk BufferGeometry rebuilds during high-speed continuous chainsaw sawing (~7Hz vs 16Hz)
    // to prevent mobile WebGL VBO fragmentation & GC stutter while keeping visual notch growth silky-smooth!
    const nowMs = performance.now();
    const shouldRebuild =
      willSever ||
      !chopOpts.isContinuousSaw ||
      cut.chops <= 1 ||
      nowMs - this._lastGeoRebuildAt >= (this.isMobile ? 160 : 110);
    if (shouldRebuild) {
      this._lastGeoRebuildAt = nowMs;
      this._rebuildTrunkGeometries();
    }

    // Elden Ring Erdtree / Marvel Yggdrasil radiant golden aura, spiraling cosmic veins & golden light!
    if (isWorldTree) {
      this._buildWorldTreeAura();
    }

    // Diegetic glowing weak-spot knot/sweet-spot arc at a consistent height (alternates left <-> right!)
    this.weakSpot = {
      active: !options.disableWeakSpot,
      side: Math.random() > 0.5 ? 'left' : 'right',
      y: 1.04,
    };
    this._buildWeakSpotRing();

    // 2-stage damped spring physics for impact whip & vibration
    this.bendZ = 0;
    this.bendVelZ = 0;
    this.bendX = 0;
    this.bendVelX = 0;
    this.canopyLagZ = 0;
    this.canopyLagVelZ = 0;
    this.canopyLagX = 0;
    this.canopyLagVelX = 0;
    this.shudderTimer = 0;
    this.shudderAmp = 0;
    this.shudderDir = 1;
    this.preLeanAngle = 0;
    this.preLeanDir = 1;

    // Falling rigid-body topple state
    this.fallAxis = new THREE.Vector3(0, 0, -1);
    this.fallDirXZ = new THREE.Vector2(1, -1).normalize();
    this.fallAngle = 0;
    this.fallAngVel = 0;
    this.fallTargetAngle = Math.PI * 0.485;
    this.fallDropY = 0;
    this.fallDropVelY = 0;
    this.hasCrashed = false;
    this.bounceCount = 0;
    this.rollAngle = 0;
    this.rollVel = 0;
    this.crashCallback = null;
  }

  _addGroundContactShadow() {
    const rad = this.radius * 3.8;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(rad * 2, rad * 2),
      new THREE.MeshBasicMaterial({
        map: this.assets.dustTexture,
        color: 0x10180e,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.015;
    this.group.add(plane);
  }

  /**
   * Organic trunk radius at height y and angle theta.
   */
  _trunkRadiusAt(y, theta) {
    const r0 = this.radius;
    const isWT = this.species.id === 'world_tree';
    if (isWT) {
      // Colossal Elden Ring Erdtree / Marvel Yggdrasil braided trunk + 9 massive flaring cathedral roots!
      const rootT = Math.max(0, 1 - Math.max(0, y) / 6.2);
      const lobes = Math.sin(theta * 9 + this.rootPhase) * 0.5 + 0.5;
      const flare = rootT * rootT * (0.42 + 0.34 * lobes);
      const hFrac = THREE.MathUtils.clamp(y / this.height, 0, 1);
      const taper = 1 - hFrac * 0.54;
      // Intertwined helical braided root-strands spiraling up the colossal golden trunk
      const braid =
        1 +
        0.068 * Math.sin(theta * 7 + y * 0.28 + this.rootPhase) +
        0.032 * Math.cos(theta * 11 - y * 0.19 + this.bumpSeed);
      return Math.max(0.15, r0 * (taper + flare) * braid);
    }

    // Root buttress flare near ground
    const rootSpan = 0.85 + r0 * 1.1;
    const rootT = Math.max(0, 1 - Math.max(0, y) / rootSpan);
    const lobes = Math.sin(theta * 5 + this.rootPhase) * 0.5 + 0.5;
    const flare = rootT * rootT * (0.28 + 0.24 * lobes);

    // Natural smooth upward taper
    const hFrac = THREE.MathUtils.clamp(y / this.height, 0, 1);
    const taper = 1 - hFrac * 0.72;

    // Subtle bark organic irregularity
    const organic =
      1 +
      0.032 * Math.sin(theta * 3 + y * 1.1 + this.bumpSeed) +
      0.018 * Math.cos(theta * 7 - y * 2.2 + this.bumpSeed);

    return Math.max(0.03, r0 * (taper + flare) * organic);
  }

  _trunkCenterOffset(y) {
    const t = Math.max(0, (y - 1.0) / Math.max(1, this.height - 1.0));
    return {
      cx: this.curveX * t * t,
      cz: this.curveZ * t * t,
    };
  }

  /**
   * Minimum remaining uncut width ratio [0..1] across all active cut bands
   */
  get remainingRatio() {
    if (this.cuts.length === 0) return 1;
    let minRem = 1;
    for (const c of this.cuts) {
      const maxCut = c.rAtCut * 1.9;
      const rem = THREE.MathUtils.clamp(1 - (c.dL + c.dR) / maxCut, 0, 1);
      if (rem < minRem) minRem = rem;
    }
    return minRem;
  }

  /**
   * Ideal camera standing distance in front of this tree so small saplings
   * and giant redwoods both frame comfortably on mobile portrait & desktop.
   */
  getStandDistance(aspect) {
    const portraitBoost = aspect < 0.8 ? THREE.MathUtils.lerp(1.45, 1.0, (aspect - 0.42) / 0.38) : 1.0;
    if (this.species.id === 'world_tree') {
      // Desktop: keep approved close-up framing (~3.6m in front of bark face).
      // Mobile portrait: compute exact horizontal frustum distance so the full ~7.7m trunk + both V-notches fit cleanly!
      const frontBarkZ = this.radius * 1.4;
      const desktopDist = frontBarkZ + 3.6;
      if (aspect >= 0.92) return desktopDist;
      const portraitFov = THREE.MathUtils.lerp(
        68,
        60,
        THREE.MathUtils.clamp((aspect - 0.44) / 0.48, 0, 1)
      );
      const tanHalfH = Math.tan(THREE.MathUtils.degToRad(portraitFov * 0.5)) * Math.max(0.38, aspect);
      const desiredHalfWidth = this.radius * 1.65;
      return Math.max(desktopDist, desiredHalfWidth / tanHalfH);
    }
    const base = 1.95 + this.radius * 3.15;
    return base * THREE.MathUtils.clamp(portraitBoost, 1.0, 1.48);
  }

  /**
   * Adds the iconic Elden Ring Erdtree / Marvel Yggdrasil golden crown radiance,
   * rising golden star-motes, and sculpted warm golden illumination!
   */
  _buildWorldTreeAura() {
    this.worldTreeAura = new THREE.Group();
    const r = this.radius;
    const h = this.height;

    // 1. Soft radial-faded Golden Erdtree Crown Bloom (zero hard sphere edge!)
    const haloMat = new THREE.SpriteMaterial({
      map: this.assets.dustTexture,
      color: 0xffcc4a,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, h * 0.44, -2.5);
    halo.scale.set(r * 16, r * 12, 1);
    this.worldTreeAura.add(halo);

    // 2. Ascending golden Erdtree grace-sparks & Yggdrasil star-petals orbiting the colossal trunk!
    const starCount = this.isMobile ? 64 : 110;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const y = 0.5 + Math.random() * h * 0.65;
      const dist = this._trunkRadiusAt(y, ang) + 0.45 + Math.random() * 4.8;
      starPos[i * 3] = Math.cos(ang) * dist;
      starPos[i * 3 + 1] = y;
      starPos[i * 3 + 2] = Math.sin(ang) * dist;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xffe896,
      map: this.assets.dustTexture,
      size: 0.36,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.worldTreeStars = new THREE.Points(starGeo, starMat);
    this.worldTreeAura.add(this.worldTreeStars);

    this.standingFlexGroup.add(this.worldTreeAura);
  }

  /**
   * Builds a subtle, diegetic glowing golden/emerald timber-knot arc hugging the target side
   * of the standing trunk. Hitting it triggers a crunchy Sweet-Spot Critical Cleave!
   */
  _buildWeakSpotRing() {
    this.weakSpotGroup = new THREE.Group();
    const isWT = this.species.id === 'world_tree';
    const isSpirit = this.species.id === 'spirit_titan';
    const glowHex = isWT
      ? 0xfff0a0
      : isSpirit
        ? 0x6ef7dc
        : this.materialType === 'iron'
          ? 0xff8a2b
          : this.materialType === 'stone'
            ? 0x7ce6f0
            : this.isBoss
              ? 0xffae38
              : 0xffd97a;

    // Half-arc band hugging the target side (-X for left, +X for right) facing the player (+Z)
    const tubeR = isWT ? 0.045 : 0.014;
    const arcGeo = new THREE.TorusGeometry(this.radius + 0.035, tubeR, 8, isWT ? 34 : 20, Math.PI * 0.85);
    this.weakSpotMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.weakArc = new THREE.Mesh(arcGeo, this.weakSpotMat);
    this.weakArc.rotation.x = Math.PI * 0.5;
    this.weakSpotGroup.add(this.weakArc);

    // Bright sap-knot core jewel facing the player on the target flank
    const knotGeo = new THREE.OctahedronGeometry(0.042 + this.radius * 0.04, 1);
    knotGeo.scale(0.65, 1.1, 0.65);
    this.weakKnotMat = new THREE.MeshBasicMaterial({
      color: 0xfff6d8,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.weakKnot = new THREE.Mesh(knotGeo, this.weakKnotMat);
    this.weakSpotGroup.add(this.weakKnot);

    this.weakSpotGroup.visible = this.weakSpot.active;
    this.standingFlexGroup.add(this.weakSpotGroup);
    this._syncWeakSpotTransform();
  }

  _syncWeakSpotTransform() {
    if (!this.weakSpotGroup) return;
    if (!this.weakSpot.active || this.severed) {
      this.weakSpotGroup.visible = false;
      return;
    }
    const y = this.weakSpot.y;
    const { cx, cz } = this._trunkCenterOffset(y);
    const rNow = this._trunkRadiusAt(y, 0);
    const scaleR = (rNow + 0.016) / (this.radius + 0.018);

    this.weakSpotGroup.visible = true;
    this.weakSpotGroup.position.set(cx, y, cz);
    this.weakArc.scale.set(scaleR, scaleR, 1);

    // Orient arc cleanly around the left (-X, front-left) or right (+X, front-right) flank
    if (this.species.id === 'world_tree') {
      // Keep the glowing golden Erdtree rune-knot prominently on the close front-left / front-right face!
      if (this.weakSpot.side === 'left') {
        this.weakArc.rotation.z = Math.PI * 0.48;
        this.weakKnot.position.set(-rNow * 0.42, 0, rNow * 0.93);
      } else {
        this.weakArc.rotation.z = -Math.PI * 0.32;
        this.weakKnot.position.set(rNow * 0.42, 0, rNow * 0.93);
      }
    } else if (this.weakSpot.side === 'left') {
      // Torus lies in XY before Rx(pi/2) -> after Rx(pi/2) angle 0 is +X, pi/2 is +Z, pi is -X
      this.weakArc.rotation.z = Math.PI * 0.58;
      this.weakKnot.position.set(-(rNow + 0.02), 0, rNow * 0.42);
    } else {
      this.weakArc.rotation.z = -Math.PI * 0.42;
      this.weakKnot.position.set(rNow + 0.02, 0, rNow * 0.42);
    }
  }

  _relocateWeakSpot(prevSide) {
    // Stay strictly at the exact same height and alternate left <-> right (no awkward vertical jumping!)
    this.weakSpot.side = prevSide === 'left' ? 'right' : 'left';
    this._syncWeakSpotTransform();
  }

  /**
   * Apply a horizontal axe chop at ANY vertical height `hitY` from 'left' (L->R) or 'right' (R->L).
   * Scales bite by `power` and awards Sweet-Spot Critical Cleaves when hitting the glowing timber knot!
   */
  applyChop(side, hitY = 1.04, onCrash = null, chopOpts = {}) {
    if (this.severed) return null;

    this.lastSide = side;
    this.chopsDone += 1;

    const minCutY = 0.34;
    const maxCutY = Math.min(this.height * 0.44, 2.08);
    const targetY = THREE.MathUtils.clamp(Number.isFinite(hitY) ? hitY : 1.04, minCutY, maxCutY);

    // Check Sweet-Spot Weak-Point Critical Hit!
    let isCrit = false;
    const critTol = 0.3 + this.radius * 0.32;
    if (
      this.weakSpot.active &&
      side === this.weakSpot.side &&
      Math.abs(targetY - this.weakSpot.y) <= critTol
    ) {
      isCrit = true;
    }

    // Find an existing cut band close to targetY, or create a brand-new cut band right where player chopped!
    const mergeDist = Math.max(0.2, this.radius * 0.65);
    let cut = null;
    let bestDist = Infinity;
    for (const c of this.cuts) {
      const d = Math.abs(c.y - targetY);
      if (d < mergeDist && d < bestDist) {
        bestDist = d;
        cut = c;
      }
    }

    if (!cut) {
      const rAtCut = this._trunkRadiusAt(targetY, 0);
      cut = { y: targetY, dL: 0, dR: 0, chops: 0, rAtCut };
      this.cuts.push(cut);
      this.cuts.sort((a, b) => a.y - b.y);
    } else if (cut.chops === 1) {
      cut.y = THREE.MathUtils.clamp(THREE.MathUtils.lerp(cut.y, targetY, 0.2), minCutY, maxCutY);
      cut.rAtCut = this._trunkRadiusAt(cut.y, 0);
    }

    cut.chops += 1;

    const power = Math.max(0.5, Number(chopOpts.power) || 1.0);
    const critMult = isCrit ? Math.max(1.8, Number(chopOpts.critMultiplier) || 2.1) : 1.0;

    // Bite depth scales directly with Axe Tier + Sharpness + Sweet-Spot Crit!
    const rBand = cut.rAtCut;
    const maxTotalCut = rBand * 1.9;
    const localResistance = Math.max(1.8, this.totalChops * (rBand / this.radius));
    const avgBite = (maxTotalCut / localResistance) * power * critMult;
    const bite = avgBite * (0.94 + Math.random() * 0.12);

    if (side === 'left') {
      cut.dL += bite;
    } else {
      cut.dR += bite;
    }

    const sum = cut.dL + cut.dR;
    const willSever = sum >= maxTotalCut * 0.93;
    if (sum > maxTotalCut) {
      const overshoot = sum - maxTotalCut;
      if (side === 'left') cut.dL = Math.max(0, cut.dL - overshoot);
      else cut.dR = Math.max(0, cut.dR - overshoot);
    }

    const xMin = -rBand + cut.dL;
    const xMax = rBand - cut.dR;
    const cutHingeX = THREE.MathUtils.clamp((xMin + xMax) * 0.5, -rBand * 0.82, rBand * 0.82);
    const blowDir = side === 'left' ? 1 : -1;

    const { cx, cz } = this._trunkCenterOffset(cut.y);
    const cutX = side === 'left' ? -rBand + cut.dL : rBand - cut.dR;
    let impactLocal;
    if (this.species.id === 'world_tree') {
      // Keep golden sparks, chips & floating popups right on the close front-left / front-right bark face where the saw bites!
      const visX = THREE.MathUtils.clamp(cutX, -rBand * 0.46, rBand * 0.46);
      const visZ = Math.sqrt(Math.max(0.1, rBand * rBand - visX * visX * 0.45)) * 0.94;
      impactLocal = new THREE.Vector3(cx + visX, cut.y + 0.04, cz + visZ);
    } else {
      impactLocal = new THREE.Vector3(
        cx + THREE.MathUtils.clamp(cutX, -rBand * 0.92, rBand * 0.92),
        cut.y + 0.02,
        cz + Math.sqrt(Math.max(0.01, rBand * rBand - cutX * cutX * 0.55)) * 0.65
      );
    }
    const impactWorld = impactLocal.clone().applyMatrix4(this.group.matrixWorld);

    const bandRem = THREE.MathUtils.clamp(1 - (cut.dL + cut.dR) / maxTotalCut, 0, 1);
    const weaknessBoost = (1 + (1 - bandRem) * 0.55) * (isCrit ? 1.38 : 1.0);
    const maxBendVel = this.materialType === 'iron' ? 0.85 : this.materialType === 'stone' ? 1.15 : 3.6;
    this.bendVelZ = THREE.MathUtils.clamp(
      this.bendVelZ - blowDir * this.species.whipAmp * 10.5 * weaknessBoost,
      -maxBendVel,
      maxBendVel
    );
    this.bendVelX = THREE.MathUtils.clamp(
      this.bendVelX - 0.22 * this.species.whipAmp * 5.5,
      -maxBendVel * 0.5,
      maxBendVel * 0.5
    );
    this.shudderTimer = isCrit ? 0.28 : 0.22;
    this.shudderAmp =
      (0.016 + (1 - bandRem) * 0.012) * (isCrit ? 1.35 : 1.0) * (1 / Math.pow(rBand / 0.28, 0.35));
    this.shudderDir = blowDir;

    if (!willSever && bandRem < 0.38) {
      const leanSide = cut.dL >= cut.dR ? -1 : 1;
      this.preLeanDir = leanSide;
      const targetLean = (1 - bandRem / 0.38) * 0.042;
      this.preLeanAngle = Math.max(this.preLeanAngle, targetLean);
    }

    this.cutY = cut.y;
    this.dL = cut.dL;
    this.dR = cut.dR;
    this.hingeX = cutHingeX;

    if (willSever) {
      const curRotX = this.standingFlexGroup.rotation.x;
      const curRotZ = this.standingFlexGroup.rotation.z;

      this.severed = true;
      this.severCut = cut;
      this.state = 'falling';
      this.crashCallback = onCrash || null;
      if (this.weakSpotGroup) this.weakSpotGroup.visible = false;

      this.standingFlexGroup.visible = false;
      this.lowerGroup.visible = true;
      this.upperPivot.visible = true;
      this.upperPivot.position.set(this.hingeX, cut.y, 0);
      this.upperFlexGroup.rotation.set(curRotX, 0, curRotZ);

      this.upperFlexGroup.add(this.canopySpringGroup);
      this.canopySpringGroup.position.set(-this.hingeX, -cut.y, 0);

      this._buildFractureSplinters(cut);
      this._initTopplePhysics(blowDir, cut);
    } else if (isCrit) {
      // Shift glowing timber knot to a fresh height & opposite flank after landing a Critical Cleave!
      this._relocateWeakSpot(side, this.weakSpot.y);
    }

    // Throttle full trunk BufferGeometry rebuilds during high-speed continuous chainsaw sawing (~7Hz vs 16Hz)
    // to prevent mobile WebGL VBO fragmentation & GC stutter while keeping visual notch growth silky-smooth!
    const nowMs = performance.now();
    const shouldRebuild =
      willSever ||
      !chopOpts.isContinuousSaw ||
      cut.chops <= 1 ||
      nowMs - this._lastGeoRebuildAt >= (this.isMobile ? 160 : 110);
    if (shouldRebuild) {
      this._lastGeoRebuildAt = nowMs;
      this._rebuildTrunkGeometries();
    }

    return {
      impactWorld,
      hitY: cut.y,
      blowDir,
      side,
      isCrit,
      severed: willSever,
      isBoss: this.isBoss,
      materialType: this.materialType,
      woodReward: this.woodReward,
      remainingRatio: bandRem,
      creaking: !willSever && bandRem < 0.36,
      radius: rBand,
      mass: this.species.mass * (this.isBoss ? 1.25 : 1.0),
      height: this.height,
    };
  }

  _initTopplePhysics(blowDir, cut) {
    // Choose a dramatic, natural falling direction:
    // Tilted away from the player (-Z) AND sideways so the entire tree arcs majestically across view!
    let sideSign;
    if (Math.abs(cut.dL - cut.dR) > cut.rAtCut * 0.25) {
      sideSign = cut.dL > cut.dR ? -1 : 1;
    } else {
      sideSign = blowDir;
    }

    // Azimuth: angled ~42-62 degrees left or right of straight-ahead (-Z)
    const sideAngle = sideSign * THREE.MathUtils.lerp(0.76, 1.12, Math.random());
    const dirX = Math.sin(sideAngle);
    const dirZ = -Math.cos(sideAngle);
    this.fallDirXZ.set(dirX, dirZ).normalize();
    this.fallAxis.set(dirZ, 0, -dirX).normalize();

    this.fallAngle = 0.045;
    this.fallAngVel = 0.26 + 0.14 / Math.sqrt(Math.max(0.15, cut.rAtCut));
    const upperHeight = Math.max(2.5, this.height - cut.y);
    this.fallTargetAngle = Math.PI * 0.5 - Math.atan2(cut.y * 0.45, upperHeight * 0.72);
    this.fallTargetAngle = THREE.MathUtils.clamp(this.fallTargetAngle, 1.38, 1.56);
    this.fallDropY = 0;
    this.fallDropVelY = 0;
    this.hasCrashed = false;
    this.bounceCount = 0;
  }

  /**
   * Builds protruding jagged wood-fiber splinters along the fracture hinge
   * on BOTH the grounded stump top and the bottom of the falling trunk at `cut.y`.
   */
  _buildFractureSplinters(cut) {
    const r = cut.rAtCut;
    const { cx, cz } = this._trunkCenterOffset(cut.y);
    const xMin = THREE.MathUtils.clamp(-r + cut.dL, -r * 0.9, r * 0.9);
    const xMax = THREE.MathUtils.clamp(r - cut.dR, -r * 0.9, r * 0.9);
    const xCenter = (xMin + xMax) * 0.5;
    const zSpan = Math.sqrt(Math.max(0.01, r * r - xCenter * xCenter)) * 0.88;
    const count = Math.min(28, Math.round(8 + r * 20));

    const makeSplinter = (len, w, t) => {
      const geo = new THREE.ConeGeometry(w, len, 4);
      geo.scale(1, 1, t / w);
      geo.translate(0, len * 0.42, 0);
      return geo;
    };

    for (let i = 0; i < count; i++) {
      const frac = count > 1 ? i / (count - 1) : 0.5;
      const sz = cz + THREE.MathUtils.lerp(-zSpan, zSpan, frac) + (Math.random() - 0.5) * 0.04;
      const sx = cx + THREE.MathUtils.lerp(xMin, xMax, Math.random());
      const len = (0.09 + Math.random() * 0.18) * Math.pow(r / 0.3, 0.55);
      const w = 0.016 + Math.random() * 0.022;
      const thick = 0.008 + Math.random() * 0.014;

      // Stump upward jagged splinter
      const mLow = new THREE.Mesh(makeSplinter(len, w, thick), this.woodMat);
      mLow.position.set(sx, cut.y - 0.015, sz);
      mLow.rotation.set(
        (Math.random() - 0.5) * 0.32,
        Math.random() * Math.PI,
        (Math.random() - 0.5) * 0.34
      );
      mLow.castShadow = true;
      this.lowerSplinters.add(mLow);

      // Matching downward jagged splinter on the falling trunk bottom
      if (i % 2 === 0) {
        const mUp = new THREE.Mesh(makeSplinter(len * 0.9, w, thick), this.woodMat);
        mUp.position.set(sx - this.hingeX, 0.015, sz);
        mUp.rotation.set(
          Math.PI + (Math.random() - 0.5) * 0.32,
          Math.random() * Math.PI,
          (Math.random() - 0.5) * 0.34
        );
        mUp.castShadow = true;
        this.upperSplinters.add(mUp);
      }
    }
  }

  /**
   * Computes non-overlapping V-notch vertical spans for all active cut bands on the trunk.
   */
  _computeCutBandSpecs() {
    const sorted = [...this.cuts].sort((a, b) => a.y - b.y);
    return sorted.map((c, idx) => {
      const rBand = c.rAtCut;
      const prevGap = idx > 0 ? c.y - sorted[idx - 1].y : Infinity;
      const nextGap = idx < sorted.length - 1 ? sorted[idx + 1].y - c.y : Infinity;
      const maxDown = Math.min(rBand * 0.65, prevGap * 0.46, Math.max(0.08, c.y - 0.04));
      const maxUp = Math.min(rBand * 1.32, nextGap * 0.46);
      return {
        y: c.y,
        dL: c.dL,
        dR: c.dR,
        rAtCut: rBand,
        hUpL: Math.min(c.dL * 0.88, maxUp),
        hDownL: Math.min(c.dL * 0.42, maxDown),
        hUpR: Math.min(c.dR * 0.88, maxUp),
        hDownR: Math.min(c.dR * 0.42, maxDown),
      };
    });
  }

  _collectCutSampleHeights(specs, minY, maxY) {
    const extras = [];
    const exactApexes = [];
    for (const s of specs) {
      if (s.y >= minY - 0.002 && s.y <= maxY + 0.002) {
        exactApexes.push(s.y);
      }
      extras.push(
        s.y - s.hDownL,
        s.y - s.hDownL * 0.65,
        s.y - s.hDownL * 0.32,
        s.y - s.hDownR,
        s.y - s.hDownR * 0.65,
        s.y - s.hDownR * 0.32,
        s.y + s.hUpL * 0.25,
        s.y + s.hUpL * 0.55,
        s.y + s.hUpL * 0.82,
        s.y + s.hUpL,
        s.y + s.hUpR * 0.25,
        s.y + s.hUpR * 0.55,
        s.y + s.hUpR * 0.82,
        s.y + s.hUpR
      );
    }
    return { extras, exactApexes };
  }

  /**
   * While standing: builds ONE single continuous unbroken trunk mesh spanning roots to crown,
   * carving V-notches at ANY heights the player chose — zero crack before sever!
   * On severing: splits cleanly at `severCut.y` while preserving any other notches on stump/trunk.
   */
  _rebuildTrunkGeometries() {
    const specs = this._computeCutBandSpecs();
    const topY = this.height * (this.species.canopyType === 'conifer' ? 0.94 : 0.72);

    if (!this.severed) {
      const baseYs = [-0.22, 0.0, 0.25, 0.55, 0.85, 1.15, 1.5, 1.85, 2.2];
      for (let k = 1; k <= 7; k++) {
        baseYs.push(THREE.MathUtils.lerp(2.4, topY, k / 7));
      }
      const { extras, exactApexes } = this._collectCutSampleHeights(specs, -0.22, topY);
      const standingYs = this._buildSortedHeights(baseYs, extras, -0.22, topY, exactApexes);

      const standingGeo = this._buildSectionGeometry({
        ys: standingYs,
        isUpper: false,
        specs,
        offsetX: 0,
        offsetY: 0,
        addSeverCap: false,
      });

      if (this.standingMesh.geometry) this.standingMesh.geometry.dispose();
      this.standingMesh.geometry = standingGeo;
      return;
    }

    // Severed! Dispose standing mesh and generate matching split stump + falling upper trunk at severCut.y
    if (this.standingMesh.geometry) {
      this.standingMesh.geometry.dispose();
      this.standingMesh.geometry = new THREE.BufferGeometry();
    }

    const severY = this.severCut ? this.severCut.y : this.cutY;

    const lowerBase = [-0.22, 0.0];
    for (let k = 1; k <= 5; k++) {
      lowerBase.push(THREE.MathUtils.lerp(0.0, severY, k / 5));
    }
    const lowerSamples = this._collectCutSampleHeights(specs, -0.22, severY);
    const lowerYs = this._buildSortedHeights(
      lowerBase,
      lowerSamples.extras,
      -0.22,
      severY,
      lowerSamples.exactApexes
    );

    const upperBase = [severY];
    for (let k = 1; k <= 8; k++) {
      upperBase.push(THREE.MathUtils.lerp(severY + 0.45, topY, k / 8));
    }
    const upperSamples = this._collectCutSampleHeights(specs, severY, topY);
    const upperYs = this._buildSortedHeights(
      upperBase,
      upperSamples.extras,
      severY,
      topY,
      upperSamples.exactApexes
    );

    const lowerGeo = this._buildSectionGeometry({
      ys: lowerYs,
      isUpper: false,
      specs,
      offsetX: 0,
      offsetY: 0,
      addSeverCap: true,
    });

    const upperGeo = this._buildSectionGeometry({
      ys: upperYs,
      isUpper: true,
      specs,
      offsetX: this.hingeX,
      offsetY: severY,
      addSeverCap: true,
    });

    if (this.lowerMesh.geometry) this.lowerMesh.geometry.dispose();
    if (this.upperMesh.geometry) this.upperMesh.geometry.dispose();
    this.lowerMesh.geometry = lowerGeo;
    this.upperMesh.geometry = upperGeo;
  }

  _buildSortedHeights(baseList, extraList, minY, maxY, mustKeep = []) {
    const all = [];
    for (const y of baseList) {
      if (Number.isFinite(y) && y >= minY && y <= maxY) all.push(y);
    }
    for (const y of extraList) {
      if (Number.isFinite(y) && y > minY + 0.005 && y < maxY - 0.005) all.push(y);
    }
    all.sort((a, b) => a - b);
    const dedup = [];
    for (const y of all) {
      if (dedup.length === 0 || y - dedup[dedup.length - 1] > 0.008) {
        dedup.push(y);
      }
    }
    // Guarantee exact V-notch apex ring heights are preserved without deduplication drift
    for (const ay of mustKeep) {
      if (ay > minY + 0.002 && ay < maxY - 0.002) {
        const nearIdx = dedup.findIndex((y) => Math.abs(y - ay) < 0.009);
        if (nearIdx >= 0) dedup[nearIdx] = ay;
        else dedup.push(ay);
      }
    }
    dedup.sort((a, b) => a - b);
    dedup[0] = minY;
    dedup[dedup.length - 1] = maxY;
    return dedup;
  }

  _buildSectionGeometry({ ys, isUpper, specs, offsetX, offsetY, addSeverCap }) {
    const radialSegs =
      this.species.id === 'world_tree'
        ? (this.isMobile ? 44 : 60)
        : (this.isMobile ? 32 : 44);
    const severY = this.severCut ? this.severCut.y : this.cutY;
    const rCap = this.severCut ? this.severCut.rAtCut : this.radius;
    const ringData = [];

    for (let j = 0; j < ys.length; j++) {
      const y = ys[j];
      const { cx, cz } = this._trunkCenterOffset(y);

      // Evaluate ALL active cut bands at height y (supports arbitrary heights & multiple notches!)
      let xCutL = -Infinity;
      let xCutR = Infinity;
      let rRef = this.radius;

      for (const s of specs) {
        const distY = Math.abs(y - s.y);
        const hL = y < s.y ? s.hDownL : s.hUpL;
        const hR = y < s.y ? s.hDownR : s.hUpR;

        if (s.dL > 0.002 && hL > 0.002 && distY <= hL + 1e-4) {
          const frac = THREE.MathUtils.clamp(1 - distY / hL, 0, 1);
          const candidate = cx - s.rAtCut + s.dL * frac;
          if (candidate > xCutL) {
            xCutL = candidate;
            rRef = s.rAtCut;
          }
        }
        if (s.dR > 0.002 && hR > 0.002 && distY <= hR + 1e-4) {
          const frac = THREE.MathUtils.clamp(1 - distY / hR, 0, 1);
          const candidate = cx + s.rAtCut - s.dR * frac;
          if (candidate < xCutR) {
            xCutR = candidate;
            rRef = s.rAtCut;
          }
        }
      }

      if (xCutL > xCutR) {
        const mid = (xCutL + xCutR) * 0.5;
        xCutL = mid;
        xCutR = mid;
      }

      const ring = [];
      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        const theta = u * Math.PI * 2;
        const rLocal = this._trunkRadiusAt(y, theta);
        const bx = cx + Math.cos(theta) * rLocal;
        const bz = cz - Math.sin(theta) * rLocal;

        let px = bx;
        let pz = bz;
        let clip = 0; // 0 = bark, -1 = left cut face, +1 = right cut face

        if (bx < xCutL - 1e-4) {
          clip = -1;
          px = xCutL;
          const dx = px - cx;
          const zMax = Math.sqrt(Math.max(0, rLocal * rLocal - dx * dx));
          pz = cz + THREE.MathUtils.clamp(bz - cz, -zMax, zMax);
          const interior = zMax > 0.01 ? 1 - Math.abs(pz - cz) / zMax : 0;
          px += Math.sin(y * 38 + pz * 24) * 0.0045 * rRef * interior;
        } else if (bx > xCutR + 1e-4) {
          clip = 1;
          px = xCutR;
          const dx = px - cx;
          const zMax = Math.sqrt(Math.max(0, rLocal * rLocal - dx * dx));
          pz = cz + THREE.MathUtils.clamp(bz - cz, -zMax, zMax);
          const interior = zMax > 0.01 ? 1 - Math.abs(pz - cz) / zMax : 0;
          px -= Math.sin(y * 38 - pz * 24) * 0.0045 * rRef * interior;
        }

        ring.push({
          x: px - offsetX,
          y: y - offsetY,
          z: pz,
          worldX: px - cx,
          worldZ: pz - cz,
          rRef,
          uBark: u * 2.0,
          vBark: y * 0.72,
          clip,
        });
      }
      ringData.push(ring);
    }

    const barkPos = [];
    const barkNorm = [];
    const barkUv = [];

    const woodPos = [];
    const woodNorm = [];
    const woodUv = [];

    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    const vc = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const nVec = new THREE.Vector3();

    const pushTri = (p0, p1, p2) => {
      va.set(p0.x, p0.y, p0.z);
      vb.set(p1.x, p1.y, p1.z);
      vc.set(p2.x, p2.y, p2.z);
      e1.subVectors(vb, va);
      e2.subVectors(vc, va);
      nVec.crossVectors(e1, e2);
      const area2 = nVec.length();
      if (area2 < 1e-8) return;
      nVec.divideScalar(area2);

      const isWood = p0.clip !== 0 && p1.clip !== 0 && p2.clip !== 0;

      if (isWood) {
        woodPos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        woodNorm.push(nVec.x, nVec.y, nVec.z, nVec.x, nVec.y, nVec.z, nVec.x, nVec.y, nVec.z);
        const uvScale = 1 / (Math.max(0.08, p0.rRef) * 2.08);
        woodUv.push(
          p0.worldX * uvScale + 0.5,
          p0.worldZ * uvScale + 0.5,
          p1.worldX * uvScale + 0.5,
          p1.worldZ * uvScale + 0.5,
          p2.worldX * uvScale + 0.5,
          p2.worldZ * uvScale + 0.5
        );
      } else {
        barkPos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        const pushBarkN = (pt) => {
          const l = Math.hypot(pt.worldX, pt.worldZ) || 1;
          barkNorm.push(pt.worldX / l, 0, pt.worldZ / l);
        };
        pushBarkN(p0);
        pushBarkN(p1);
        pushBarkN(p2);
        barkUv.push(p0.uBark, p0.vBark, p1.uBark, p1.vBark, p2.uBark, p2.vBark);
      }
    };

    for (let j = 0; j < ringData.length - 1; j++) {
      const r0 = ringData[j];
      const r1 = ringData[j + 1];
      for (let i = 0; i < radialSegs; i++) {
        const p00 = r0[i];
        const p10 = r0[i + 1];
        const p01 = r1[i];
        const p11 = r1[i + 1];

        const diagA = (p00.clip !== 0) === (p11.clip !== 0);
        if (diagA) {
          pushTri(p00, p10, p11);
          pushTri(p00, p11, p01);
        } else {
          pushTri(p00, p10, p01);
          pushTri(p10, p11, p01);
        }
      }
    }

    // Exposed jagged fracture cap across the severing height when severed!
    if (addSeverCap) {
      const cutRing = isUpper ? ringData[0] : ringData[ringData.length - 1];
      const { cx, cz } = this._trunkCenterOffset(severY);
      const centerX = cx + this.hingeX - offsetX;
      const centerY = severY - offsetY;
      const uvScale = 1 / (rCap * 2.08);
      const ny = isUpper ? -1 : 1;

      for (let i = 0; i < radialSegs; i++) {
        const pA = cutRing[i];
        const pB = cutRing[i + 1];
        const jag = Math.sin(i * 2.7 + this.seed) * 0.014 * rCap;
        const cPt = {
          x: centerX,
          y: centerY + (isUpper ? -jag : jag),
          z: cz,
          worldX: this.hingeX,
          worldZ: 0,
        };

        const v0 = cPt;
        const v1 = isUpper ? pB : pA;
        const v2 = isUpper ? pA : pB;

        va.set(v0.x, v0.y, v0.z);
        vb.set(v1.x, v1.y, v1.z);
        vc.set(v2.x, v2.y, v2.z);
        e1.subVectors(vb, va);
        e2.subVectors(vc, va);
        nVec.crossVectors(e1, e2);
        const area2 = nVec.length();
        if (area2 < 1e-8) continue;
        nVec.divideScalar(area2);
        if (nVec.y * ny < 0) nVec.negate();

        woodPos.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
        woodNorm.push(nVec.x, nVec.y, nVec.z, nVec.x, nVec.y, nVec.z, nVec.x, nVec.y, nVec.z);
        woodUv.push(
          v0.worldX * uvScale + 0.5,
          v0.worldZ * uvScale + 0.5,
          v1.worldX * uvScale + 0.5,
          v1.worldZ * uvScale + 0.5,
          v2.worldX * uvScale + 0.5,
          v2.worldZ * uvScale + 0.5
        );
      }
    }

    // Merge Bark group (0) + Heartwood group (1) into a single clean BufferGeometry
    const barkVertCount = barkPos.length / 3;
    const woodVertCount = woodPos.length / 3;
    const totalVerts = barkVertCount + woodVertCount;

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);

    posArr.set(barkPos, 0);
    posArr.set(woodPos, barkPos.length);
    normArr.set(barkNorm, 0);
    normArr.set(woodNorm, barkNorm.length);
    uvArr.set(barkUv, 0);
    uvArr.set(woodUv, barkUv.length);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    geo.clearGroups();
    if (barkVertCount > 0) geo.addGroup(0, barkVertCount, 0);
    if (woodVertCount > 0) geo.addGroup(barkVertCount, woodVertCount, 1);
    geo.computeBoundingSphere();

    return geo;
  }

  /**
   * Builds realistic branching wooden skeletons clothed in layered 3D curved botanical
   * alpha-cutout leaf/pine-needle bough clusters (zero solid green balls or cones!).
   * Merged cleanly into 2 draw calls (woody branches + botanical foliage) for locked 60fps & dappled shadows.
   */
  _buildCanopy() {
    const sp = this.species;
    const h = this.height;
    const r = this.radius;

    const branchGeos = [];
    const foliageGeos = [];
    const mat4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();

    const pushTransformed = (list, baseGeo, px, py, pz, rx, ry, rz, sx, sy, sz) => {
      const g = baseGeo.clone();
      eul.set(rx, ry, rz, 'YXZ');
      q.setFromEuler(eul);
      pos.set(px, py, pz);
      scl.set(sx, sy, sz);
      mat4.compose(pos, q, scl);
      g.applyMatrix4(mat4);
      list.push(g);
    };

    const addBranch = (x0, y0, z0, angY, tiltZ, len, rBot, rTop) => {
      const cyl = new THREE.CylinderGeometry(rTop, rBot, len, 6, 1);
      cyl.translate(0, len * 0.5, 0);
      eul.set(0, angY, -tiltZ, 'YXZ');
      q.setFromEuler(eul);
      pos.set(x0, y0, z0);
      scl.set(1, 1, 1);
      mat4.compose(pos, q, scl);
      cyl.applyMatrix4(mat4);
      branchGeos.push(cyl);

      // Return tip coordinates
      const dir = new THREE.Vector3(0, len, 0).applyQuaternion(q);
      return { x: x0 + dir.x, y: y0 + dir.y, z: z0 + dir.z };
    };

    if (sp.canopyType === 'conifer') {
      const frondBase = this.assets.foliageGeos.coniferFrond;
      const tierStart = Math.max(3.65, h * 0.41);
      const tierEnd = h * 0.96;
      const tiers = Math.max(5, Math.round(5 + (tierEnd - tierStart) * 0.72));

      for (let t = 0; t < tiers; t++) {
        const frac = t / Math.max(1, tiers - 1);
        const yWorld = THREE.MathUtils.lerp(tierStart, tierEnd, frac);
        const { cx, cz } = this._trunkCenterOffset(yWorld);

        const maxSpread = (1.35 + r * 3.5) * Math.pow(1 - frac * 0.84, 0.92);
        const branchCount = Math.max(4, Math.round(6.5 - frac * 2.5));

        for (let b = 0; b < branchCount; b++) {
          const ang = (b / branchCount) * Math.PI * 2 + t * 1.15 + this.seed;
          const len = maxSpread * (0.82 + ((t * 7 + b * 13) % 10) * 0.036);

          // Main woody pine bough sweeping out & gently drooping
          const tilt = Math.PI * 0.44 + (1 - frac) * 0.1;
          addBranch(cx, yWorld, cz, ang, tilt, len * 0.88, r * 0.18 * (1 - frac * 0.5), r * 0.05);

          // Primary lush 3D needle bough frond anchored directly along this branch!
          const fScale = len * 0.95;
          pushTransformed(
            foliageGeos,
            frondBase,
            cx + Math.cos(ang) * r * 0.45,
            yWorld + 0.02,
            cz - Math.sin(ang) * r * 0.45,
            (Math.random() - 0.5) * 0.14,
            ang,
            -0.08 * (1 - frac) + (Math.random() - 0.5) * 0.1,
            fScale,
            fScale * 0.92,
            fScale * 0.95
          );

          // Secondary lush lateral needle sub-frond mid-way out for dense photorealistic fullness!
          if (len > 1.05) {
            const midX = cx + Math.cos(ang) * len * 0.42;
            const midZ = cz - Math.sin(ang) * len * 0.42;
            const subScale = len * 0.68;
            for (const side of [-1, 1]) {
              pushTransformed(
                foliageGeos,
                frondBase,
                midX,
                yWorld - 0.04,
                midZ,
                side * 0.12,
                ang + side * 0.58,
                -0.06,
                subScale,
                subScale * 0.88,
                subScale * 0.92
              );
            }
          }
        }
      }

      // Lush vertical needle crown leader at very top of pine/cedar/redwood
      const { cx, cz } = this._trunkCenterOffset(h * 0.96);
      const topS = 0.85 + r * 0.9;
      for (let k = 0; k < 4; k++) {
        pushTransformed(
          foliageGeos,
          frondBase,
          cx,
          h * 0.94,
          cz,
          0,
          (k / 4) * Math.PI * 2 + this.seed,
          0.95,
          topS,
          topS,
          topS
        );
      }
    } else {
      // Broadleaf / Birch / Oak / Autumn Maple / Colossal Golden Erdtree!
      const clusterBase = this.assets.foliageGeos.broadleafCluster;
      const isWT = sp.id === 'world_tree';
      const forkStartY = isWT ? Math.max(12.5, h * 0.22) : Math.max(3.35, h * 0.45);
      const limbCount = isWT ? 12 : sp.tier === 'small' ? 5 : 7;

      for (let i = 0; i < limbCount; i++) {
        const frac = i / limbCount;
        const ang = frac * Math.PI * 2 + this.seed * 0.7 + (i % 2) * 0.3;
        const startY = forkStartY + (i % 3) * (h * 0.075);
        const { cx, cz } = this._trunkCenterOffset(startY);

        const limbLen = (1.6 + r * 4.9) * (0.82 + (i % 3) * 0.13);
        const tilt = 0.44 + (i % 3) * 0.14;

        const tip = addBranch(cx, startY, cz, ang, tilt, limbLen, r * 0.42, r * 0.13);

        // Two forked secondary branches per primary limb
        const subTips = [tip];
        for (const sgn of [-1, 1]) {
          const midX = THREE.MathUtils.lerp(cx, tip.x, 0.58);
          const midY = THREE.MathUtils.lerp(startY, tip.y, 0.58);
          const midZ = THREE.MathUtils.lerp(cz, tip.z, 0.58);
          const subTip = addBranch(
            midX,
            midY,
            midZ,
            ang + sgn * (0.55 + (i % 3) * 0.12),
            tilt + 0.24,
            limbLen * 0.52,
            r * 0.18,
            r * 0.06
          );
          subTips.push(subTip);
        }

        // Clothe every branch tip & fork with layered overlapping 3D botanical leaf clusters!
        for (let tIdx = 0; tIdx < subTips.length; tIdx++) {
          const pt = subTips[tIdx];
          const cCount = sp.tier === 'small' ? 3 : 4;
          for (let c = 0; c < cCount; c++) {
            const cScale = (1.15 + r * 2.2) * (0.78 + ((i * 7 + c * 11) % 10) * 0.048);
            const spread = cScale * 0.42;
            const ox = Math.cos(ang + c * 2.1) * spread;
            const oz = -Math.sin(ang + c * 2.1) * spread;
            const oy = (c - 1.2) * spread * 0.45;
            pushTransformed(
              foliageGeos,
              clusterBase,
              pt.x + ox,
              pt.y + oy,
              pt.z + oz,
              (Math.random() - 0.5) * 0.45,
              Math.random() * Math.PI * 2,
              (Math.random() - 0.5) * 0.45,
              cScale,
              cScale * 0.9,
              cScale
            );
          }
        }
      }

      // Billowing sunlit crown top clusters
      const { cx, cz } = this._trunkCenterOffset(h * 0.85);
      const topY = h * 0.84;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + this.seed;
        const rad = (0.7 + r * 1.4) * (k === 0 ? 0.1 : 0.85);
        const s = (1.35 + r * 2.4) * (k === 0 ? 1.15 : 0.92);
        pushTransformed(
          foliageGeos,
          clusterBase,
          cx + Math.cos(a) * rad,
          topY + (k === 0 ? 0.55 : (k % 2) * 0.25),
          cz - Math.sin(a) * rad,
          (Math.random() - 0.5) * 0.35,
          a,
          (Math.random() - 0.5) * 0.35,
          s,
          s * 0.88,
          s
        );
      }
    }

    if (branchGeos.length > 0) {
      const mergedBranches = BufferGeometryUtils.mergeGeometries(branchGeos, false);
      branchGeos.forEach((g) => g.dispose());
      const branchMesh = new THREE.Mesh(mergedBranches, this.barkMat);
      branchMesh.castShadow = true;
      branchMesh.receiveShadow = true;
      this.canopySpringGroup.add(branchMesh);
    }

    if (foliageGeos.length > 0) {
      const mergedFoliage = BufferGeometryUtils.mergeGeometries(foliageGeos, false);
      foliageGeos.forEach((g) => g.dispose());
      this.foliageMesh = new THREE.Mesh(mergedFoliage, this.foliageMat);
      this.foliageMesh.castShadow = true;
      this.foliageMesh.receiveShadow = true;
      this.canopySpringGroup.add(this.foliageMesh);
    }
  }

  /**
   * Drops shadow casting once a felled tree is resting behind the player to free shadow-pass fill rate.
   */
  disableShadows() {
    this.group.traverse((child) => {
      if (child.isMesh) child.castShadow = false;
    });
  }

  /**
   * Returns a world-space point high up in the canopy for spawning falling leaves/needles.
   */
  getRandomCanopyWorldPoint(out = new THREE.Vector3()) {
    const spread = 1.1 + this.radius * 3.5;
    out.set(
      (Math.random() - 0.5) * spread * 1.6,
      this.height * THREE.MathUtils.lerp(0.45, 0.85, Math.random()),
      (Math.random() - 0.5) * spread * 1.4
    );
    return out.applyMatrix4(this.group.matrixWorld);
  }

  /**
   * Updates damped elastic trunk vibration, canopy shudder, gentle forest wind,
   * and inverted-pendulum severing topple physics with ground bounce!
   */
  update(dt, elapsed) {
    const safeDt = Math.min(dt, 0.05);

    if (this.state === 'standing') {
      const omega = Math.min(34, this.species.whipFreq * Math.PI * 2);
      const zeta = this.materialType === 'iron' ? 0.36 : this.materialType === 'stone' ? 0.28 : 0.17;
      const cOmega = omega * 0.72;
      const cZeta = this.materialType === 'wood' ? 0.24 : 0.38;
      const maxBend = this.materialType === 'iron' ? 0.055 : this.materialType === 'stone' ? 0.075 : 0.22;

      // Sub-stepped damped spring integration (unconditionally stable at ANY mobile framerate!)
      const subSteps = Math.max(1, Math.ceil(safeDt / (1 / 120)));
      const h = safeDt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const accZ = -omega * omega * this.bendZ - 2 * zeta * omega * this.bendVelZ;
        this.bendVelZ += accZ * h;
        this.bendZ += this.bendVelZ * h;

        const accX = -omega * omega * this.bendX - 2 * zeta * omega * this.bendVelX;
        this.bendVelX += accX * h;
        this.bendX += this.bendVelX * h;

        const cAccZ =
          -cOmega * cOmega * (this.canopyLagZ - this.bendZ * 1.45) -
          2 * cZeta * cOmega * this.canopyLagVelZ;
        this.canopyLagVelZ += cAccZ * h;
        this.canopyLagZ += this.canopyLagVelZ * h;

        const cAccX =
          -cOmega * cOmega * (this.canopyLagX - this.bendX * 1.45) -
          2 * cZeta * cOmega * this.canopyLagVelX;
        this.canopyLagVelX += cAccX * h;
        this.canopyLagX += this.canopyLagVelX * h;
      }

      // Hard physical angle & velocity clamps so no tree can ever spin out of control!
      this.bendZ = THREE.MathUtils.clamp(this.bendZ, -maxBend, maxBend);
      this.bendX = THREE.MathUtils.clamp(this.bendX, -maxBend * 0.7, maxBend * 0.7);
      this.canopyLagZ = THREE.MathUtils.clamp(this.canopyLagZ, -maxBend * 1.6, maxBend * 1.6);
      this.canopyLagX = THREE.MathUtils.clamp(this.canopyLagX, -maxBend * 1.2, maxBend * 1.2);
      this.bendVelZ = THREE.MathUtils.clamp(this.bendVelZ, -5, 5);
      this.bendVelX = THREE.MathUtils.clamp(this.bendVelX, -3, 3);
      this.canopyLagVelZ = THREE.MathUtils.clamp(this.canopyLagVelZ, -6, 6);
      this.canopyLagVelX = THREE.MathUtils.clamp(this.canopyLagVelX, -4, 4);

      // High-frequency impact shudder right after blade bite
      let shudderZ = 0;
      if (this.shudderTimer > 0) {
        this.shudderTimer = Math.max(0, this.shudderTimer - safeDt);
        const decay = this.shudderTimer / 0.22;
        shudderZ = Math.sin(elapsed * 95) * this.shudderAmp * decay * decay;
      }

      // Gentle ambient woodland breeze (rigid stone & iron barely sway in the wind!)
      const breezeMult = this.materialType === 'iron' ? 0.08 : this.materialType === 'stone' ? 0.14 : 1.0;
      const breezeZ = Math.sin(elapsed * 1.15 + this.seed) * 0.008 * breezeMult;
      const breezeX = Math.cos(elapsed * 0.85 + this.seed) * 0.005 * breezeMult;

      // Subtle tense pre-fall quiver when almost severed
      const tenseQuiver =
        this.preLeanAngle > 0.005 ? Math.sin(elapsed * 22 + this.seed) * this.preLeanAngle * 0.08 : 0;

      // Flex the ENTIRE unbroken standing tree smoothly from its roots — zero crack before sever!
      this.standingFlexGroup.rotation.z =
        (this.bendZ + shudderZ) * 0.72 + breezeZ - this.preLeanDir * this.preLeanAngle + tenseQuiver;
      this.standingFlexGroup.rotation.x = this.bendX * 0.72 + breezeX;

      // Lagging canopy rustle/whip
      this.canopySpringGroup.rotation.z = (this.canopyLagZ - this.bendZ) * 0.58 + breezeZ * 1.1;
      this.canopySpringGroup.rotation.x = (this.canopyLagX - this.bendX) * 0.58 + breezeX * 1.1;

      // Slowly orbit cosmic golden Erdtree grace-sparks around the World Tree!
      if (this.worldTreeStars) {
        this.worldTreeStars.rotation.y = elapsed * 0.14;
      }

      // Gentle breathing shimmer on the glowing weak-spot knot!
      if (this.weakSpotGroup && this.weakSpotGroup.visible) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.4 + this.seed);
        this.weakSpotMat.opacity = 0.5 + pulse * 0.42;
        this.weakKnotMat.opacity = 0.72 + pulse * 0.28;
        const ks = 0.9 + pulse * 0.28;
        this.weakKnot.scale.set(ks, ks * 1.1, ks);
        this.weakKnot.rotation.y = elapsed * 2.1;
      }
      return;
    }

    if (this.state === 'falling') {
      // Stump quickly damps back to upright after snap
      this.lowerGroup.rotation.z = THREE.MathUtils.damp(this.lowerGroup.rotation.z, 0, 12, dt);
      this.lowerGroup.rotation.x = THREE.MathUtils.damp(this.lowerGroup.rotation.x, 0, 12, dt);

      // Inverted-pendulum angular gravity: slow tense creak at start, accelerating rush down!
      const gravScale = 16.8 / Math.sqrt(Math.max(4.5, this.height));
      const torque = gravScale * Math.sin(Math.max(this.fallAngle, 0.11));
      this.fallAngVel += torque * dt;
      this.fallAngle += this.fallAngVel * dt;

      // Once past ~35°, the butt of the snapped trunk slips slightly off the stump edge toward ground
      if (this.fallAngle > 0.62) {
        this.fallDropVelY += 6.2 * dt;
        const maxDrop = Math.max(0.08, this.cutY - this.radius * 0.92);
        this.fallDropY = Math.min(maxDrop, this.fallDropY + this.fallDropVelY * dt);
      }

      // Ground collision & realistic heavy woody bounce!
      if (this.fallAngle >= this.fallTargetAngle) {
        this.fallAngle = this.fallTargetAngle;
        if (!this.hasCrashed) {
          this.hasCrashed = true;
          this.bounceCount = 1;
          this.fallAngVel = -Math.abs(this.fallAngVel) * 0.21;
          this.rollVel = (Math.random() > 0.5 ? 1 : -1) * 0.35;

          // Canopy compresses & whips violently on impact!
          this.canopyLagVelZ += (Math.random() > 0.5 ? 1 : -1) * 2.2;

          // Compute approximate world impact position of trunk/canopy slamming the forest floor
          const impactDist = this.height * 0.56;
          const crashPos = new THREE.Vector3(
            this.group.position.x + this.fallDirXZ.x * impactDist,
            0.25,
            this.group.position.z + this.fallDirXZ.y * impactDist
          );
          if (this.crashCallback) {
            this.crashCallback(crashPos, this.species.mass, this.height, this.fallDirXZ, this.materialType);
          }
        } else if (this.bounceCount < 2 && Math.abs(this.fallAngVel) > 0.22) {
          this.bounceCount += 1;
          this.fallAngVel = -Math.abs(this.fallAngVel) * 0.16;
        } else {
          this.fallAngVel = 0;
          this.state = 'fallen';
        }
      }

      // Slight trunk roll settle
      this.rollAngle += this.rollVel * dt;
      this.rollVel = THREE.MathUtils.damp(this.rollVel, 0, 4.5, dt);

      // Apply clean quaternion rotation around exact fallAxis!
      this.upperPivot.position.set(
        this.hingeX + this.fallDirXZ.x * this.fallDropY * 0.32,
        this.cutY - this.fallDropY,
        this.fallDirXZ.y * this.fallDropY * 0.32
      );
      this.upperPivot.quaternion.setFromAxisAngle(this.fallAxis, this.fallAngle);
      this.upperFlexGroup.rotation.x = THREE.MathUtils.damp(this.upperFlexGroup.rotation.x, 0, 10, dt);
      this.upperFlexGroup.rotation.z = THREE.MathUtils.damp(this.upperFlexGroup.rotation.z, 0, 10, dt);
      this.upperFlexGroup.rotation.y = this.rollAngle;

      // Dampen canopy shudder after crash (sub-stepped & clamped)
      const cOmega = 14;
      const subSteps = Math.max(1, Math.ceil(safeDt / (1 / 120)));
      const h = safeDt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const cAccZ = -cOmega * cOmega * this.canopyLagZ - 2 * 0.3 * cOmega * this.canopyLagVelZ;
        this.canopyLagVelZ += cAccZ * h;
        this.canopyLagZ += this.canopyLagVelZ * h;
      }
      this.canopyLagZ = THREE.MathUtils.clamp(this.canopyLagZ, -0.35, 0.35);
      this.canopySpringGroup.rotation.z = this.canopyLagZ * 0.25;
      return;
    }

    // Fallen state: gently settle residual canopy wobble
    if (Math.abs(this.canopyLagZ) > 0.001 || Math.abs(this.canopyLagVelZ) > 0.001) {
      this.canopyLagZ = THREE.MathUtils.damp(this.canopyLagZ, 0, 5, dt);
      this.canopyLagVelZ = THREE.MathUtils.damp(this.canopyLagVelZ, 0, 5, dt);
      this.canopySpringGroup.rotation.z = this.canopyLagZ * 0.25;
    }
  }

  dispose() {
    this.crashCallback = null;
    this.cuts.length = 0;
    this.group.traverse((child) => {
      if (child.isMesh || child.isPoints || child.isSprite) {
        if (child.geometry) child.geometry.dispose();
        // Only dispose per-tree basic materials, NOT shared bark/heartwood/foliage assets
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m && m !== this.barkMat && m !== this.woodMat && m !== this.foliageMat) {
            m.dispose();
          }
        }
        if (typeof child.dispose === 'function') child.dispose();
      } else if (child.isLight && typeof child.dispose === 'function') {
        child.dispose();
      }
    });
    this.group.clear();
  }
}
