/**
 * Progression, Axe Evolution, Skill Upgrades, Biomes & Bilingual (ZH/EN) copy.
 * Persists smoothly to localStorage with zero intrusive arcade clutter.
 */

const STORAGE_KEY = 'chop_the_tree_save_v2';

export function detectLang() {
  const q = new URLSearchParams(window.location.search).get('lang');
  if (q === 'en' || q === 'zh') return q;
  const saved = localStorage.getItem('chop_lang');
  if (saved === 'en' || saved === 'zh') return saved;
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('zh') ? 'zh' : 'en';
}

export const TEXT = {
  zh: {
    title: '砍树',
    hint: '横滑 · 点按或长按任意位置砍树',
    hintKnot: '瞄准发光木结可触发暴击',
    forgeBtn: '工坊',
    forgeTitle: '伐木工坊',
    woodUnit: '木材',
    treesFelled: '已伐',
    axeSection: '工具进化（买新斧解锁新区域）',
    skillsSection: '手感强化',
    biomesSection: '林区进度（已解锁每 4 棵自动轮换）',
    owned: '当前装备',
    currentBiomeTag: '当前',
    travel: '前往',
    lockedNeed: (axeName) => `🔒 需购买【${axeName}】`,
    firstAxeArrow: '木头够了！点这里买新斧头解锁新区域',
    nextAxeArrow: (axeName, biomeName) => `木头够了！买【${axeName}】解锁 ${biomeName}`,
    skillUpgradeArrow: '木头够了！点这里升级强化斧头',
    readyForgeKicker: '木头够了 · 可锻造新工具',
    readyForgeSub: (axeName, biomeName) => `购买【${axeName}】解锁 ${biomeName}`,
    readySkillKicker: '木头够了 · 可强化升级',
    readySkillSub: (skillName) => `工坊可升级【${skillName}】`,
    unlockComboKicker: '锻造成功 · 新区域已解锁',
    unlockComboTitle: (biomeName) => `砍完这棵将步入 ${biomeName}`,
    bossNeedAxeKicker: '需要更强的斧头',
    bossNeedAxeTitle: (axeName, biomeName) => `购买【${axeName}】解锁 ${biomeName}`,
    worldTreeFallenKicker: '已通关 · 传奇伐木者',
    worldTreeFallenTitle: '你已经把世界之树摧毁！',
    victorySub: '黄金纪元已然落幕，整片秘境林海皆臣服于你的刃下。',
    victoryFelledLbl: '总砍倒树木',
    victoryWoodLbl: '拥有木材',
    victoryContinue: '继续无尽伐木',
    victoryRestart: '重新开始',
    maxed: '已满级',
    upgrade: '升级',
    forge: '锻造',
    equip: '装备',
    reset: '重置进度',
    resetConfirm: '确认重置所有斧头与林区进度？',
    critWord: '暴击!',
    stoneCritWord: '碎石暴击!',
    ironCritWord: '破铁暴击!',
    bossPrefix: '巨木',
    zoneUnlock: '踏入新林区',
    axeUnlock: '锻造成功',
    nextBossIn: (n) => `距巨木还剩 ${n} 棵`,
    bossNow: '里程碑巨木',
    soundLabel: '声音开关',
  },
  en: {
    title: 'Chop the Tree',
    hint: 'Swipe · Tap or Hold anywhere to chop',
    hintKnot: 'Aim at the glowing knot for Critical Cleaves',
    forgeBtn: 'Forge',
    forgeTitle: 'Woodcutter Forge',
    woodUnit: 'Timber',
    treesFelled: 'Felled',
    axeSection: 'Tool Evolution (Unlocks New Regions)',
    skillsSection: 'Chopping Craft',
    biomesSection: 'Regions (Unlocked auto-rotate every 4 trees)',
    owned: 'Equipped',
    currentBiomeTag: 'Here',
    travel: 'Go',
    lockedNeed: (axeName) => `🔒 Requires ${axeName}`,
    firstAxeArrow: 'Enough timber! Forge new axe to unlock next zone',
    nextAxeArrow: (axeName, biomeName) => `Ready! Buy ${axeName} for ${biomeName}`,
    skillUpgradeArrow: 'Enough timber! Upgrade your axe in Forge',
    readyForgeKicker: 'New Tool Ready!',
    readyForgeSub: (axeName, biomeName) => `Forge ${axeName} → Unlock ${biomeName}`,
    readySkillKicker: 'Upgrade Ready!',
    readySkillSub: (skillName) => `Upgrade ${skillName} in Forge`,
    unlockComboKicker: 'Axe Forged · New Region Unlocked',
    unlockComboTitle: (biomeName) => `Next tree enters ${biomeName}`,
    bossNeedAxeKicker: 'Unlock Next Difficulty',
    bossNeedAxeTitle: (axeName, biomeName) => `Buy ${axeName} for ${biomeName}`,
    worldTreeFallenKicker: 'GAME CLEARED · LEGENDARY WOODCUTTER',
    worldTreeFallenTitle: 'You Have Destroyed the World Tree!',
    victorySub: 'The Golden Age falls silent beneath your blade. The entire woodland realm is yours.',
    victoryFelledLbl: 'Trees Felled',
    victoryWoodLbl: 'Timber Held',
    victoryContinue: 'Keep Chopping (Endless)',
    victoryRestart: 'New Game',
    maxed: 'MAX',
    upgrade: 'Upgrade',
    forge: 'Forge',
    equip: 'Equip',
    reset: 'Reset Save',
    resetConfirm: 'Reset all unlocked axes, upgrades, and biome progress?',
    critWord: 'CRIT!',
    stoneCritWord: 'SHATTER!',
    ironCritWord: 'CLANG CRIT!',
    bossPrefix: 'TITAN',
    zoneUnlock: 'New Biome Reached',
    axeUnlock: 'Axe Forged',
    nextBossIn: (n) => `${n} to Titan Tree`,
    bossNow: 'TITAN TREE',
    soundLabel: 'Toggle Sound',
  },
};

