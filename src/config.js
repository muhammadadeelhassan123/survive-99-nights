(function () {
  window.LC = window.LC || {};

  const CONFIG = {
    VERSION: '3.0.0',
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
        role: 'Ranged Archer',
        weapon: 'Recurve Bow',
        costCoins: 1450,
        costGems: 14,
        color: '#2b6e4c',
        cloak: '#1a3c2f',
        hat: '#10261e',
        accent: '#8ee4af',
        perkText: 'Auto-fires arrows at distant monsters',
        stats: { maxHp: 105, speed: 256, chopDmg: 26, attackDmg: 28, lantern: 162, magnet: 132, fireEff: 1.08, rangedArrows: true }
      }
    ],

    META_UPGRADES: [
      { id: 'hearth', name: 'Deep Hearth', icon: 'flame', desc: 'Fire burns slower & shines brighter', max: 5, baseCost: 75, scale: 1.85, perLvl: '+8% light · -7% burn' },
      { id: 'axe', name: 'Tempered Blade', icon: 'axe', desc: 'Stronger gathering & melee power', max: 5, baseCost: 85, scale: 1.9, perLvl: '+13% damage' },
      { id: 'boots', name: 'Trail Boots', icon: 'boot', desc: 'Faster move speed & shorter dash', max: 5, baseCost: 80, scale: 1.85, perLvl: '+6% speed · -7% CD' },
      { id: 'vitality', name: 'Iron Resolve', icon: 'heart', desc: 'More max HP & stronger berry heals', max: 5, baseCost: 90, scale: 1.9, perLvl: '+16 HP · +5 heal' },
      { id: 'magnet', name: 'Gold Charm', icon: 'magnet', desc: 'Wider coin pull & bonus gold', max: 5, baseCost: 110, scale: 1.95, perLvl: '+24 pull · +8% gold' },
      { id: 'sentinel', name: 'Starting Watch', icon: 'turret', desc: 'Start with free Iron Brazier / Watchtower', max: 2, baseCost: 260, scale: 2.7, perLvl: 'Free defense at Day 1' }
    ],

    WEAPONS: [
      { id: 'axe', key: '1', name: 'Axe', short: 'Melee · Chop', cooldown: 0.33, range: 92, dmgMult: 1.0, icon: 'axe', color: '#ffd166' },
      { id: 'flintlock', key: '2', name: 'Pistol', short: 'Fast Ranged', cooldown: 0.36, range: 360, dmgMult: 0.92, icon: 'pistol', color: '#67e8f9' },
      { id: 'scatter', key: '3', name: 'Scatter', short: '3-Shot Blast', cooldown: 0.72, range: 265, dmgMult: 0.68, icon: 'scatter', color: '#fb923c' }
    ],

    BUILD_TYPES: [
      {
        id: 'wall',
        name: 'Palisade Wall',
        short: 'Block & thorns',
        role: 'HP 320 · Thorns',
        sprite: 'wall',
        wood: 5, stone: 2, coins: 0,
        color: '#b07d4a', maxLevel: 3, baseHp: 320,
        desc: 'Reinforced log barricade stopping Siege & melee foes'
      },
      {
        id: 'turret',
        name: 'Watchtower',
        short: 'Auto bolts',
        role: 'HP 160 · Bolts',
        sprite: 'turret',
        wood: 6, stone: 4, coins: 12,
        color: '#f4a261', maxLevel: 3, baseHp: 160,
        desc: 'Timber tower firing bolts; flaming arrows at LV 3'
      },
      {
        id: 'mortar',
        name: 'Bomb Mortar',
        short: 'AoE blast!',
        role: 'HP 150 · Splash',
        sprite: 'mortar',
        wood: 7, stone: 6, coins: 22,
        color: '#ff5d3d', maxLevel: 3, baseHp: 150,
        desc: 'Hurls fiery bombs that explode & knock back packs'
      },
      {
        id: 'brazier',
        name: 'Iron Brazier',
        short: 'Light + burn',
        role: 'HP 150 · Light',
        sprite: 'brazier',
        wood: 5, stone: 3, coins: 8,
        color: '#ffbf3f', maxLevel: 3, baseHp: 150,
        desc: 'Expands warm safe light & sears nearby shadows'
      },
      {
        id: 'trap',
        name: 'Spike Pit',
        short: 'Slow + bleed',
        role: 'HP 180 · Slow',
        sprite: 'trap',
        wood: 4, stone: 2, coins: 6,
        color: '#c9d6df', maxLevel: 3, baseHp: 180,
        desc: 'Slows and impales rushing beasts crossing it'
      },
      {
        id: 'garden',
        name: 'Berry Garden',
        short: 'Heals / dawn',
        role: 'HP 130 · Heal',
        sprite: 'garden',
        wood: 4, stone: 2, coins: 10,
        color: '#ff4d6d', maxLevel: 3, baseHp: 130,
        desc: 'Picket-fenced patch growing berries every dawn'
      },
      {
        id: 'shrine',
        name: 'Gold Altar',
        short: 'Coins / dawn',
        role: 'HP 140 · Gold',
        sprite: 'shrine',
        wood: 5, stone: 4, coins: 18,
        color: '#ffd166', maxLevel: 3, baseHp: 140,
        desc: 'Ancient rune altar generating bonus coins every dawn'
      }
    ],

    ONBOARDING_QUESTS: [
      { id: 'chop', icon: 'axe', title: 'Chop 2 Trees', target: 2, rewardCoins: 15, hint: 'Walk next to the marked pine tree to auto-chop' },
      { id: 'stoke', icon: 'flame', title: 'Stoke Campfire', target: 1, rewardCoins: 12, hint: 'Step by the hearth or press [F] / STOKE' },
      { id: 'build', icon: 'hammer', title: 'Build a Defense', target: 1, rewardCoins: 22, hint: 'Tap a camp plot or press [B] / BUILD' },
      { id: 'survive', icon: 'shield', title: 'Survive Night 1', target: 1, rewardCoins: 30, hint: 'Protect your campfire light until dawn!' }
    ],

    DAWN_PERKS: [
      { id: 'solar_fuel', rarity: 'rare', icon: 'flame', name: 'Solar Resin', tag: '+45% Fire · -18% Burn', desc: 'Refills the campfire & slows fuel drain' },
      { id: 'twin_blades', rarity: 'epic', icon: 'axe', name: 'Twin Edges', tag: '+28% Damage', desc: 'Boosts all hero combat & chop power' },
      { id: 'wind_step', rarity: 'common', icon: 'boot', name: 'Windstep', tag: '+14% Spd · -18% CD', desc: 'Swift footwork & faster dash recovery' },
      { id: 'golden_aura', rarity: 'rare', icon: 'coin', name: 'Midas Spark', tag: '+25% Gold · +15G', desc: 'Earn extra coins from all foes & drops' },
      { id: 'ember_nova', rarity: 'epic', icon: 'spark', name: 'Ember Nova', tag: 'Explosive Dash', desc: 'Dashing blasts nearby monsters with fire' },
      { id: 'iron_bark', rarity: 'common', icon: 'shield', name: 'Ironbark', tag: '+35 HP · +60% Repair', desc: 'Heals hero & fortifies all camp walls' },
      { id: 'sharp_bolts', rarity: 'rare', icon: 'turret', name: 'Siege Powder', tag: '+28% Fire Rate', desc: 'Watchtowers & Mortars hit harder & faster' },
      { id: 'lantern_flare', rarity: 'rare', icon: 'sun', name: 'Bright Lantern', tag: '+35% Light Radius', desc: 'Pushes deep forest darkness far back' },
      { id: 'harvest_luck', rarity: 'common', icon: 'wood', name: 'Double Harvest', tag: '+35% Bonus Loot', desc: 'Extra wood & stone from trees and rocks' },
      { id: 'gem_seeker', rarity: 'epic', icon: 'gem', name: 'Relic Sense', tag: '+1 Gem · Loot+', desc: 'Increases rare loot from mystery chests' },
      { id: 'vamp_ember', rarity: 'epic', icon: 'heart', name: 'Soul Warmth', tag: '+6 HP / 6 Kills', desc: 'Defeating monsters restores your health' },
      { id: 'auto_stoke', rarity: 'rare', icon: 'flame', name: 'Fire Whisper', tag: '+30% Wood Fuel', desc: 'Every log fuels your campfire much longer' }
    ],

    NIGHT_EVENTS: {
      clear: { id: 'clear', label: 'DARK NIGHT', color: '#e2d5c4', speedMult: 1, hpMult: 1, coinMult: 1, fogMult: 1, countMult: 1 },
      blood: { id: 'blood', label: 'BLOOD MOON', color: '#ff4d6d', speedMult: 1.2, hpMult: 1.12, coinMult: 1.65, fogMult: 0.94, countMult: 1.22 },
      fog: { id: 'fog', label: 'FOG STORM', color: '#cbd5e1', speedMult: 1.06, hpMult: 1.05, coinMult: 1.3, fogMult: 0.72, countMult: 1.0 },
      swarm: { id: 'swarm', label: 'SWARM RUSH', color: '#fb923c', speedMult: 1.12, hpMult: 0.95, coinMult: 1.35, fogMult: 0.92, countMult: 1.55 },
      boss: { id: 'boss', label: 'WARDEN BOSS', color: '#ff7b00', speedMult: 1.04, hpMult: 1.15, coinMult: 1.85, fogMult: 0.96, countMult: 0.85 }
    },

    ACHIEVEMENTS: [
      { id: 'first_dawn', name: 'First Dawn', desc: 'Survive Night 1', rewardCoins: 35, rewardGems: 0 },
      { id: 'night_3', name: 'Keep It Burning', desc: 'Reach Night 3', rewardCoins: 70, rewardGems: 1 },
      { id: 'night_5', name: 'Warden Slayer', desc: 'Defeat the Night 5 Boss', rewardCoins: 140, rewardGems: 2 },
      { id: 'night_10', name: 'Forest Legend', desc: 'Reach Night 10', rewardCoins: 320, rewardGems: 5 },
      { id: 'builder_4', name: 'Master Camp', desc: 'Build 4 structures in one run', rewardCoins: 60, rewardGems: 1 },
      { id: 'chest_3', name: 'Dark Raider', desc: 'Open 3 mystery chests in one run', rewardCoins: 75, rewardGems: 1 },
      { id: 'slayer_50', name: 'Shadow Bane', desc: 'Defeat 50 monsters total', rewardCoins: 90, rewardGems: 1 },
      { id: 'rich_500', name: 'Gold Hoarder', desc: 'Collect 500 coins lifetime', rewardCoins: 100, rewardGems: 2 }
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
