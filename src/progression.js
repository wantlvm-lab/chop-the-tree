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
    axeSection: '斧头进化',
    skillsSection: '手感强化',
    owned: '当前装备',
    maxed: '已满级',
    upgrade: '升级',
    forge: '锻造',
    equip: '装备',
    reset: '重置进度',
    resetConfirm: '确认重置所有斧头与林区进度？',
    critWord: '暴击!',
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
    axeSection: 'Axe Evolution',
    skillsSection: 'Chopping Craft',
    owned: 'Equipped',
    maxed: 'MAX',
    upgrade: 'Upgrade',
    forge: 'Forge',
    equip: 'Equip',
    reset: 'Reset Save',
    resetConfirm: 'Reset all unlocked axes, upgrades, and biome progress?',
    critWord: 'CRIT!',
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
    desc: { zh: '镜面冷钢利刃，切入更深更快', en: 'Mirror-honed steel, +45% bite & faster swing' },
    cost: 8,
    power: 1.48,
    speed: 1.14,
    slashColor: 0xe6f6ff,
    sparkColor: 0xd8f0ff,
    embers: false,
  },
  {
    id: 'twinbit',
    name: { zh: '双刃伐木战斧', en: 'Twin-Bit Lumber Axe' },
    desc: { zh: '经典北美双面重刃 + 缠皮长柄', en: 'Iconic double-bit steel head, 2.1× cleave' },
    cost: 22,
    power: 2.15,
    speed: 1.24,
    slashColor: 0xffe9b5,
    sparkColor: 0xffd780,
    embers: false,
  },
  {
    id: 'sunforged',
    name: { zh: '熔金秘钢斧', en: 'Sunforged Gold Axe' },
    desc: { zh: '黑曜锻钢嵌炽金刃纹，落斧火星迸溅', en: 'Obsidian steel & molten gold edge, fiery embers' },
    cost: 52,
    power: 3.1,
    speed: 1.36,
    slashColor: 0xffb84d,
    sparkColor: 0xff9933,
    embers: true,
  },
  {
    id: 'celestial',
    name: { zh: '苍穹星陨巨斧', en: 'Celestial Relic Axe' },
    desc: { zh: '翡翠星辉圣刃，专克千年神木', en: 'Luminous emerald-gold relic, 4.5× mythic cleave' },
    cost: 110,
    power: 4.5,
    speed: 1.5,
    slashColor: 0x7effd4,
    sparkColor: 0x6ef7c8,
    embers: true,
  },
];

/**
 * 3 Clean Tactile Upgrades that directly amplify feel & skill reward
 */
export const SKILL_DEFS = [
  {
    id: 'sharpness',
    name: { zh: '刃口锋利', en: 'Razor Edge' },
    desc: { zh: '每斧切口深度 +18%', en: '+18% bite depth per swing' },
    maxLevel: 6,
    costs: [5, 11, 20, 34, 54, 82],
  },
  {
    id: 'tempo',
    name: { zh: '挥斧节奏', en: 'Swift Tempo' },
    desc: { zh: '挥砍与长按连砍速度 +11%', en: '+11% swing & hold-chop speed' },
    maxLevel: 5,
    costs: [6, 14, 25, 42, 68],
  },
  {
    id: 'sweetspot',
    name: { zh: '木结暴击', en: 'Weak-Spot Crit' },
    desc: { zh: '砍中发光木结造成强力暴击与额外木材', en: 'Bigger crits & bonus timber on glowing knots' },
    maxLevel: 5,
    costs: [7, 15, 28, 46, 74],
  },
];

/**
 * 4 Atmospheric Forest Biomes that smoothly cross-fade as you march deeper!
 */