/**
 * 5 Visually Distinct 3D Axe Tiers — each upgrades appearance, bite power, speed, trail & FX!
 */
export const AXE_TIERS = [
  {
    id: 'iron',
    name: { zh: '粗铁伐木斧', en: 'Rusty Iron Axe' },
    desc: { zh: '经典铁刃，稳重扎实', en: 'Classic iron head, sturdy grip' },
    cost: 0,
    power: 1.0,
    speed: 1.0,
    slashColor: 0xfff6e0,
    sparkColor: 0xffe4b2,
    embers: false,
  },
  {
    id: 'steel',
    name: { zh: '精钢猎斧', en: 'Forged Steel Axe' },
    desc: { zh: '镜面冷钢利刃 1.45× · 解锁【琥珀枫谷】', en: '1.45× cleave · Unlocks Golden Autumn Valley' },
    cost: 15,
    power: 1.45,
    speed: 1.1,
    slashColor: 0xe6f6ff,
    sparkColor: 0xd8f0ff,
    embers: false,
  },
  {
    id: 'twinbit',
    name: { zh: '双刃伐木战斧', en: 'Twin-Bit Lumber Axe' },
    desc: { zh: '北美双面重刃 2.25× · 解锁【暮色巨杉林】', en: '2.25× cleave · Unlocks Twilight Redwood Grove' },
    cost: 50,
    power: 2.25,
    speed: 1.18,
    slashColor: 0xffe9b5,
    sparkColor: 0xffd780,
    embers: false,
  },
  {
    id: 'sunforged',
    name: { zh: '熔金秘钢斧', en: 'Sunforged Gold Axe' },
    desc: { zh: '黑曜炽金重刃 3.55× · 解锁【磐石石林】', en: '3.55× cleave · Unlocks Petrified Stone Forest' },
    cost: 130,
    power: 3.55,
    speed: 1.28,
    slashColor: 0xffb84d,
    sparkColor: 0xff9933,
    embers: true,
  },
  {
    id: 'celestial',
    name: { zh: '苍穹星陨巨斧', en: 'Celestial Relic Axe' },
    desc: { zh: '翡翠星辉圣刃 5.6× · 解锁【铸铁巨林】', en: '5.6× cleave · Unlocks Forged Iron Forest' },
    cost: 280,
    power: 5.6,
    speed: 1.4,
    slashColor: 0x7effd4,
    sparkColor: 0x6ef7c8,
    embers: true,
  },
  {
    id: 'chainsaw',
    name: { zh: '狂暴工业电锯', en: 'Heavy Timber Chainsaw' },
    desc: { zh: '双冲程链锯 · 木材×1.5 · 解锁【世界之树】', en: '2-stroke chainsaw · 1.5× Timber · Unlocks World Tree' },
    cost: 600,
    power: 2.35,
    speed: 1.45,
    woodMult: 1.5,
    isChainsaw: true,
    slashColor: 0xff8c2b,
    sparkColor: 0xffa638,
    embers: true,
  },
];

