(function () {
  window.LC = window.LC || {};

  const CONFIG = {
    VERSION: '3.3.0',
    SAVE_KEY: 'last_campfire_save_v1',
    WORLD_RADIUS: 840,
    PLAYABLE_RADIUS: 760,
    FIRE_RADIUS: 44,
    FIRE_MAX_FUEL: 100,
    FIRE_MIN_LIGHT: 122,
    FIRE_MAX_LIGHT: 385,
    MAX_BERRIES: 20,
    MAX_WOOD: 120,
    MAX_STONE: 90,
    BASE_DAY_TIME: 25,
    TWILIGHT_TIME: 6.5,
    BASE_NIGHT_TIME: 28,
    NIGHT_TIME_PER_LEVEL: 3,
    MAX_NIGHT_TIME: 48,
    DAWN_CELEBRATION_TIME: 2.0,

    // 5 distinct playable characters with unique roles, silhouettes, weapons & stats!
    HEROES: [
      {
        id: 'lumberjack',
        name: 'Woodcutter',
        role: 'Balanced Ranger',
        weapon: 'Lumber Axe',
        costCoins: 0,
        costGems: 0,
        color: '#c96f32',
        cloak: '#7f2f28',
        hat: '#4d2f1a',
        accent: '#ffd166',
        perkText: '+20% chop speed & balanced HP',
        stats: { maxHp: 120, speed: 230, chopDmg: 30, attackDmg: 26, lantern: 144, magnet: 104, fireEff: 1.0 }
      },
      {
        id: 'scout',
        name: 'Lantern Scout',
        role: 'Swift Explorer',
        weapon: 'Pole Lantern',
        costCoins: 380,
        costGems: 2,
        color: '#239e93',
        cloak: '#155863',
        hat: '#103540',
        accent: '#7cf7e4',
        perkText: '+18% speed, huge light & coin magnet',
        stats: { maxHp: 100, speed: 272, chopDmg: 24, attackDmg: 24, lantern: 205, magnet: 158, fireEff: 1.05 }
      },
      {
        id: 'pyro',
        name: 'Ember Keeper',
        role: 'Fire Mage',
        weapon: 'Blazing Staff',
        costCoins: 750,
        costGems: 6,
        color: '#eb8f14',
        cloak: '#6a1b8f',
        hat: '#3f1052',
        accent: '#ffec99',
        perkText: 'Ignites enemies & +32% fire efficiency',
        stats: { maxHp: 108, speed: 242, chopDmg: 26, attackDmg: 34, lantern: 175, magnet: 120, fireEff: 1.32, burnOnHit: true }
      },
      {
        id: 'warden',
        name: 'Iron Warden',
        role: 'Heavy Knight',
        weapon: 'War Hammer',
        costCoins: 1100,
        costGems: 10,
        color: '#5f6f7e',
        cloak: '#2f4538',
        hat: '#3a4652',
        accent: '#e0e7ef',
        perkText: 'Massive 185 HP & heavy knockback slam',
        stats: { maxHp: 185, speed: 206, chopDmg: 32, attackDmg: 38, lantern: 142, magnet: 106, fireEff: 1.12, heavyKb: true }
      },
      {
        id: 'hunter',
        name: 'Shadow Hunter',
        role: 'Swift Marksman',
        weapon: 'Hand Weapons',
        costCoins: 1450,
        costGems: 14,
        color: '#2b6e4c',
        cloak: '#1a3c2f',
        hat: '#10261e',
        accent: '#8ee4af',
        perkText: '+20% weapon speed & +15% power',
        stats: { maxHp: 105, speed: 256, chopDmg: 26, attackDmg: 28, lantern: 162, magnet: 132, fireEff: 1.08, weaponHaste: 1.2, weaponDmgBonus: 1.15 }
      }
    ],

    META_UPGRADES: [
      { id: 'hearth', name: 'Stronger Fire', icon: 'flame', desc: 'Fire burns slower & shines brighter', max: 5, baseCost: 75, scale: 1.85, perLvl: '+8% light · -7% loss' },
      { id: 'axe', name: 'Stronger Axe', icon: 'axe', desc: 'Chop & attack harder', max: 5, baseCost: 85, scale: 1.9, perLvl: '+13% power' },
      { id: 'boots', name: 'Fast Boots', icon: 'boot', desc: 'Move faster & dash more often', max: 5, baseCost: 80, scale: 1.85, perLvl: '+6% speed · fast dash' },
      { id: 'vitality', name: 'More Health', icon: 'heart', desc: 'More max HP & bigger berry heals', max: 5, baseCost: 90, scale: 1.9, perLvl: '+16 HP · +5 heal' },
      { id: 'magnet', name: 'Coin Magnet', icon: 'magnet', desc: 'Pull coins farther & earn more', max: 5, baseCost: 110, scale: 1.95, perLvl: '+24 pull · +8% coins' },
      { id: 'sentinel', name: 'Starter Guard', icon: 'turret', desc: 'Start with a free Fire / Tower', max: 2, baseCost: 260, scale: 2.7, perLvl: 'Free defense Day 1' }
    ],

    WEAPONS: [
      { id: 'axe', key: '1', name: 'Axe', short: 'Melee · Chop', cooldown: 0.33, range: 92, dmgMult: 1.0, icon: 'axe', color: '#ffd166' },
      { id: 'flintlock', key: '2', name: 'Pistol', short: 'Fast Ranged', cooldown: 0.36, range: 360, dmgMult: 0.92, icon: 'pistol', color: '#67e8f9' },
      { id: 'scatter', key: '3', name: 'Scatter', short: '3-Shot Blast', cooldown: 0.72, range: 265, dmgMult: 0.68, icon: 'scatter', color: '#fb923c' }
    ],

    BUILD_TYPES: [
      {
        id: 'wall',
        name: 'Wood Wall',
        short: 'Block & hurt',
        role: 'HP 320 · Block',
        sprite: 'wall',
        wood: 5, stone: 2, coins: 0,
        color: '#b07d4a', maxLevel: 10, baseHp: 320,
        desc: 'Stops monsters & hurts them back'
      },
      {
        id: 'turret',
        name: 'Watchtower',
        short: 'Auto arrows',
        role: 'HP 160 · Arrows',
        sprite: 'turret',
        wood: 6, stone: 4, coins: 12,
        color: '#f4a261', maxLevel: 10, baseHp: 160,
        desc: 'Shoots arrows; fire arrows at LV 3'
      },
      {
        id: 'mortar',
        name: 'Cannon',
        short: 'Big blast!',
        role: 'HP 150 · Bombs',
        sprite: 'mortar',
        wood: 7, stone: 6, coins: 22,
        color: '#ff5d3d', maxLevel: 10, baseHp: 150,
        desc: 'Fires bombs that hit groups of monsters'
      },
      {
        id: 'brazier',
        name: 'Fire Lamp',
        short: 'Light + burn',
        role: 'HP 150 · Light',
        sprite: 'brazier',
        wood: 5, stone: 3, coins: 8,
        color: '#ffbf3f', maxLevel: 10, baseHp: 150,
        desc: 'Big safe light & burns nearby monsters'
      },
      {
        id: 'trap',
        name: 'Spike Trap',
        short: 'Slow + hurt',
        role: 'HP 180 · Slow',
        sprite: 'trap',
        wood: 4, stone: 2, coins: 6,
        color: '#c9d6df', maxLevel: 10, baseHp: 180,
        desc: 'Slows & hurts monsters walking over'
      },
      {
        id: 'garden',
        name: 'Berry Farm',
        short: 'Berries',
        role: 'HP 130 · Heal',
        sprite: 'garden',
        wood: 4, stone: 2, coins: 10,
        color: '#ff4d6d', maxLevel: 10, baseHp: 130,
        desc: 'Grows free berries every morning'
      },
      {
        id: 'shrine',
        name: 'Gold Statue',
        short: 'Coins',
        role: 'HP 140 · Gold',
        sprite: 'shrine',
        wood: 5, stone: 4, coins: 18,
        color: '#ffd166', maxLevel: 10, baseHp: 140,
        desc: 'Gives bonus coins every morning'
      }
    ],

    ONBOARDING_QUESTS: [
      { id: 'chop', icon: 'axe', title: 'Chop 2 Trees', target: 2, rewardCoins: 15, hint: 'Walk to a tree to auto-chop' },
      { id: 'stoke', icon: 'flame', title: 'Add Wood to Fire', target: 1, rewardCoins: 12, hint: 'Walk to the fire or press [F] / STOKE' },
      { id: 'build', icon: 'hammer', title: 'Build 1 Defense', target: 1, rewardCoins: 22, hint: 'Tap a plot or press [B] / BUILD' },
      { id: 'survive', icon: 'shield', title: 'Survive Night 1', target: 1, rewardCoins: 30, hint: 'Keep the fire alive until morning!' }
    ],

    NIGHT_BOUNTIES: [
      { id: 'kill', icon: 'axe', title: 'Defeat 8 Monsters', target: 8, rewardCoins: 45, rewardGems: 0, hint: 'Beat monsters before morning' },
      { id: 'wood', icon: 'wood', title: 'Chop 5 Trees', target: 5, rewardCoins: 35, rewardGems: 0, hint: 'Chop trees for wood' },
      { id: 'chest', icon: 'chest', title: 'Open 1 Chest', target: 1, rewardCoins: 55, rewardGems: 1, hint: 'Follow the gold arrow' },
      { id: 'fire', icon: 'flame', title: 'Keep Fire > 50%', target: 1, rewardCoins: 40, rewardGems: 1, hint: 'Keep the fire burning' }
    ],

    DAWN_PERKS: [
      { id: 'solar_fuel', rarity: 'rare', icon: 'flame', name: 'Stronger Fire', tag: '+45% Fire · Slower Burn', desc: 'Refills fire & makes it last longer' },
      { id: 'twin_blades', rarity: 'epic', icon: 'axe', name: 'Stronger Hits', tag: '+28% Power', desc: 'Hit monsters & chop trees harder' },
      { id: 'wind_step', rarity: 'common', icon: 'boot', name: 'Fast Boots', tag: '+14% Speed · Fast Dash', desc: 'Run faster & dash more often' },
      { id: 'golden_aura', rarity: 'rare', icon: 'coin', name: 'Extra Coins', tag: '+25% Coins · +15G', desc: 'Get more coins from kills & drops' },
      { id: 'ember_nova', rarity: 'epic', icon: 'spark', name: 'Fire Dash', tag: 'Dash Blast', desc: 'Dash burns nearby monsters' },
      { id: 'iron_bark', rarity: 'common', icon: 'shield', name: 'Wall Repair', tag: '+35 HP · Heal Walls', desc: 'Heals you & repairs all buildings' },
      { id: 'sharp_bolts', rarity: 'rare', icon: 'turret', name: 'Faster Towers', tag: '+28% Faster', desc: 'Towers & Cannons shoot faster' },
      { id: 'lantern_flare', rarity: 'rare', icon: 'sun', name: 'Bright Light', tag: '+35% Light', desc: 'See much farther in the dark' },
      { id: 'harvest_luck', rarity: 'common', icon: 'wood', name: 'Extra Wood', tag: '+35% Loot', desc: 'More wood & stone from trees/rocks' },
      { id: 'gem_seeker', rarity: 'epic', icon: 'gem', name: 'Lucky Chests', tag: '+1 Gem · Better Loot', desc: 'Better rewards from treasure chests' },
      { id: 'vamp_ember', rarity: 'epic', icon: 'heart', name: 'Kill Heal', tag: '+6 HP / 6 Kills', desc: 'Killing monsters heals your HP' },
      { id: 'auto_stoke', rarity: 'rare', icon: 'flame', name: 'Better Wood', tag: '+30% Longer Fire', desc: 'Each log burns much longer' }
    ],

    NIGHT_EVENTS: {
      clear: { id: 'clear', label: 'DARK NIGHT', color: '#e2d5c4', speedMult: 1, hpMult: 1, coinMult: 1, fogMult: 1, countMult: 1 },
      blood: { id: 'blood', label: 'BLOOD MOON', color: '#ff4d6d', speedMult: 1.2, hpMult: 1.12, coinMult: 1.65, fogMult: 0.94, countMult: 1.22 },
      fog: { id: 'fog', label: 'FOG STORM', color: '#cbd5e1', speedMult: 1.06, hpMult: 1.05, coinMult: 1.3, fogMult: 0.72, countMult: 1.0 },
      swarm: { id: 'swarm', label: 'SWARM RUSH', color: '#fb923c', speedMult: 1.12, hpMult: 0.95, coinMult: 1.35, fogMult: 0.92, countMult: 1.55 },
      boss: { id: 'boss', label: 'BOSS NIGHT', color: '#ff7b00', speedMult: 1.04, hpMult: 1.15, coinMult: 1.85, fogMult: 0.96, countMult: 0.85 }
    },

    ACHIEVEMENTS: [
      { id: 'first_dawn', name: 'First Morning', desc: 'Survive Night 1', rewardCoins: 35, rewardGems: 0 },
      { id: 'night_3', name: 'Keep It Burning', desc: 'Reach Night 3', rewardCoins: 70, rewardGems: 1 },
      { id: 'night_5', name: 'Boss Slayer', desc: 'Beat the Night 5 Boss', rewardCoins: 140, rewardGems: 2 },
      { id: 'night_10', name: 'Forest Legend', desc: 'Reach Night 10', rewardCoins: 320, rewardGems: 5 },
      { id: 'builder_4', name: 'Master Builder', desc: 'Build 4 things in one run', rewardCoins: 60, rewardGems: 1 },
      { id: 'chest_3', name: 'Chest Hunter', desc: 'Open 3 chests in one run', rewardCoins: 75, rewardGems: 1 },
      { id: 'slayer_50', name: 'Monster Hunter', desc: 'Beat 50 monsters total', rewardCoins: 90, rewardGems: 1 },
      { id: 'rich_500', name: 'Coin Collector', desc: 'Collect 500 coins total', rewardCoins: 100, rewardGems: 2 }
    ],

    PAD_SLOTS: [
      { id: 0, angle: -Math.PI * 0.75, dist: 168, hint: 'turret' },
      { id: 1, angle: -Math.PI * 0.25, dist: 168, hint: 'wall' },
      { id: 2, angle: Math.PI * 0.25, dist: 168, hint: 'brazier' },
      { id: 3, angle: Math.PI * 0.75, dist: 168, hint: 'mortar' },
      { id: 4, angle: -Math.PI * 0.5, dist: 248, hint: 'wall' },
      { id: 5, angle: 0, dist: 248, hint: 'garden' },
      { id: 6, angle: Math.PI * 0.5, dist: 248, hint: 'shrine' },
      { id: 7, angle: Math.PI, dist: 248, hint: 'trap' }
    ]
  };

  window.LC.CONFIG = CONFIG;
})();
