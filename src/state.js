(function () {
  window.LC = window.LC || {};
  const { CONFIG, SDK } = window.LC;

  const DEFAULT_SAVE = {
    version: 1,
    coins: 0,
    gems: 0,
    bestNight: 0,
    bestScore: 0,
    totalKills: 0,
    totalCoins: 0,
    runs: 0,
    streak: 0,
    lastPlayDay: '',
    selectedHero: 'lumberjack',
    unlockedHeroes: ['lumberjack'],
    upgrades: {
      hearth: 0,
      axe: 0,
      boots: 0,
      vitality: 0,
      magnet: 0,
      sentinel: 0
    },
    achievements: [],
    muted: false,
    musicMuted: false,
    lowFx: false,
    reduceShake: false,
    tutorialDone: false,
    welcomeGiftClaimed: false,
    dailyGiftDay: '',
    bonusAdsDay: '',
    bonusAdsCount: 0,
    freeStartTower: false
  };

  class SaveManager {
    constructor() {
      this.data = this.clone(DEFAULT_SAVE);
      this.loaded = false;
    }

    clone(obj) {
      return JSON.parse(JSON.stringify(obj));
    }

    todayKey() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    safeInt(v) {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    }

    sanitize(raw) {
      const out = this.clone(DEFAULT_SAVE);
      if (!raw || typeof raw !== 'object') return out;
      out.coins = this.safeInt(raw.coins);
      out.gems = this.safeInt(raw.gems);
      out.bestNight = this.safeInt(raw.bestNight);
      out.bestScore = this.safeInt(raw.bestScore);
      out.totalKills = this.safeInt(raw.totalKills);
      out.totalCoins = this.safeInt(raw.totalCoins);
      out.runs = this.safeInt(raw.runs);
      out.streak = Math.min(365, this.safeInt(raw.streak));
      out.lastPlayDay = typeof raw.lastPlayDay === 'string' ? raw.lastPlayDay : '';
      out.muted = Boolean(raw.muted);
      out.musicMuted = Boolean(raw.musicMuted);
      out.lowFx = Boolean(raw.lowFx);
      out.reduceShake = Boolean(raw.reduceShake);
      out.tutorialDone = Boolean(raw.tutorialDone);
      out.welcomeGiftClaimed = Boolean(raw.welcomeGiftClaimed);
      out.dailyGiftDay = typeof raw.dailyGiftDay === 'string' ? raw.dailyGiftDay : '';
      out.bonusAdsDay = typeof raw.bonusAdsDay === 'string' ? raw.bonusAdsDay : '';
      out.bonusAdsCount = Math.min(20, this.safeInt(raw.bonusAdsCount));
      out.freeStartTower = Boolean(raw.freeStartTower);

      if (Array.isArray(raw.unlockedHeroes)) {
        const valid = new Set(CONFIG.HEROES.map((h) => h.id));
        const list = raw.unlockedHeroes.filter((id) => valid.has(id));
        if (!list.includes('lumberjack')) list.unshift('lumberjack');
        out.unlockedHeroes = Array.from(new Set(list));
      }
      if (typeof raw.selectedHero === 'string' && out.unlockedHeroes.includes(raw.selectedHero)) {
        out.selectedHero = raw.selectedHero;
      }
      if (raw.upgrades && typeof raw.upgrades === 'object') {
        CONFIG.META_UPGRADES.forEach((u) => {
          out.upgrades[u.id] = Math.min(u.max, Math.max(0, Math.floor(Number(raw.upgrades[u.id]) || 0)));
        });
      }
      if (Array.isArray(raw.achievements)) {
        const valid = new Set(CONFIG.ACHIEVEMENTS.map((a) => a.id));
        out.achievements = Array.from(new Set(raw.achievements.filter((id) => valid.has(id))));
      }
      return out;
    }

    async load() {
      const str = await SDK.loadData(CONFIG.SAVE_KEY);
      if (str) {
        try {
          this.data = this.sanitize(JSON.parse(str));
        } catch (_) {
          this.data = this.clone(DEFAULT_SAVE);
        }
      }
      this.lastStreakBonus = this.checkDailyStreak();
      this.loaded = true;
      return this.data;
    }

    checkDailyStreak() {
      const today = this.todayKey();
      if (this.data.lastPlayDay === today) return 0;
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yKey = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
      if (this.data.lastPlayDay === yKey) {
        this.data.streak = Math.min(30, this.data.streak + 1);
      } else {
        this.data.streak = 1;
      }
      this.data.lastPlayDay = today;
      const bonus = this.data.streak === 1 ? 0 : Math.min(100, this.data.streak * 15);
      if (bonus > 0) {
        this.data.coins += bonus;
        this.data.totalCoins += bonus;
      }
      this.save();
      return bonus;
    }

    save() {
      try {
        SDK.saveData(CONFIG.SAVE_KEY, JSON.stringify(this.data));
      } catch (_) {}
    }

    getUpgradeCost(id) {
      const u = CONFIG.META_UPGRADES.find((x) => x.id === id);
      if (!u) return Infinity;
      const lvl = this.data.upgrades[id] || 0;
      if (lvl >= u.max) return Infinity;
      return Math.round((u.baseCost * Math.pow(u.scale, lvl)) / 5) * 5;
    }

    buyUpgrade(id) {
      const u = CONFIG.META_UPGRADES.find((x) => x.id === id);
      if (!u) return false;
      const lvl = this.data.upgrades[id] || 0;
      if (lvl >= u.max) return false;
      const cost = this.getUpgradeCost(id);
      if (this.data.coins < cost) return false;
      this.data.coins -= cost;
      this.data.upgrades[id] = lvl + 1;
      this.save();
      return true;
    }

    unlockOrSelectHero(id) {
      const hero = CONFIG.HEROES.find((h) => h.id === id);
      if (!hero) return { ok: false, reason: 'missing' };
      if (this.data.unlockedHeroes.includes(id)) {
        this.data.selectedHero = id;
        this.save();
        return { ok: true, selected: true };
      }
      if (this.data.coins < hero.costCoins || this.data.gems < hero.costGems) {
        return { ok: false, reason: 'funds' };
      }
      this.data.coins -= hero.costCoins;
      this.data.gems -= hero.costGems;
      this.data.unlockedHeroes.push(id);
      this.data.selectedHero = id;
      this.save();
      return { ok: true, unlocked: true };
    }

    unlockAchievement(id) {
      if (this.data.achievements.includes(id)) return null;
      const ach = CONFIG.ACHIEVEMENTS.find((a) => a.id === id);
      if (!ach) return null;
      this.data.achievements.push(id);
      this.data.coins += ach.rewardCoins;
      this.data.gems += ach.rewardGems;
      this.data.totalCoins += ach.rewardCoins;
      this.save();
      return ach;
    }

    resetAll() {
      this.data = this.clone(DEFAULT_SAVE);
      this.save();
      return this.data;
    }
  }

  window.LC.Save = new SaveManager();
})();