/**
 * 3 Clean Tactile Upgrades with balanced pacing matching the 600-timber endgame
 */
export const SKILL_DEFS = [
  {
    id: 'sharpness',
    name: { zh: '刃口锋利', en: 'Razor Edge' },
    desc: { zh: '每斧切口深度 +14%', en: '+14% bite depth per swing' },
    maxLevel: 10,
    costs: [10, 18, 30, 48, 72, 105, 145, 195, 255, 330],
  },
  {
    id: 'tempo',
    name: { zh: '挥斧节奏', en: 'Swift Tempo' },
    desc: { zh: '挥砍与长按连砍速度 +8%', en: '+8% swing & hold-chop speed' },
    maxLevel: 8,
    costs: [12, 22, 36, 56, 84, 120, 165, 220],
  },
  {
    id: 'sweetspot',
    name: { zh: '木结暴击', en: 'Weak-Spot Crit' },
    desc: { zh: '砍中发光木结造成更强暴击与额外木材', en: 'Stronger crits & bonus timber on glowing knots' },
    maxLevel: 8,
    costs: [14, 26, 44, 68, 100, 140, 190, 255],
  },
];

/**
 * 6 Atmospheric Forest Biomes including Petrified Stone Forest & Forged Iron Forest!
 * Automatically rotates every 4 trees (3 normal + 1 Titan Boss) across all unlocked regions!
 */
export const TREES_PER_BIOME = 4;

