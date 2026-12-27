(function () {
  window.LC = window.LC || {};
  const { CONFIG, Save, Audio, SDK, Entities, Renderer } = window.LC;

  class LastCampfireGame {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ui = ui;
      this.renderer = new Renderer(canvas);
      this.save = Save.data;
      this.hero = CONFIG.HEROES[0];

      this.screenState = 'title';
      this.modalType = null;
      this.rafId = null;
      this.lastFrame = 0;
      this.time = 0;
      this.hitStop = 0;

      this.world = Entities.createWorld();
      this.enemies = [];
      this.projectiles = [];
      this.particles = [];
      this.drops = [];
      this.chests = [];
      this.floatingTexts = [];
      this.dashTrails = [];
      this.shockwaves = [];
      this.craters = [];
      this.scoreOrbs = [];
      this.ringFireballs = [];

      this.player = this.makeInitialPlayer();
      this.maxFireFuel = CONFIG.FIRE_MAX_FUEL;
      this.fireFuel = this.maxFireFuel;
      this.buildingHpScale = 1;
      this.heroHasteBonus = 1;
      this.turretSpeedScale = 1;
      this.seenEnemies = {};
      this.victory99Shown = false;
      this.lastCountdownSec = 0;
      this.night = 1;
      this.heroLevel = 1;
      this.phase = 'day';
      this.phaseTimer = CONFIG.BASE_DAY_TIME;
      this.phaseDuration = CONFIG.BASE_DAY_TIME;
      this.darkness = 0.04;
      this.currentEvent = CONFIG.NIGHT_EVENTS.clear;

      this.resources = { wood: 5, stone: 3, berries: 1, coins: 0, gems: 0 };
      this.runStats = this.makeInitialRunStats();
      this.runMods = this.makeInitialMods();

      this.questIdx = 0;
      this.questProg = 0;
      this.mapScale = 1;
      this.currentPlayableRadius = CONFIG.PLAYABLE_RADIUS;
      this.currentWorldRadius = CONFIG.WORLD_RADIUS;
      this.heroScale = 1;
      this.weaponScale = 1;
      this.powerTier = 0;
      this.bounty = null;
      this.bountyProg = 0;
      this.bountyDone = false;
      this.feverTimer = 0;
      this.turboTimer = 0;
      this.flareTimer = 34;
      this.flares = [];

      this.camX = 0; this.camY = 0;
      this.trauma = 0; this.shakeDirX = 0; this.shakeDirY = 0;
      this.hurtFlash = 0; this.dawnFlash = 0; this.lowFireGrace = 1.6;
      this.spawnTimer = 1.4; this.chestTimer = 26; this.heartbeatTimer = 1;
      this.nearestPad = null;
      this.lastHudSync = 0;
      this.pendingChestReward = null;
      this.pendingDawnPerks = [];
      this.lastFireFloatAt = 0;
      this.lastFullToastAt = 0;
      this.playerArrowCd = 0;
      this.currentWeapon = 'axe';
      this.coinOrbs = [];
      this.newBestNight = false;
      this.newBestScore = false;
      this._committedCoins = 0;
      this._committedGems = 0;
      this._preRunBestNight = 0;
      this._preRunBestScore = 0;
      this._saveDirty = false;
      this._lastLiveSaveAt = 0;
      this._runActive = false;

      this.keys = {};
      this.joyVec = { x: 0, y: 0, active: false };
      this.pointerAim = null;
      this.pointerDown = false;
      this.actionCooldown = 0;
      this.stokeCooldown = 0;

      this.bindEvents();
      this.handleResize();
      this.syncHero();
      this.startLoop();
    }

    makeInitialPlayer() {
      return {
        x: 0, y: 98, vx: 0, vy: 0, r: 16,
        hp: 120, maxHp: 120, speed: 230,
        aimAngle: -Math.PI / 2, facing: 1, moveDir: 'side', swingTimer: 0, shootFlash: 0, isGatherSwing: false,
        walkPhase: 0, stepAcc: 0, moveBlend: 0,
        dashTimer: 0, dashCd: 0, dashVx: 0, dashVy: 0, invuln: 0
      };
    }

    makeInitialRunStats() {
      return {
        kills: 0, chests: 0, built: 0, score: 0, displayScore: 0,
        combo: 0, comboTimer: 0, revived: false, doubled: false,
        bossDefeated: false, soulKills: 0, treesChopped: 0,
        earnedCoins: 0, earnedGems: 0, freeTowerUsed: false
      };
    }

    makeInitialMods() {
      return {
        fuelDrainMult: 1, dmgMult: 1, speedMult: 1, dashCdMult: 1,
        coinMult: 1, emberNova: false, turretRateMult: 1, turretDmgMult: 1,
        lightBonus: 0, lanternBonus: 0, harvestLuck: 0, relicLuck: 0,
        vampEmber: false, extraFuel: 0
      };
    }

    syncHero() {
      this.save = Save.data;
      this.hero = CONFIG.HEROES.find((h) => h.id === this.save.selectedHero) || CONFIG.HEROES[0];
    }

    addTrauma(amount, dirX = 0, dirY = 0) {
      if (this.save.reduceShake) return;
      this.trauma = Math.min(1, this.trauma + amount);
      if (dirX || dirY) { this.shakeDirX = dirX; this.shakeDirY = dirY; }
    }
    get shake() { return this.trauma * this.trauma; }
    set shake(val) {
      if (this.save.reduceShake) { this.trauma = 0; return; }
      this.trauma = Math.min(1, Math.max(this.trauma, Math.sqrt(Math.max(0, val))));
    }

    bindEvents() {
      window.addEventListener('resize', () => this.handleResize());
      if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.handleResize());
      window.addEventListener('blur', () => {
        this.keys = {};
        this.pointerDown = false;
        this.joyVec = { x: 0, y: 0, active: false };
      });
      window.addEventListener('pagehide', () => {
        if (this._runActive) this.syncLiveProgress(true);
        else Save.save();
      });
      window.addEventListener('gesturestart', (e) => e.preventDefault());
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      window.addEventListener('keydown', (e) => {
        Audio.unlock();
        const k = e.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
        if (k === 'escape') {
          if (this.ui.activePad) { this.ui.closeBuildDrawer(); return; }
          if (this.modalType === 'confirmQuit' || this.modalType === 'help') { this.ui.closeModal(); return; }
          if (this.modalType === 'confirmReset') { this.ui.openShop('upgrades'); return; }
          if (this.screenState === 'playing') this.pauseGame();
          else if (this.modalType === 'pause') this.resumeGame();
          else if (this.modalType === 'shop' || this.modalType === 'achievements') this.ui.closeSubModal();
          return;
        }
        this.keys[k] = true;
        if (this.screenState === 'playing') {
          if (k === ' ' || k === 'shift') this.triggerDash();
          if (k === 'f' || k === 'e') this.triggerInteract();
          if (k === 'b') this.ui.openSmartBuildDrawer();
          if (k === 'q' || k === 'h') this.eatBerry();
          if (k === '1') this.selectWeapon('axe');
          if (k === '2') this.selectWeapon('flintlock');
          if (k === '3') this.selectWeapon('scatter');
        }
      }, { passive: false });

      window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });

      this.canvas.addEventListener('pointerdown', (e) => {
        Audio.unlock();
        if (e.pointerType === 'touch') document.body.classList.add('has-touch');
        if (this.screenState !== 'playing') return;
        this.pointerDown = true;
        this.updatePointerWorld(e);
        this.checkPadTap(e);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (this.screenState === 'playing') this.updatePointerWorld(e);
      });
      window.addEventListener('pointerup', () => { this.pointerDown = false; });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.screenState === 'playing') {
          this.syncLiveProgress(true);
          this.pauseGame();
        }
      });

      SDK.onAudioChange((enabled) => Audio.setPlatformEnabled(enabled));
      SDK.onPause(() => {
        this.keys = {};
        this.joyVec = { x: 0, y: 0, active: false };
        if (this.screenState === 'playing') this.pauseGame();
        Audio.setPaused(true);
      });
      SDK.onResume(() => {
        this.lastFrame = performance.now();
        if (!document.hidden) Audio.setPaused(false);
      });
    }

    handleResize() {
      const vv = window.visualViewport;
      const w = Math.round(vv ? vv.width : window.innerWidth);
      const h = Math.round(vv ? vv.height : window.innerHeight);
      if (!w || !h || w < 10 || h < 10) return;
      this.renderer.resize(w, h);
      if (this.screenState !== 'title') this.renderer.render(this);
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: this.camX + (clientX - rect.left - this.renderer.width / 2) / this.renderer.zoom,
        y: this.camY + (clientY - rect.top - this.renderer.height / 2) / this.renderer.zoom
      };
    }

    updatePointerWorld(e) {
      this.pointerAim = this.screenToWorld(e.clientX, e.clientY);
    }

    checkPadTap(e) {
      const wpt = this.screenToWorld(e.clientX, e.clientY);
      for (const pad of this.world.pads) {
        if (Math.hypot(wpt.x - pad.x, wpt.y - pad.y) < 42) {
          this.ui.openBuildDrawer(pad);
          return;
        }
      }
      if (this.ui.activePad) {
        this.ui.closeBuildDrawer();
      }
      if (Math.hypot(wpt.x, wpt.y) < 56 && Math.hypot(this.player.x, this.player.y) < 140) {
        this.stokeFire();
        return;
      }
      // Allow clicking directly on a berry bush to harvest (even near enemies!)
      for (const b of this.world.bushes) {
        if (b.berries > 0 && Math.hypot(wpt.x - b.x, wpt.y - b.y) < 42 && Math.hypot(this.player.x - b.x, this.player.y - b.y) < 120) {
          this.performSwing(b.x, b.y, 'bush', b);
          return;
        }
      }
      // Crisp manual desktop click-to-attack/shoot toward cursor!
      if (e.pointerType !== 'touch' && this.actionCooldown <= 0) {
        this.player.aimAngle = Math.atan2(wpt.y - this.player.y, wpt.x - this.player.x);
        this.player.facing = Math.cos(this.player.aimAngle) >= 0 ? 1 : -1;
        const ranged = this.currentWeapon !== 'axe';
        const nearE = this.findNearestEnemy(wpt.x, wpt.y, 110);
        if (ranged || nearE || Math.hypot(wpt.x - this.player.x, wpt.y - this.player.y) < 160) {
          this.performSwing(wpt.x, wpt.y, 'combat');
        }
      }
    }

    startNewRun() {
      Audio.unlock();
      Audio.click();
      Audio.setNightMode(false);
      this.keys = {};
      this.pointerDown = false;
      this.joyVec = { x: 0, y: 0, active: false };
      this.syncHero();
      this._committedCoins = 0;
      this._committedGems = 0;
      this._preRunBestNight = this.save.bestNight;
      this._preRunBestScore = this.save.bestScore;
      this._saveDirty = false;
      this._lastLiveSaveAt = 0;
      this._runActive = true;
      this.world = Entities.createWorld();
      this.enemies = []; this.projectiles = []; this.particles = [];
      this.drops = []; this.chests = []; this.floatingTexts = [];
      this.dashTrails = []; this.shockwaves = []; this.craters = [];
      this.scoreOrbs = []; this.coinOrbs = []; this.ringFireballs = [];
      this.currentWeapon = 'axe';

      const vitLvl = this.save.upgrades.vitality || 0;
      const bootLvl = this.save.upgrades.boots || 0;
      const axeLvl = this.save.upgrades.axe || 0;
      const hearthLvl = this.save.upgrades.hearth || 0;
      const magLvl = this.save.upgrades.magnet || 0;

      this.player = this.makeInitialPlayer();
      this.player.maxHp = Math.round(this.hero.stats.maxHp + vitLvl * 16);
      this.player.hp = this.player.maxHp;
      this.player.speed = Math.round(this.hero.stats.speed * (1 + bootLvl * 0.055));

      this.runMods = this.makeInitialMods();
      this.runMods.fuelDrainMult = Math.max(0.55, (1 - hearthLvl * 0.075) / this.hero.stats.fireEff);
      this.runMods.dmgMult = 1 + axeLvl * 0.13;
      this.runMods.dashCdMult = Math.max(0.58, 1 - bootLvl * 0.07);
      this.runMods.coinMult = 1 + magLvl * 0.08;
      this.runMods.lanternBonus = magLvl * 6;

      this.maxFireFuel = CONFIG.FIRE_MAX_FUEL;
      this.fireFuel = this.maxFireFuel;
      this.buildingHpScale = 1;
      this.heroHasteBonus = 1;
      this.turretSpeedScale = 1;
      this.seenEnemies = {};
      this.victory99Shown = false;
      this.lastCountdownSec = 0;
      this.night = 1;
      this.heroLevel = 1;
      this.phase = 'day';
      this.phaseDuration = CONFIG.BASE_DAY_TIME;
      this.phaseTimer = CONFIG.BASE_DAY_TIME;
      this.darkness = 0.04;
      this.currentEvent = CONFIG.NIGHT_EVENTS.clear;
      this.newBestNight = false;
      this.newBestScore = false;

      this.resources = { wood: 5, stone: 3, berries: 1, coins: 0, gems: 0 };
      this.runStats = this.makeInitialRunStats();
      this.runElapsedSec = 0;
      SDK.resetPerfWindow();

      this.questIdx = 0;
      this.questProg = 0;
      this.mapScale = 1;
      this.currentPlayableRadius = CONFIG.PLAYABLE_RADIUS;
      this.currentWorldRadius = CONFIG.WORLD_RADIUS;
      this.heroScale = 1;
      this.weaponScale = 1;
      this.powerTier = 0;
      this.bounty = null;
      this.bountyProg = 0;
      this.bountyDone = false;
      this.feverTimer = 0;
      this.turboTimer = 0;
      this.flareTimer = 34;
      this.flares = [];
      for (const rt of this.world.rimTrees) {
        if (rt.baseX !== undefined) { rt.x = rt.baseX; rt.y = rt.baseY; }
      }

      const sentLvl = this.save.upgrades.sentinel || 0;
      if (sentLvl >= 1) this.placeStructure(this.world.pads[2], 'brazier', true);
      if (sentLvl >= 2) this.placeStructure(this.world.pads[0], 'turret', true);

      this.spawnChest(365, 390, false);

      this.camX = 0; this.camY = 30;
      this.trauma = 0; this.hurtFlash = 0; this.dawnFlash = 0.35; this.lowFireGrace = 1.6;
      this.spawnTimer = 1.3; this.chestTimer = 28; this.heartbeatTimer = 1;
      this.nearestPad = null;
      this.screenState = 'playing';
      this.modalType = null;

      this.ui.showScreen('playing');
      this.ui.closeModal();
      this.ui.closeBuildDrawer();
      this.ui.syncWeaponBar?.(this.currentWeapon);
      this.ui.syncHud(this);
      this.lastFrame = performance.now();
      this.showBanner('DAY 1 — GATHER & BUILD', '#ffd166', 2.6);
      SDK.gameReady();
      SDK.gameplayStart();
      SDK.track('progression_started', { step_id: 'day1_chop', step_index: 1, hero_id: this.hero.id });
    }

    selectWeapon(id) {
      const w = CONFIG.WEAPONS.find((x) => x.id === id);
      if (!w || this.currentWeapon === id) return;
      this.currentWeapon = id;
      Audio.weaponSwitch();
      this.ui.syncWeaponBar?.(id);
      this.addFloatText(this.player.x, this.player.y - 46, w.name.toUpperCase(), w.color, 13);
    }

    spawnCoinOrb(wx, wy, count = 1) {
      const coinEl = document.getElementById('hud-coins');
      let tx = this.renderer.width - 108, ty = 64;
      if (coinEl) {
        const r = coinEl.getBoundingClientRect();
        if (r.width > 0) { tx = r.left + r.width / 2; ty = r.top + r.height / 2; }
      }
      const n = Math.min(6, Math.max(1, count));
      for (let i = 0; i < n; i++) {
        if (this.coinOrbs.length > 26) break;
        const sx = this.renderer.width / 2 + (wx - this.camX) * this.renderer.zoom + (Math.random() - 0.5) * 18;
        const sy = this.renderer.height / 2 + (wy - this.camY) * this.renderer.zoom + (Math.random() - 0.5) * 14;
        const cx = (sx + tx) * 0.5 + (Math.random() - 0.5) * 140;
        const cy = Math.min(sy, ty) - 60 - Math.random() * 55;
        this.coinOrbs.push({ sx, sy, cx, cy, tx, ty, t: -i * 0.055, dur: 0.58 + Math.random() * 0.14 });
      }
    }

    gainScore(points, wx, wy, label = null) {
      const p = Math.round(points);
      this.runStats.score += p;
      // Spawn glowing flying score orb traveling from world event to top Score counter!
      if (wx !== undefined && wy !== undefined && this.scoreOrbs.length < 18) {
        const sx = this.renderer.width / 2 + (wx - this.camX) * this.renderer.zoom;
        const sy = this.renderer.height / 2 + (wy - this.camY) * this.renderer.zoom;
        this.scoreOrbs.push({
          x: sx, y: sy,
          tx: this.renderer.width * 0.5, ty: 38,
          text: label || `+${p}`,
          life: 0.72, maxLife: 0.72
        });
      }
    }

    advanceQuest(kind, amt = 1) {
      if (this.questIdx >= CONFIG.ONBOARDING_QUESTS.length) return;
      const cur = CONFIG.ONBOARDING_QUESTS[this.questIdx];
      if (cur.id !== kind) return;
      this.questProg += amt;
      if (this.questProg >= cur.target) {
        this.questProg = 0;
        this.questIdx += 1;
        this.resources.coins += cur.rewardCoins;
        this.runStats.earnedCoins += cur.rewardCoins;
        this.spawnCoinOrb(this.player.x, this.player.y - 20, 4);
        this.save.totalCoins += cur.rewardCoins;
        this.gainScore(80, this.player.x, this.player.y - 30, '+80 SCORE');
        this.syncLiveProgress(true);
        Audio.questDone();
        this.ui.showToast(`Quest Complete: ${cur.title} (+${cur.rewardCoins}G)`);
        this.addFloatText(this.player.x, this.player.y - 36, `+${cur.rewardCoins}G`, '#ffd166', 17);
        const stepMap = { chop: 'day1_chop', stoke: 'day1_stoke', build: 'day1_build', survive: 'night_1' };
        if (cur.id !== 'survive') {
          SDK.track('progression_completed', { step_id: stepMap[cur.id] || cur.id, step_index: this.questIdx, duration_sec: Math.round(this.runElapsedSec || 0) });
        }
        const nextQ = CONFIG.ONBOARDING_QUESTS[this.questIdx];
        if (nextQ && nextQ.id !== 'survive') {
          SDK.track('progression_started', { step_id: stepMap[nextQ.id] || nextQ.id, step_index: this.questIdx + 1 });
        } else if (this.questIdx === CONFIG.ONBOARDING_QUESTS.length) {
          SDK.track('tutorial_completed', { duration_sec: Math.round(this.runElapsedSec || 0) });
        }
      }
    }

    showBanner(text, color = '#ffd166', dur = 2.4) {
      this.ui.showBanner(text, color, dur);
    }

    getDefenseScale() {
      let power = 0;
      for (const pad of this.world.pads) {
        const b = pad.building;
        if (!b) continue;
        if (b.type === 'turret') power += 0.9 + (b.level - 1) * 0.16;
        else if (b.type === 'mortar') power += 1.1 + (b.level - 1) * 0.20;
      }
      const extra = Math.max(0, power - 1);
      // Scales enemy toughness smoothly when player stacks many towers/cannons so hero combat stays engaging!
      return {
        power,
        hpMult: 1 + Math.min(1.85, extra * 0.22),
        speedMult: 1 + Math.min(0.28, extra * 0.04)
      };
    }

    isWarmthActive() {
      const maxF = this.maxFireFuel || CONFIG.FIRE_MAX_FUEL;
      return (this.fireFuel / maxF) >= 0.70;
    }

    applyNightProgression() {
      const prevScale = this.mapScale || 1;
      const n = Math.max(1, this.night);
      this.maxFireFuel = Math.min(220, CONFIG.FIRE_MAX_FUEL + (n - 1) * 8);
      this.buildingHpScale = Math.min(5.0, Number((1 + (n - 1) * 0.08).toFixed(3)));
      this.heroHasteBonus = Math.min(1.50, Number((1 + (n - 1) * 0.035).toFixed(3)));
      this.turretSpeedScale = Math.min(1.85, Number((1 + (n - 1) * 0.04).toFixed(3)));

      this.mapScale = Math.min(1.48, Number((1 + Math.max(0, n - 1) * 0.06).toFixed(3)));
      this.currentPlayableRadius = Math.round(CONFIG.PLAYABLE_RADIUS * this.mapScale);
      this.currentWorldRadius = Math.round(CONFIG.WORLD_RADIUS * this.mapScale);
      if (this.mapScale > prevScale + 0.001) {
        for (const rt of this.world.rimTrees) {
          if (rt.baseX !== undefined) {
            rt.x = rt.baseX * this.mapScale;
            rt.y = rt.baseY * this.mapScale;
          }
        }
        const innerR = Math.round(CONFIG.PLAYABLE_RADIUS * prevScale) - 10;
        const outerR = this.currentPlayableRadius - 36;
        if (outerR > innerR + 12) {
          const freeSpot = (x, y, pad) => {
            for (const t of this.world.trees) if (Math.hypot(x - t.x, y - t.y) < t.r + pad) return false;
            for (const r of this.world.rocks) if (Math.hypot(x - r.x, y - r.y) < r.r + pad) return false;
            for (const b of this.world.bushes) if (Math.hypot(x - b.x, y - b.y) < b.r + pad) return false;
            return true;
          };
          const spawnRing = (maxTotal, list, addCount, minPad, make) => {
            let added = 0, tries = 0;
            while (added < addCount && list.length < maxTotal && tries < addCount * 14) {
              tries++;
              const a = Math.random() * Math.PI * 2;
              const d = Entities.randRange(innerR, outerR);
              const x = Math.cos(a) * d, y = Math.sin(a) * d;
              if (minPad > 0 && !freeSpot(x, y, minPad)) continue;
              list.push(make(x, y));
              added++;
            }
          };
          spawnRing(95, this.world.trees, 11, 44, (x, y) => ({
            x, y, r: 21 + Math.random() * 4, scale: Entities.randRange(0.92, 1.24), spawnScale: 0.25,
            hp: 3, maxHp: 3, kind: Math.random() < 0.24 ? 'autumn' : (Math.random() < 0.5 ? 'pine' : 'darkpine'),
            swayOffset: Math.random() * Math.PI * 2, hitShake: 0, regrowTimer: 0, alive: true
          }));
          spawnRing(28, this.world.rocks, 3, 42, (x, y) => ({
            x, y, r: 21, hp: 3, maxHp: 3, goldVein: true, hitShake: 0, regrowTimer: 0, alive: true, spawnScale: 0.25
          }));
          spawnRing(18, this.world.bushes, 2, 34, (x, y) => ({
            x, y, r: 16, berries: 3, maxBerries: 3, regrowTimer: 0, hitShake: 0
          }));
          spawnRing(12, this.world.crates, 2, 36, (x, y) => ({
            x, y, r: 18, hp: 2, maxHp: 2, alive: true, hitShake: 0, regrowTimer: 0, spawnScale: 0.25
          }));
          spawnRing(120, this.world.decor, 14, 0, (x, y) => ({
            x, y, kind: Math.random() < 0.2 ? 'shroom' : (Math.random() < 0.5 ? 'fern' : 'flower'),
            scale: Entities.randRange(0.78, 1.28), rot: Math.random() * Math.PI * 2, phase: Math.random() * Math.PI * 2
          }));
          if (this.world.logs.length < 8) {
            const la = Math.random() * Math.PI * 2, ld = Entities.randRange(innerR + 20, outerR - 20);
            this.world.logs.push({ x: Math.cos(la) * ld, y: Math.sin(la) * ld, rot: Math.random() * 1.4 - 0.7, len: 50 });
          }
        }
      }
      this.heroScale = Math.min(1.18, Number((1 + Math.max(0, n - 1) * 0.022).toFixed(3)));
      this.weaponScale = Math.min(1.22, Number((1 + Math.max(0, n - 1) * 0.028).toFixed(3)));
      const newTier = n >= 9 ? 3 : n >= 6 ? 2 : n >= 3 ? 1 : 0;
      const evolved = newTier > (this.powerTier || 0);
      this.powerTier = newTier;
      if (n >= 2 && CONFIG.NIGHT_BOUNTIES && CONFIG.NIGHT_BOUNTIES.length) {
        this.bounty = CONFIG.NIGHT_BOUNTIES[(n - 2) % CONFIG.NIGHT_BOUNTIES.length];
        this.bountyProg = 0;
        this.bountyDone = false;
      }
      return evolved;
    }

    advanceBounty(kind, amt = 1) {
      if (!this.bounty || this.bountyDone || this.bounty.id !== kind) return;
      this.bountyProg += amt;
      if (this.bountyProg >= this.bounty.target) {
        this.bountyDone = true;
        this.bountyProg = this.bounty.target;
        const g = this.bounty.rewardCoins || 0;
        const gm = this.bounty.rewardGems || 0;
        if (g > 0) this.addCoins(g, this.player.x, this.player.y - 18);
        if (gm > 0) {
          this.resources.gems += gm;
          this.runStats.earnedGems += gm;
        }
        this.gainScore(110, this.player.x, this.player.y - 34, '+110 BOUNTY');
        this.syncLiveProgress(true);
        Audio.questDone();
        this.ui.showToast(`Bounty Done: ${this.bounty.title} (+${g}G${gm ? ` +${gm} Gem` : ''})`);
      }
    }

    spawnSupplyFlare() {
      const maxD = Math.max(360, this.currentPlayableRadius - 95);
      const a = Math.random() * Math.PI * 2;
      const d = Entities.randRange(295, Math.min(maxD, 620));
      this.flares.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, life: 24, maxLife: 24, pulse: 0 });
      this.showBanner('BONUS CRATE! (24s)', '#ffe066', 2.4);
    }

    updateBuffs(dt) {
      if (this.feverTimer > 0) this.feverTimer = Math.max(0, this.feverTimer - dt);
      if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    }

    updateFlares(dt) {
      if (this.night >= 2 && this.phase !== 'dawn') {
        this.flareTimer -= dt;
        if (this.flareTimer <= 0 && this.flares.length === 0) {
          this.flareTimer = 38;
          this.spawnSupplyFlare();
        }
      }
      for (let i = this.flares.length - 1; i >= 0; i--) {
        const fl = this.flares[i];
        fl.life -= dt;
        fl.pulse += dt * 5;
        if (Math.hypot(this.player.x - fl.x, this.player.y - fl.y) < 54) {
          this.flares.splice(i, 1);
          this.turboTimer = 10.0;
          this.addCoins(25 + this.night * 4, fl.x, fl.y - 16);
          this.resources.wood = Math.min(CONFIG.MAX_WOOD, this.resources.wood + 5);
          this.resources.stone = Math.min(CONFIG.MAX_STONE, this.resources.stone + 3);
          this.resources.gems += 1;
          this.runStats.earnedGems += 1;
          this.spawnShockwave(fl.x, fl.y, 130, '#ffe066');
          this.syncLiveProgress(true);
          Audio.chestOpen();
          this.showBanner('POWER BOOST! (10s) +1 GEM', '#ffe066', 2.6);
          continue;
        }
        if (fl.life <= 0) this.flares.splice(i, 1);
      }
    }

    syncLiveProgress(forceSave = false) {
      if (!this._runActive && !forceSave) return;
      let changed = false;
      const dCoins = this.resources.coins - this._committedCoins;
      if (dCoins !== 0) {
        this.save.coins = Math.max(0, this.save.coins + dCoins);
        this._committedCoins = this.resources.coins;
        changed = true;
      }
      const dGems = this.resources.gems - this._committedGems;
      if (dGems !== 0) {
        this.save.gems = Math.max(0, this.save.gems + dGems);
        this._committedGems = this.resources.gems;
        changed = true;
      }
      if (this.night > this.save.bestNight) {
        this.save.bestNight = this.night;
        changed = true;
      }
      if (this.runStats.score > this.save.bestScore) {
        this.save.bestScore = this.runStats.score;
        changed = true;
      }
      if (changed) this._saveDirty = true;
      const now = performance.now();
      if (this._saveDirty && (forceSave || now - this._lastLiveSaveAt >= 600)) {
        this._saveDirty = false;
        this._lastLiveSaveAt = now;
        Save.save();
      } else if (forceSave) {
        Save.save();
      }
    }

    pauseGame() {
      if (this.screenState !== 'playing') return;
      this.syncLiveProgress(true);
      this.screenState = 'paused';
      this.modalType = 'pause';
      this.keys = {};
      this.joyVec = { x: 0, y: 0, active: false };
      this.ui.closeBuildDrawer();
      this.ui.openPause();
      SDK.resetPerfWindow();
      SDK.gameplayStop();
    }

    resumeGame() {
      if (this.screenState !== 'paused' && this.modalType !== 'pause') return;
      this.screenState = 'playing';
      this.modalType = null;
      this.lastFrame = performance.now();
      this.ui.closeModal();
      SDK.gameplayStart();
    }

    returnToTitle() {
      const fromGameOver = this.screenState === 'gameover' && !this.runStats.revived;
      if (this._runActive) {
        SDK.flushPerfSample(true);
        const stepId = this.night <= 10 ? `night_${this.night}` : 'night_10_plus';
        SDK.track('progression_abandoned', { step_id: stepId, step_index: this.night, phase: this.phase, quest_idx: this.questIdx, duration_sec: Math.round(this.runElapsedSec || 0) });
        this.syncLiveProgress(true);
        this._runActive = false;
      } else {
        SDK.resetPerfWindow();
      }
      this.screenState = 'title';
      this.modalType = null;
      Audio.setNightMode(false);
      this.ui.closeBuildDrawer();
      this.ui.showScreen('title');
      this.ui.refreshTitleStats();
      SDK.gameplayStop();
      if (fromGameOver) SDK.requestInterstitialAd(this.save.runs);
    }

    startLoop() {
      this.lastFrame = performance.now();
      let prevPerfNow = 0;
      const tick = (now) => {
        const rawMs = prevPerfNow > 0 ? (now - prevPerfNow) : 0;
        const dt = Math.min(Math.max((now - this.lastFrame) / 1000, 0), 0.05);
        this.lastFrame = now;
        if (this.screenState === 'playing' && !document.hidden) {
          if (rawMs > 0) SDK.recordPerfFrame(rawMs);
          prevPerfNow = now;
          this.trauma = Math.max(0, this.trauma - dt * 2.1);
          // ALWAYS update VFX/shockwaves/orbs even during hitstop so impacts feel crisp, NEVER frozen!
          this.updateVfx(dt);
          if (this.hitStop > 0) this.hitStop -= dt;
          else this.update(dt);

          // Smooth score counter roll-up
          if (this.runStats.displayScore < this.runStats.score) {
            const diff = this.runStats.score - this.runStats.displayScore;
            this.runStats.displayScore += Math.max(1, Math.ceil(diff * Math.min(1, dt * 10)));
            if (this.runStats.displayScore > this.runStats.score) this.runStats.displayScore = this.runStats.score;
          }

          this.renderer.render(this);
          if (now - this.lastHudSync > 70) {
            this.ui.syncHud(this);
            this.syncLiveProgress(false);
            this.lastHudSync = now;
          }
        } else {
          prevPerfNow = 0;
          SDK.resetPerfWindow();
          this.time += dt * 0.65;
          if (this.screenState !== 'title') this.renderer.render(this);
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    update(dt) {
      this.time += dt;
      this.runElapsedSec = (this.runElapsedSec || 0) + dt;
      this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
      this.dawnFlash = Math.max(0, this.dawnFlash - dt * 1.4);
      if (this.actionCooldown > 0) this.actionCooldown -= dt;
      if (this.stokeCooldown > 0) this.stokeCooldown -= dt;
      if (this.playerArrowCd > 0) this.playerArrowCd -= dt;
      if (this.player.swingTimer > 0) this.player.swingTimer -= dt;
      if (this.player.dashCd > 0) this.player.dashCd -= dt;
      if (this.player.invuln > 0) this.player.invuln -= dt;
      if (this.runStats.comboTimer > 0) {
        this.runStats.comboTimer -= dt;
        if (this.runStats.comboTimer <= 0) this.runStats.combo = 0;
      }

      Audio.playCrackle(Math.max(0.2, this.fireFuel / (this.maxFireFuel || CONFIG.FIRE_MAX_FUEL)));

      this.updateCycle(dt);
      this.updateBuffs(dt);
      this.updatePlayer(dt);
      this.updateCampfire(dt);
      this.updateBuildings(dt);
      this.updateWorld(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updateDrops(dt);
      this.updateChests(dt);
      this.updateFlares(dt);

      const camClamp = Math.max(470, (this.currentPlayableRadius || CONFIG.PLAYABLE_RADIUS) - 290);
      const targetCamX = Math.max(-camClamp, Math.min(camClamp, this.player.x * 0.7));
      const targetCamY = Math.max(-camClamp, Math.min(camClamp, this.player.y * 0.7));
      this.camX += (targetCamX - this.camX) * Math.min(1, dt * 6);
      this.camY += (targetCamY - this.camY) * Math.min(1, dt * 6);

      if (Math.random() < (this.save.lowFx ? 0.25 : 0.7) * (0.35 + this.fireFuel / 100)) {
        this.spawnParticle((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 28, -45 - Math.random() * 60, 0.65 + Math.random() * 0.5, 2 + Math.random() * 2.5, Math.random() < 0.5 ? '#ffd166' : '#ff7b00');
      }

      let bestPad = null, bestD = 82;
      for (const pad of this.world.pads) {
        const d = Math.hypot(this.player.x - pad.x, this.player.y - pad.y);
        if (d < bestD) { bestD = d; bestPad = pad; }
      }
      this.nearestPad = bestPad;

      if (this.ui.activePad) {
        const distOpen = Math.hypot(this.player.x - this.ui.activePad.x, this.player.y - this.ui.activePad.y);
        if (distOpen > (this.ui.activePadMaxDist || 165)) this.ui.closeBuildDrawer();
      }
    }

    chooseNightEvent(nightNum) {
      if (nightNum % 5 === 0) return CONFIG.NIGHT_EVENTS.boss;
      if (nightNum === 1) return CONFIG.NIGHT_EVENTS.clear;
      const roll = Math.random();
      if (roll < 0.26) return CONFIG.NIGHT_EVENTS.blood;
      if (roll < 0.5) return CONFIG.NIGHT_EVENTS.fog;
      if (roll < 0.74) return CONFIG.NIGHT_EVENTS.swarm;
      return CONFIG.NIGHT_EVENTS.clear;
    }

    updateCycle(dt) {
      this.phaseTimer -= dt;
      if (this.phase === 'day') {
        const progress = 1 - Math.max(0, this.phaseTimer / this.phaseDuration);
        this.darkness = 0.04 + Math.max(0, progress - 0.6) * 0.58;
        if (this.phaseTimer <= 0) {
          this.phase = 'twilight';
          this.phaseDuration = CONFIG.TWILIGHT_TIME;
          this.phaseTimer = CONFIG.TWILIGHT_TIME;
          this.currentEvent = this.chooseNightEvent(this.night);
          Audio.twilightHorn();
          Audio.setNightMode(true);
          const msg = this.currentEvent.id === 'clear'
            ? `NIGHT ${this.night} APPROACHING...`
            : `${this.currentEvent.label} INCOMING!`;
          this.showBanner(msg, this.currentEvent.color, 2.8);
        }
      } else if (this.phase === 'twilight') {
        const progress = 1 - Math.max(0, this.phaseTimer / this.phaseDuration);
        this.darkness = 0.28 + progress * 0.56;
        if (this.phaseTimer <= 0) {
          this.phase = 'night';
          this.ui.closeBuildDrawer();
          const nDur = Math.min(CONFIG.MAX_NIGHT_TIME, CONFIG.BASE_NIGHT_TIME + (this.night - 1) * CONFIG.NIGHT_TIME_PER_LEVEL);
          this.phaseDuration = nDur;
          this.phaseTimer = nDur;
          this.spawnTimer = 0.45;
          if (this.currentEvent.id === 'blood') { Audio.bloodMoon(); this.addTrauma(0.5); }
          else if (this.currentEvent.id === 'boss') { Audio.bossRoar(); this.addTrauma(0.85); this.spawnBoss(); }
          else this.showBanner(`SURVIVE NIGHT ${this.night}!`, this.currentEvent.color, 2.0);
          SDK.track('progression_started', { step_id: this.night <= 10 ? `night_${this.night}` : 'night_10_plus', step_index: this.night, event_id: this.currentEvent.id });
          if (this.chests.length < 2) {
            const a = Math.random() * Math.PI * 2;
            const d = Entities.randRange(320, 490);
            this.spawnChest(Math.cos(a) * d, Math.sin(a) * d, this.currentEvent.id !== 'clear');
          }
        }
      } else if (this.phase === 'night') {
        this.darkness += (0.86 - this.darkness) * Math.min(1, dt * 3);
        const bossAlive = this.enemies.some((e) => e.type === 'boss');
        const ceilSec = Math.ceil(this.phaseTimer);
        if (ceilSec <= 5 && ceilSec >= 1 && ceilSec !== this.lastCountdownSec && !bossAlive) {
          this.lastCountdownSec = ceilSec;
          this.addFireFloat(ceilSec === 1 ? 'DAWN!' : `MORNING ${ceilSec}...`, '#ffe066');
        }
        if (this.phaseTimer <= 0 && !bossAlive) { this.lastCountdownSec = 0; this.triggerDawn(); }
      } else if (this.phase === 'dawn') {
        this.darkness += (0.04 - this.darkness) * Math.min(1, dt * 2.5);
        if (this.phaseTimer <= 0) {
          if (this.night === 99 && !this.victory99Shown) this.openVictory99();
          else this.openDawnDraft();
        }
      }

      this.chestTimer -= dt;
      if (this.chestTimer <= 0 && this.chests.length < 2 && this.phase !== 'dawn') {
        this.chestTimer = 30;
        const a = Math.random() * Math.PI * 2;
        const d = Entities.randRange(335, 560);
        this.spawnChest(Math.cos(a) * d, Math.sin(a) * d, Math.random() < 0.22 + this.runMods.relicLuck);
        this.showBanner('CHEST FOUND!', '#ffd166', 2.2);
      }
    }

    spawnBoss() {
      const a = Math.random() < 0.5 ? 0.2 : Math.PI - 0.2;
      const bx = Math.cos(a) * 290;
      const by = Math.sin(a) * 140;
      const boss = Entities.createEnemy('boss', bx, by, this.night, this.currentEvent, this.getDefenseScale());
      this.enemies.push(boss);
      this.spawnShockwave(bx, by, 145, '#ff7b00');
      this.showBanner(`${boss.name} AWAKENS!`, '#ff7b00', 3.0);
    }

    triggerDawn() {
      this.phase = 'dawn';
      this.phaseDuration = CONFIG.DAWN_CELEBRATION_TIME;
      this.phaseTimer = CONFIG.DAWN_CELEBRATION_TIME;
      this.dawnFlash = 1;
      Audio.dawnChime();
      Audio.setNightMode(false);

      for (const e of this.enemies) {
        for (let i = 0; i < 6; i++) this.spawnParticle(e.x, e.y, (Math.random() - 0.5) * 140, (Math.random() - 0.5) * 140, 0.5, 4, '#ffd166');
      }
      this.enemies = [];
      this.projectiles = this.projectiles.filter((pr) => !pr.fromEnemy);

      let dawnCoins = Math.round((10 + this.night * 5) * this.runMods.coinMult);
      for (const pad of this.world.pads) {
        if (!pad.building) continue;
        if (pad.building.type === 'shrine') {
          const bonus = 10 * pad.building.level;
          dawnCoins += bonus;
          this.addFloatText(pad.x, pad.y - 26, `+${bonus}G`, '#ffd166', 16);
        } else if (pad.building.type === 'garden') {
          const add = Math.min(pad.building.level, CONFIG.MAX_BERRIES - this.resources.berries);
          if (add > 0) {
            this.resources.berries += add;
            this.addFloatText(pad.x, pad.y - 26, `+${add} Berry`, '#ff4d6d', 14);
          }
        }
      }

      this.addCoins(dawnCoins, 0, -40);
      this.gainScore(120 + this.night * 45, 0, -10);
      const maxF = this.maxFireFuel || CONFIG.FIRE_MAX_FUEL;
      this.fireFuel = Math.min(maxF, this.fireFuel + Math.round(maxF * 0.16));

      if (this.night >= 1) { this.checkAch('first_dawn'); this.advanceQuest('survive', 1); }
      if (this.night >= 3) this.checkAch('night_3');
      if (this.night >= 10) this.checkAch('night_10');
      if (this.fireFuel >= 50) this.advanceBounty('fire', 1);
      SDK.track('progression_completed', { step_id: this.night <= 10 ? `night_${this.night}` : 'night_10_plus', step_index: this.night, event_id: this.currentEvent.id, fire_pct: Math.round(this.fireFuel), hp_pct: Math.round(100 * this.player.hp / Math.max(1, this.player.maxHp)) });
      this.showBanner(`MORNING! +${dawnCoins} COINS`, '#ffe066', 2.2);
    }

    openDawnDraft() {
      const pool = [...CONFIG.DAWN_PERKS];
      const picks = [];
      while (picks.length < 3 && pool.length > 0) {
        picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      this.pendingDawnPerks = picks;
      this.screenState = 'modal';
      this.modalType = 'dawn';
      this.keys = {};
      this.joyVec = { x: 0, y: 0, active: false };
      this.ui.closeBuildDrawer();
      this.ui.openDawnDraft(this.night, picks);
      SDK.gameplayStop();
    }

    openVictory99() {
      this.victory99Shown = true;
      this.screenState = 'modal';
      this.modalType = 'victory99';
      this.keys = {};
      this.joyVec = { x: 0, y: 0, active: false };
      this.ui.closeBuildDrawer();
      Audio.bossVictory();
      SDK.happytime();
      this.save.coins += 250; this.save.gems += 10; this.save.totalCoins += 250;
      this.syncLiveProgress(true);
      this.ui.openVictoryModal(this);
      SDK.gameplayStop();
    }

    continueAfter99() {
      this.openDawnDraft();
    }

    selectDawnPerk(id) {
      Audio.upgrade();
      SDK.gameplayStart();
      const maxFPre = this.maxFireFuel || CONFIG.FIRE_MAX_FUEL;
      switch (id) {
        case 'solar_fuel': this.fireFuel = Math.min(maxFPre, this.fireFuel + maxFPre * 0.45); this.runMods.fuelDrainMult *= 0.82; break;
        case 'twin_blades': this.runMods.dmgMult *= 1.28; break;
        case 'wind_step': this.runMods.speedMult *= 1.14; this.runMods.dashCdMult *= 0.82; break;
        case 'golden_aura': this.runMods.coinMult *= 1.25; this.addCoins(15, this.player.x, this.player.y - 25); break;
        case 'ember_nova': this.runMods.emberNova = true; break;
        case 'iron_bark':
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
          for (const pad of this.world.pads) if (pad.building) pad.building.hp = Math.min(pad.building.maxHp, pad.building.hp + pad.building.maxHp * 0.6);
          break;
        case 'sharp_bolts': this.runMods.turretRateMult *= 1.28; this.runMods.turretDmgMult *= 1.22; break;
        case 'lantern_flare': this.runMods.lanternBonus += 55; this.runMods.lightBonus += 0.22; break;
        case 'harvest_luck': this.runMods.harvestLuck += 0.35; break;
        case 'gem_seeker': this.resources.gems += 1; this.runStats.earnedGems += 1; this.runMods.relicLuck += 0.22; break;
        case 'vamp_ember': this.runMods.vampEmber = true; break;
        case 'auto_stoke': this.runMods.extraFuel += 0.3; break;
      }
      this.night += 1;
      this.heroLevel = this.night;
      const evolved = this.applyNightProgression();
      this.runMods.dmgMult = Number((this.runMods.dmgMult + 0.13).toFixed(3));
      this.player.maxHp += 16;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 28);
      this.runMods.speedMult = Math.min(1.55, Number((this.runMods.speedMult + 0.025).toFixed(3)));
      this.runMods.turretDmgMult = Number((this.runMods.turretDmgMult + 0.06).toFixed(3));
      for (const pad of this.world.pads) {
        if (!pad.building) continue;
        const def = CONFIG.BUILD_TYPES.find((bt) => bt.id === pad.building.type);
        if (!def) continue;
        const newMax = Math.round(def.baseHp * Math.pow(1.24, pad.building.level - 1) * (this.buildingHpScale || 1));
        if (newMax > pad.building.maxHp) {
          pad.building.hp = Math.min(newMax, pad.building.hp + (newMax - pad.building.maxHp) + Math.round(newMax * 0.1));
          pad.building.maxHp = newMax;
        }
      }

      this.phase = 'day';
      this.phaseDuration = Math.max(19, CONFIG.BASE_DAY_TIME - Math.min(5, (this.night - 1) * 0.5));
      this.phaseTimer = this.phaseDuration;
      this.currentEvent = CONFIG.NIGHT_EVENTS.clear;
      this.screenState = 'playing';
      this.modalType = null;
      this.lastFrame = performance.now();
      this.ui.closeModal();
      this.spawnShockwave(this.player.x, this.player.y, 130, evolved ? '#38bdf8' : '#ffd166');
      this.addFloatText(this.player.x, this.player.y - 44, evolved ? `POWER UP T${this.powerTier}!` : `LV.${this.heroLevel} POWER UP!`, evolved ? '#7cf7e4' : '#ffe066', 17);
      const msg = evolved
        ? `POWER UP T${this.powerTier}! BIGGER MAP`
        : `DAY ${this.night} · LV.${this.heroLevel} · BIGGER MAP`;
      this.showBanner(msg, evolved ? '#7cf7e4' : '#ffd166', 2.9);
    }

    updatePlayer(dt) {
      const p = this.player;
      let mx = 0, my = 0;
      if (this.keys.w || this.keys.arrowup) my -= 1;
      if (this.keys.s || this.keys.arrowdown) my += 1;
      if (this.keys.a || this.keys.arrowleft) mx -= 1;
      if (this.keys.d || this.keys.arrowright) mx += 1;
      if (this.joyVec.active) { mx = this.joyVec.x; my = this.joyVec.y; }

      const mLen = Math.hypot(mx, my);
      if (mLen > 0.01) { mx /= Math.max(1, mLen); my /= Math.max(1, mLen); }

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vx = p.dashVx; p.vy = p.dashVy;
        this.dashTrails.push({ x: p.x, y: p.y, life: 0.45 });
      } else {
        const spd = p.speed * this.runMods.speedMult;
        p.vx = mx * spd; p.vy = my * spd;
        if (mLen > 0.25 && Math.random() < dt * 9) {
          this.spawnParticle(p.x, p.y + 14, -p.vx * 0.14, -p.vy * 0.14, 0.3, 3, 'rgba(205,180,140,0.62)');
        }
      }

      p.x += p.vx * dt; p.y += p.vy * dt;
      // Smooth velocity-coupled stride cycle & footfall dust puffs!
      const curSpeed = Math.hypot(p.vx, p.vy);
      const targetBlend = curSpeed > 18 ? 1 : 0;
      p.moveBlend = (p.moveBlend || 0) + (targetBlend - (p.moveBlend || 0)) * Math.min(1, dt * 14);
      if (curSpeed > 18) {
        const dp = (curSpeed / 195) * dt * 12.5;
        p.walkPhase = (p.walkPhase || 0) + dp;
        p.stepAcc = (p.stepAcc || 0) + dp;
        if (p.stepAcc >= Math.PI) {
          p.stepAcc -= Math.PI;
          const side = Math.sin(p.walkPhase) >= 0 ? -7 : 7;
          this.spawnParticle(p.x + side, p.y + 13, -p.vx * 0.14 + (Math.random() - 0.5) * 18, -14 - Math.random() * 14, 0.36, 4.2, 'rgba(202,182,146,0.52)');
          this.spawnParticle(p.x - side * 0.3, p.y + 14, -p.vx * 0.08 + (Math.random() - 0.5) * 12, -8, 0.28, 3.0, 'rgba(170,152,122,0.42)');
        }
      }
      const fd = Math.hypot(p.x, p.y);
      const minFireDist = CONFIG.FIRE_RADIUS + p.r;
      if (fd < minFireDist && fd > 0.001) { p.x = (p.x / fd) * minFireDist; p.y = (p.y / fd) * minFireDist; }
      const playR = this.currentPlayableRadius || CONFIG.PLAYABLE_RADIUS;
      if (fd > playR) { p.x = (p.x / fd) * playR; p.y = (p.y / fd) * playR; }

      // Solid collisions: trees, rocks, crates, ponds & placed non-trap buildings!
      for (const t of this.world.trees) if (t.alive) this.pushOut(p, t.x, t.y, t.r + p.r - 4);
      for (const r of this.world.rocks) if (r.alive) this.pushOut(p, r.x, r.y, r.r + p.r - 4);
      for (const c of this.world.crates) if (c.alive) this.pushOut(p, c.x, c.y, c.r + p.r - 2);
      for (const pad of this.world.pads) {
        if (pad.building && pad.building.type !== 'trap') {
          this.pushOut(p, pad.x, pad.y, 26 + p.r * 0.65);
        }
      }
      for (const w of this.world.puddles) {
        const pr = Math.max(w.rx, w.ry) * 0.72;
        if (Math.hypot(p.x - w.x, p.y - w.y) < pr + p.r) {
          this.pushOut(p, w.x, w.y, pr + p.r);
          if (Math.random() < dt * 6) this.spawnParticle(p.x, p.y + 8, (Math.random() - 0.5) * 40, -10, 0.35, 3, 'rgba(218,226,214,0.52)');
        }
      }

      const nearEnemy = this.findNearestEnemy(p.x, p.y, this.currentWeapon === 'axe' ? 135 : 320);
      // Separate LEG RUN direction (moveDir / runFacing) from WEAPON AIM so hero NEVER moonwalks while retreating!
      if (mLen > 0.15) {
        if (Math.abs(my) > Math.abs(mx) * 1.15) p.moveDir = my < 0 ? 'back' : 'front';
        else p.moveDir = 'side';
        p.facing = Math.abs(mx) > 0.15 ? (mx >= 0 ? 1 : -1) : p.facing;
      } else {
        p.moveDir = 'side';
      }
      if (nearEnemy) p.aimAngle = Math.atan2(nearEnemy.y - p.y, nearEnemy.x - p.x);
      else if (mLen > 0.15) p.aimAngle = Math.atan2(my, mx);
      else if (this.pointerAim && this.pointerDown) p.aimAngle = Math.atan2(this.pointerAim.y - p.y, this.pointerAim.x - p.x);
      if ((p.swingTimer > 0 || (this.currentWeapon !== 'axe' && nearEnemy)) && Math.abs(Math.cos(p.aimAngle)) > 0.15) {
        p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
      }
      if (p.shootFlash > 0) p.shootFlash = Math.max(0, p.shootFlash - dt);

      // Every hero attacks strictly with the weapon currently held in hand (Axe / Pistol / Shotgun).

      if (this.actionCooldown <= 0) {
        if (this.currentWeapon !== 'axe' && nearEnemy && Math.hypot(nearEnemy.x - p.x, nearEnemy.y - p.y) < (this.currentWeapon === 'flintlock' ? 320 : 230)) {
          this.performSwing(nearEnemy.x, nearEnemy.y, 'combat');
        } else if (nearEnemy && Math.hypot(nearEnemy.x - p.x, nearEnemy.y - p.y) < 86 + nearEnemy.r * 0.3) {
          this.performSwing(nearEnemy.x, nearEnemy.y, 'combat');
        } else {
          const target = this.findNearestGatherable(p.x, p.y, 78);
          if (target) {
            p.aimAngle = Math.atan2(target.obj.y - p.y, target.obj.x - p.x);
            p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
            this.performSwing(target.obj.x, target.obj.y, target.kind, target.obj);
          }
        }
      }

      if (Math.hypot(p.x, p.y) < 92 && this.resources.wood > 0 && this.fireFuel < 76 && this.stokeCooldown <= 0) {
        this.stokeFire();
      }
    }

    pushOut(entity, ox, oy, minDist) {
      const dx = entity.x - ox, dy = entity.y - oy;
      const d = Math.hypot(dx, dy);
      if (d < minDist) {
        if (d > 0.001) { entity.x = ox + (dx / d) * minDist; entity.y = oy + (dy / d) * minDist; }
        else { entity.y = oy - minDist; }
      }
    }

    findNearestEnemy(x, y, maxR) {
      let best = null, bd = maxR;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    }

    findNearestGatherable(x, y, maxR) {
      let best = null, bd = maxR;
      for (const c of this.world.crates) if (c.alive) {
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < bd) { bd = d; best = { kind: 'crate', obj: c }; }
      }
      for (const t of this.world.trees) if (t.alive) {
        const d = Math.hypot(t.x - x, t.y - y);
        if (d < bd) { bd = d; best = { kind: 'tree', obj: t }; }
      }
      for (const r of this.world.rocks) if (r.alive) {
        const d = Math.hypot(r.x - x, r.y - y);
        if (d < bd) { bd = d; best = { kind: 'rock', obj: r }; }
      }
      for (const b of this.world.bushes) if (b.berries > 0) {
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < bd) { bd = d; best = { kind: 'bush', obj: b }; }
      }
      return best;
    }

    performSwing(tx, ty, kind, obj = null) {
      const wep = CONFIG.WEAPONS.find((w) => w.id === this.currentWeapon) || CONFIG.WEAPONS[0];
      const haste = (this.feverTimer > 0 ? 1.35 : 1) * (this.turboTimer > 0 ? 1.35 : 1) * (this.hero.stats.weaponHaste || 1) * (this.heroHasteBonus || 1);
      const buffDmg = (this.turboTimer > 0 ? 1.28 : 1) * (1 + (this.powerTier || 0) * 0.08) * (this.hero.stats.weaponDmgBonus || 1);
      this.actionCooldown = kind === 'combat' ? Math.max(0.12, wep.cooldown / haste) : Math.max(0.18, 0.33 / (this.heroHasteBonus || 1));
      if (kind === 'combat' && this.currentWeapon !== 'axe') {
        this.player.swingTimer = 0.14;
        this.player.isGatherSwing = false;
      } else {
        this.player.swingTimer = kind === 'combat' ? 0.22 : 0.19;
        this.player.isGatherSwing = kind !== 'combat';
      }

      if (kind === 'combat' && this.currentWeapon === 'flintlock') {
        const a = Math.atan2((ty - 12) - (this.player.y - 25), tx - this.player.x);
        this.player.aimAngle = a;
        const aimLeft = Math.abs(Math.cos(a)) < 0.35 ? (this.player.facing < 0) : (Math.cos(a) < 0);
        this.player.facing = Math.cos(a) >= 0 ? 1 : -1;
        this.player.shootFlash = 0.12;
        const hx = this.player.x + (aimLeft ? -17 : 17), hy = this.player.y - 26;
        const mx = hx + Math.cos(a) * 26, my = hy + Math.sin(a) * 20;
        this.projectiles.push({
          x: mx, y: my, vx: Math.cos(a) * 650, vy: Math.sin(a) * 650,
          dmg: Math.round(this.hero.stats.attackDmg * wep.dmgMult * this.runMods.dmgMult * buffDmg),
          r: 4.5, life: 0.65, maxLife: 0.65, fromEnemy: false, flaming: Boolean(this.hero.stats.burnOnHit) || this.feverTimer > 0, isBullet: true
        });
        for (let m = 0; m < 5; m++) this.spawnParticle(mx, my, Math.cos(a) * (95 + Math.random() * 90) + (Math.random() - 0.5) * 45, Math.sin(a) * 65 - 12, 0.24, m < 2 ? 4.8 : 3.4, m < 2 ? '#fde047' : 'rgba(215,205,190,0.58)');
        Audio.pistolShot();
        this.addTrauma(0.12);
        return;
      }

      if (kind === 'combat' && this.currentWeapon === 'scatter') {
        const baseA = Math.atan2((ty - 12) - (this.player.y - 25), tx - this.player.x);
        this.player.aimAngle = baseA;
        const aimLeft = Math.abs(Math.cos(baseA)) < 0.35 ? (this.player.facing < 0) : (Math.cos(baseA) < 0);
        this.player.facing = Math.cos(baseA) >= 0 ? 1 : -1;
        this.player.shootFlash = 0.15;
        const hx = this.player.x + (aimLeft ? -17 : 17), hy = this.player.y - 25;
        const mx = hx + Math.cos(baseA) * 30, my = hy + Math.sin(baseA) * 22;
        [-0.22, 0, 0.22].forEach((off) => {
          const a = baseA + off;
          this.projectiles.push({
            x: mx, y: my, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560,
            dmg: Math.round(this.hero.stats.attackDmg * wep.dmgMult * this.runMods.dmgMult * buffDmg),
            r: 4.2, life: 0.48, maxLife: 0.48, fromEnemy: false, flaming: true, isBullet: true, kb: 18
          });
        });
        for (let m = 0; m < 8; m++) this.spawnParticle(mx, my, Math.cos(baseA) * (75 + Math.random() * 120) + (Math.random() - 0.5) * 60, Math.sin(baseA) * 70 - 12, 0.30, m < 3 ? 5.2 : 4.0, m < 3 ? '#fb923c' : 'rgba(205,195,180,0.6)');
        Audio.scatterShot();
        this.addTrauma(0.25);
        return;
      }

      if (kind === 'combat') {
        Audio.swing();
        const dmg = Math.round(this.hero.stats.attackDmg * this.runMods.dmgMult * buffDmg);
        let hitAny = false;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < 88 + e.r) {
            this.damageEnemy(e, dmg, Boolean(this.hero.stats.burnOnHit));
            const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
            const kb = this.hero.stats.heavyKb ? (e.isBig ? 22 : 48) : (e.isBig ? 6 : 24);
            e.x += Math.cos(ang) * kb; e.y += Math.sin(ang) * kb;
            hitAny = true;
          }
        }
        if (hitAny) {
          Audio.hit();
          this.addTrauma(this.hero.stats.heavyKb ? 0.34 : 0.22);
          if (this.hero.stats.heavyKb) this.spawnShockwave(this.player.x + Math.cos(this.player.aimAngle) * 32, this.player.y + Math.sin(this.player.aimAngle) * 32, 54, '#e0e7ef');
        }
      } else if (kind === 'crate' && obj) {
        obj.hp -= 1; obj.hitShake = 1; Audio.chop();
        for (let i = 0; i < 6; i++) this.spawnParticle(obj.x, obj.y - 10, (Math.random() - 0.5) * 140, -50 - Math.random() * 60, 0.45, 4, '#c4874b');
        if (obj.hp <= 0) {
          obj.alive = false; obj.regrowTimer = 42;
          Audio.chestOpen();
          for (let i = 0; i < 3; i++) this.spawnDrop('coin', obj.x, obj.y);
          this.spawnDrop('wood', obj.x, obj.y);
          if (Math.random() < 0.5) this.spawnDrop('stone', obj.x, obj.y);
          this.gainScore(25, obj.x, obj.y);
        }
      } else if (kind === 'tree' && obj) {
        obj.hp -= 1; obj.hitShake = 1; Audio.chop();
        for (let i = 0; i < 7; i++) this.spawnParticle(obj.x, obj.y - 16, (Math.random() - 0.5) * 130, -40 - Math.random() * 80, 0.45, 4, obj.kind === 'autumn' ? '#eb8b34' : '#a46834');
        if (obj.hp <= 0) {
          obj.alive = false; obj.regrowTimer = 26;
          const amount = 2 + (Math.random() < this.runMods.harvestLuck ? 1 : 0);
          for (let i = 0; i < amount; i++) this.spawnDrop('wood', obj.x, obj.y);
          if (Math.random() < 0.28) this.spawnDrop('coin', obj.x, obj.y);
          this.gainScore(15, obj.x, obj.y);
          this.runStats.treesChopped += 1;
          this.advanceQuest('chop', 1);
          this.advanceBounty('wood', 1);
          this.addTrauma(0.2);
        }
      } else if (kind === 'rock' && obj) {
        obj.hp -= 1; obj.hitShake = 1; Audio.mine();
        for (let i = 0; i < 7; i++) this.spawnParticle(obj.x, obj.y - 6, (Math.random() - 0.5) * 140, -50 - Math.random() * 90, 0.4, 3.8, obj.goldVein ? '#ffd166' : '#cbd5e1');
        if (obj.hp <= 0) {
          obj.alive = false; obj.regrowTimer = 34;
          const amount = 2 + (Math.random() < this.runMods.harvestLuck ? 1 : 0);
          for (let i = 0; i < amount; i++) this.spawnDrop('stone', obj.x, obj.y);
          if (obj.goldVein) this.spawnDrop('coin', obj.x, obj.y);
          this.gainScore(20, obj.x, obj.y);
          this.addTrauma(0.22);
        }
      } else if (kind === 'bush' && obj) {
        obj.berries -= 1; obj.hitShake = 1; obj.regrowTimer = 22;
        Audio.berry();
        this.spawnDrop('berry', obj.x, obj.y);
      }
    }

    triggerDash() {
      const p = this.player;
      if (p.dashCd > 0) return;
      let dx = 0, dy = 0;
      if (this.joyVec.active && Math.hypot(this.joyVec.x, this.joyVec.y) > 0.1) { dx = this.joyVec.x; dy = this.joyVec.y; }
      else if (this.keys.w || this.keys.arrowup || this.keys.s || this.keys.arrowdown || this.keys.a || this.keys.arrowleft || this.keys.d || this.keys.arrowright) {
        if (this.keys.w || this.keys.arrowup) dy -= 1;
        if (this.keys.s || this.keys.arrowdown) dy += 1;
        if (this.keys.a || this.keys.arrowleft) dx -= 1;
        if (this.keys.d || this.keys.arrowright) dx += 1;
      } else { dx = Math.cos(p.aimAngle); dy = Math.sin(p.aimAngle); }
      const len = Math.hypot(dx, dy) || 1;
      p.dashVx = (dx / len) * 560; p.dashVy = (dy / len) * 560;
      const warmDash = this.isWarmthActive() ? 0.80 : 1;
      p.dashTimer = 0.18; p.dashCd = 1.65 * this.runMods.dashCdMult * warmDash; p.invuln = Math.max(p.invuln, 0.25);
      Audio.dash();

      if (this.runMods.emberNova) {
        this.spawnShockwave(p.x, p.y, 120, '#ff9f1c');
        for (const e of [...this.enemies]) if (Math.hypot(e.x - p.x, e.y - p.y) < 120) this.damageEnemy(e, Math.round(30 * this.runMods.dmgMult), true);
      }
    }

    triggerInteract() {
      if (this.nearestPad) { this.ui.openBuildDrawer(this.nearestPad); return; }
      if (Math.hypot(this.player.x, this.player.y) < 124) this.stokeFire();
    }

    stokeFire() {
      const maxF = this.maxFireFuel || CONFIG.FIRE_MAX_FUEL;
      if (this.resources.wood <= 0 || this.fireFuel >= maxF - 2 || this.stokeCooldown > 0) return false;
      this.resources.wood -= 1;
      const scaleFuel = 1 + (maxF - CONFIG.FIRE_MAX_FUEL) / 220;
      const gain = 26 * (1 + this.runMods.extraFuel) * scaleFuel;
      this.fireFuel = Math.min(maxF, this.fireFuel + gain);
      this.lowFireGrace = 1.6;
      this.stokeCooldown = 0.34;
      this.advanceQuest('stoke', 1);
      Audio.stoke();
      this.addFireFloat(`+${Math.round(gain)} FIRE`, '#ffd166');
      for (let i = 0; i < 12; i++) this.spawnParticle((Math.random() - 0.5) * 28, 0, (Math.random() - 0.5) * 95, -75 - Math.random() * 95, 0.55, 4.2, i % 2 === 0 ? '#ffd166' : '#ff7b00');
      return true;
    }

    eatBerry() {
      if (this.resources.berries <= 0 || this.player.hp >= this.player.maxHp) return false;
      this.resources.berries -= 1;
      const heal = 24 + (this.save.upgrades.vitality || 0) * 5;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      Audio.berry();
      this.addFloatText(this.player.x, this.player.y - 30, `+${heal} HP`, '#52b788', 16);
      for (let i = 0; i < 8; i++) this.spawnParticle(this.player.x, this.player.y, (Math.random() - 0.5) * 85, -45 - Math.random() * 60, 0.45, 3.8, '#ff4d6d');
      return true;
    }

    canAffordBuild(typeId, upgradeLevel = 0) {
      const c = this.getBuildCost(typeId, upgradeLevel);
      return this.resources.wood >= c.wood && this.resources.stone >= c.stone && this.resources.coins >= c.coins;
    }

    getBuildCost(typeId, upgradeLevel = 0) {
      const def = CONFIG.BUILD_TYPES.find((b) => b.id === typeId);
      if (!def) return { wood: 0, stone: 0, coins: 0 };
      if (upgradeLevel === 0) return { wood: def.wood, stone: def.stone, coins: def.coins };
      const resMult = Math.pow(1.38, upgradeLevel);
      const coinBase = def.coins > 0 ? def.coins : 10;
      return {
        wood: Math.min(CONFIG.MAX_WOOD - 10, Math.round(def.wood * resMult)),
        stone: Math.min(CONFIG.MAX_STONE - 8, Math.round(def.stone * resMult)),
        coins: Math.round(coinBase * Math.pow(1.52, upgradeLevel))
      };
    }

    placeStructure(pad, typeId, free = false) {
      if (!pad || pad.building) return false;
      const def = CONFIG.BUILD_TYPES.find((b) => b.id === typeId);
      if (!def) return false;
      const cost = this.getBuildCost(typeId, 0);
      const wasRubble = Boolean(pad.rubble);
      if (!free) {
        if (this.resources.wood < cost.wood || this.resources.stone < cost.stone || this.resources.coins < cost.coins) return false;
        this.resources.wood -= cost.wood; this.resources.stone -= cost.stone; this.resources.coins -= cost.coins;
        if (wasRubble) Audio.rebuild(); else Audio.build();
        this.runStats.built += 1;
        this.gainScore(50, pad.x, pad.y - 20);
        this.advanceQuest('build', 1);
        if (this.runStats.built >= 4) this.checkAch('builder_4');
      }
      pad.rubble = null;
      const scaledHp = Math.round(def.baseHp * (this.buildingHpScale || 1));
      pad.building = {
        type: typeId, level: 1, hp: scaledHp, maxHp: scaledHp,
        cooldown: 0.4, angle: Math.atan2(pad.y, pad.x), flash: 0, bounce: 1, smokeTimer: 0
      };
      for (let i = 0; i < 14; i++) this.spawnParticle(pad.x, pad.y, (Math.random() - 0.5) * 145, (Math.random() - 0.5) * 145, 0.52, 4.2, def.color);
      this.addFloatText(pad.x, pad.y - 34, def.name.toUpperCase(), '#ffd166', 14);
      return true;
    }

    upgradeStructure(pad) {
      if (!pad || !pad.building) return false;
      const b = pad.building;
      const def = CONFIG.BUILD_TYPES.find((x) => x.id === b.type);
      const maxLv = (def && def.maxLevel) || 10;
      if (b.level >= maxLv) return false;
      const cost = this.getBuildCost(b.type, b.level);
      if (this.resources.wood < cost.wood || this.resources.stone < cost.stone || this.resources.coins < cost.coins) return false;
      this.resources.wood -= cost.wood; this.resources.stone -= cost.stone; this.resources.coins -= cost.coins;
      b.level += 1; b.maxHp = Math.round(b.maxHp * 1.24); b.hp = b.maxHp; b.bounce = 1;
      Audio.upgrade();
      this.gainScore(75, pad.x, pad.y - 25);
      this.addFloatText(pad.x, pad.y - 34, `LV ${b.level}!`, '#ffd166', 17);
      for (let i = 0; i < 14; i++) this.spawnParticle(pad.x, pad.y, (Math.random() - 0.5) * 165, -40 - Math.random() * 105, 0.55, 4.2, '#ffd166');
      return true;
    }

    repairStructure(pad) {
      if (!pad || !pad.building || pad.building.hp >= pad.building.maxHp) return false;
      if (this.resources.wood < 2) return false;
      this.resources.wood -= 2;
      pad.building.hp = pad.building.maxHp; pad.building.bounce = 0.85;
      Audio.rebuild();
      this.addFloatText(pad.x, pad.y - 30, 'REPAIRED!', '#52b788', 15);
      return true;
    }

    destroyStructure(pad) {
      const oldType = pad.building.type;
      pad.building = null;
      pad.rubble = { type: oldType, timer: 1 };
      Audio.collapse();
      this.addTrauma(0.55);
      this.spawnShockwave(pad.x, pad.y, 90, '#ff7b00');
      this.spawnCrater(pad.x, pad.y, 38, 16);
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 170;
        this.spawnParticle(pad.x, pad.y, Math.cos(a) * spd, Math.sin(a) * spd - 30, 0.78, 4.8 + Math.random() * 3, i % 3 === 0 ? '#ff7b00' : (i % 2 === 0 ? '#7a5230' : '#4a4f55'));
      }
      this.showBanner('BUILDING BROKEN!', '#ff4d6d', 1.8);
      if (this.ui.activePad && this.ui.activePad.id === pad.id) this.ui.closeBuildDrawer();
    }

    updateCampfire(dt) {
      const nightFactor = this.phase === 'night' ? 1.42 : (this.phase === 'twilight' ? 1.15 : 0.72);
      const drain = (1.65 + (this.night - 1) * 0.16) * nightFactor * this.runMods.fuelDrainMult;
      this.fireFuel = Math.max(0, this.fireFuel - drain * dt);

      const lowDanger = this.fireFuel < 26 || (this.player.hp / this.player.maxHp) < 0.3;
      if (lowDanger && this.fireFuel > 0) {
        this.heartbeatTimer -= dt;
        if (this.heartbeatTimer <= 0) {
          this.heartbeatTimer = Math.max(0.56, 0.65 + Math.min(this.fireFuel / 26, this.player.hp / this.player.maxHp) * 0.5);
          Audio.heartbeat();
        }
      }
      if (this.fireFuel <= 0) {
        this.lowFireGrace -= dt;
        if (this.lowFireGrace <= 0) this.triggerGameOver('THE CAMPFIRE WENT OUT');
      } else this.lowFireGrace = 1.6;
    }

    updateBuildings(dt) {
      for (const pad of this.world.pads) {
        const b = pad.building;
        if (!b) continue;
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 5);
        if (b.bounce > 0) b.bounce = Math.max(0, b.bounce - dt * 4);

        const hpRatio = b.hp / b.maxHp;
        if (hpRatio < 0.65 && !this.save.lowFx) {
          b.smokeTimer = (b.smokeTimer || 0) - dt;
          if (b.smokeTimer <= 0) {
            b.smokeTimer = hpRatio < 0.35 ? 0.14 : 0.32;
            const col = (hpRatio < 0.35 && Math.random() < 0.45) ? '#ff7b00' : 'rgba(95, 100, 108, 0.72)';
            this.spawnParticle(pad.x + (Math.random() - 0.5) * 22, pad.y - 14, (Math.random() - 0.5) * 18, -32 - Math.random() * 24, 0.65, 5.5 + (hpRatio < 0.35 ? 2 : 0), col);
          }
        }

        if (b.type === 'turret') {
          b.cooldown -= dt;
          const target = this.findNearestEnemy(pad.x, pad.y, 205 + Math.min(b.level, 10) * 10);
          if (target) {
            const sx = pad.x;
            const sy = pad.y - 54;
            b.angle = Math.atan2((target.y - 14) - sy, target.x - sx);
            if (b.cooldown <= 0) {
              const towerHaste = this.runMods.turretRateMult * (this.turretSpeedScale || 1) * (this.isWarmthActive() ? 1.12 : 1);
              b.cooldown = Math.max(0.55, (1.45 - Math.min(b.level, 10) * 0.065) / towerHaste);
              this.projectiles.push({
                x: sx + Math.cos(b.angle) * 18, y: sy + Math.sin(b.angle) * 12,
                vx: Math.cos(b.angle) * 520, vy: Math.sin(b.angle) * 520,
                dmg: Math.round((16 + b.level * 6) * this.runMods.turretDmgMult),
                r: 5, life: 1.0, maxLife: 1.0, fromEnemy: false, flaming: b.level >= 3, isArrow: true
              });
              b.bounce = 0.42; Audio.turretShoot();
            }
          }
        } else if (b.type === 'mortar') {
          b.cooldown -= dt;
          const target = this.findNearestEnemy(pad.x, pad.y, 235 + Math.min(b.level, 10) * 10);
          if (target) {
            b.angle = Math.atan2(target.y - pad.y, target.x - pad.x);
            if (b.cooldown <= 0) {
              const mortarHaste = this.runMods.turretRateMult * (this.turretSpeedScale || 1) * (this.isWarmthActive() ? 1.12 : 1);
              b.cooldown = Math.max(1.55, (3.25 - Math.min(b.level, 10) * 0.12) / mortarHaste);
              const facingX = Math.cos(b.angle) >= 0 ? 1 : -1;
              const mx = pad.x + facingX * 22;
              const my = pad.y - 38;
              const flight = 0.78;
              this.projectiles.push({
                x: mx, y: my,
                sx: mx, sy: my, tx: target.x, ty: target.y,
                vx: (target.x - mx) / flight, vy: (target.y - my) / flight,
                dmg: Math.round((34 + b.level * 11) * this.runMods.turretDmgMult),
                aoeR: Math.min(130, 74 + b.level * 5),
                life: flight, maxLife: flight, isBomb: true, fromEnemy: false
              });
              // Crisp cannon muzzle flash & smoke puff right at barrel mouth
              for (let m = 0; m < 7; m++) {
                this.spawnParticle(mx, my, facingX * (35 + Math.random() * 55) + (Math.random() - 0.5) * 28, -35 - Math.random() * 45, 0.38, m < 3 ? 5 : 4, m < 3 ? '#ffd166' : 'rgba(180,185,195,0.72)');
              }
              b.bounce = 0.85;
              this.addTrauma(0.18);
              Audio.mortarLaunch();
            }
          }
        } else if (b.type === 'brazier') {
          b.cooldown -= dt;
          if (b.cooldown <= 0) {
            b.cooldown = 0.7;
            const range = 134 + b.level * 30;
            for (const e of [...this.enemies]) if (Math.hypot(e.x - pad.x, e.y - pad.y) < range) this.damageEnemy(e, 7 + b.level * 5, true);
          }
          // Launch glowing circular plot-to-plot fireball orb along the ring curve!
          b.arcCd = (b.arcCd !== undefined ? b.arcCd : 0.4) - dt;
          if (b.arcCd <= 0 && this.ringFireballs.length < 10) {
            b.arcCd = Math.max(1.25, 2.2 - b.level * 0.28);
            const ringR = Math.hypot(pad.x, pad.y);
            const startAng = Math.atan2(pad.y, pad.x);
            const dir = (pad.id % 2 === 0) ? 1 : -1;
            const span = Math.PI * 0.5;
            this.ringFireballs.push({
              ringR, startAng, endAng: startAng + dir * span,
              dir, t: 0, dur: 1.05, level: b.level, hitSet: {}, trail: []
            });
          }
        } else if (b.type === 'trap') {
          if (b.cooldown > 0) b.cooldown -= dt;
          // Expanded circular curved spiked moat coverage matching visual arc span!
          const span = Entities.getArcSpan(this.world.pads, pad, 'trap');
          const normAng = (a) => { while (a <= -Math.PI) a += Math.PI * 2; while (a > Math.PI) a -= Math.PI * 2; return a; };
          for (const e of [...this.enemies]) {
            let hit = Math.hypot(e.x - pad.x, e.y - pad.y) < 58 + e.r;
            if (!hit && span) {
              const eDist = Math.hypot(e.x, e.y);
              if (Math.abs(eDist - span.ringR) < 28 + e.r) {
                const aE = Math.atan2(e.y, e.x);
                const dStart = normAng(aE - span.startAng);
                const dTotal = normAng(span.endAng - span.startAng);
                if (dTotal > 0 ? (dStart >= 0 && dStart <= dTotal) : (dStart <= 0 && dStart >= dTotal)) hit = true;
              }
            }
            if (hit) {
              e.slowTimer = 0.72;
              if (b.cooldown <= 0) {
                this.damageEnemy(e, 12 + b.level * 10, false);
                b.hp -= e.isBig ? 10 : 3;
                b.flash = 1; b.cooldown = 0.6;
                if (b.hp <= 0) { this.destroyStructure(pad); break; }
              }
            }
          }
        }
      }

      // Advance curved circular ring fireballs sweeping plot-to-plot along the defense circle!
      for (let i = this.ringFireballs.length - 1; i >= 0; i--) {
        const fb = this.ringFireballs[i];
        fb.t += dt;
        const u = Math.min(1, fb.t / fb.dur);
        const ang = fb.startAng + (fb.endAng - fb.startAng) * u;
        fb.x = Math.cos(ang) * fb.ringR;
        fb.y = Math.sin(ang) * fb.ringR - 20;
        fb.trail.push({ x: fb.x, y: fb.y });
        if (fb.trail.length > 10) fb.trail.shift();
        const gx = Math.cos(ang) * fb.ringR, gy = Math.sin(ang) * fb.ringR;
        if (Math.random() < dt * 20 && !this.save.lowFx) {
          this.spawnParticle(fb.x, fb.y, (Math.random() - 0.5) * 40, -18 - Math.random() * 26, 0.34, 3.2, Math.random() < 0.5 ? '#fde047' : '#ff7b00');
        }
        for (const e of [...this.enemies]) {
          if (fb.hitSet[e.id]) continue;
          if (Math.hypot(e.x - gx, e.y - gy) < 34 + e.r) {
            fb.hitSet[e.id] = true;
            this.damageEnemy(e, 14 + fb.level * 9, true);
            const kbAng = Math.atan2(e.y, e.x);
            e.x += Math.cos(kbAng) * (e.isBig ? 8 : 22);
            e.y += Math.sin(kbAng) * (e.isBig ? 8 : 22);
          }
        }
        if (u >= 1) this.ringFireballs.splice(i, 1);
      }
    }

    updateWorld(dt) {
      const regrowPop = (arr) => {
        for (const o of arr) {
          if (o.hitShake > 0) o.hitShake = Math.max(0, o.hitShake - dt * 5);
          if (o.alive && o.spawnScale < 1) o.spawnScale = Math.min(1, o.spawnScale + dt * 3.5);
          if (!o.alive) {
            o.regrowTimer -= dt;
            if (o.regrowTimer <= 0) { o.alive = true; o.hp = o.maxHp; o.spawnScale = 0.1; }
          }
        }
      };
      regrowPop(this.world.trees);
      regrowPop(this.world.rocks);
      regrowPop(this.world.crates);

      for (const b of this.world.bushes) {
        if (b.hitShake > 0) b.hitShake = Math.max(0, b.hitShake - dt * 5);
        if (b.berries < b.maxBerries) { b.regrowTimer -= dt; if (b.regrowTimer <= 0) { b.berries += 1; b.regrowTimer = 20; } }
      }
      for (const eye of this.world.ambientEyes) {
        eye.blinkTimer -= dt;
        if (eye.blinkTimer <= 0) {
          eye.blinkOpen = eye.blinkOpen > 0.5 ? 0 : 1;
          eye.blinkTimer = eye.blinkOpen ? Entities.randRange(2.2, 5.2) : 0.16;
          if (eye.blinkOpen === 1) eye.baseAngle += Entities.randRange(-0.22, 0.22);
        }
        const drift = Math.sin(this.time * 0.45 + eye.driftPhase) * 0.06;
        eye.x = Math.cos(eye.baseAngle + drift) * eye.dist;
        eye.y = Math.sin(eye.baseAngle + drift) * eye.dist;
      }
      if (this.world.mistClouds) {
        for (const m of this.world.mistClouds) {
          m.x += m.vx * dt;
          const worldR = this.currentWorldRadius || CONFIG.WORLD_RADIUS;
      if (m.x > worldR + 200) m.x = -worldR - 200;
        }
      }
      for (const f of this.world.fireflies) {
        f.x += (f.vx + Math.sin(this.time + f.phase) * 10) * dt;
        f.y += (f.vy + Math.cos(this.time * 0.9 + f.phase) * 10) * dt;
        if (Math.hypot(f.x, f.y) > 620) { f.vx *= -0.9; f.vy *= -0.9; }
      }
    }

    updateEnemies(dt) {
      if (this.phase === 'night') {
        this.spawnTimer -= dt;
        const cap = Math.min(30, Math.round(7 + Math.min(this.night, 12) * 1.45 + Math.max(0, this.night - 12) * 0.14));
        if (this.spawnTimer <= 0 && this.enemies.length < cap) {
          const ev = this.currentEvent || CONFIG.NIGHT_EVENTS.clear;
          const waveCycle = (this.phaseDuration - this.phaseTimer) % 10;
          const breather = waveCycle >= 7.5 ? 1.55 : 0;
          const baseInt = Math.max(0.75, 2.35 - Math.min(this.night, 14) * 0.10 - Math.max(0, this.night - 14) * 0.005);
          this.spawnTimer = baseInt / ev.countMult + breather;
          this.spawnNightEnemy();
        }
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
        if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.attackCd > 0) e.attackCd -= dt;
        if (e.attackTimer > 0) e.attackTimer = Math.max(0, e.attackTimer - dt);
        const prevEX = e.x, prevEY = e.y;
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          e.hp -= 12 * dt;
          if (e.hp <= 0) { this.killEnemy(e); continue; }
        }

        if (e.type === 'boss') {
          e.slamCd -= dt; e.summonCd -= dt;
          if (e.slamTelegraph > 0) {
            e.slamTelegraph -= dt;
            if (e.slamTelegraph <= 0) {
              this.addTrauma(0.95);
              Audio.explosion();
              this.spawnShockwave(e.x, e.y, 145, '#ff7b00');
              this.spawnCrater(e.x, e.y, 58, 12);
              if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < 140) this.hurtPlayer(e.dmg * 1.15);
              for (const pad of this.world.pads) {
                if (pad.building && Math.hypot(pad.x - e.x, pad.y - e.y) < 145) {
                  pad.building.hp -= e.structDmg * 0.7; pad.building.flash = 1;
                  if (pad.building.hp <= 0) this.destroyStructure(pad);
                }
              }
            }
            continue;
          }
          if (e.slamCd <= 0 && Math.hypot(this.player.x - e.x, this.player.y - e.y) < 185) {
            e.slamTelegraph = 1.15; e.slamCd = 5.0; continue;
          }
          if (e.summonCd <= 0 && this.enemies.length < 22) {
            e.summonCd = 6.8;
            for (let m = 0; m < 2; m++) {
              const a = Math.random() * Math.PI * 2;
              this.enemies.push(Entities.createEnemy(m === 0 && this.night >= 5 ? 'brute' : 'stalker', e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, this.night, this.currentEvent, this.getDefenseScale()));
            }
            this.addFloatText(e.x, e.y - 54, 'SUMMON!', '#ff9f1c', 17);
          }
        }

        let targetX = 0, targetY = 0;
        const distPlayer = Math.hypot(this.player.x - e.x, this.player.y - e.y);
        if (e.type === 'siege') {
          let bestPad = null, bd = 9999;
          for (const pad of this.world.pads) {
            if (!pad.building || pad.building.type === 'trap') continue;
            const d = Math.hypot(pad.x - e.x, pad.y - e.y);
            if (d < bd) { bd = d; bestPad = pad; }
          }
          if (bestPad) { targetX = bestPad.x; targetY = bestPad.y; }
        } else if (e.type !== 'thief') {
          // Clean target hysteresis prevents spinning left/right at 175px chase border!
          if (!e.chasingPlayer && distPlayer < 175) e.chasingPlayer = true;
          else if (e.chasingPlayer && distPlayer > 220) e.chasingPlayer = false;
          if (e.chasingPlayer) { targetX = this.player.x; targetY = this.player.y; }
        }

        const dxT = targetX - e.x, dyT = targetY - e.y;
        const distT = Math.hypot(dxT, dyT);
        const ang = distT > 1 ? Math.atan2(dyT, dxT) : (e.moveAng || 0);
        const ax = Math.abs(Math.cos(ang)), ay = Math.abs(Math.sin(ang));
        if (ax > 0.22) e.facing = Math.cos(ang) >= 0 ? 1 : -1;
        // Schmitt-trigger hysteresis stops flickering on diagonal NE/NW/SE/SW movement!
        const prevVert = e.moveDir === 'back' || e.moveDir === 'front';
        const wantVert = prevVert ? (ay > ax * 0.88) : (ay > ax * 1.28);
        e.moveDir = wantVert ? (Math.sin(ang) < 0 ? 'back' : 'front') : 'side';
        e.diagX = Math.cos(ang) > 0.25 ? 1 : (Math.cos(ang) < -0.25 ? -1 : 0);
        e.diagY = Math.sin(ang);
        e.moveAng = ang;
        const spd = e.speed * (e.slowTimer > 0 ? 0.5 : 1);

        // Smooth circular wall-ring blocking check matching curved palisade wall arcs (ZERO snap/jitter!)
        let blockedByPad = null;
        let blockedBlockR = 32;
        for (const pad of this.world.pads) {
          const b = pad.building;
          if (!b || b.type === 'trap') continue;
          const blockR = b.type === 'wall' ? 54 : 32;
          if (Math.hypot(pad.x - e.x, pad.y - e.y) < blockR + e.r) { blockedByPad = pad; blockedBlockR = blockR; break; }
        }
        let blockedOnArc = false;
        if (!blockedByPad) {
          // Single-wall auto-expands along circular ring arc halfway to neighbor plots (4 walls = 360° fortress!)
          const normAng = (a) => { while (a <= -Math.PI) a += Math.PI * 2; while (a > Math.PI) a -= Math.PI * 2; return a; };
          for (const pad of this.world.pads) {
            const span = Entities.getArcSpan(this.world.pads, pad, 'wall');
            if (!span) continue;
            const eDist = Math.hypot(e.x, e.y);
            if (Math.abs(eDist - span.ringR) >= 18 + e.r) continue;
            const dTotal = normAng(span.endAng - span.startAng);
            const dStart = normAng(Math.atan2(e.y, e.x) - span.startAng);
            const tArc = Math.abs(dTotal) > 0.001 ? dStart / dTotal : -1;
            if (tArc >= 0 && tArc <= 1) {
              const hitAng = span.startAng + dTotal * tArc;
              const cx = Math.cos(hitAng) * span.ringR;
              const cy = Math.sin(hitAng) * span.ringR;
              blockedByPad = pad;
              blockedOnArc = true;
              this.pushOut(e, cx, cy, 18 + e.r);
              break;
            }
          }
        }

        if (e.type === 'phantom' && !blockedByPad) {
          e.blinkCd -= dt;
          if (e.blinkCd <= 0 && Math.hypot(e.x, e.y) > 210) {
            e.blinkCd = 3.8; e.x += Math.cos(ang) * 95; e.y += Math.sin(ang) * 95;
            for (let k = 0; k < 6; k++) this.spawnParticle(e.x, e.y, (Math.random() - 0.5) * 90, (Math.random() - 0.5) * 90, 0.35, 3.5, '#cbd5e1');
          }
        }

        if (blockedByPad) {
          if (e.type === 'bomber') {
            this.explodeBomber(e);
            continue;
          }
          if (!blockedOnArc) this.pushOut(e, blockedByPad.x, blockedByPad.y, blockedBlockR + e.r);
          if (e.attackCd <= 0) {
            const b = blockedByPad.building;
            e.attackCd = 0.9;
            e.attackTimer = 0.28;
            b.hp -= e.structDmg || e.dmg * 0.7;
            b.flash = 1; b.bounce = 0.32;
            for (let s = 0; s < 4; s++) this.spawnParticle(blockedByPad.x, blockedByPad.y, (Math.random() - 0.5) * 110, -20 - Math.random() * 60, 0.35, 3.2, '#c4874b');
            if (b.type === 'wall') this.damageEnemy(e, 9 + b.level * 6, false);
            if (b.hp <= 0) this.destroyStructure(blockedByPad);
          }
        } else if (e.type === 'spitter' || e.type === 'bone_archer') {
          e.shootCd -= dt;
          const distTarget = Math.hypot(targetX - e.x, targetY - e.y);
          const rangeMax = e.type === 'bone_archer' ? 320 : 290;
          if (distTarget > 120 && distTarget < rangeMax && e.shootCd <= 0) {
            e.shootCd = e.type === 'bone_archer' ? 2.15 : 2.3;
            e.attackTimer = 0.32;
            const pSpd = e.type === 'bone_archer' ? 305 : 215;
            this.projectiles.push({
              x: e.x, y: e.y, vx: Math.cos(ang) * pSpd, vy: Math.sin(ang) * pSpd,
              dmg: e.dmg, r: e.type === 'bone_archer' ? 4.5 : 6, life: 2.0, maxLife: 2.0,
              fromEnemy: true, isArrow: e.type === 'bone_archer'
            });
          } else { e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt; }
        } else if (e.type === 'shaman') {
          e.healCd -= dt;
          if (e.healCd <= 0) {
            e.healCd = 3.8;
            let healedAny = false;
            for (const ally of this.enemies) {
              if (ally === e || ally.hp >= ally.maxHp) continue;
              if (Math.hypot(ally.x - e.x, ally.y - e.y) < 185) {
                ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.22));
                healedAny = true;
              }
            }
            if (healedAny) {
              this.spawnShockwave(e.x, e.y, 130, '#34d399');
              this.addFloatText(e.x, e.y - 36, 'HEAL!', '#34d399', 14);
            }
          }
          if (distT > 205) { e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt; }
        } else {
          e.x += Math.cos(ang) * spd * dt; e.y += Math.sin(ang) * spd * dt;
        }

        // Prevent enemies walking through deep blue ponds
        for (const w of this.world.puddles) {
          const pr = Math.max(w.rx, w.ry) * 0.72;
          if (Math.hypot(e.x - w.x, e.y - w.y) < pr + e.r * 0.5) this.pushOut(e, w.x, w.y, pr + e.r * 0.5);
        }

        // Drive authentic walk/gallop cycle from actual pixel movement!
        const movedE = Math.hypot(e.x - prevEX, e.y - prevEY);
        const eTargetBlend = movedE > 0.2 ? 1 : 0;
        e.moveBlend = (e.moveBlend || 0) + (eTargetBlend - (e.moveBlend || 0)) * Math.min(1, dt * 12);
        if (movedE > 0.2) {
          const rate = e.type === 'thief' ? 11.5 : (e.type === 'stalker' ? 13 : (e.isBig ? 22 : 16));
          const dpE = movedE / rate;
          e.walkPhase = (e.walkPhase || 0) + dpE;
          e.stepAcc = (e.stepAcc || 0) + dpE;
          if (e.stepAcc >= Math.PI) {
            e.stepAcc -= Math.PI;
            if (e.type !== 'phantom' && !this.save.lowFx) {
              const pSz = e.type === 'boss' ? 7 : (e.isBig ? 5.2 : 3.4);
              this.spawnParticle(e.x + (Math.random() - 0.5) * 12, e.y + e.r * 0.45, (Math.random() - 0.5) * 26, -12, 0.38, pSz, 'rgba(182,164,136,0.45)');
            }
          }
        }

        if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < e.r + this.player.r && e.attackCd <= 0) {
          if (e.type === 'bomber') { this.explodeBomber(e); continue; }
          e.attackCd = 0.85; e.attackTimer = 0.28; this.hurtPlayer(e.dmg);
          if (e.chillOnHit) this.addFloatText(this.player.x, this.player.y - 46, 'SLOWED!', '#7cf7e4', 13);
        }

        if (Math.hypot(e.x, e.y) < CONFIG.FIRE_RADIUS + e.r && e.attackCd <= 0) {
          if (e.type === 'bomber') { this.explodeBomber(e); continue; }
          e.attackCd = 1.0; e.attackTimer = 0.28;
          this.fireFuel = Math.max(0, this.fireFuel - e.fireDmg);
          this.addTrauma(0.24);
          this.addFireFloat(`-${Math.round(e.fireDmg)} FIRE`, '#ff4d6d');
        }
      }
    }

    explodeBomber(e) {
      const idx = this.enemies.indexOf(e);
      if (idx === -1) return;
      this.enemies.splice(idx, 1);
      Audio.explosion();
      this.addTrauma(0.55);
      this.spawnShockwave(e.x, e.y, 105, '#ff7b00');
      this.spawnCrater(e.x, e.y, 44, 10);
      for (let k = 0; k < 18; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 170;
        this.spawnParticle(e.x, e.y, Math.cos(a) * spd, Math.sin(a) * spd, 0.48, 4.4, k % 2 === 0 ? '#ffd166' : '#ff5d3d');
      }
      if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < 100) this.hurtPlayer(e.dmg);
      if (Math.hypot(e.x, e.y) < 95) {
        this.fireFuel = Math.max(0, this.fireFuel - e.fireDmg);
        this.addFireFloat(`-${Math.round(e.fireDmg)} BOOM`, '#ff4d6d');
      }
      for (const pad of this.world.pads) {
        if (pad.building && Math.hypot(pad.x - e.x, pad.y - e.y) < 110) {
          pad.building.hp -= e.structDmg; pad.building.flash = 1;
          if (pad.building.hp <= 0) this.destroyStructure(pad);
        }
      }
    }

    spawnNightEnemy() {
      const a = Math.random() * Math.PI * 2;
      const d = Math.min((this.currentWorldRadius || CONFIG.WORLD_RADIUS) - 45, 500 + Math.random() * 145 + Math.max(0, this.night - 1) * 14);
      const defScale = this.getDefenseScale();
      const pool = ['stalker', 'stalker'];
      if (this.night >= 2) pool.push('brute', 'spitter', 'thief');
      if (this.night >= 3) pool.push('siege', 'bone_archer');
      if (this.night >= 4) pool.push('phantom', 'wolf');
      if (this.night >= 6) pool.push('bomber');
      if (this.night >= 7) pool.push('golem');
      if (this.night >= 8) pool.push('shaman');
      const type = pool[Math.floor(Math.random() * pool.length)];
      this.enemies.push(Entities.createEnemy(type, Math.cos(a) * d, Math.sin(a) * d, this.night, this.currentEvent, defScale));
      const introNames = { bone_archer: 'BONE ARCHER', wolf: 'WOLF PACK', bomber: 'EMBER BOMBER', golem: 'FROST GOLEM', shaman: 'HEALER SHAMAN' };
      if (introNames[type] && !this.seenEnemies[type]) {
        this.seenEnemies[type] = true;
        this.showBanner(`NEW: ${introNames[type]}!`, '#fde047', 2.2);
      }
      if (type === 'wolf' && this.night >= 6 && this.enemies.length < 28) {
        const a2 = a + (Math.random() - 0.5) * 0.22;
        this.enemies.push(Entities.createEnemy('wolf', Math.cos(a2) * (d + 24), Math.sin(a2) * (d + 24), this.night, this.currentEvent, defScale));
      }
    }

    damageEnemy(e, amount, burn = false) {
      if (!this.enemies.includes(e)) return;
      e.hp -= amount; e.hitFlash = 1;
      if (burn) e.burnTimer = 2.8;
      this.addFloatText(e.x + (Math.random() - 0.5) * 18, e.y - e.r - 14, `${Math.round(amount)}`, burn ? '#ff9f1c' : '#fff5d1', e.isBig ? 17 : 14);
      for (let i = 0; i < 4; i++) this.spawnParticle(e.x, e.y, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, 0.3, 3.2, burn ? '#ff9f1c' : (i % 2 === 0 ? '#fef08a' : '#e2e8f0'));
      if (e.hp <= 0) this.killEnemy(e);
    }

    killEnemy(e) {
      const idx = this.enemies.indexOf(e);
      if (idx === -1) return;
      this.enemies.splice(idx, 1);

      Audio.enemyDie();
      this.runStats.kills += 1; this.save.totalKills += 1;
      this.runStats.combo += 1; this.runStats.comboTimer = 3.2;
      this.advanceBounty('kill', 1);
      if (this.runStats.combo > 0 && this.runStats.combo % 12 === 0) {
        this.feverTimer = 5.0;
        Audio.feverStart?.();
        this.spawnShockwave(this.player.x, this.player.y, 145, '#ff9f1c');
        this.showBanner('FIRE BOOST! 2X COINS', '#ff9f1c', 2.2);
      }
      if (e.isBig && !this.hitStop) this.hitStop = 0.028;
      const comboBonus = Math.min(2, 1 + Math.floor(this.runStats.combo / 5) * 0.25);
      const pts = Math.round(e.score * comboBonus);
      this.gainScore(pts, e.x, e.y);

      if (this.runMods.vampEmber) {
        this.runStats.soulKills += 1;
        if (this.runStats.soulKills >= 6) {
          this.runStats.soulKills = 0;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6);
          this.addFloatText(this.player.x, this.player.y - 28, '+6 HP', '#80ed99', 15);
        }
      }

      if (e.type === 'boss') {
        this.runStats.bossDefeated = true;
        this.hitStop = 0.085;
        this.addTrauma(1.0);
        Audio.explosion();
        Audio.bossVictory();
        this.spawnShockwave(e.x, e.y, 180, '#ffd166');
        this.checkAch('night_5');
        this.showBanner(`${e.name} DEFEATED!`, '#ffd166', 3.0);
        SDK.happytime();
        SDK.track('progression_completed', { step_id: 'boss', step_index: this.night, duration_sec: Math.round(this.runElapsedSec || 0) });
        for (let i = 0; i < 12; i++) this.spawnDrop('coin', e.x, e.y);
        for (let i = 0; i < e.gems; i++) this.spawnDrop('gem', e.x, e.y);
        this.spawnChest(e.x, e.y, true);
      } else {
        if (e.isBig) { this.spawnShockwave(e.x, e.y, 60, e.eyeColor); this.addTrauma(0.28); }
        if (Math.random() < 0.72 || e.isBig) {
          const baseCnt = e.isBig ? 2 + (this.currentEvent.coinMult > 1.3 ? 1 : 0) : 1;
          const cnt = this.feverTimer > 0 ? baseCnt * 2 : baseCnt;
          for (let i = 0; i < cnt; i++) this.spawnDrop('coin', e.x, e.y);
        }
        if (e.gems > 0) this.spawnDrop('gem', e.x, e.y);
        if (Math.random() < 0.16) this.spawnDrop('wood', e.x, e.y);
        if (Math.random() < 0.08 && this.resources.berries < CONFIG.MAX_BERRIES) this.spawnDrop('berry', e.x, e.y);
      }

      for (let i = 0; i < (e.type === 'boss' ? 30 : (e.isBig ? 14 : 9)); i++) {
        this.spawnParticle(e.x, e.y, (Math.random() - 0.5) * 190, (Math.random() - 0.5) * 190, 0.45, e.isBig ? 5.5 : 3.8, e.eyeColor);
      }
      if (this.save.totalKills >= 50) this.checkAch('slayer_50');
    }

    hurtPlayer(dmg) {
      if (this.player.invuln > 0) return;
      this.player.hp = Math.max(0, this.player.hp - dmg);
      this.player.invuln = 0.65; this.hurtFlash = 1;
      this.addTrauma(0.45);
      Audio.playerHurt();
      this.addFloatText(this.player.x, this.player.y - 32, `-${Math.round(dmg)}`, '#ff4d6d', 17);
      if (this.player.hp <= 0) this.triggerGameOver('CONSUMED BY THE DARK');
    }

    updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
        if (pr.isBomb) {
          const u = Math.max(0, Math.min(1, 1 - pr.life / pr.maxLife));
          if (pr.sx !== undefined) {
            pr.x = pr.sx + (pr.tx - pr.sx) * u;
            pr.y = pr.sy + (pr.ty - pr.sy) * u;
          }
          // Smoke & spark fuse trail along real parabolic bomb height!
          if (!this.save.lowFx && Math.random() < dt * 28) {
            const arcH = Math.sin(u * Math.PI) * 86;
            this.spawnParticle(pr.x, pr.y - arcH, (Math.random() - 0.5) * 26, -16 - Math.random() * 20, 0.32, Math.random() < 0.4 ? 3.2 : 4.5, Math.random() < 0.4 ? '#ff9f1c' : 'rgba(130,126,122,0.55)');
          }
          if (pr.life <= 0) {
            const ix = pr.tx !== undefined ? pr.tx : pr.x;
            const iy = pr.ty !== undefined ? pr.ty : pr.y;
            Audio.explosion(); this.addTrauma(0.38);
            this.spawnCrater(ix, iy, pr.aoeR * 0.65, 9);
            // Stylized red/crimson splash droplets + tiny impact sparks (zero expanding circle!)
            const splashCols = ['#dc2626', '#991b1b', '#ff4d6d', '#b91c1c'];
            for (let k = 0; k < 22; k++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 65 + Math.random() * 190;
              this.spawnParticle(ix, iy, Math.cos(a) * spd, Math.sin(a) * spd - 12, 0.46 + Math.random() * 0.16, 3.6 + Math.random() * 3.2, splashCols[k % splashCols.length]);
            }
            for (let k = 0; k < 10; k++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 80 + Math.random() * 145;
              this.spawnParticle(ix, iy, Math.cos(a) * spd, Math.sin(a) * spd - 18, 0.34, 3.0 + Math.random() * 2.2, k % 2 === 0 ? '#ffd166' : '#ff7b00');
            }
            for (const e of [...this.enemies]) {
              if (Math.hypot(e.x - ix, e.y - iy) < pr.aoeR + e.r) {
                this.damageEnemy(e, pr.dmg, true);
                const ang = Math.atan2(e.y - iy, e.x - ix);
                const kb = e.type === 'boss' ? 0 : (e.isBig ? 5 : 42);
                e.x += Math.cos(ang) * kb; e.y += Math.sin(ang) * kb;
              }
            }
            this.projectiles.splice(i, 1);
          }
          continue;
        }
        if (pr.life <= 0) { this.projectiles.splice(i, 1); continue; }
        if (pr.fromEnemy) {
          if (Math.hypot(pr.x - this.player.x, pr.y - this.player.y) < pr.r + this.player.r) {
            this.hurtPlayer(pr.dmg); this.projectiles.splice(i, 1);
          }
        } else {
          for (const e of [...this.enemies]) {
            if (Math.hypot(pr.x - e.x, pr.y - e.y) < pr.r + e.r) {
              const effDmg = (pr.isArrow && e.arrowResist) ? Math.round(pr.dmg * (1 - e.arrowResist)) : pr.dmg;
              this.damageEnemy(e, effDmg, Boolean(pr.flaming));
              this.projectiles.splice(i, 1); break;
            }
          }
        }
      }
    }

    spawnDrop(kind, x, y) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 90;
      this.drops.push({ kind, x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 26, phase: Math.random() * Math.PI * 2 });
    }

    addCoins(amount, x, y) {
      this.resources.coins += amount;
      this.runStats.earnedCoins += amount;
      this.save.totalCoins += amount;
      this.spawnCoinOrb(x, y, Math.min(5, Math.max(1, Math.ceil(amount / 4))));
      if (this.save.totalCoins >= 500) this.checkAch('rich_500');
      this.addFloatText(x, y, `+${amount}G`, '#ffd166', 17);
    }

    notifyFull(label) {
      const now = performance.now();
      if (now - this.lastFullToastAt < 1800) return;
      this.lastFullToastAt = now;
      this.addFloatText(this.player.x, this.player.y - 34, `${label} FULL`, '#ffd166', 13);
    }

    updateDrops(dt) {
      const magR = this.hero.stats.magnet + (this.save.upgrades.magnet || 0) * 24;
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.life -= dt;
        d.vx *= Math.pow(0.06, dt); d.vy *= Math.pow(0.06, dt);
        const dist = Math.hypot(this.player.x - d.x, this.player.y - d.y);
        if (dist < magR) {
          const pull = (1 - dist / magR) * 520 + 180;
          const ang = Math.atan2(this.player.y - d.y, this.player.x - d.x);
          d.vx += Math.cos(ang) * pull * dt * 8; d.vy += Math.sin(ang) * pull * dt * 8;
        }
        d.x += d.vx * dt; d.y += d.vy * dt;

        if (dist < 28) {
          if (d.kind === 'coin') {
            const val = Math.max(1, Math.round(1 * this.runMods.coinMult));
            this.resources.coins += val; this.runStats.earnedCoins += val; this.save.totalCoins += val;
            this.spawnCoinOrb(d.x, d.y, 1);
            this.gainScore(10, d.x, d.y, `+${val}G`);
            if (this.save.totalCoins >= 500) this.checkAch('rich_500');
            Audio.coin();
          } else if (d.kind === 'gem') {
            this.resources.gems += 1; this.runStats.earnedGems += 1; Audio.gem();
            this.addFloatText(d.x, d.y - 18, '+1 GEM', '#4cc9f0', 17);
            this.gainScore(50, d.x, d.y, '+50');
          } else if (d.kind === 'wood') {
            if (this.resources.wood < CONFIG.MAX_WOOD) { this.resources.wood += 1; Audio.click(); }
            else this.notifyFull('WOOD');
          } else if (d.kind === 'stone') {
            if (this.resources.stone < CONFIG.MAX_STONE) { this.resources.stone += 1; Audio.click(); }
            else this.notifyFull('STONE');
          } else if (d.kind === 'berry') {
            if (this.resources.berries < CONFIG.MAX_BERRIES) { this.resources.berries += 1; Audio.berry(); }
            else if (this.player.hp < this.player.maxHp) {
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
              this.addFloatText(this.player.x, this.player.y - 34, '+12 HP', '#4ade80', 14);
              Audio.berry();
            } else {
              this.resources.coins += 3; this.runStats.earnedCoins += 3; this.save.totalCoins += 3;
              this.spawnCoinOrb(d.x, d.y, 1);
              this.addFloatText(this.player.x, this.player.y - 34, 'MAX → +3G', '#ffd166', 13);
              Audio.coin();
            }
          }
          this.drops.splice(i, 1);
          continue;
        }
        if (d.life <= 0) this.drops.splice(i, 1);
      }
    }

    spawnChest(x, y, rare = false) {
      const maxD = (this.currentPlayableRadius || CONFIG.PLAYABLE_RADIUS) - 70;
      const isClear = (cx, cy) => {
        if (Math.hypot(cx, cy) < 195) return false;
        for (const t of this.world.trees) if (t.alive && Math.hypot(cx - t.x, cy - t.y) < t.r + 48) return false;
        for (const r of this.world.rocks) if (r.alive && Math.hypot(cx - r.x, cy - r.y) < r.r + 46) return false;
        for (const c of this.world.crates) if (c.alive && Math.hypot(cx - c.x, cy - c.y) < c.r + 42) return false;
        for (const p of this.world.pads) if (Math.hypot(cx - p.x, cy - p.y) < 74) return false;
        for (const w of this.world.puddles) if (Math.hypot(cx - w.x, cy - w.y) < Math.max(w.rx, w.ry) + 46) return false;
        return true;
      };
      let bx = x, by = y;
      const d0 = Math.hypot(bx, by);
      if (d0 > maxD) { bx = (bx / d0) * maxD; by = (by / d0) * maxD; }
      if (!isClear(bx, by)) {
        let found = false;
        for (let tries = 0; tries < 60 && !found; tries++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 260 + Math.random() * (maxD - 260);
          const tx = Math.cos(ang) * dist, ty = Math.sin(ang) * dist;
          if (isClear(tx, ty)) { bx = tx; by = ty; found = true; }
        }
      }
      this.chests.push({ x: bx, y: by, rare, progress: 0 });
    }

    updateChests(dt) {
      for (let i = this.chests.length - 1; i >= 0; i--) {
        const c = this.chests[i];
        if (Math.hypot(this.player.x - c.x, this.player.y - c.y) < 58) {
          c.progress += dt * 1.3;
          if (c.progress >= 1) {
            this.chests.splice(i, 1);
            this.openMysteryChest(c.rare, c.x, c.y);
          }
        } else c.progress = Math.max(0, c.progress - dt * 0.5);
      }
    }

    openMysteryChest(rare, cx = this.player.x, cy = this.player.y) {
      Audio.chestOpen();
      this.runStats.chests += 1;
      this.advanceBounty('chest', 1);
      if (this.runStats.chests >= 3) this.checkAch('chest_3');

      const coins = Math.round((rare ? 34 : 18) + this.night * 5 + Math.random() * 10);
      const gems = rare ? 1 : (Math.random() < 0.25 + this.runMods.relicLuck ? 1 : 0);
      const wood = rare ? 6 : 4;
      const stone = rare ? 4 : 2;
      const heal = rare ? 28 : 18;

      this.resources.coins += coins;
      this.runStats.earnedCoins += coins;
      this.resources.gems += gems;
      this.runStats.earnedGems += gems;
      this.resources.wood = Math.min(CONFIG.MAX_WOOD, this.resources.wood + wood);
      this.resources.stone = Math.min(CONFIG.MAX_STONE, this.resources.stone + stone);
      this.save.totalCoins += coins;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      const maxF = this.maxFireFuel || CONFIG.FIRE_MAX_FUEL;
      this.fireFuel = Math.min(maxF, this.fireFuel + Math.round(maxF * 0.15));
      this.gainScore(rare ? 180 : 90, cx, cy);
      this.spawnCoinOrb(cx, cy - 14, rare ? 6 : 4);
      this.syncLiveProgress(true);

      if (!rare) {
        this.spawnShockwave(cx, cy, 85, '#ffd166');
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 75 + Math.random() * 125;
          this.spawnParticle(cx, cy, Math.cos(a) * spd, Math.sin(a) * spd - 35, 0.55, 4.2, i % 3 === 0 ? '#fff3b0' : (i % 2 === 0 ? '#ffd166' : '#f59e0b'));
        }
        this.addFloatText(cx, cy - 30, `+${coins}G  +${wood}W  +${stone}S`, '#ffd166', 16);
        this.ui.showToast(`Chest Loot: +${coins}G${gems ? ` +${gems} Gem` : ''} +${heal} HP`);
        return;
      }

      this.pendingChestReward = { rare, coins, gems, wood, stone, heal };
      this.screenState = 'modal';
      this.modalType = 'chest';
      this.keys = {};
      this.joyVec = { x: 0, y: 0, active: false };
      this.ui.openChestModal(this.pendingChestReward);
      SDK.gameplayStop();
    }

    claimChest(doubled = false) {
      if (doubled && this.pendingChestReward) {
        this.resources.coins += this.pendingChestReward.coins;
        this.runStats.earnedCoins += this.pendingChestReward.coins;
        this.resources.gems += this.pendingChestReward.gems;
        this.runStats.earnedGems += this.pendingChestReward.gems;
        this.save.totalCoins += this.pendingChestReward.coins;
        this.syncLiveProgress(true);
        Audio.gem();
      }
      this.pendingChestReward = null;
      this.screenState = 'playing';
      this.modalType = null;
      this.lastFrame = performance.now();
      this.ui.closeModal();
      SDK.gameplayStart();
    }

    spawnShockwave(x, y, r, color) { this.shockwaves.push({ x, y, r, color, life: 0.42, maxLife: 0.42 }); }
    spawnCrater(x, y, r, maxLife = 10) {
      if (this.craters.length > 10) this.craters.shift();
      this.craters.push({ x, y, r, life: maxLife, maxLife });
    }
    spawnParticle(x, y, vx, vy, maxLife, size, color) {
      if (this.particles.length > (this.save.lowFx ? 65 : 165)) return;
      this.particles.push({ x, y, vx, vy, life: maxLife, maxLife, size, color });
    }
    addFireFloat(text, color) {
      const now = performance.now();
      if (now - this.lastFireFloatAt < 480) return;
      this.lastFireFloatAt = now;
      this.addFloatText((Math.random() - 0.5) * 32, -52, text, color, 15);
    }
    addFloatText(x, y, text, color, size = 14) {
      // Smart vertical stagger prevents overlapping damage / fire / loot text pills!
      let fy = y;
      for (let pass = 0; pass < 5; pass++) {
        let hit = false;
        for (const ft of this.floatingTexts) {
          if (Math.abs(ft.x - x) < 54 && Math.abs(ft.y - fy) < 22) { fy -= 22; hit = true; }
        }
        if (!hit) break;
      }
      if (this.floatingTexts.length > 20) this.floatingTexts.shift();
      this.floatingTexts.push({ x, y: fy, text, color, size, life: 0.9, maxLife: 0.9 });
    }

    updateVfx(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.18, dt); pt.vy *= Math.pow(0.18, dt);
        pt.life -= dt; if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        this.shockwaves[i].life -= dt; if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
      }
      for (let i = this.craters.length - 1; i >= 0; i--) {
        this.craters[i].life -= dt; if (this.craters[i].life <= 0) this.craters.splice(i, 1);
      }
      for (let i = this.dashTrails.length - 1; i >= 0; i--) {
        this.dashTrails[i].life -= dt * 2.4; if (this.dashTrails[i].life <= 0) this.dashTrails.splice(i, 1);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 36 * dt; ft.life -= dt; if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
      // Flying screen-space score orbs into HUD top Score counter!
      for (let i = this.scoreOrbs.length - 1; i >= 0; i--) {
        const o = this.scoreOrbs[i];
        o.life -= dt;
        const p = 1 - Math.max(0, o.life / o.maxLife);
        o.x += (o.tx - o.x) * Math.min(1, dt * (3.5 + p * 8));
        o.y += (o.ty - o.y) * Math.min(1, dt * (3.5 + p * 8));
        if (o.life <= 0) this.scoreOrbs.splice(i, 1);
      }
      // Flying spinning Gold Coins arcing straight into exact top-right #hud-coins DOM chip!
      for (let i = this.coinOrbs.length - 1; i >= 0; i--) {
        const co = this.coinOrbs[i];
        co.t += dt;
        if (co.t >= co.dur) {
          this.coinOrbs.splice(i, 1);
          Audio.coinArrive();
          this.ui.pulseCoinBox?.();
        }
      }
    }

    checkAch(id) {
      const ach = Save.unlockAchievement(id);
      if (ach) this.ui.showToast(`Badge Unlocked: ${ach.name} (+${ach.rewardCoins}G)`);
    }

    triggerGameOver(reason) {
      if (this.screenState === 'gameover') return;
      this.screenState = 'gameover';
      this.modalType = null;
      this.keys = {};
      this.joyVec = { x: 0, y: 0, active: false };
      Audio.setNightMode(false);
      Audio.gameOver();

      this.newBestNight = this.night > this._preRunBestNight;
      this.newBestScore = this.runStats.score > this._preRunBestScore;
      this.save.runs += 1;
      SDK.flushPerfSample(true);
      this.syncLiveProgress(true);
      this._runActive = false;
      SDK.sendScore(this.runStats.score);
      SDK.levelFailed(this.night);
      SDK.track('progression_failed', { step_id: this.night <= 10 ? `night_${this.night}` : 'night_10_plus', step_index: this.night, phase: this.phase, reason_id: reason === 'THE CAMPFIRE WENT OUT' ? 'fire_out' : 'hp_zero', quest_idx: this.questIdx, revived: Boolean(this.runStats.revived), duration_sec: Math.round(this.runElapsedSec || 0) });
      SDK.gameplayStop();
      // Never stack a midgame ad on the same transition as the Rewarded Revive prompt on CrazyGames!
      if (this.runStats.revived || SDK.platform === 'playgama') SDK.requestInterstitialAd(this.save.runs);

      this.ui.closeBuildDrawer();
      this.ui.openGameOver(reason, this);
    }

    async reviveRun() {
      if (this.runStats.revived || this.screenState !== 'gameover') return false;
      const ok = await SDK.requestRewardedAd('Re-light Fire & Revive!', 'revive-run');
      if (!ok || this.screenState !== 'gameover') return false;
      this.runStats.revived = true;
      this._runActive = true;
      this.save.runs = Math.max(0, this.save.runs - 1);
      Save.save();

      this.fireFuel = 65;
      this.player.hp = Math.round(this.player.maxHp * 0.78);
      this.player.invuln = 2.5;
      this.spawnShockwave(this.player.x, this.player.y, 220, '#ffd166');
      for (const e of [...this.enemies]) {
        const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < 220) {
          e.x += Math.cos(ang) * 180; e.y += Math.sin(ang) * 180;
          this.damageEnemy(e, 35, true);
        }
      }
      Audio.stoke();
      this.screenState = 'playing';
      this.lastFrame = performance.now();
      this.ui.closeModal();
      this.showBanner('REVIVED! KEEP FIGHTING!', '#ffd166', 2.2);
      SDK.gameplayStart();
      return true;
    }

    async doubleEndCoins() {
      if (this.runStats.doubled || this.runStats.earnedCoins <= 0 || this.screenState !== 'gameover') return false;
      const bonus = Math.max(this.resources.coins, this.runStats.earnedCoins);
      const ok = await SDK.requestRewardedAd(`Double +${bonus} Total Earned Coins!`, 'double-end-coins');
      if (!ok || this.screenState !== 'gameover') return false;
      this.runStats.doubled = true;
      this.save.coins += bonus;
      this.save.totalCoins += bonus;
      Save.save();
      Audio.gem();
      this.ui.updateGameOverDouble(this.resources.coins + bonus);
      return true;
    }
  }

  window.LC.Game = LastCampfireGame;
})();
