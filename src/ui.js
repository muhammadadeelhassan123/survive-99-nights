(function () {
  window.LC = window.LC || {};
  const { CONFIG, Save, Audio, SDK, Sprites } = window.LC;

  // Clean, distinct, crisp vector icons (fixed magnet, wood log, boulder, hammer, music, controls!)
  const ICONS = {
    flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.7 2.2c.4 2.7-1.4 4.8-2.8 6.4-.8.9-1.6 2.1-1.6 3.5 0 2.3 1.7 4 3.9 4 2.4 0 4.3-2 4.3-4.6 0-2-1-3.8-2.4-5.4 3.2 1.4 5.4 4.7 5.4 8.3 0 4.2-3.4 7.4-7.6 7.4S4.4 18.6 4.4 14.4c0-4.4 3.4-8.4 8.3-12.2z"/></svg>',
    coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#f59e0b" stroke="#78350f" stroke-width="1.6"/><circle cx="12" cy="12" r="6.4" fill="#fde047" stroke="#d97706" stroke-width="1.2"/><path d="M12 8l1.2 2.4 2.6.4-1.9 1.8.4 2.6L12 14l-2.3 1.2.4-2.6-1.9-1.8 2.6-.4L12 8z" fill="#b45309"/></svg>',
    gem: '<svg viewBox="0 0 24 24"><path d="M12 2.2 20 8.5 12 21.8 4 8.5 12 2.2z" fill="#06b6d4" stroke="#083344" stroke-width="1.5"/><path d="M12 2.2 16 8.5 12 21.8 8 8.5 12 2.2z" fill="#67e8f9"/><path d="M8 8.5h8L12 2.2 8 8.5z" fill="#cffafe"/></svg>',
    wood: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="8" rx="3.5" fill="#92400e" stroke="#451a03" stroke-width="1.6"/><path d="M6 10.5h9M6 13.5h7" stroke="#d97706" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="18" cy="12" rx="2.8" ry="3.8" fill="#fcd34d" stroke="#78350f" stroke-width="1.3"/><circle cx="18" cy="12" r="1" fill="#92400e"/></svg>',
    stone: '<svg viewBox="0 0 24 24"><path d="M5 17 3.5 11 8 5.5 16 6l4.5 6.5-3 6L10 19.5 5 17z" fill="#64748b" stroke="#1e293b" stroke-width="1.6"/><path d="M8 5.5 16 6l2 5-6 1.5L7 9.5 8 5.5z" fill="#cbd5e1"/><path d="M10 12.5l3 2.5 2.5-1.5" stroke="#facc15" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>',
    berry: '<svg viewBox="0 0 24 24"><circle cx="8.5" cy="14.5" r="4.6" fill="#e11d48" stroke="#4c0519" stroke-width="1.3"/><circle cx="15.5" cy="13.5" r="4.6" fill="#fb7185" stroke="#4c0519" stroke-width="1.3"/><circle cx="12" cy="16.8" r="4.2" fill="#be123c" stroke="#4c0519" stroke-width="1.2"/><circle cx="7.2" cy="13" r="1.2" fill="#ffe4e6"/><circle cx="14.2" cy="12" r="1.2" fill="#ffe4e6"/><path d="M12 10c0-3.2 2.5-5.5 5.5-5.5-.8 3-2.8 5-5.5 5.5z" fill="#22c55e" stroke="#14532d" stroke-width="1.2"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7-4.5-9.2-8.7C1.1 8.8 3.2 5 6.8 5c2.1 0 3.7 1.1 5.2 2.8C13.5 6.1 15.1 5 17.2 5c3.6 0 5.7 3.8 4 7.3C19 16.5 12 21 12 21z"/></svg>',
    axe: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 19.5 13.8 10.7l1.8 1.8L6.8 21.3z"/><path d="M14.2 3.2c2.8 1.4 5 3.6 6.4 6.4-2.1 1.7-4.4 2.7-6.7 2.8l-3.4-3.4c.1-2.3 1.1-4.1 3.7-5.8z"/></svg>',
    boot: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4h6.5v7.5l6.5 3.5V19.5H5V16l1.5-12z"/></svg>',
    // Genuine unmistakable Horseshoe Magnet with red/silver poles & sparkles!
    magnet: '<svg viewBox="0 0 24 24"><path d="M5 4h4.5v7.5a2.5 2.5 0 0 0 5 0V4H19v7.5a7 7 0 0 1-14 0V4z" fill="#ef4444" stroke="#450a0a" stroke-width="1.5"/><rect x="5" y="4" width="4.5" height="3.2" fill="#e2e8f0"/><rect x="14.5" y="4" width="4.5" height="3.2" fill="#e2e8f0"/><path d="M12 18.5l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" fill="#fde047"/></svg>',
    turret: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5 4.5 9h3v6H5l-1 5h16l-1-5h-2.5V9h3L12 2.5z"/></svg>',
    hammer: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 7.5 8.5 3h7L18 5.5l-2.5 2.5-2-2H10L7.5 8.5 4 7.5zm6.5 2.5h3v11h-3z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5 4 5.5v6c0 5.2 3.4 9.5 8 10.8 4.6-1.3 8-5.6 8-10.8v-6l-8-3z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m13 2-9 12h6l-1 8 9-12h-6l1-8z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v3h3v3a4 4 0 0 1-4 4h-.5A5.5 5.5 0 0 1 13 16.9V19h3v2H8v-2h3v-2.1A5.5 5.5 0 0 1 7.5 13H7a4 4 0 0 1-4-4V6h3V3zm0 5H5v1a2 2 0 0 0 2 2h.1A6 6 0 0 1 6 8zm12 0a6 6 0 0 1-1.1 3H17a2 2 0 0 0 2-2V8h-1z"/></svg>',
    crown: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 18 2 7l5.5 4.5L12 5l4.5 6.5L22 7l-1 11H3zm1 2h16v2H4v-2z"/></svg>',
    score: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.1L21.5 9l-4.8 4.6 1.2 6.6L12 17l-5.9 3.2 1.2-6.6L2.5 9l6.6-.9L12 2z"/></svg>',
    shop: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 5h16l-1.5 5h-13L4 5zm1 7h14v8H5v-8zm4 2v4h6v-4H9z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4" width="4.8" height="16" rx="2"/><rect x="13.7" y="4" width="4.8" height="16" rx="2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4.2c0-.9 1-1.4 1.8-1l11.2 7.8c.7.5.7 1.5 0 2L8.3 20.8c-.8.4-1.8-.1-1.8-1V4.2z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.18"/><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 16a1.35 1.35 0 1 1 0-2.7 1.35 1.35 0 0 1 0 2.7zm1.55-5.6c-.55.45-.7.75-.7 1.45v.35h-1.8v-.55c0-1.1.4-1.85 1.15-2.45l.8-.65c.4-.3.65-.65.65-1.1 0-.78-.63-1.35-1.52-1.35-.86 0-1.46.48-1.66 1.25l-1.78-.45C9.04 7.12 10.37 6 12.15 6c1.95 0 3.35 1.18 3.35 2.88 0 1.05-.52 1.88-1.95 2.82z" fill="currentColor"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 9.5h3.8L12.5 5.5v13l-4.7-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" fill="currentColor"/><path d="M16 8.8a4.5 4.5 0 0 1 0 6.4M18.8 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 9.5h3.8L12.5 5.5v13l-4.7-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z" fill="currentColor"/><path d="M15.8 9.2l5.4 5.6M21.2 9.2l-5.4 5.6" stroke="#fb7185" stroke-width="2.5" stroke-linecap="round"/></svg>',
    music: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.6A4 4 0 1 0 14 17V7h5V3h-7z"/></svg>',
    shake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="4" width="10" height="16" rx="2"/><path d="M3 9l-1 3 1 3M21 9l1 3-1 3"/></svg>',
    dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h14M13 6l6 6-6 6"/></svg>',
    pistol: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 8h15l2 2-1.2 2H15l-1 2.2H9.5l-.6-2.2H6.5L5.2 18H2.2l1.6-6.2L3 8zm14-2h3v2h-3z"/></svg>',
    scatter: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 11h17l3-1v3l-3 1H12.5l-1.5 4H7.5l1.2-4H3.5L2 11zm18-3.5 2 1v1l-2-.5z"/><circle cx="21" cy="7" r="1.2" fill="#fb923c"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14.5 3a9 9 0 1 0 6.5 14.5A7.5 7.5 0 0 1 14.5 3z"/></svg>',
    chest: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H3V8zm0 5h7v2h4v-2h7v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6z"/></svg>',
    gift: '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="4.5" rx="1.4" fill="#ef4444" stroke="#450a0a" stroke-width="1.2"/><rect x="4.5" y="12" width="15" height="9.2" rx="1.5" fill="#dc2626" stroke="#450a0a" stroke-width="1.2"/><rect x="10.4" y="8" width="3.2" height="13.2" fill="#fde047"/><rect x="3" y="9.2" width="18" height="2" fill="#fde047"/><path d="M12 8C9.8 8 6.8 6.8 7.2 4.6 7.5 3.1 9.8 3.2 12 6.8 14.2 3.2 16.5 3.1 16.8 4.6 17.2 6.8 14.2 8 12 8z" fill="#facc15" stroke="#854d0e" stroke-width="1.1"/></svg>'
  };

  class UIController {
    constructor() {
      this.game = null;
      this.activePad = null;
      this.activePadMaxDist = 165;
      this.shopTab = 'upgrades';
      this.shopReturnTo = null;
      this.lastGameOverReason = 'THE CAMPFIRE WENT OUT';
      this.bannerHideTimeout = null;
      this.toastTimeout = null;
      this.cache();
      this.injectStaticIcons();
      this.bind();
    }

    cache() {
      this.el = {
        titleScreen: document.getElementById('screen-title'),
        hud: document.getElementById('hud'),
        modalBackdrop: document.getElementById('modal-backdrop'),
        modalBox: document.getElementById('modal-box'),
        buildDrawer: document.getElementById('build-drawer'),
        banner: document.getElementById('event-banner'),
        toast: document.getElementById('toast'),
        titleCoins: document.getElementById('title-coins'),
        titleGems: document.getElementById('title-gems'),
        titleBest: document.getElementById('title-best'),
        titleScore: document.getElementById('title-score'),
        titleStreak: document.getElementById('title-streak'),
        btnFreeBonus: document.getElementById('btn-free-bonus'),
        titleHeroImg: document.getElementById('title-hero-img'),
        titleHeroName: document.getElementById('title-hero-name'),
        titleHeroRole: document.getElementById('title-hero-role'),
        hudNight: document.getElementById('hud-night'),
        hudPhase: document.getElementById('hud-phase'),
        hudPhaseBar: document.getElementById('hud-phase-bar'),
        hudScore: document.getElementById('hud-score'),
        hudHpFill: document.getElementById('hud-hp-fill'),
        hudHpText: document.getElementById('hud-hp-text'),
        hudFireFill: document.getElementById('hud-fire-fill'),
        hudFireText: document.getElementById('hud-fire-text'),
        hudWood: document.getElementById('hud-wood'),
        hudStone: document.getElementById('hud-stone'),
        hudBerry: document.getElementById('hud-berry'),
        hudCoins: document.getElementById('hud-coins'),
        hudGems: document.getElementById('hud-gems'),
        hudCombo: document.getElementById('hud-combo'),
        hudComboText: document.getElementById('hud-combo-text'),
        hudComboFill: document.getElementById('hud-combo-fill'),
        titleHeroProg: document.getElementById('title-hero-prog'),
        titleHeroProgFill: document.getElementById('title-hero-prog-fill'),
        titleHeroProgLbl: document.getElementById('title-hero-prog-lbl'),
        questCard: document.getElementById('quest-card'),
        questIcon: document.getElementById('quest-icon'),
        questTitle: document.getElementById('quest-title'),
        questHint: document.getElementById('quest-hint'),
        questProg: document.getElementById('quest-prog'),
        questFill: document.getElementById('quest-fill'),
        questSteps: document.getElementById('quest-steps'),
        bossBar: document.getElementById('boss-bar'),
        bossName: document.getElementById('boss-name'),
        bossHpText: document.getElementById('boss-hp-text'),
        bossHpFill: document.getElementById('boss-hp-fill'),
        buildBadge: document.getElementById('build-badge'),
        btnMute: document.getElementById('btn-mute'),
        btnTitleMute: document.getElementById('btn-title-mute'),
        btnStoke: document.getElementById('btn-stoke'),
        btnBerry: document.getElementById('btn-berry'),
        btnDash: document.getElementById('btn-dash'),
        btnDashCd: document.getElementById('dash-cd-overlay'),
        joyZone: document.getElementById('joy-zone'),
        joyKnob: document.getElementById('joy-knob'),
        buildBtn: document.getElementById('btn-build-quick')
      };
    }

    injectStaticIcons() {
      // Single source of truth for ALL SVG icons in DOM!
      document.querySelectorAll('[data-icon]').forEach((node) => {
        const key = node.getAttribute('data-icon');
        if (ICONS[key]) node.innerHTML = ICONS[key];
      });
    }

    bind() {
      document.getElementById('btn-play')?.addEventListener('click', () => {
        if (!this.game) return;
        Audio.unlock();
        this.game.startNewRun();
      });
      document.getElementById('btn-shop')?.addEventListener('click', () => { Audio.unlock(); Audio.click(); this.openShop('upgrades'); });
      document.getElementById('btn-heroes-title')?.addEventListener('click', () => { Audio.unlock(); Audio.click(); this.openShop('heroes'); });
      document.getElementById('btn-achievements')?.addEventListener('click', () => { Audio.unlock(); Audio.click(); this.openAchievements(); });
      document.getElementById('btn-help-title')?.addEventListener('click', () => { Audio.unlock(); Audio.click(); this.openHelp(); });
      document.getElementById('btn-free-bonus')?.addEventListener('click', () => { Audio.unlock(); Audio.click(); this.openFreeBonusModal(); });
      document.getElementById('btn-pause')?.addEventListener('click', () => { if (!this.game) return; Audio.click(); this.game.pauseGame(); });
      document.getElementById('title-hero-card')?.addEventListener('click', () => { Audio.unlock(); Audio.click(); this.openShop('heroes'); });

      const toggleMute = () => {
        Audio.unlock();
        Save.data.muted = !Save.data.muted;
        Save.save();
        Audio.setMuted(Save.data.muted);
        this.syncMuteIcons();
      };
      this.el.btnMute.addEventListener('click', toggleMute);
      this.el.btnTitleMute.addEventListener('click', toggleMute);

      this.el.btnStoke.addEventListener('click', () => { if (!this.game) return; Audio.unlock(); this.game.stokeFire(); });
      this.el.btnBerry.addEventListener('click', () => { if (!this.game) return; Audio.unlock(); this.game.eatBerry(); });
      this.el.btnDash.addEventListener('click', () => { if (!this.game) return; Audio.unlock(); this.game.triggerDash(); });
      document.querySelectorAll('.wep-btn').forEach((btn) => {
        btn.addEventListener('click', () => { Audio.unlock(); this.game?.selectWeapon(btn.getAttribute('data-wep')); });
      });
      this.el.buildBtn.addEventListener('click', () => { if (!this.game) return; Audio.unlock(); this.openSmartBuildDrawer(); });

      this.setupJoystick();
    }

    openSmartBuildDrawer() {
      if (this.activePad) { this.closeBuildDrawer(); return; }
      if (this.game.nearestPad) { this.openBuildDrawer(this.game.nearestPad); return; }
      const p = this.game.player;
      const empties = this.game.world.pads.filter((pd) => !pd.building);
      const list = empties.length ? empties : this.game.world.pads;
      let best = list[0], bd = Infinity;
      for (const pd of list) {
        const d = Math.hypot(pd.x - p.x, pd.y - p.y);
        if (d < bd) { bd = d; best = pd; }
      }
      this.openBuildDrawer(best);
    }

    setupJoystick() {
      let origin = null, activeId = null;
      const maxR = 40;
      const zone = this.el.joyZone, knob = this.el.joyKnob;
      const move = (cx, cy) => {
        if (!origin) return;
        let dx = cx - origin.x, dy = cy - origin.y;
        const d = Math.hypot(dx, dy);
        if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        if (!this.game) return;
        this.game.joyVec.x = dx / maxR; this.game.joyVec.y = dy / maxR; this.game.joyVec.active = true;
      };
      const end = () => {
        origin = null; activeId = null;
        knob.style.transform = 'translate(0px, 0px)';
        if (this.game) { this.game.joyVec.x = 0; this.game.joyVec.y = 0; this.game.joyVec.active = false; }
      };
      zone.addEventListener('pointerdown', (e) => {
        Audio.unlock(); activeId = e.pointerId;
        const rect = zone.getBoundingClientRect();
        origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        zone.setPointerCapture(e.pointerId); move(e.clientX, e.clientY);
      });
      zone.addEventListener('pointermove', (e) => { if (e.pointerId === activeId) move(e.clientX, e.clientY); });
      zone.addEventListener('pointerup', (e) => { if (e.pointerId === activeId) end(); });
      zone.addEventListener('pointercancel', end);
    }

    attachGame(game) {
      this.game = game;
      Audio.setMuted(Save.data.muted);
      Audio.setMusicMuted(Save.data.musicMuted);
      this.syncMuteIcons();
      this.refreshTitleStats();
    }

    syncMuteIcons() {
      const icon = Save.data.muted ? ICONS.soundOff : ICONS.soundOn;
      this.el.btnMute.innerHTML = icon;
      this.el.btnTitleMute.innerHTML = icon;
    }

    showScreen(name) {
      if (name === 'title') {
        this.el.titleScreen.classList.remove('hidden');
        this.el.hud.classList.add('hidden');
        this.closeModal();
      } else {
        this.el.titleScreen.classList.add('hidden');
        this.el.hud.classList.remove('hidden');
      }
    }

    refreshTitleStats() {
      this.el.titleCoins.textContent = Save.data.coins;
      this.el.titleGems.textContent = Save.data.gems;
      this.el.titleBest.textContent = Save.data.bestNight > 0 ? `BEST N${Save.data.bestNight}` : 'BEST --';
      this.el.titleScore.textContent = `${Save.data.bestScore}`;
      const today = Save.todayKey();
      const canDaily = Save.data.dailyGiftDay !== today;
      const usedBonusToday = Save.data.bonusAdsDay === today ? Save.data.bonusAdsCount : 0;
      const canExtraAd = !SDK.hideRewarded && usedBonusToday < 5;
      if (this.el.btnFreeBonus) {
        this.el.btnFreeBonus.classList.remove('ready', 'calm', 'hidden');
        if (canDaily && !SDK.hideRewarded) {
          this.el.titleStreak.textContent = 'DAILY GIFT';
          this.el.btnFreeBonus.classList.add('ready');
        } else if (canExtraAd) {
          this.el.titleStreak.textContent = 'BONUS +60G';
          this.el.btnFreeBonus.classList.add('ready');
        } else {
          this.el.titleStreak.textContent = `DAY ${Save.data.streak || 1}`;
          this.el.btnFreeBonus.classList.add('calm');
        }
      } else {
        this.el.titleStreak.textContent = `STREAK ${Save.data.streak}D`;
      }
      const hero = CONFIG.HEROES.find((h) => h.id === Save.data.selectedHero) || CONFIG.HEROES[0];
      if (this.el.titleHeroImg) this.el.titleHeroImg.src = Sprites.path(`hero_${hero.id}`);
      if (this.el.titleHeroName) this.el.titleHeroName.textContent = hero.name;
      if (this.el.titleHeroRole) this.el.titleHeroRole.textContent = `${hero.role} · ${hero.weapon}`;
      // Next-hero unlock progress bar right on Home hero card!
      if (this.el.titleHeroProg && this.el.titleHeroProgFill && this.el.titleHeroProgLbl) {
        const nextHero = CONFIG.HEROES.find((h) => !Save.data.unlockedHeroes.includes(h.id));
        this.el.titleHeroProg.classList.remove('hidden');
        if (nextHero) {
          const pct = Math.max(0, Math.min(100, Math.round((Save.data.coins / Math.max(1, nextHero.costCoins)) * 100)));
          this.el.titleHeroProgFill.style.width = `${pct}%`;
          this.el.titleHeroProgLbl.textContent = `Next: ${nextHero.name.split(' ')[0]} · ${Save.data.coins}/${nextHero.costCoins}G`;
        } else {
          this.el.titleHeroProgFill.style.width = '100%';
          this.el.titleHeroProgLbl.textContent = 'All 5 Heroes Unlocked!';
        }
      }
    }

    syncHud(game) {
      this.el.hudNight.textContent = `NIGHT ${game.night}`;
      const pLabel = game.phase === 'day' ? 'DAY'
        : game.phase === 'twilight' ? 'DUSK'
          : game.phase === 'dawn' ? 'DAWN'
            : (game.currentEvent.id === 'clear' ? 'NIGHT' : game.currentEvent.label);
      this.el.hudPhase.textContent = `${pLabel} · ${Math.max(0, Math.ceil(game.phaseTimer))}s`;
      this.el.hudPhase.style.color = game.phase === 'day' ? '#ffd166'
        : game.phase === 'twilight' ? '#f4a261'
          : game.phase === 'dawn' ? '#fff3b0'
            : game.currentEvent.color;

      const phasePct = Math.max(0, Math.min(100, (game.phaseTimer / Math.max(1, game.phaseDuration)) * 100));
      this.el.hudPhaseBar.style.width = `${phasePct}%`;
      this.el.hudPhaseBar.style.background = game.phase === 'day' ? '#ffd166'
        : game.phase === 'twilight' ? '#ff7b00' : game.currentEvent.color;

      if (this.el.hudScore) this.el.hudScore.textContent = `${game.runStats.displayScore}`;

      const hpPct = Math.max(0, Math.min(100, (game.player.hp / game.player.maxHp) * 100));
      this.el.hudHpFill.style.width = `${hpPct}%`;
      this.el.hudHpText.textContent = `${Math.ceil(game.player.hp)}/${game.player.maxHp}`;

      const maxF = game.maxFireFuel || CONFIG.FIRE_MAX_FUEL;
      const firePct = Math.max(0, Math.min(100, (game.fireFuel / maxF) * 100));
      const warmOn = firePct >= 70;
      this.el.hudFireFill.style.width = `${firePct}%`;
      this.el.hudFireText.textContent = warmOn ? `${Math.ceil(firePct)}% · +SPD` : `${Math.ceil(firePct)}%`;
      this.el.hudFireFill.classList.toggle('low', firePct < 26);
      this.el.hudFireFill.classList.toggle('warm', warmOn);

      this.el.hudWood.textContent = game.resources.wood;
      this.el.hudStone.textContent = game.resources.stone;
      this.el.hudBerry.textContent = game.resources.berries;
      this.el.hudCoins.textContent = game.resources.coins;
      this.el.hudGems.textContent = game.resources.gems;

      if (game.feverTimer > 0) {
        if (this.el.hudComboText) this.el.hudComboText.textContent = `2X FIRE x${Math.max(12, game.runStats.combo)}!`;
        if (this.el.hudComboFill) this.el.hudComboFill.style.width = `${Math.max(0, Math.min(100, (game.feverTimer / 5.0) * 100))}%`;
        this.el.hudCombo.classList.add('fever');
        this.el.hudCombo.classList.remove('hidden');
      } else if (game.runStats.combo >= 2) {
        const mod = game.runStats.combo % 12;
        if (this.el.hudComboText) this.el.hudComboText.textContent = `x${game.runStats.combo} COMBO (${mod}/12)`;
        if (this.el.hudComboFill) this.el.hudComboFill.style.width = `${Math.max(8, (mod / 12) * 100)}%`;
        this.el.hudCombo.classList.remove('fever');
        this.el.hudCombo.classList.remove('hidden');
      } else {
        this.el.hudCombo.classList.remove('fever');
        this.el.hudCombo.classList.add('hidden');
      }

      const activeBoss = game.enemies.find((e) => e.type === 'boss');
      if (this.el.questCard) {
        if (activeBoss) {
          this.el.questCard.classList.add('hidden');
        } else if (game.night === 1 && game.questIdx < CONFIG.ONBOARDING_QUESTS.length) {
          const q = CONFIG.ONBOARDING_QUESTS[game.questIdx];
          this.el.questCard.classList.remove('hidden', 'wave-mode');
          this.el.questIcon.innerHTML = ICONS[q.icon] || ICONS.spark;
          this.el.questTitle.textContent = q.title;
          this.el.questHint.textContent = `${q.hint} · Reward: +${q.rewardCoins}G`;
          const curP = Math.min(q.target, game.questProg);
          this.el.questProg.textContent = `${curP}/${q.target}`;
          this.el.questFill.style.width = `${(curP / q.target) * 100}%`;
          this.el.questSteps.innerHTML = CONFIG.ONBOARDING_QUESTS.map((_, i) =>
            `<span class="q-dot ${i < game.questIdx ? 'done' : (i === game.questIdx ? 'active' : '')}">${i < game.questIdx ? '✓' : i + 1}</span>`
          ).join('');
        } else if (game.bounty && !game.bountyDone) {
          this.el.questCard.classList.remove('hidden');
          this.el.questCard.classList.add('wave-mode');
          this.el.questSteps.innerHTML = '';
          this.el.questIcon.innerHTML = ICONS[game.bounty.icon] || ICONS.spark;
          this.el.questTitle.textContent = game.bounty.title;
          this.el.questHint.textContent = `${game.bounty.hint} · +${game.bounty.rewardCoins}G${game.bounty.rewardGems ? ` +${game.bounty.rewardGems}◆` : ''}`;
          const bp = Math.min(game.bounty.target, game.bountyProg || 0);
          this.el.questProg.textContent = `${bp}/${game.bounty.target}`;
          this.el.questFill.style.width = `${(bp / game.bounty.target) * 100}%`;
        } else {
          this.el.questCard.classList.remove('hidden');
          this.el.questCard.classList.add('wave-mode');
          this.el.questSteps.innerHTML = '';
          this.el.questIcon.innerHTML = game.phase === 'night' ? ICONS.flame : ICONS.hammer;
          if (game.phase === 'night') {
            this.el.questTitle.textContent = `Survive Night ${game.night}`;
            this.el.questHint.textContent = `Hero Lv.${game.heroLevel || 1} · ${game.enemies.length} beasts active`;
            this.el.questProg.textContent = `${Math.max(0, Math.ceil(game.phaseTimer))}s`;
            this.el.questFill.style.width = `${Math.max(0, 100 - (game.phaseTimer / game.phaseDuration) * 100)}%`;
          } else {
            this.el.questTitle.textContent = `Prepare · Night ${game.night}`;
            this.el.questHint.textContent = `Hero Lv.${game.heroLevel || 1} (+ATK/+HP) · Build Defenses`;
            this.el.questProg.textContent = `${Math.max(0, Math.ceil(game.phaseTimer))}s`;
            this.el.questFill.style.width = `${Math.max(0, (game.phaseTimer / game.phaseDuration) * 100)}%`;
          }
        }
      }

      const canBuildAny = game.world.pads.some((p) => !p.building)
        && CONFIG.BUILD_TYPES.some((bt) => game.canAffordBuild(bt.id, 0));
      this.el.btnStoke.classList.toggle('ready', game.resources.wood > 0 && game.fireFuel < 85);
      this.el.btnBerry.classList.toggle('ready', game.resources.berries > 0 && game.player.hp < game.player.maxHp);
      this.el.buildBtn.classList.toggle('ready', Boolean(game.nearestPad) || canBuildAny);
      if (this.el.buildBadge) this.el.buildBadge.classList.toggle('hidden', !canBuildAny);
      const warmDash = game.isWarmthActive ? (game.isWarmthActive() ? 0.80 : 1) : 1;
      const dashPct = Math.max(0, Math.min(100, (game.player.dashCd / (1.65 * game.runMods.dashCdMult * warmDash)) * 100));
      this.el.btnDashCd.style.height = `${dashPct}%`;

      if (this.el.bossBar) {
        if (activeBoss) {
          this.el.bossBar.classList.remove('hidden');
          document.body.classList.add('has-boss');
          this.el.bossName.textContent = activeBoss.name;
          this.el.bossHpText.textContent = `${Math.max(0, Math.ceil(activeBoss.hp))}/${activeBoss.maxHp}`;
          this.el.bossHpFill.style.width = `${Math.max(0, Math.min(100, (activeBoss.hp / activeBoss.maxHp) * 100))}%`;
        } else {
          this.el.bossBar.classList.add('hidden');
          document.body.classList.remove('has-boss');
        }
      }
      this.layoutMobileHud();
    }

    layoutMobileHud() {
      const qc = this.el.questCard;
      const bn = this.el.banner;
      const cb = this.el.hudCombo;
      const bb = this.el.bossBar;
      const isShortLand = window.innerHeight <= 455 && window.innerWidth > window.innerHeight;
      if (window.innerWidth > 640 && !isShortLand) {
        if (qc) qc.style.top = '';
        if (bn) bn.style.top = '';
        if (cb) cb.style.top = '';
        if (bb) bb.style.top = '';
        return;
      }
      const anchor = isShortLand
        ? document.querySelector('.hud-bars')
        : document.querySelector('.hud-center-stack');
      let y = anchor ? Math.ceil(anchor.getBoundingClientRect().bottom) + (isShortLand ? 4 : 6) : 92;
      if (qc && !qc.classList.contains('hidden')) {
        qc.style.top = `${y}px`;
        y = Math.ceil(qc.getBoundingClientRect().bottom) + (isShortLand ? 3 : 5);
      }
      if (bn && bn.classList.contains('show') && !bn.classList.contains('hidden')) {
        bn.style.top = `${y}px`;
        y = Math.ceil(bn.getBoundingClientRect().bottom) + (isShortLand ? 3 : 5);
      }
      if (cb && !cb.classList.contains('hidden')) {
        cb.style.top = `${y}px`;
        y = Math.ceil(cb.getBoundingClientRect().bottom) + (isShortLand ? 3 : 5);
      }
      if (bb && !bb.classList.contains('hidden') && !isShortLand) {
        bb.style.top = `${y + 2}px`;
      } else if (bb && isShortLand) {
        bb.style.top = '';
      }
    }

    syncWeaponBar(activeId) {
      document.querySelectorAll('.wep-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-wep') === activeId);
      });
    }

    pulseCoinBox() {
      const chip = this.el.hudCoins?.closest('.res-chip');
      if (!chip) return;
      chip.classList.remove('coin-pop');
      void chip.offsetWidth;
      chip.classList.add('coin-pop');
    }

    showBanner(text, color, dur = 2.4) {
      let icon = ICONS.flame;
      if (/DAY/i.test(text)) icon = ICONS.sun;
      else if (/BLOOD/i.test(text)) icon = ICONS.moon;
      else if (/BOSS|HOLLOW/i.test(text)) icon = ICONS.crown;
      else if (/DESTROY|LOST/i.test(text)) icon = ICONS.shield;
      else if (/APPROACH|NIGHT/i.test(text)) icon = ICONS.moon;
      else if (/DAWN|SURVIVED/i.test(text)) icon = ICONS.sun;
      this.el.banner.innerHTML = `<span class="eb-icon" style="color:${color}">${icon}</span><span class="eb-text">${text}</span>`;
      this.el.banner.style.color = '#fff4dc';
      this.el.banner.style.borderColor = color;
      this.el.banner.classList.remove('hidden');
      this.el.banner.classList.add('show');
      document.body.classList.add('has-banner');
      this.layoutMobileHud();
      clearTimeout(this.bannerHideTimeout);
      this.bannerHideTimeout = setTimeout(() => {
        this.el.banner.classList.remove('show');
        document.body.classList.remove('has-banner');
        this.layoutMobileHud();
      }, dur * 1000);
    }

    showToast(text) {
      this.el.toast.textContent = text;
      this.el.toast.classList.add('show');
      clearTimeout(this.toastTimeout);
      this.toastTimeout = setTimeout(() => this.el.toast.classList.remove('show'), 3200);
    }

    openBuildDrawer(pad) {
      this.activePad = pad;
      const g = this.game;
      this.activePadMaxDist = Math.max(165, Math.hypot(g.player.x - pad.x, g.player.y - pad.y) + 95);
      const d = this.el.buildDrawer;

      if (pad.building) {
        const b = pad.building;
        const def = CONFIG.BUILD_TYPES.find((x) => x.id === b.type);
        const maxLv = def.maxLevel || 10;
        const canUpg = b.level < maxLv;
        const upgCost = g.getBuildCost(b.type, b.level);
        const canAfford = canUpg && g.canAffordBuild(b.type, b.level);
        const needsRepair = b.hp < b.maxHp;

        d.innerHTML = `
          <div class="build-head">
            <span class="bh-left"><img class="bh-thumb" src="${Sprites.path(def.sprite)}" alt="" /> ${def.name} · LV ${b.level}/${maxLv}</span>
            <button class="build-close" id="bd-close" aria-label="Close">${ICONS.close}</button>
          </div>
          <div class="build-role-line">HP ${Math.ceil(b.hp)}/${b.maxHp} · ${def.desc}</div>
          <div class="build-upg-row">
            <button class="gbtn gbtn-gold ${canAfford ? '' : 'disabled'}" id="bd-upgrade" ${canAfford ? '' : 'disabled'}>
              ${canUpg ? `UPGRADE LV ${b.level + 1} (${upgCost.wood}W · ${upgCost.stone}S · ${upgCost.coins}G)` : 'MAX LEVEL'}
            </button>
            ${needsRepair ? `
              <button class="gbtn gbtn-green ${g.resources.wood >= 2 ? '' : 'disabled'}" id="bd-repair" ${g.resources.wood >= 2 ? '' : 'disabled'}>
                REPAIR (2W)
              </button>
            ` : ''}
          </div>
        `;
        d.classList.remove('hidden', 'has-8');
        document.body.classList.add('drawer-open');
        document.getElementById('bd-close').onclick = () => this.closeBuildDrawer();
        const upgBtn = document.getElementById('bd-upgrade');
        if (upgBtn) upgBtn.onclick = () => { if (g.upgradeStructure(pad)) this.closeBuildDrawer(); };
        const repBtn = document.getElementById('bd-repair');
        if (repBtn) repBtn.onclick = () => { if (g.repairStructure(pad)) this.closeBuildDrawer(); };
        return;
      }

      const hasAnyTower = g.world.pads.some((p) => p.building && p.building.type === 'turret');
      const offerFreeTower = !SDK.hideRewarded && !g.runStats.freeTowerUsed && !hasAnyTower;
      const freeTowerCard = offerFreeTower ? `
        <button class="build-item free-ad" id="bd-free-tower" title="Watch an ad to place your first Watchtower for free!">
          <img class="bi-thumb" src="${Sprites.path('turret')}" alt="Watchtower" />
          <strong>Watchtower</strong>
          <small>FIRST TOWER</small>
          <em>${SDK.hasRewardedAds ? 'FREE (AD)' : 'FREE!'}</em>
        </button>
      ` : '';

      const cards = freeTowerCard + CONFIG.BUILD_TYPES.map((def) => {
        const afford = g.canAffordBuild(def.id, 0);
        const costParts = [`${def.wood}W`, `${def.stone}S`];
        if (def.coins > 0) costParts.push(`${def.coins}G`);
        return `
          <button class="build-item ${afford ? '' : 'disabled'}" data-build="${def.id}" title="${def.desc}" ${afford ? '' : 'disabled'}>
            <img class="bi-thumb" src="${Sprites.path(def.sprite)}" alt="${def.name}" />
            <strong>${def.name}</strong>
            <small>${def.role}</small>
            <em>${costParts.join(' · ')}</em>
          </button>
        `;
      }).join('');

      d.innerHTML = `
        <div class="build-head">
          <span>${pad.rubble ? 'REBUILD' : 'BUILD'}</span>
          <button class="build-close" id="bd-close" aria-label="Close">${ICONS.close}</button>
        </div>
        <div class="build-grid ${offerFreeTower ? 'cols-8' : ''}">${cards}</div>
      `;
      d.classList.remove('hidden');
      d.classList.toggle('has-8', offerFreeTower);
      document.body.classList.add('drawer-open');
      document.getElementById('bd-close').onclick = () => this.closeBuildDrawer();
      const ftBtn = document.getElementById('bd-free-tower');
      if (ftBtn) ftBtn.onclick = async () => {
        ftBtn.disabled = true;
        const ok = await SDK.requestRewardedAd('Free First Watchtower!', 'free-tower');
        if (!ok) { if (ftBtn.isConnected) ftBtn.disabled = false; return; }
        g.runStats.freeTowerUsed = true;
        g.placeStructure(pad, 'turret', true);
        Audio.upgrade();
        this.closeBuildDrawer();
        this.showToast('Free Watchtower Built!');
      };
      d.querySelectorAll('[data-build]').forEach((btn) => {
        btn.onclick = () => {
          if (g.placeStructure(pad, btn.getAttribute('data-build'))) this.closeBuildDrawer();
        };
      });
    }

    closeBuildDrawer() {
      this.activePad = null;
      this.activePadMaxDist = 165;
      this.el.buildDrawer.classList.add('hidden');
      document.body.classList.remove('drawer-open');
    }

    openModal(html) {
      this.el.modalBox.innerHTML = html;
      this.el.modalBackdrop.classList.remove('hidden');
    }

    closeModal() {
      this.el.modalBackdrop.classList.add('hidden');
      this.el.modalBox.innerHTML = '';
      if (this.game && (this.game.modalType === 'confirmQuit' || this.game.modalType === 'help')) {
        this.game.modalType = null;
      }
    }

    closeSubModal() {
      if (this.shopReturnTo === 'gameover' && this.game && this.game.screenState === 'gameover') {
        this.shopReturnTo = null;
        this.openGameOver(this.lastGameOverReason, this.game);
        return;
      }
      this.shopReturnTo = null;
      this.closeModal();
      this.refreshTitleStats();
    }

    openDawnDraft(survivedNight, perks) {
      const cards = perks.map((p) => `
        <button class="perk-card rarity-${p.rarity}" data-perk="${p.id}">
          <span class="perk-rarity">${p.rarity.toUpperCase()}</span>
          <span class="perk-icon">${ICONS[p.icon] || ICONS.spark}</span>
          <strong>${p.name}</strong>
          <span class="perk-tag">${p.tag}</span>
          <small>${p.desc}</small>
          <span class="perk-cta">SELECT</span>
        </button>
      `).join('');

      this.openModal(`
        <div class="modal-rivets"></div>
        <div class="modal-kicker">NIGHT ${survivedNight} COMPLETE · LV.${survivedNight + 1}</div>
        <h2 class="modal-title">PICK A POWER-UP</h2>
        <p class="modal-sub">Level Up! +12% Power · +14 HP · +2.5% Speed · +6% Defense</p>
        <div class="perk-grid">${cards}</div>
      `);

      this.el.modalBox.querySelectorAll('[data-perk]').forEach((btn) => {
        btn.onclick = () => this.game.selectDawnPerk(btn.getAttribute('data-perk'));
      });
    }

    openChestModal(reward) {
      const rows = [
        `<span class="loot-pill gold">+${reward.coins} Coins</span>`,
        reward.gems > 0 ? `<span class="loot-pill gem">+${reward.gems} Gem${reward.gems > 1 ? 's' : ''}</span>` : '',
        `<span class="loot-pill">+${reward.wood} Wood</span>`,
        `<span class="loot-pill">+${reward.stone} Stone</span>`,
        `<span class="loot-pill heal">+${reward.heal} HP &amp; Fire</span>`
      ].filter(Boolean).join('');

      this.openModal(`
        <div class="modal-rivets"></div>
        <img class="modal-hero-art" src="${Sprites.path('chest')}" alt="Chest" />
        <div class="modal-kicker">TREASURE CHEST</div>
        <h2 class="modal-title">BONUS LOOT!</h2>
        <div class="loot-row">${rows}</div>
        <div class="modal-actions">
          <button class="gbtn gbtn-gold" id="chest-claim">CLAIM</button>
          ${SDK.hideRewarded ? '' : `<button class="gbtn gbtn-green" id="chest-double">${SDK.hasRewardedAds ? '2X LOOT (AD)' : '2X BONUS'}</button>`}
        </div>
      `);

      document.getElementById('chest-claim').onclick = () => this.game.claimChest(false);
      const dblChestBtn = document.getElementById('chest-double');
      if (dblChestBtn) dblChestBtn.onclick = async () => {
        dblChestBtn.disabled = true;
        const ok = await SDK.requestRewardedAd('Double Rare Chest Loot!', 'double-chest-loot');
        if (ok) this.game.claimChest(true);
        else if (dblChestBtn.isConnected) dblChestBtn.disabled = false;
      };
    }

    openPause() {
      this.openModal(`
        <div class="modal-rivets"></div>
        <h2 class="modal-title">PAUSED</h2>
        <div class="pause-stats">
          <div><span>NIGHT</span><strong>${this.game.night}</strong></div>
          <div><span>SCORE</span><strong>${this.game.runStats.score}</strong></div>
          <div><span>COINS</span><strong>${this.game.resources.coins}</strong></div>
        </div>
        <div class="toggle-grid">
          <button class="toggle-tile ${Save.data.muted ? '' : 'on'}" id="p-mute">
            <span class="tt-icon">${Save.data.muted ? ICONS.soundOff : ICONS.soundOn}</span>
            <span>SFX</span><strong>${Save.data.muted ? 'OFF' : 'ON'}</strong>
          </button>
          <button class="toggle-tile ${Save.data.musicMuted ? '' : 'on'}" id="p-music">
            <span class="tt-icon">${ICONS.music}</span>
            <span>MUSIC</span><strong>${Save.data.musicMuted ? 'OFF' : 'ON'}</strong>
          </button>
          <button class="toggle-tile ${Save.data.lowFx ? '' : 'on'}" id="p-fx">
            <span class="tt-icon">${ICONS.spark}</span>
            <span>EFFECTS</span><strong>${Save.data.lowFx ? 'LOW' : 'HIGH'}</strong>
          </button>
          <button class="toggle-tile ${Save.data.reduceShake ? '' : 'on'}" id="p-shake">
            <span class="tt-icon">${ICONS.shake}</span>
            <span>SHAKE</span><strong>${Save.data.reduceShake ? 'OFF' : 'ON'}</strong>
          </button>
        </div>
        <div class="modal-actions col">
          <button class="gbtn gbtn-gold" id="p-resume">RESUME GAME</button>
          <button class="gbtn gbtn-dark" id="p-help">CONTROLS GUIDE</button>
          <button class="gbtn gbtn-ghost" id="p-quit">QUIT TO TITLE</button>
        </div>
      `);

      document.getElementById('p-resume').onclick = () => this.game.resumeGame();
      document.getElementById('p-mute').onclick = () => {
        Save.data.muted = !Save.data.muted; Save.save();
        Audio.setMuted(Save.data.muted); this.syncMuteIcons(); this.openPause();
      };
      document.getElementById('p-music').onclick = () => {
        Save.data.musicMuted = !Save.data.musicMuted; Save.save();
        Audio.setMusicMuted(Save.data.musicMuted); this.openPause();
      };
      document.getElementById('p-fx').onclick = () => { Save.data.lowFx = !Save.data.lowFx; Save.save(); this.openPause(); };
      document.getElementById('p-shake').onclick = () => { Save.data.reduceShake = !Save.data.reduceShake; Save.save(); this.openPause(); };
      document.getElementById('p-help').onclick = () => this.openHelp(true);
      document.getElementById('p-quit').onclick = () => this.openConfirmQuit();
    }

    openConfirmQuit() {
      this.game.modalType = 'confirmQuit';
      this.openModal(`
        <div class="modal-rivets"></div>
        <h2 class="modal-title">QUIT RUN?</h2>
        <p class="modal-sub">Coins from this run save after each morning or Game Over.</p>
        <div class="modal-actions">
          <button class="gbtn gbtn-gold" id="cq-cancel">KEEP PLAYING</button>
          <button class="gbtn gbtn-danger" id="cq-yes">QUIT</button>
        </div>
      `);
      document.getElementById('cq-cancel').onclick = () => this.openPause();
      document.getElementById('cq-yes').onclick = () => this.game.returnToTitle();
    }

    openHelp(returnToPause = false) {
      if (this.game) this.game.modalType = 'help';
      this.openModal(`
        <div class="modal-rivets"></div>
        <h2 class="modal-title">CONTROLS &amp; TIPS</h2>
        <div class="help-list">
          <div><kbd>WASD / Arrows</kbd><span>Move (Auto-chop &amp; auto-attack)</span></div>
          <div><kbd>Click</kbd><span>Attack / Build / Add Wood</span></div>
          <div><kbd>1 / 2 / 3</kbd><span>Switch: Axe / Pistol / Shotgun</span></div>
          <div><kbd>SPACE / SHIFT</kbd><span>Dash away from attacks</span></div>
          <div><kbd>B / E</kbd><span>Build / Upgrade menu</span></div>
          <div><kbd>F</kbd><span>Add Wood to fire</span></div>
          <div><kbd>Q / H</kbd><span>Eat Berry to heal HP</span></div>
          <div><kbd>ESC</kbd><span>Pause / Close menu</span></div>
        </div>
        <div class="modal-actions">
          <button class="gbtn gbtn-gold" id="help-close">GOT IT</button>
        </div>
      `);
      document.getElementById('help-close').onclick = () => {
        if (returnToPause) this.openPause(); else this.closeModal();
      };
    }

    openShop(tab = 'upgrades', returnTo = undefined) {
      if (returnTo !== undefined) this.shopReturnTo = returnTo;
      this.shopTab = tab;
      const d = Save.data;
      let body = '';

      if (tab === 'upgrades') {
        body = CONFIG.META_UPGRADES.map((u) => {
          const lvl = d.upgrades[u.id] || 0;
          const maxed = lvl >= u.max;
          const cost = Save.getUpgradeCost(u.id);
          const afford = !maxed && d.coins >= cost;
          const pips = Array.from({ length: u.max }, (_, i) => `<i class="pip ${i < lvl ? 'on' : ''}"></i>`).join('');
          return `
            <div class="shop-item">
              <span class="shop-icon">${ICONS[u.icon] || ICONS.spark}</span>
              <div class="shop-info">
                <strong>${u.name}</strong>
                <small>${u.desc} · <em>${u.perLvl}</em></small>
                <div class="pip-row">${pips}</div>
              </div>
              <button class="gbtn gbtn-sm ${maxed ? 'gbtn-dark' : (afford ? 'gbtn-gold' : 'disabled')}" data-upg="${u.id}" ${afford ? '' : 'disabled'}>
                ${maxed ? 'MAX' : `${cost} G`}
              </button>
            </div>
          `;
        }).join('');
      } else {
        body = `<div class="hero-card-grid">${CONFIG.HEROES.map((h) => {
          const owned = d.unlockedHeroes.includes(h.id);
          const selected = d.selectedHero === h.id;
          const afford = d.coins >= h.costCoins && d.gems >= h.costGems;
          const costText = h.costGems > 0 ? `${h.costCoins}G · ${h.costGems}◆` : `${h.costCoins}G`;
          const hpBar = Math.min(100, Math.round((h.stats.maxHp / 190) * 100));
          const spdBar = Math.min(100, Math.round((h.stats.speed / 280) * 100));
          const dmgBar = Math.min(100, Math.round((h.stats.attackDmg / 40) * 100));
          return `
            <div class="hero-card ${selected ? 'selected' : ''}">
              <div class="hc-top">
                <img class="hc-art" src="${Sprites.path(`hero_${h.id}`)}" alt="${h.name}" />
                <div class="hc-meta">
                  <strong>${h.name}</strong>
                  <span class="hc-role">${h.role} · ${h.weapon}</span>
                  <small>${h.perkText}</small>
                </div>
              </div>
              <div class="hc-stats">
                <div><span>HP</span><div class="sbar"><i style="width:${hpBar}%;background:#ff4d6d"></i></div></div>
                <div><span>SPD</span><div class="sbar"><i style="width:${spdBar}%;background:#2ec4b6"></i></div></div>
                <div><span>DMG</span><div class="sbar"><i style="width:${dmgBar}%;background:#ffb703"></i></div></div>
              </div>
              <button class="gbtn gbtn-sm ${selected ? 'gbtn-green' : (owned ? 'gbtn-dark' : (afford ? 'gbtn-gold' : 'disabled'))}" data-hero="${h.id}" ${!owned && !afford ? 'disabled' : ''}>
                ${selected ? 'EQUIPPED' : (owned ? 'SELECT' : costText)}
              </button>
            </div>
          `;
        }).join('')}</div>`;
      }

      this.openModal(`
        <div class="modal-rivets"></div>
        <div class="modal-head-row">
          <h2 class="modal-title">${tab === 'heroes' ? 'CHOOSE HERO' : 'CAMP UPGRADES'}</h2>
          <div class="modal-cur">
            <span class="cur-pill gold">${ICONS.coin}<b>${d.coins}</b></span>
            <span class="cur-pill gem">${ICONS.gem}<b>${d.gems}</b></span>
          </div>
        </div>
        <div class="tab-row">
          <button class="tab-btn ${tab === 'upgrades' ? 'active' : ''}" id="tab-upg">UPGRADES</button>
          <button class="tab-btn ${tab === 'heroes' ? 'active' : ''}" id="tab-heroes">HEROES (${CONFIG.HEROES.length})</button>
        </div>
        <div class="shop-list">${body}</div>
        <div class="modal-actions split-util">
          ${tab === 'upgrades' ? `<button class="gbtn gbtn-ghost gbtn-sm" id="shop-reset">RESET SAVE</button>` : '<span></span>'}
          <button class="gbtn gbtn-gold" id="shop-done">DONE</button>
        </div>
      `);

      document.getElementById('tab-upg').onclick = () => this.openShop('upgrades');
      document.getElementById('tab-heroes').onclick = () => this.openShop('heroes');
      document.getElementById('shop-done').onclick = () => this.closeSubModal();
      const rs = document.getElementById('shop-reset');
      if (rs) rs.onclick = () => this.openConfirmReset();

      this.el.modalBox.querySelectorAll('[data-upg]').forEach((btn) => {
        btn.onclick = () => { if (Save.buyUpgrade(btn.getAttribute('data-upg'))) { Audio.upgrade(); this.openShop('upgrades'); } };
      });
      this.el.modalBox.querySelectorAll('[data-hero]').forEach((btn) => {
        btn.onclick = () => {
          const res = Save.unlockOrSelectHero(btn.getAttribute('data-hero'));
          if (res.ok) { Audio.upgrade(); this.game.syncHero(); this.openShop('heroes'); }
        };
      });
    }

    openConfirmReset() {
      if (this.game) this.game.modalType = 'confirmReset';
      this.openModal(`
        <div class="modal-rivets"></div>
        <h2 class="modal-title">RESET ALL SAVE DATA?</h2>
        <p class="modal-sub">This deletes all coins, gems, heroes, upgrades &amp; best scores.</p>
        <div class="modal-actions">
          <button class="gbtn gbtn-gold" id="cr-cancel">KEEP PROGRESS</button>
          <button class="gbtn gbtn-danger" id="cr-yes">YES, RESET</button>
        </div>
      `);
      document.getElementById('cr-cancel').onclick = () => this.openShop('upgrades');
      document.getElementById('cr-yes').onclick = () => {
        Save.resetAll();
        this.game.syncHero();
        this.openShop('upgrades');
        this.showToast('Progress Reset');
      };
    }

    openAchievements() {
      const rows = CONFIG.ACHIEVEMENTS.map((a) => {
        const done = Save.data.achievements.includes(a.id);
        return `
          <div class="ach-item ${done ? 'done' : ''}">
            <span class="ach-badge">${done ? ICONS.trophy : '☆'}</span>
            <div class="shop-info">
              <strong>${a.name}</strong>
              <small>${a.desc}</small>
            </div>
            <span class="ach-reward">+${a.rewardCoins}G${a.rewardGems ? ` +${a.rewardGems}◆` : ''}</span>
          </div>
        `;
      }).join('');

      this.openModal(`
        <div class="modal-rivets"></div>
        <h2 class="modal-title">BADGES</h2>
        <div class="shop-list">${rows}</div>
        <div class="modal-actions">
          <button class="gbtn gbtn-gold" id="ach-done">CLOSE</button>
        </div>
      `);
      document.getElementById('ach-done').onclick = () => this.closeSubModal();
    }

    pulseTitleBank() {
      [this.el.titleCoins, this.el.titleGems].forEach((node) => {
        const pill = node?.closest('.cur-pill');
        if (!pill) return;
        pill.classList.remove('bank-pop');
        void pill.offsetWidth;
        pill.classList.add('bank-pop');
      });
    }

    openFreeBonusModal() {
      const today = Save.todayKey();
      const canDaily = Save.data.dailyGiftDay !== today;
      const usedToday = Save.data.bonusAdsDay === today ? Save.data.bonusAdsCount : 0;
      const leftToday = Math.max(0, 5 - usedToday);
      const dailyCoins = Math.min(150, 100 + Math.max(0, (Save.data.streak || 1) - 1) * 15);
      const dailyGems = (Save.data.streak || 1) >= 7 ? 2 : 1;

      const grantBankReward = (coins, gems, label, isDaily) => {
        if (isDaily) Save.data.dailyGiftDay = today;
        else {
          Save.data.bonusAdsDay = today;
          Save.data.bonusAdsCount = usedToday + 1;
        }
        Save.data.coins += coins;
        Save.data.gems += gems;
        Save.data.totalCoins += coins;
        Save.save();
        Audio.gem();
        this.refreshTitleStats();
        this.pulseTitleBank();
        this.showToast(`${label}: +${coins}G +${gems} Gem added to Bank!`);
      };

      const streakDay = Math.max(1, Save.data.streak || 1);
      const dispDay = ((streakDay - 1) % 7) + 1;
      const streakStrip = Array.from({ length: 7 }, (_, i) => {
        const dNum = i + 1;
        const done = dNum < dispDay || (dNum === dispDay && !canDaily);
        const cur = dNum === dispDay && canDaily;
        const rew = dNum === 7 ? '150G+' : `${Math.min(150, 100 + i * 15)}G`;
        return `<span class="sday ${done ? 'done' : (cur ? 'cur' : '')} ${dNum === 7 ? 'jackpot' : ''}"><b>D${dNum}</b><small>${done ? '✓' : rew}</small></span>`;
      }).join('');

      const bodyHtml = canDaily ? `
        <div class="go-crest">${ICONS.gift}</div>
        <h2 class="modal-title">DAILY BONUS!</h2>
        <div class="streak-strip">${streakStrip}</div>
        <p class="modal-sub">Day ${streakDay} gift — saved to your Home Bank (Upgrades &amp; Heroes)!</p>
        <div class="loot-row">
          <span class="loot-pill gold">${ICONS.coin}+${dailyCoins} Coins</span>
          <span class="loot-pill gem">${ICONS.gem}+${dailyGems} Gem${dailyGems > 1 ? 's' : ''}</span>
        </div>
        <div class="modal-actions col">
          ${!SDK.hideRewarded ? `<button class="gbtn gbtn-gold" id="gift-claim-daily">${SDK.hasRewardedAds ? 'WATCH AD &amp; CLAIM' : 'CLAIM DAILY BONUS'}</button>` : `<button class="gbtn gbtn-dark" disabled>ADS UNAVAILABLE</button>`}
          <button class="gbtn gbtn-ghost-box" id="gift-close">LATER</button>
        </div>
      ` : `
        <div class="go-crest">${ICONS.gift}</div>
        <h2 class="modal-title">EXTRA BONUS!</h2>
        <div class="streak-strip">${streakStrip}</div>
        <p class="modal-sub">Watch an ad for extra Home Bank coins &amp; gem (${leftToday}/5 left today).</p>
        <div class="loot-row">
          <span class="loot-pill gold">${ICONS.coin}+60 Coins</span>
          <span class="loot-pill gem">${ICONS.gem}+1 Gem</span>
        </div>
        <div class="modal-actions col">
          ${!SDK.hideRewarded && leftToday > 0 ? `<button class="gbtn gbtn-green" id="gift-watch-ad">${SDK.hasRewardedAds ? 'WATCH AD (+60G +1 GEM)' : 'CLAIM +60G +1 GEM'}</button>` : `<button class="gbtn gbtn-dark" disabled>COME BACK TOMORROW</button>`}
          <button class="gbtn gbtn-ghost-box" id="gift-close">CLOSE</button>
        </div>
      `;

      this.openModal(`<div class="modal-rivets"></div>${bodyHtml}`);
      document.getElementById('gift-close').onclick = () => this.closeSubModal();

      const cDaily = document.getElementById('gift-claim-daily');
      if (cDaily) cDaily.onclick = async () => {
        cDaily.disabled = true;
        const ok = await SDK.requestRewardedAd(`Daily Bonus: +${dailyCoins}G +${dailyGems} Gem!`, 'bonus-crate');
        if (!ok) { if (cDaily.isConnected) cDaily.disabled = false; return; }
        grantBankReward(dailyCoins, dailyGems, 'Daily Bonus', true);
        this.openFreeBonusModal();
      };

      const cAd = document.getElementById('gift-watch-ad');
      if (cAd) cAd.onclick = async () => {
        cAd.disabled = true;
        const ok = await SDK.requestRewardedAd('Extra Bonus: +60G +1 Gem!', 'bonus-crate');
        if (!ok) { if (cAd.isConnected) cAd.disabled = false; return; }
        grantBankReward(60, 1, 'Extra Bonus', false);
        this.openFreeBonusModal();
      };
    }

    openGameOver(reason, game) {
      this.lastGameOverReason = reason || 'THE CAMPFIRE WENT OUT';
      const newBestHtml = (game.newBestNight || game.newBestScore)
        ? `<div class="new-best-pill">${ICONS.crown} NEW BEST RECORD!</div>`
        : (Save.data.bestNight > game.night && Save.data.bestNight - game.night <= 3
          ? `<div class="modal-kicker" style="color:#ffd166;">SO CLOSE — ${Save.data.bestNight - game.night} night(s) from Best N${Save.data.bestNight}!</div>`
          : (Save.data.bestScore > game.runStats.score && Save.data.bestScore - game.runStats.score <= 300
            ? `<div class="modal-kicker" style="color:#ffd166;">SO CLOSE — ${Save.data.bestScore - game.runStats.score} pts from Best Score!</div>`
            : ''));
      const dblAmt = Math.max(game.resources.coins, game.runStats.earnedCoins);
      const isOut = this.lastGameOverReason.includes('FIRE');
      // One-tap affordable Meta Upgrade shortcut right on Game Over for instant progression!
      const quickUpg = CONFIG.META_UPGRADES.map((u) => {
        const lvl = Save.data.upgrades[u.id] || 0;
        const cost = Save.getUpgradeCost(u.id);
        return lvl < u.max && Save.data.coins >= cost ? { u, cost } : null;
      }).filter(Boolean).sort((a, b) => a.cost - b.cost)[0] || null;
      const quickUpgHtml = quickUpg
        ? `<button class="gbtn gbtn-green gbtn-sm quick-upg-btn" id="go-quick-upg">${ICONS[quickUpg.u.icon] || ICONS.spark}UPGRADE: ${quickUpg.u.name.toUpperCase()} (${quickUpg.cost}G)</button>`
        : '';

      this.openModal(`
        <div class="modal-rivets"></div>
        <div class="go-crest">${isOut ? ICONS.flame : ICONS.crown}</div>
        ${newBestHtml}
        <div class="modal-kicker danger">${this.lastGameOverReason}</div>
        <h2 class="modal-title go-title">NIGHT ${game.night}</h2>
        <div class="pause-stats">
          <div><span>SCORE</span><strong>${game.runStats.score}</strong></div>
          <div><span>KILLS</span><strong>${game.runStats.kills}</strong></div>
          <div><span>BEST</span><strong>N${Save.data.bestNight}</strong></div>
        </div>
        <div class="loot-row">
          <span class="loot-pill gold" id="go-coins">${ICONS.coin}+${game.resources.coins} Coins</span>
          ${game.resources.gems > 0 ? `<span class="loot-pill gem">${ICONS.gem}+${game.resources.gems} Gems</span>` : ''}
          <span class="loot-pill">${ICONS.chest}Chests: ${game.runStats.chests}</span>
        </div>
        <div class="modal-actions col">
          ${quickUpgHtml}
          <button class="gbtn gbtn-gold go-primary" id="go-retry">${ICONS.play}PLAY AGAIN</button>
          <div class="modal-row-split">
            ${!game.runStats.revived ? (SDK.hideRewarded ? '' : `<button class="gbtn gbtn-green gbtn-sm" id="go-revive">${SDK.hasRewardedAds ? 'REVIVE (AD)' : 'FREE REVIVE'}</button>`) : `<button class="gbtn gbtn-dark gbtn-sm" disabled>REVIVED</button>`}
            ${dblAmt > 0 && !game.runStats.doubled ? (SDK.hideRewarded ? '' : `<button class="gbtn gbtn-dark gbtn-sm" id="go-double">${SDK.hasRewardedAds ? `2X (+${dblAmt}G · AD)` : `2X (+${dblAmt}G)`}</button>`) : `<button class="gbtn gbtn-dark gbtn-sm" disabled>2X CLAIMED</button>`}
          </div>
          <div class="modal-row-split">
            <button class="gbtn gbtn-dark" id="go-shop">${ICONS.shop}UPGRADES</button>
            <button class="gbtn gbtn-ghost-box" id="go-home">TITLE SCREEN</button>
          </div>
        </div>
      `);

      const rev = document.getElementById('go-revive');
      if (rev) rev.onclick = async () => {
        rev.disabled = true;
        const ok = await game.reviveRun();
        if (!ok && rev.isConnected) rev.disabled = false;
      };
      const dbl = document.getElementById('go-double');
      if (dbl) dbl.onclick = async () => {
        dbl.disabled = true;
        const ok = await game.doubleEndCoins();
        if (!ok && dbl.isConnected) dbl.disabled = false;
      };
      const qu = document.getElementById('go-quick-upg');
      if (qu && quickUpg) qu.onclick = () => {
        if (Save.buyUpgrade(quickUpg.u.id)) {
          Audio.upgrade();
          this.showToast(`Upgraded ${quickUpg.u.name}!`);
          this.openGameOver(this.lastGameOverReason, game);
        }
      };
      document.getElementById('go-retry').onclick = () => game.startNewRun();
      document.getElementById('go-shop').onclick = () => this.openShop('upgrades', 'gameover');
      document.getElementById('go-home').onclick = () => game.returnToTitle();
    }

    openVictoryModal(game) {
      this.openModal(`
        <div class="modal-rivets"></div>
        <div class="go-crest">${ICONS.crown}</div>
        <div class="new-best-pill">${ICONS.trophy} LEGEND OF THE FOREST!</div>
        <h2 class="modal-title go-title">99 NIGHTS SURVIVED!</h2>
        <p class="modal-sub">You beat all 99 nights! Bonus reward added to your Home Bank.</p>
        <div class="loot-row">
          <span class="loot-pill gold">${ICONS.coin}+250 Coins</span>
          <span class="loot-pill gem">${ICONS.gem}+10 Gems</span>
        </div>
        <div class="modal-actions col">
          <button class="gbtn gbtn-gold go-primary" id="vic-endless">${ICONS.play}KEEP PLAYING (NIGHT 100+)</button>
          <button class="gbtn gbtn-dark" id="vic-home">TITLE SCREEN</button>
        </div>
      `);
      document.getElementById('vic-endless').onclick = () => game.continueAfter99();
      document.getElementById('vic-home').onclick = () => game.returnToTitle();
    }

    updateGameOverDouble(totalCoins) {
      const el = document.getElementById('go-coins');
      if (el) el.innerHTML = `${ICONS.coin}+${totalCoins} Coins (2X!)`;
      const dbl = document.getElementById('go-double');
      if (dbl) dbl.remove();
    }
  }

  window.LC.UI = new UIController();
  window.LC.ICONS = ICONS;
})();