export const BIOMES = [
  {
    id: 'morning_pine',
    forestTheme: 'wood',
    hardnessTag: { zh: '木 · 轻盈', en: 'Wood · Light' },
    swatch: '#6ea854',
    name: { zh: '清晨松林', en: 'Morning Pinewood' },
    skyTop: 0x5a97cc,
    skyMid: 0xb6d6cc,
    skyHorizon: 0xd2e0c6,
    fogColor: 0xc4d8c0,
    fogDensity: 0.028,
    sunColor: 0xfff1d2,
    sunIntensity: 2.75,
    sunPos: [16, 26, -12],
    hemiSky: 0xd2eeff,
    hemiGround: 0x6f7c4f,
    hemiIntensity: 1.08,
    fillColor: 0xeef5ff,
    fillIntensity: 0.72,
    envIntensity: 0.9,
    moteColor: 0xfff3cc,
    shaftColor: 0xfff5d4,
    shaftOpacity: 0.042,
    speciesPool: [
      { id: 'sapling_birch', w: 0.3 },
      { id: 'young_pine', w: 0.36 },
      { id: 'autumn_maple', w: 0.12 },
      { id: 'woodland_oak', w: 0.18 },
      { id: 'tall_cedar', w: 0.04 },
    ],
    bossSpecies: 'woodland_oak',
    bossName: { zh: '百年老橡', en: 'Century Iron-Oak' },
  },
  {
    id: 'autumn_valley',
    forestTheme: 'wood',
    hardnessTag: { zh: '硬木 · 中等', en: 'Hardwood · Mid' },
    swatch: '#db863b',
    name: { zh: '琥珀枫谷', en: 'Golden Autumn Valley' },
    skyTop: 0x4c78ad,
    skyMid: 0xdba97c,
    skyHorizon: 0xf2c98d,
    fogColor: 0xdcb889,
    fogDensity: 0.027,
    sunColor: 0xffc67a,
    sunIntensity: 3.05,
    sunPos: [24, 15, -18],
    hemiSky: 0xffdfba,
    hemiGround: 0x7c5934,
    hemiIntensity: 1.02,
    fillColor: 0xffdfb8,
    fillIntensity: 0.65,
    envIntensity: 0.88,
    moteColor: 0xffd27d,
    shaftColor: 0xffd58e,
    shaftOpacity: 0.056,
    speciesPool: [
      { id: 'autumn_maple', w: 0.4 },
      { id: 'woodland_oak', w: 0.24 },
      { id: 'tall_cedar', w: 0.2 },
      { id: 'sapling_birch', w: 0.1 },
      { id: 'ancient_redwood', w: 0.06 },
    ],
    bossSpecies: 'autumn_maple',
    bossName: { zh: '赤炎巨枫', en: 'Crimson Colossus' },
  },
  {
    id: 'twilight_redwood',
    requiredAxeTier: 2,
    forestTheme: 'wood',
    hardnessTag: { zh: '巨木 · 极厚', en: 'Giant · Thick' },
    swatch: '#a65c52',
    name: { zh: '暮色巨杉林', en: 'Twilight Redwood Grove' },
    skyTop: 0x2c3663,
    skyMid: 0x8e5d7a,
    skyHorizon: 0xe08d6e,
    fogColor: 0x7b5c6e,
    fogDensity: 0.03,
    sunColor: 0xff9d6e,
    sunIntensity: 2.85,
    sunPos: [-22, 11, -18],
    hemiSky: 0xc29ad8,
    hemiGround: 0x4a3832,
    hemiIntensity: 0.94,
    fillColor: 0xffbfa3,
    fillIntensity: 0.62,
    envIntensity: 0.78,
    moteColor: 0xffc56e,
    shaftColor: 0xffa878,
    shaftOpacity: 0.052,
    speciesPool: [
      { id: 'tall_cedar', w: 0.36 },
      { id: 'ancient_redwood', w: 0.44 },
      { id: 'woodland_oak', w: 0.1 },
      { id: 'autumn_maple', w: 0.1 },
    ],
    bossSpecies: 'ancient_redwood',
    bossName: { zh: '千年红杉王', en: 'Millennium Redwood' },
  },
  {
    id: 'stone_forest',
    requiredAxeTier: 3,
    forestTheme: 'stone',
    hardnessTag: { zh: '石头 · 耐砍×3', en: 'Stone · 3× Tough' },
    swatch: '#90aab0',
    name: { zh: '磐石石林', en: 'Petrified Stone Forest' },
    skyTop: 0x4f687a,
    skyMid: 0x99aeb5,
    skyHorizon: 0xcbd8d6,
    fogColor: 0xaab9ba,
    fogDensity: 0.03,
    sunColor: 0xeef7ff,
    sunIntensity: 2.9,
    sunPos: [18, 25, -14],
    hemiSky: 0xd0e8f2,
    hemiGround: 0x5c6366,
    hemiIntensity: 1.12,
    fillColor: 0xbde8f5,
    fillIntensity: 0.82,
    envIntensity: 1.02,
    moteColor: 0xc2f2fa,
    shaftColor: 0xdff5ff,
    shaftOpacity: 0.048,
    speciesPool: [
      { id: 'stone_pillar', w: 0.46 },
      { id: 'basalt_monolith', w: 0.4 },
      { id: 'quartz_colossus', w: 0.14 },
    ],
    bossSpecies: 'quartz_colossus',
    bossName: { zh: '太古晶脉石巨木', en: 'Quartz Monolith Titan' },
  },
  {
    id: 'iron_forest',
    requiredAxeTier: 4,
    forestTheme: 'iron',
    hardnessTag: { zh: '钢铁 · 耐砍×5', en: 'Iron · 5× Tough' },
    swatch: '#c4834b',
    name: { zh: '铸铁巨林', en: 'Forged Iron Forest' },
    skyTop: 0x262936,
    skyMid: 0x694d42,
    skyHorizon: 0xb8764b,
    fogColor: 0x5c4a44,
    fogDensity: 0.03,
    sunColor: 0xffb778,
    sunIntensity: 3.25,
    sunPos: [-20, 18, -14],
    hemiSky: 0xcad6e8,
    hemiGround: 0x4d3a30,
    hemiIntensity: 1.15,
    fillColor: 0xffba82,
    fillIntensity: 0.92,
    envIntensity: 1.38,
    moteColor: 0xff9d42,
    shaftColor: 0xffb36b,
    shaftOpacity: 0.058,
    speciesPool: [
      { id: 'iron_sapling', w: 0.46 },
      { id: 'steel_spire', w: 0.4 },
      { id: 'iron_titan', w: 0.14 },
    ],
    bossSpecies: 'iron_titan',
    bossName: { zh: '熔心黑铁巨木', en: 'Molten Iron Titan' },
  },
  {
    id: 'world_tree_realm',
    requiredAxeTier: 5,
    stretchTrees: 1,
    forestTheme: 'world_tree',
    hardnessTag: { zh: '唯一终极 · 黄金世界之树', en: 'Singular Finale · Golden Erdtree' },
    swatch: '#ffd45e',
    name: { zh: '黄金世界之树', en: 'The Golden World Tree' },
    skyTop: 0x0e182b,
    skyMid: 0x3b3438,
    skyHorizon: 0xf7c259,
    fogColor: 0x4f4236,
    fogDensity: 0.01,
    sunColor: 0xffd778,
    sunIntensity: 3.35,
    sunPos: [20, 34, -22],
    hemiSky: 0xffe49e,
    hemiGround: 0x523f24,
    hemiIntensity: 1.18,
    fillColor: 0xffd26e,
    fillIntensity: 1.38,
    envIntensity: 1.15,
    moteColor: 0xffdf70,
    shaftColor: 0xffd362,
    shaftOpacity: 0.088,
    speciesPool: [{ id: 'world_tree', w: 1.0 }],
    bossSpecies: 'world_tree',
    bossName: { zh: '黄金世界之树', en: 'Golden World Tree' },
  },
];

