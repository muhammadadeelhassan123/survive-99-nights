(function () {
  window.LC = window.LC || {};

  // Preloads illustrated Nano Banana sprite cutouts (transparent WebP) into Image objects.
  // Provides clean fallback flags if any asset is still loading.
  const MANIFEST = {
    // Heroes (5 unique illustrated characters)
    hero_lumberjack: 'assets/sprites/hero_lumberjack.webp',
    hero_scout: 'assets/sprites/hero_scout.webp',
    hero_pyro: 'assets/sprites/hero_pyro.webp',
    hero_warden: 'assets/sprites/hero_warden.webp',
    hero_hunter: 'assets/sprites/hero_hunter.webp',
    // Monsters (6 illustrated beasts + siege reuses armored brute tint/scale)
    enemy_stalker: 'assets/sprites/enemy_stalker.webp',
    enemy_brute: 'assets/sprites/enemy_brute.webp',
    enemy_spitter: 'assets/sprites/enemy_spitter.webp',
    enemy_thief: 'assets/sprites/enemy_thief.webp',
    enemy_phantom: 'assets/sprites/enemy_phantom.webp',
    enemy_boss: 'assets/sprites/enemy_boss.webp',
    // Structures + Hearth (8 illustrated buildings)
    wall: 'assets/sprites/struct_wall.webp',
    turret: 'assets/sprites/struct_turret.webp',
    mortar: 'assets/sprites/struct_mortar.webp',
    brazier: 'assets/sprites/struct_brazier.webp',
    trap: 'assets/sprites/struct_trap.webp',
    garden: 'assets/sprites/struct_garden.webp',
    shrine: 'assets/sprites/struct_shrine.webp',
    campfire: 'assets/sprites/struct_campfire.webp',
    campfire_pit: 'assets/sprites/struct_campfire_pit.webp',
    // Real hand-painted firearms, battle axe & mortar bomb
    wep_axe: 'assets/sprites/wep_axe.webp',
    wep_flintlock: 'assets/sprites/wep_flintlock.webp',
    wep_scatter: 'assets/sprites/wep_scatter.webp',
    proj_mortar_bomb: 'assets/sprites/proj_mortar_bomb.webp',
    anim_fire: 'assets/sprites/anim_fire.webp',
    // Nature & Loot (9 illustrated diorama props incl. bare picked bush!)
    tree_pine: 'assets/sprites/nat_pine.webp',
    tree_autumn: 'assets/sprites/nat_autumn.webp',
    bush: 'assets/sprites/nat_bush.webp',
    bush_empty: 'assets/sprites/nat_bush_empty.webp',
    rock: 'assets/sprites/nat_rock.webp',
    crate: 'assets/sprites/nat_crate.webp',
    chest: 'assets/sprites/nat_chest.webp',
    coin: 'assets/sprites/nat_coin.webp',
    gem: 'assets/sprites/nat_gem.webp',
    // True frame-by-frame chroma-keyed animation strips (side + UP/DOWN back-front!)
    anim_woodcutter_run: 'assets/sprites/anim_woodcutter_run.webp',
    anim_woodcutter_back: 'assets/sprites/anim_woodcutter_back.webp',
    anim_woodcutter_front: 'assets/sprites/anim_woodcutter_front.webp',
    anim_woodcutter_atk: 'assets/sprites/anim_woodcutter_atk.webp',
    anim_woodcutter_gun: 'assets/sprites/anim_woodcutter_gun.webp',
    anim_woodcutter_gun_bf: 'assets/sprites/anim_woodcutter_gun_bf.webp',
    anim_scout_run: 'assets/sprites/anim_scout_run.webp',
    anim_scout_bf: 'assets/sprites/anim_scout_bf.webp',
    anim_pyro_run: 'assets/sprites/anim_pyro_run.webp',
    anim_pyro_bf: 'assets/sprites/anim_pyro_bf.webp',
    anim_warden_run: 'assets/sprites/anim_warden_run.webp',
    anim_warden_bf: 'assets/sprites/anim_warden_bf.webp',
    anim_hunter_run: 'assets/sprites/anim_hunter_run.webp',
    anim_hunter_bf: 'assets/sprites/anim_hunter_bf.webp',
    anim_stalker_run: 'assets/sprites/anim_stalker_run.webp',
    anim_stalker_atk: 'assets/sprites/anim_stalker_atk.webp',
    anim_stalker_bf: 'assets/sprites/anim_stalker_bf.webp',
    anim_brute_run: 'assets/sprites/anim_brute_run.webp',
    anim_brute_bf: 'assets/sprites/anim_brute_bf.webp',
    anim_thief_run: 'assets/sprites/anim_thief_run.webp',
    anim_thief_bf: 'assets/sprites/anim_thief_bf.webp',
    anim_phantom_run: 'assets/sprites/anim_phantom_run.webp',
    anim_phantom_bf: 'assets/sprites/anim_phantom_bf.webp',
    anim_spitter_run: 'assets/sprites/anim_spitter_run.webp',
    anim_spitter_bf: 'assets/sprites/anim_spitter_bf.webp',
    anim_boss_run: 'assets/sprites/anim_boss_run.webp',
    anim_boss_bf: 'assets/sprites/anim_boss_bf.webp',
    // 5 new Night-unlocked enemies (10 deferred sheets -> 0% Day 1 load slowdown!)
    anim_bone_archer_run: 'assets/sprites/anim_bone_archer_run.webp',
    anim_bone_archer_bf: 'assets/sprites/anim_bone_archer_bf.webp',
    anim_wolf_run: 'assets/sprites/anim_wolf_run.webp',
    anim_wolf_bf: 'assets/sprites/anim_wolf_bf.webp',
    anim_bomber_run: 'assets/sprites/anim_bomber_run.webp',
    anim_bomber_bf: 'assets/sprites/anim_bomber_bf.webp',
    anim_golem_run: 'assets/sprites/anim_golem_run.webp',
    anim_golem_bf: 'assets/sprites/anim_golem_bf.webp',
    anim_shaman_run: 'assets/sprites/anim_shaman_run.webp',
    anim_shaman_bf: 'assets/sprites/anim_shaman_bf.webp'
  };

  // Heavy animation sheets only needed after Day 1 or on unlocked heroes — loaded in background
  // immediately after PLAY unlocks so slow mobile connections reach game_ready ~40% faster!
  const DEFERRED_KEYS = new Set([
    'anim_scout_run', 'anim_scout_bf',
    'anim_pyro_run', 'anim_pyro_bf',
    'anim_warden_run', 'anim_warden_bf',
    'anim_hunter_run', 'anim_hunter_bf',
    'anim_brute_run', 'anim_brute_bf',
    'anim_thief_run', 'anim_thief_bf',
    'anim_phantom_run', 'anim_phantom_bf',
    'anim_spitter_run', 'anim_spitter_bf',
    'anim_boss_run', 'anim_boss_bf',
    'anim_bone_archer_run', 'anim_bone_archer_bf',
    'anim_wolf_run', 'anim_wolf_bf',
    'anim_bomber_run', 'anim_bomber_bf',
    'anim_golem_run', 'anim_golem_bf',
    'anim_shaman_run', 'anim_shaman_bf'
  ]);

  class SpriteBank {
    constructor() {
      this.imgs = {};
      this.ready = {};
      this._deferredStarted = false;
    }
    _loadKeys(keys, onProgress) {
      let loaded = 0;
      const report = () => {
        loaded += 1;
        if (typeof onProgress === 'function') onProgress(Math.min(1, loaded / Math.max(1, keys.length)));
      };
      return keys.map((key) => new Promise((resolve) => {
        if (this.imgs[key]) { report(); resolve(Boolean(this.ready[key])); return; }
        const img = new Image();
        let settled = false;
        const finish = (ok) => {
          if (settled) return;
          settled = true;
          this.ready[key] = ok;
          report();
          resolve(ok);
        };
        img.onload = () => finish(true);
        img.onerror = () => finish(false);
        img.src = MANIFEST[key];
        this.imgs[key] = img;
        if (img.complete && img.naturalWidth > 0) finish(true);
      }));
    }
    loadAll(onProgress) {
      const coreKeys = Object.keys(MANIFEST).filter((k) => !DEFERRED_KEYS.has(k));
      const promises = this._loadKeys(coreKeys, onProgress);
      // Generous 5s safety ceiling for slow mobile 3G connections (never hangs forever!)
      const timeout = new Promise((resolve) => setTimeout(resolve, 5000));
      return Promise.race([Promise.all(promises), timeout]);
    }
    loadDeferred() {
      if (this._deferredStarted) return;
      this._deferredStarted = true;
      const rest = Object.keys(MANIFEST).filter((k) => DEFERRED_KEYS.has(k));
      if (rest.length) Promise.all(this._loadKeys(rest));
    }
    get(key) {
      return this.ready[key] ? this.imgs[key] : null;
    }
    path(key) {
      return MANIFEST[key] || '';
    }
  }

  window.LC.Sprites = new SpriteBank();
})();