export const BIOMES = [
  {
    id: 'morning_pine',
    minTrees: 0,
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
    speciesWeights: [0.28, 0.34, 0.14, 0.18, 0.06, 0.0],
    bossSpecies: 'woodland_oak',
    bossName: { zh: '百年老橡', en: 'Century Iron-Oak' },
  },
  {
    id: 'autumn_valley',
    minTrees: 5,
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
    speciesWeights: [0.14, 0.12, 0.36, 0.22, 0.14, 0.02],
    bossSpecies: 'autumn_maple',
    bossName: { zh: '赤炎巨枫', en: 'Crimson Colossus' },
  },
  {
    id: 'twilight_redwood',
    minTrees: 10,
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
    speciesWeights: [0.06, 0.1, 0.16, 0.18, 0.32, 0.18],
    bossSpecies: 'ancient_redwood',
    bossName: { zh: '千年红杉王', en: 'Millennium Redwood' },
  },
  {
    id: 'moonlit_spirit',
    minTrees: 15,
    name: { zh: '月影圣木林', en: 'Moonlit Spirit Woods' },
    skyTop: 0x0b162b,
    skyMid: 0x1a384c,
    skyHorizon: 0x38666e,
    fogColor: 0x22414a,
    fogDensity: 0.032,
    sunColor: 0xb6e8ff,
    sunIntensity: 2.45,
    sunPos: [14, 24, -18],
    hemiSky: 0x7ec8e8,
    hemiGround: 0x25403a,
    hemiIntensity: 0.92,
    fillColor: 0x8ef2d8,
    fillIntensity: 0.68,
    envIntensity: 0.66,
    moteColor: 0x7effdc,
    shaftColor: 0x8ae8ff,
    shaftOpacity: 0.048,
    speciesWeights: [0.1, 0.1, 0.12, 0.16, 0.26, 0.26],
    bossSpecies: 'spirit_titan',
    bossName: { zh: '月髓圣木', en: 'Spirit Heartwood Titan' },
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
      unlockedAxeTier: 0, // highest forged axe index (0..4)
      equippedAxeTier: 0,
      skills: {
        sharpness: 0,
        tempo: 0,
        sweetspot: 0,
      },
    };
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return this._defaultState();
      const p = JSON.parse(raw);
      return {
        wood: Math.max(0, Number(p.wood) || 0),
        treesFelled: Math.max(0, Number(p.treesFelled) || 0),
        unlockedAxeTier: Math.min(AXE_TIERS.length - 1, Math.max(0, Number(p.unlockedAxeTier) || 0)),
        equippedAxeTier: Math.min(AXE_TIERS.length - 1, Math.max(0, Number(p.equippedAxeTier) || 0)),
        skills: {
          sharpness: Math.min(6, Math.max(0, Number(p.skills?.sharpness) || 0)),
          tempo: Math.min(5, Math.max(0, Number(p.skills?.tempo) || 0)),
          sweetspot: Math.min(5, Math.max(0, Number(p.skills?.sweetspot) || 0)),
        },
      };
    } catch {
      return this._defaultState();
    }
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
    return this.currentAxe.power * (1 + this.state.skills.sharpness * 0.18);
  }

  /**
   * Combined swing speed multiplier from equipped axe + Swift Tempo skill.
   */
  get swingSpeed() {
    return this.currentAxe.speed * (1 + this.state.skills.tempo * 0.11);
  }

  /**
   * Weak-spot critical multiplier & bonus wood chance.
   */
  get critMultiplier() {
    return 2.0 + this.state.skills.sweetspot * 0.25;
  }

  get critWoodBonus() {
    return 1 + Math.floor(this.state.skills.sweetspot / 2);
  }

  /**
   * Current biome smoothly cycles every 5 trees (0-4 Pine -> 5-9 Autumn -> 10-14 Twilight -> 15-19 Moonlit -> repeats with higher loop tier!)
   */
  getBiomeIndexForTree(treeNumber) {
    return Math.floor(treeNumber / 5) % BIOMES.length;
  }

  getBiomeForTree(treeNumber) {
    return BIOMES[this.getBiomeIndexForTree(treeNumber)];
  }

  get currentBiome() {
    return this.getBiomeForTree(this.state.treesFelled);
  }

  /**
   * Every 5th tree (index 4, 9, 14, 19...) is a Monumental Titan Boss Tree!
   */
  isBossTree(treeNumber) {
    return treeNumber > 0 && (treeNumber + 1) % 5 === 0;
  }

  /**
   * Difficulty scale climbs smoothly so upgrading your axe & hitting crits feels AWESOME!
   */
  getToughnessMultiplier(treeNumber) {
    // Gentle progression curve: starts at 1.0, reaches ~3.8 by tree 20 so higher axes feel super rewarding
    return 1.0 + treeNumber * 0.13 + Math.floor(treeNumber / 5) * 0.22;
  }

  treesUntilNextBoss() {
    const mod = this.state.treesFelled % 5;
    return 4 - mod; // 0 means current active tree IS the boss!
  }

  addWood(amount) {
    this.state.wood += Math.max(1, Math.round(amount));
    this.save();
  }

  recordTreeFelled(baseReward) {
    const prevBiomeIdx = this.getBiomeIndexForTree(this.state.treesFelled);
    this.state.treesFelled += 1;
    this.state.wood += Math.max(1, Math.round(baseReward));
    const nextBiomeIdx = this.getBiomeIndexForTree(this.state.treesFelled);
    this.save();
    return {
      biomeChanged: nextBiomeIdx !== prevBiomeIdx,
      newBiome: BIOMES[nextBiomeIdx],
    };
  }

  canAffordAnything() {
    const nextAxeIdx = this.state.unlockedAxeTier + 1;
    if (nextAxeIdx < AXE_TIERS.length && this.state.wood >= AXE_TIERS[nextAxeIdx].cost) {
      return true;
    }
    for (const sk of SKILL_DEFS) {
      const lv = this.state.skills[sk.id];
      if (lv < sk.maxLevel && this.state.wood >= sk.costs[lv]) {
        return true;
      }
    }
    return false;
  }

  buyOrEquipAxe(tierIdx) {
    if (tierIdx < 0 || tierIdx >= AXE_TIERS.length) return false;
    if (tierIdx <= this.state.unlockedAxeTier) {
      this.state.equippedAxeTier = tierIdx;
      this.save();
      return 'equipped';
    }
    if (tierIdx !== this.state.unlockedAxeTier + 1) return false;
    const cost = AXE_TIERS[tierIdx].cost;
    if (this.state.wood < cost) return false;
    this.state.wood -= cost;
    this.state.unlockedAxeTier = tierIdx;
    this.state.equippedAxeTier = tierIdx;
    this.save();
    return 'forged';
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