export class ProgressionManager {
  constructor() {
    this.lang = detectLang();
    this.state = this._load();
  }

  _defaultState() {
    return {
      wood: 0,
      treesFelled: 0,
      biomeAnchorTree: 0,
      biomeAnchorIdx: 0,
      prevBiomeIdx: 0,
      unlockedAxeTier: 0, // highest forged tool index (0..5); strictly gates Biome 0..5!
      equippedAxeTier: 0,
      skills: {
        sharpness: 0,
        tempo: 0,
        sweetspot: 0,
      },
      upgradePromptShown: false,
      upgradeArrowDismissed: false,
    };
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this._defaultState();
      const p = JSON.parse(raw);
      const unlockedAxeTier = Math.min(AXE_TIERS.length - 1, Math.max(0, Number(p.unlockedAxeTier) || 0));
      const treesFelled = Math.max(0, Number(p.treesFelled) || 0);
      const savedIdx = Number.isFinite(Number(p.biomeAnchorIdx))
        ? Number(p.biomeAnchorIdx)
        : Number.isFinite(Number(p.currentBiomeIdx))
          ? Number(p.currentBiomeIdx)
          : 0;
      const clampedIdx = Math.min(unlockedAxeTier, Math.max(0, savedIdx));
      const savedPrevIdx = Number.isFinite(Number(p.prevBiomeIdx))
        ? Math.min(unlockedAxeTier, Math.max(0, Number(p.prevBiomeIdx)))
        : clampedIdx;
      const savedAnchorTree = Number.isFinite(Number(p.biomeAnchorTree))
        ? Math.min(treesFelled + 1, Math.max(0, Number(p.biomeAnchorTree)))
        : treesFelled - (treesFelled % TREES_PER_BIOME);
      const skills = {
        sharpness: Math.min(10, Math.max(0, Number(p.skills?.sharpness) || 0)),
        tempo: Math.min(8, Math.max(0, Number(p.skills?.tempo) || 0)),
        sweetspot: Math.min(8, Math.max(0, Number(p.skills?.sweetspot) || 0)),
      };
      const alreadyProgressed =
        unlockedAxeTier > 0 || skills.sharpness > 0 || skills.tempo > 0 || skills.sweetspot > 0;
      return {
        wood: Math.max(0, Number(p.wood) || 0),
        treesFelled,
        biomeAnchorTree: savedAnchorTree,
        biomeAnchorIdx: clampedIdx,
        prevBiomeIdx: savedPrevIdx,
        unlockedAxeTier,
        equippedAxeTier: Math.min(unlockedAxeTier, Math.max(0, Number(p.equippedAxeTier) || 0)),
        skills,
        upgradePromptShown: Boolean(p.upgradePromptShown) || alreadyProgressed,
        upgradeArrowDismissed: Boolean(p.upgradeArrowDismissed) || alreadyProgressed,
      };
    } catch {
      return this._defaultState();
    }
  }

  markUpgradePromptShown() {
    if (this.state.upgradePromptShown) return;
    this.state.upgradePromptShown = true;
    this.save();
  }

  dismissUpgradeArrow() {
    if (this.state.upgradeArrowDismissed && this.state.upgradePromptShown) return;
    this.state.upgradeArrowDismissed = true;
    this.state.upgradePromptShown = true;
    this.save();
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore private browsing quota errors
    }
  }

  reset() {
    this.state = this._defaultState();
    this.save();
  }

  toggleLang() {
    this.lang = this.lang === 'zh' ? 'en' : 'zh';
    try {
      localStorage.setItem('chop_lang', this.lang);
    } catch {
      // ignore
    }
    return this.lang;
  }

  t(key) {
    return TEXT[this.lang][key];
  }

  get currentAxe() {
    return AXE_TIERS[this.state.equippedAxeTier] || AXE_TIERS[0];
  }

  /**
   * Combined bite power multiplier from equipped axe + Razor Edge skill.
   */
  get chopPower() {
    return this.currentAxe.power * (1 + this.state.skills.sharpness * 0.14);
  }

  /**
   * Combined swing speed multiplier from equipped axe + Swift Tempo skill.
   */
  get swingSpeed() {
    return this.currentAxe.speed * (1 + this.state.skills.tempo * 0.08);
  }

  /**
   * Weak-spot critical multiplier & bonus wood chance.
   */
  get critMultiplier() {
    return 1.9 + this.state.skills.sweetspot * 0.22;
  }

  get critWoodBonus() {
    return 1 + Math.floor(this.state.skills.sweetspot / 3);
  }

  /**
   * Timber yield multiplier (Chainsaw gives 1.5× timber on EVERY felling & crit!).
   */
  get woodMultiplier() {
    return this.currentAxe.woodMult || 1.0;
  }

  /**
   * Each Biome (0..5) is unlocked by owning its Axe Tier (0..5),
   * AND the trail automatically rotates cleanly every 5 trees across all unlocked biomes!
   */
  isBiomeUnlocked(idx) {
    return idx >= 0 && idx < BIOMES.length && idx <= this.state.unlockedAxeTier;
  }

  get unlockedBiomeCount() {
    return Math.min(BIOMES.length, this.state.unlockedAxeTier + 1);
  }

  _resolveBiomeSlot(treeNumber) {
    const count = this.unlockedBiomeCount;
    if (treeNumber < this.state.biomeAnchorTree) {
      const idx = Math.min(count - 1, Math.max(0, this.state.prevBiomeIdx));
      const len = BIOMES[idx].stretchTrees || TREES_PER_BIOME;
      return { biomeIdx: idx, posInStretch: len - 1, stretchLen: len };
    }
    let rem = treeNumber - this.state.biomeAnchorTree;
    let idx = this.state.biomeAnchorIdx % count;
    let cycleTotal = 0;
    for (let i = 0; i < count; i++) {
      cycleTotal += BIOMES[i].stretchTrees || TREES_PER_BIOME;
    }
    if (cycleTotal > 0) rem %= cycleTotal;
    for (let guard = 0; guard < count + 2; guard++) {
      const len = BIOMES[idx].stretchTrees || TREES_PER_BIOME;
      if (rem < len) {
        return { biomeIdx: idx, posInStretch: rem, stretchLen: len };
      }
      rem -= len;
      idx = (idx + 1) % count;
    }
    return { biomeIdx: 0, posInStretch: 0, stretchLen: TREES_PER_BIOME };
  }

  getBiomeIndexForTree(treeNumber) {
    return this._resolveBiomeSlot(treeNumber).biomeIdx;
  }

  getBiomeForTree(treeNumber) {
    return BIOMES[this.getBiomeIndexForTree(treeNumber)] || BIOMES[0];
  }

  get currentBiome() {
    return this.getBiomeForTree(this.state.treesFelled);
  }

  get stretchProgress() {
    const slot = this._resolveBiomeSlot(this.state.treesFelled);
    // Singular 1-tree World Tree lights up the Boss pip right away!
    if (slot.stretchLen === 1) return TREES_PER_BIOME - 1;
    return slot.posInStretch;
  }

  get nextAxeToBuy() {
    const nextIdx = this.state.unlockedAxeTier + 1;
    return nextIdx < AXE_TIERS.length ? AXE_TIERS[nextIdx] : null;
  }

  get nextLockedBiome() {
    const nextIdx = this.state.unlockedAxeTier + 1;
    return nextIdx < BIOMES.length ? BIOMES[nextIdx] : null;
  }

  canAffordNextAxe() {
    const next = this.nextAxeToBuy;
    return Boolean(next && this.state.wood >= next.cost);
  }

  get cheapestAffordableSkill() {
    let best = null;
    for (const sk of SKILL_DEFS) {
      const lv = this.state.skills[sk.id];
      if (lv < sk.maxLevel && this.state.wood >= sk.costs[lv]) {
        const cost = sk.costs[lv];
        if (!best || cost < best.cost) {
          best = { skill: sk, level: lv, cost };
        }
      }
    }
    return best;
  }

  canAffordAnySkill() {
    return Boolean(this.cheapestAffordableSkill);
  }

  /**
   * Returns an active arrow nudge payload whenever player has enough timber for:
   * 1) The next Axe / Chainsaw tier (highest priority — unlocks new difficulty region!)
   * 2) Their next craft skill upgrade (when they haven't bought an axe/skill upgrade at this threshold yet)
   */
  getForgeArrowPrompt() {
    if (this.canAffordNextAxe()) {
      const nextAxe = this.nextAxeToBuy;
      const nextBiome = this.nextLockedBiome;
      const key = `axe:${nextAxe.id}`;
      const text =
        this.state.unlockedAxeTier === 0
          ? this.t('firstAxeArrow')
          : nextBiome
            ? this.t('nextAxeArrow')(nextAxe.name[this.lang], nextBiome.name[this.lang])
            : nextAxe.name[this.lang];
      return { key, kind: 'axe', text };
    }
    const sk = this.cheapestAffordableSkill;
    if (sk) {
      const key = `skill:${sk.skill.id}:${sk.level}`;
      return { key, kind: 'skill', text: this.t('skillUpgradeArrow') };
    }
    return null;
  }

  /**
   * Schedules a smooth transition to an UNLOCKED biome starting at `startAtTree`
   * (either immediately on init/load, or seamlessly on the next tree along the trail!).
   */
  travelToBiome(targetIdx, forceUnlock = false, startAtTree = this.state.treesFelled) {
    if (targetIdx < 0 || targetIdx >= BIOMES.length) return null;
    if (!forceUnlock && !this.isBiomeUnlocked(targetIdx)) return null;
    const curIdx = this.getBiomeIndexForTree(this.state.treesFelled);
    if (forceUnlock) {
      this.state.unlockedAxeTier = Math.max(this.state.unlockedAxeTier, targetIdx);
    }
    this.state.prevBiomeIdx = curIdx;
    this.state.biomeAnchorTree = Math.max(this.state.treesFelled, startAtTree);
    this.state.biomeAnchorIdx = targetIdx;
    this.save();
    return BIOMES[targetIdx];
  }

  /**
   * Final tree of each biome stretch (and the singular 1-tree World Tree!) is a Boss Titan!
   */
  isBossTree(treeNumber) {
    if (treeNumber < this.state.biomeAnchorTree) return false;
    const slot = this._resolveBiomeSlot(treeNumber);
    return slot.posInStretch === slot.stretchLen - 1;
  }

  /**
   * Toughness scales with that tree's Biome Tier + gentle depth ramp!
   */
  getToughnessMultiplier(treeNumber) {
    const bIdx = this.getBiomeIndexForTree(treeNumber);
    return 1.0 + bIdx * 0.24 + Math.min(1.2, treeNumber * 0.035);
  }

  treesUntilNextBoss() {
    return TREES_PER_BIOME - 1 - this.stretchProgress;
  }

  addWood(amount) {
    const beforeAxe = this.canAffordNextAxe();
    const beforeSkill = this.canAffordAnySkill();
    const gained = Math.max(1, Math.round(amount * this.woodMultiplier));
    this.state.wood += gained;
    this.save();
    return {
      gained,
      justAffordedNextAxe: !beforeAxe && this.canAffordNextAxe(),
      justAffordedSkill: !beforeSkill && this.canAffordAnySkill(),
    };
  }

  recordTreeFelled(baseReward) {
    const beforeAffordable = this.canAffordNextAxe();
    const beforeSkill = this.canAffordAnySkill();
    const prevBiomeIdx = this.getBiomeIndexForTree(this.state.treesFelled);
    const wasBoss = this.isBossTree(this.state.treesFelled);
    const gained = Math.max(1, Math.round(baseReward * this.woodMultiplier));

    this.state.treesFelled += 1;
    this.state.wood += gained;

    const nextBiomeIdx = this.getBiomeIndexForTree(this.state.treesFelled);
    this.save();
    return {
      gained,
      justAffordedNextAxe: !beforeAffordable && this.canAffordNextAxe(),
      justAffordedSkill: !beforeSkill && this.canAffordAnySkill(),
      biomeChanged: nextBiomeIdx !== prevBiomeIdx,
      newBiome: BIOMES[nextBiomeIdx],
      blockedByLockedAxe: wasBoss && nextBiomeIdx === prevBiomeIdx && Boolean(this.nextAxeToBuy),
    };
  }

  canAffordAnything() {
    if (this.canAffordNextAxe()) return true;
    for (const sk of SKILL_DEFS) {
      const lv = this.state.skills[sk.id];
      if (lv < sk.maxLevel && this.state.wood >= sk.costs[lv]) {
        return true;
      }
    }
    return false;
  }

  buyOrEquipAxe(tierIdx, nextTreeStart = this.state.treesFelled + 1) {
    if (tierIdx < 0 || tierIdx >= AXE_TIERS.length) return false;
    if (tierIdx <= this.state.unlockedAxeTier) {
      this.state.equippedAxeTier = tierIdx;
      this.save();
      return { status: 'equipped', unlockedBiomeIdx: null };
    }
    if (tierIdx !== this.state.unlockedAxeTier + 1) return false;
    const cost = AXE_TIERS[tierIdx].cost;
    if (this.state.wood < cost) return false;
    const curIdx = this.getBiomeIndexForTree(this.state.treesFelled);
    this.state.wood -= cost;
    this.state.unlockedAxeTier = tierIdx;
    this.state.equippedAxeTier = tierIdx;
    // Buying the next axe UNLOCKS the new difficulty region & queues it smoothly for the very next tree!
    const unlockedBiomeIdx = tierIdx < BIOMES.length ? tierIdx : null;
    if (unlockedBiomeIdx !== null) {
      this.state.prevBiomeIdx = curIdx;
      this.state.biomeAnchorTree = Math.max(this.state.treesFelled, nextTreeStart);
      this.state.biomeAnchorIdx = unlockedBiomeIdx;
    }
    this.save();
    return { status: 'forged', unlockedBiomeIdx };
  }

  buySkill(skillId) {
    const def = SKILL_DEFS.find((s) => s.id === skillId);
    if (!def) return false;
    const lv = this.state.skills[skillId];
    if (lv >= def.maxLevel) return false;
    const cost = def.costs[lv];
    if (this.state.wood < cost) return false;
    this.state.wood -= cost;
    this.state.skills[skillId] = lv + 1;
    this.save();
    return true;
  }
}
