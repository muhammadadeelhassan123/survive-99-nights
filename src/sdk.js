(function () {
  window.LC = window.LC || {};

  // Multi-platform HTML5 SDK adapter (YouTube Playables, CrazyGames v3, Poki v2, Playgama Bridge v2, Standalone).
  // Strictly privacy-first: zero cookies, zero tracking, zero PII, static non-user rewardId strings only.
  class PlatformSDK {
    constructor() {
      this.expectedPlatform = window.LC_PLATFORM || 'standalone';
      this.platform = 'standalone';
      this.yt = null;
      this.cg = null;
      this.cgEnv = 'uninitialized';
      this.poki = null;
      this.pg = null;
      this._pgReady = false;
      this._pgLoaded = false;
      this._pgRewardCb = null;
      this._pgInterstitialCb = null;
      this.language = 'en';
      this.gameVersion = (window.LC.CONFIG && window.LC.CONFIG.VERSION) || '3.1.0';
      this._pgInLevel = false;
      this._perf = { windowStart: 0, activeMs: 0, frames: [], over50: 0, over100: 0, over250: 0, over500: 0, over1000: 0 };
      this.isYouTube = false;
      this.inYouTubeEnv = false;
      this._ytLoaded = false;
      this.audioEnabled = true;
      this.audioCallbacks = [];
      this.pauseCallbacks = [];
      this.resumeCallbacks = [];
      this.lastInterstitialAt = 0;
      this.interstitialCooldownMs = 65000;
      this._firstFrameSent = false;
      this._gameReadySent = false;
      this._loadingStarted = false;
      this._loadingStopped = false;
      this._gameplayActive = false;
      this._adBusy = false;
      this.initPromise = Promise.resolve();
      this.init();
      this._lifecycleQ = this.initPromise;
    }

    get hasRewardedAds() {
      if (this.platform === 'playgama') {
        return this._pgReady && Boolean(this.pg && this.pg.advertisement && this.pg.advertisement.isRewardedSupported);
      }
      return this.expectedPlatform !== 'standalone' || this.platform !== 'standalone';
    }

    get hideRewarded() {
      return this.platform === 'playgama' && !this.hasRewardedAds;
    }

    init() {
      try {
        // 1. YouTube Playables SDK (checks official ytgame.IN_PLAYABLES_ENV flag)
        if (window.ytgame && window.ytgame.IN_PLAYABLES_ENV !== false && window.ytgame.game && typeof window.ytgame.game.firstFrameReady === 'function') {
          this.yt = window.ytgame;
          this.isYouTube = true;
          this.inYouTubeEnv = window.ytgame.IN_PLAYABLES_ENV === true;
          this.platform = 'youtube';

          if (this.yt.system) {
            if (typeof this.yt.system.isAudioEnabled === 'function') {
              this.audioEnabled = !!this.yt.system.isAudioEnabled();
            }
            if (typeof this.yt.system.onAudioEnabledChange === 'function') {
              this.yt.system.onAudioEnabledChange((enabled) => {
                this.audioEnabled = !!enabled;
                this.audioCallbacks.forEach((cb) => cb(this.audioEnabled));
              });
            }
            if (typeof this.yt.system.onPause === 'function') {
              this.yt.system.onPause(() => {
                this._emitPause();
              });
            }
            if (typeof this.yt.system.onResume === 'function') {
              this.yt.system.onResume(() => {
                this._emitResume();
              });
            }
          }
          return;
        }

        // 2. CrazyGames HTML5 SDK v3 (respects environment, muteAudio, Data Module & happytime)
        if (window.CrazyGames && window.CrazyGames.SDK && typeof window.CrazyGames.SDK.init === 'function') {
          this.cg = window.CrazyGames.SDK;
          this.platform = 'crazygames';
          this.interstitialCooldownMs = 180000;
          this.initPromise = Promise.resolve(this.cg.init())
            .then(() => {
              this.cgEnv = this.cg.environment || 'disabled';
              if (!this._cgActive()) return;
              if (this.cg.game) {
                const applyCgSettings = (s) => {
                  if (!s || typeof s.muteAudio !== 'boolean') return;
                  const enabled = !s.muteAudio;
                  if (this.audioEnabled !== enabled) {
                    this.audioEnabled = enabled;
                    this.audioCallbacks.forEach((cb) => { try { cb(enabled); } catch (_) {} });
                  }
                };
                if (this.cg.game.settings) applyCgSettings(this.cg.game.settings);
                if (typeof this.cg.game.addSettingsChangeListener === 'function') {
                  this.cg.game.addSettingsChangeListener(applyCgSettings);
                }
              }
            })
            .catch(() => {
              this.cgEnv = 'disabled';
            });
          return;
        }

        // 3. Poki HTML5 SDK v2
        if (window.PokiSDK && typeof window.PokiSDK.init === 'function') {
          this.poki = window.PokiSDK;
          this.platform = 'poki';
          this.initPromise = Promise.resolve(this.poki.init()).catch(() => {});
          return;
        }

        // 4. Playgama Bridge SDK v2
        if (window.bridge && typeof window.bridge.initialize === 'function') {
          this.pg = window.bridge;
          this.platform = 'playgama';
          try { this.pg.gameVersion = this.gameVersion; } catch (_) {}
          this.initPromise = Promise.resolve(this.pg.initialize())
            .then(() => {
              this._pgReady = true;
              const ev = this.pg.EVENT_NAME || {};
              if (this.pg.platform) {
                if (typeof this.pg.platform.language === 'string' && this.pg.platform.language) {
                  this.language = this.pg.platform.language;
                }
                if (typeof this.pg.platform.isAudioEnabled === 'boolean') {
                  this.audioEnabled = this.pg.platform.isAudioEnabled;
                  if (!this.audioEnabled) {
                    this.audioCallbacks.forEach((cb) => { try { cb(false); } catch (_) {} });
                  }
                }
                if (typeof this.pg.platform.on === 'function') {
                  this.pg.platform.on(ev.AUDIO_STATE_CHANGED || 'audio_state_changed', (enabled) => {
                    const en = Boolean(enabled);
                    this.audioEnabled = en;
                    this.audioCallbacks.forEach((cb) => { try { cb(en); } catch (_) {} });
                  });
                  this.pg.platform.on(ev.PAUSE_STATE_CHANGED || 'pause_state_changed', (paused) => {
                    if (paused) this._emitPause();
                    else this._emitResume();
                  });
                }
              }
              if (this.pg.advertisement && typeof this.pg.advertisement.on === 'function') {
                this.pg.advertisement.on(ev.REWARDED_STATE_CHANGED || 'rewarded_state_changed', (state) => {
                  if (this._pgRewardCb) this._pgRewardCb(String(state || ''));
                });
                this.pg.advertisement.on(ev.INTERSTITIAL_STATE_CHANGED || 'interstitial_state_changed', (state) => {
                  if (this._pgInterstitialCb) this._pgInterstitialCb(String(state || ''));
                });
              }
            })
            .catch(() => {
              this._pgReady = false;
            });
          return;
        }
      } catch (_) {
        this.platform = 'standalone';
        this.isYouTube = false;
        this.yt = null;
        this.cg = null;
        this.poki = null;
        this.pg = null;
      }
    }

    _cgActive() {
      return this.platform === 'crazygames' && Boolean(this.cg) && (this.cgEnv === 'crazygames' || this.cgEnv === 'local');
    }

    _emitPause() {
      this.pauseCallbacks.forEach((cb) => { try { cb(); } catch (_) {} });
    }

    _emitResume() {
      this.resumeCallbacks.forEach((cb) => { try { cb(); } catch (_) {} });
    }

    _sanitizeRewardId(rewardId) {
      const clean = String(rewardId || 'bonus-reward').toLowerCase().replace(/[^a-z0-9\-_]/g, '').slice(0, 48);
      return clean || 'bonus-reward';
    }

    _showNotice(tag, title, sub, durationMs = 1200) {
      return new Promise((resolve) => {
        const existing = document.getElementById('lc-ad-preview');
        if (existing) existing.remove();

        const overlay = document.createElement('div');
        overlay.id = 'lc-ad-preview';
        overlay.className = 'lc-ad-preview';
        const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        overlay.innerHTML = `
          <div class="lc-ad-card">
            <div class="lc-ad-tag">${esc(tag)}</div>
            <div class="lc-ad-title">${esc(title)}</div>
            <div class="lc-ad-sub">${esc(sub)}</div>
            <div class="lc-ad-bar"><div class="lc-ad-fill"></div></div>
          </div>
        `;
        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('show'));

        setTimeout(() => {
          overlay.classList.remove('show');
          setTimeout(() => {
            overlay.remove();
            resolve();
          }, 180);
        }, durationMs);
      });
    }

    _enqueue(fn) {
      this._lifecycleQ = this._lifecycleQ.then(() => {
        try { fn(); } catch (_) {}
      }).catch(() => {});
    }

    loadingStart() {
      if (this._loadingStarted) return;
      this._loadingStarted = true;
      if (this.platform === 'crazygames' && this.cg && this.cg.game && typeof this.cg.game.loadingStart === 'function') {
        this._enqueue(() => { if (this._cgActive()) this.cg.game.loadingStart(); });
      }
    }

    loadingStop() {
      if (this._loadingStopped) return;
      this._loadingStopped = true;
      if (this.platform === 'crazygames' && this.cg && this.cg.game && typeof this.cg.game.loadingStop === 'function') {
        this._enqueue(() => { if (this._cgActive()) this.cg.game.loadingStop(); });
      } else if (this.platform === 'poki' && this.poki && typeof this.poki.gameLoadingFinished === 'function') {
        this._enqueue(() => this.poki.gameLoadingFinished());
      }
    }

    firstFrameReady() {
      if (this._firstFrameSent) return;
      this._firstFrameSent = true;
      try {
        if (this.isYouTube && this.yt.game && this.yt.game.firstFrameReady) {
          this.yt.game.firstFrameReady();
        }
      } catch (_) {}
    }

    gameReady() {
      if (this._gameReadySent) return;
      this._gameReadySent = true;
      try {
        if (this.isYouTube && this.yt.game && this.yt.game.gameReady) {
          this.yt.game.gameReady();
        } else if (this.platform === 'playgama') {
          this._enqueue(() => {
            if (this._pgReady && this.pg.platform && typeof this.pg.platform.sendMessage === 'function') {
              this.pg.platform.sendMessage('game_ready');
            }
          });
        }
      } catch (_) {}
    }

    reportLoadingProgress(pct) {
      if (this.platform === 'playgama' && this._pgReady && this.pg && typeof this.pg.setGameLoadingProgress === 'function') {
        try {
          const val = Math.max(0, Math.min(100, Math.round((pct || 0) * 100)));
          this.pg.setGameLoadingProgress(val);
        } catch (_) {}
      }
    }

    _pgSend(msg, opts) {
      if (this.platform !== 'playgama') return;
      this._enqueue(() => {
        if (this._pgReady && this.pg && this.pg.platform && typeof this.pg.platform.sendMessage === 'function') {
          if (opts !== undefined) this.pg.platform.sendMessage(msg, opts);
          else this.pg.platform.sendMessage(msg);
        }
      });
    }

    _sanitizeEventData(data) {
      if (!data || typeof data !== 'object') return undefined;
      const out = {};
      let count = 0;
      for (const [k, v] of Object.entries(data)) {
        if (count >= 24) break;
        const key = String(k).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40);
        if (!key) continue;
        if (typeof v === 'boolean') { out[key] = v; count += 1; }
        else if (typeof v === 'number' && Number.isFinite(v)) { out[key] = v; count += 1; }
        else if (typeof v === 'string') { out[key] = v.slice(0, 64); count += 1; }
      }
      return count > 0 ? out : undefined;
    }

    // Playgama-only bounded custom analytics adapter (zero PII, zero per-frame spam).
    track(eventName, data) {
      if (this.platform !== 'playgama') return;
      const name = String(eventName || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 48);
      if (!name) return;
      const payload = this._sanitizeEventData(data);
      this._enqueue(() => {
        if (this._pgReady && this.pg && this.pg.analytics && typeof this.pg.analytics.send === 'function') {
          if (payload) this.pg.analytics.send(name, payload);
          else this.pg.analytics.send(name);
        }
      });
    }

    resetPerfWindow() {
      const p = this._perf;
      p.windowStart = 0;
      p.activeMs = 0;
      p.frames.length = 0;
      p.over50 = 0;
      p.over100 = 0;
      p.over250 = 0;
      p.over500 = 0;
      p.over1000 = 0;
    }

    recordPerfFrame(frameMs) {
      if (this.platform !== 'playgama') return;
      if (!Number.isFinite(frameMs) || frameMs <= 0) return;
      // Ignore hidden/background gaps so tab switching never looks like a frozen frame.
      if (frameMs > 1500) {
        this.resetPerfWindow();
        return;
      }
      const p = this._perf;
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      if (!p.windowStart) p.windowStart = now;
      p.activeMs += frameMs;
      if (p.frames.length < 4000) p.frames.push(frameMs);
      if (frameMs > 50) p.over50 += 1;
      if (frameMs > 100) p.over100 += 1;
      if (frameMs > 250) p.over250 += 1;
      if (frameMs > 500) p.over500 += 1;
      if (frameMs > 1000) p.over1000 += 1;
      if (p.activeMs >= 30000) this.flushPerfSample(false);
    }

    flushPerfSample(force = false) {
      if (this.platform !== 'playgama') return;
      const p = this._perf;
      const minMs = force ? 10000 : 30000;
      if (p.activeMs < minMs || p.frames.length < 10) {
        if (force) this.resetPerfWindow();
        return;
      }
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const sorted = p.frames.slice().sort((a, b) => a - b);
      const n = sorted.length;
      const pick = (q) => sorted[Math.min(n - 1, Math.max(0, Math.floor((n - 1) * q)))];
      const round1 = (x) => Math.round(x * 10) / 10;
      const p50 = pick(0.50);
      const p90 = pick(0.90);
      const p95 = pick(0.95);
      const p99 = pick(0.99);
      const maxMs = sorted[n - 1];
      const fpsAvg = round1((n * 1000) / p.activeMs);
      const fpsP10 = p90 > 0 ? round1(Math.min(240, 1000 / p90)) : 0;
      const sample = {
        target_fps: 60,
        window_ms: Math.round(Math.max(p.activeMs, now - p.windowStart)),
        active_ms: Math.round(p.activeMs),
        frame_count: n,
        fps_avg: fpsAvg,
        fps_p10: fpsP10,
        frame_time_p50_ms: round1(p50),
        frame_time_p95_ms: round1(p95),
        frame_time_p99_ms: round1(p99),
        frame_time_max_ms: round1(maxMs),
        frames_over_50ms: p.over50,
        frames_over_100ms: p.over100,
        frames_over_250ms: p.over250,
        frames_over_500ms: p.over500,
        frames_over_1000ms: p.over1000,
        game_version: this.gameVersion
      };
      const perfObj = (typeof performance !== 'undefined') ? performance : null;
      if (perfObj && perfObj.memory && Number.isFinite(perfObj.memory.usedJSHeapSize) && perfObj.memory.usedJSHeapSize > 0) {
        sample.memory_measurement_supported = true;
        sample.memory_used_mb = round1(perfObj.memory.usedJSHeapSize / (1024 * 1024));
        sample.memory_measurement_type = 'js_heap_used';
      } else {
        sample.memory_measurement_supported = false;
      }
      this.resetPerfWindow();
      this.track('performance_sample', sample);
    }

    _pgPlacement(rewardId) {
      const id = this._sanitizeRewardId(rewardId);
      if (id === 'revive-run') return 'revive';
      if (id === 'double-end-coins') return 'double_coins';
      if (id === 'double-chest-loot') return 'double_chest';
      if (id === 'bonus-crate') return 'bonus_crate';
      if (id === 'free-tower') return 'free_tower';
      return id;
    }

    gameplayStart() {
      if (this._gameplayActive) return;
      this._gameplayActive = true;
      if (this.platform === 'crazygames' && this.cg && this.cg.game && typeof this.cg.game.gameplayStart === 'function') {
        this._enqueue(() => { if (this._cgActive()) this.cg.game.gameplayStart(); });
      } else if (this.platform === 'poki' && this.poki && typeof this.poki.gameplayStart === 'function') {
        this._enqueue(() => this.poki.gameplayStart());
      } else if (this.platform === 'playgama') {
        if (!this._pgInLevel) { this._pgInLevel = true; this._pgSend('level_started'); }
        else this._pgSend('level_resumed');
      }
    }

    gameplayStop() {
      if (!this._gameplayActive) return;
      this._gameplayActive = false;
      if (this.platform === 'crazygames' && this.cg && this.cg.game && typeof this.cg.game.gameplayStop === 'function') {
        this._enqueue(() => { if (this._cgActive()) this.cg.game.gameplayStop(); });
      } else if (this.platform === 'poki' && this.poki && typeof this.poki.gameplayStop === 'function') {
        this._enqueue(() => this.poki.gameplayStop());
      } else if (this.platform === 'playgama') {
        this._pgSend('level_paused');
      }
    }

    levelFailed(night) {
      if (this.platform === 'playgama') {
        this._pgInLevel = false;
        this._pgSend('level_failed', { level: String(night || 1) });
      }
    }

    happytime() {
      if (this._cgActive() && this.cg.game && typeof this.cg.game.happytime === 'function') {
        try { this.cg.game.happytime(); } catch (_) {}
      }
      if (this.platform === 'playgama') {
        this._pgSend('player_got_achievement');
      }
    }

    sendScore(score) {
      try {
        const val = Math.max(0, Math.floor(score));
        if (this.isYouTube && this.yt.engagement && this.yt.engagement.sendScore) {
          Promise.resolve(this.yt.engagement.sendScore({ value: val })).catch(() => {});
        }
      } catch (_) {}
    }

    async loadData(key) {
      if (this.platform === 'crazygames') {
        await this.initPromise;
        if (this._cgActive() && this.cg.data && typeof this.cg.data.getItem === 'function') {
          try {
            const val = this.cg.data.getItem(key);
            if (val && typeof val === 'string') return val;
            try {
              const legacy = localStorage.getItem(key);
              if (legacy && typeof legacy === 'string') {
                this.cg.data.setItem(key, legacy);
                return legacy;
              }
            } catch (_) {}
            return null;
          } catch (_) {}
        }
      }
      if (this.platform === 'playgama') {
        await this.initPromise;
        if (this._pgReady && this.pg.storage && typeof this.pg.storage.get === 'function') {
          try {
            const raw = await this.pg.storage.get([key]);
            const val = Array.isArray(raw) ? raw[0] : raw;
            this._pgLoaded = true;
            if (typeof val === 'string' && val) return val;
            if (val && typeof val === 'object' && !Array.isArray(val)) return JSON.stringify(val);
            return null;
          } catch (_) {
            this._pgLoaded = true;
            return null;
          }
        }
        return null;
      }
      if (this.isYouTube && this.yt.game && typeof this.yt.game.loadData === 'function') {
        try {
          const data = await this.yt.game.loadData();
          this._ytLoaded = true;
          if (data && typeof data === 'string') return data;
          if (this.inYouTubeEnv) return null;
        } catch (_) {
          this._ytLoaded = true;
          if (this.inYouTubeEnv) return null;
        }
      }
      if (this.inYouTubeEnv) return null;
      try {
        return localStorage.getItem(key);
      } catch (_) {
        return null;
      }
    }

    saveData(key, jsonStr) {
      if (this.platform === 'playgama') {
        if (!this._pgReady || !this._pgLoaded) return;
        if (this.pg.storage && typeof this.pg.storage.set === 'function') {
          try { Promise.resolve(this.pg.storage.set([key], [jsonStr])).catch(() => {}); } catch (_) {}
        }
        return;
      }
      if (this._cgActive() && this.cg.data && typeof this.cg.data.setItem === 'function') {
        try {
          this.cg.data.setItem(key, jsonStr);
        } catch (_) {}
        return;
      }
      if (this.inYouTubeEnv) {
        if (!this._ytLoaded) return;
        if (this.yt && this.yt.game && typeof this.yt.game.saveData === 'function') {
          try {
            Promise.resolve(this.yt.game.saveData(jsonStr)).catch(() => {});
          } catch (_) {}
        }
        return;
      }
      try {
        localStorage.setItem(key, jsonStr);
      } catch (_) {}
      if (this.isYouTube && this.yt.game && typeof this.yt.game.saveData === 'function') {
        if (!this._ytLoaded) return;
        try {
          Promise.resolve(this.yt.game.saveData(jsonStr)).catch(() => {});
        } catch (_) {}
      }
    }

    onAudioChange(cb) {
      this.audioCallbacks.push(cb);
      if (!this.audioEnabled) {
        try { cb(false); } catch (_) {}
      }
    }
    onPause(cb) { this.pauseCallbacks.push(cb); }
    onResume(cb) { this.resumeCallbacks.push(cb); }

    _adErrorCopy(err) {
      const code = String((err && err.code) || '').toLowerCase();
      if (code === 'adblock') return ['AD BLOCKED', 'Disable ad blocker to claim rewards'];
      if (code === 'adcooldown') return ['PLEASE WAIT', 'Next bonus ad will be ready shortly'];
      if (code === 'adsdisabled') return ['ADS UNAVAILABLE', 'Bonus ads are not active in this mode yet'];
      return ['NO AD AVAILABLE', 'Please try again in a moment'];
    }

    // Opt-in Rewarded Ad flow with static non-PII rewardId, re-entrancy lock, 12s timeout & strict portal compliance.
    requestRewardedAd(label, rewardId = 'bonus-reward') {
      if (this._adBusy) return Promise.resolve(false);
      this._adBusy = true;
      const safeId = this._sanitizeRewardId(rewardId);

      return new Promise((resolve) => {
        let done = false;
        let safetyTimer = null;
        const finish = (ok) => {
          if (done) return;
          done = true;
          if (safetyTimer) clearTimeout(safetyTimer);
          this._adBusy = false;
          resolve(Boolean(ok));
        };
        safetyTimer = setTimeout(() => {
          this._emitResume();
          finish(false);
        }, 12000);

        // 1. YouTube Playables (requires static string rewardId; resolves Promise<boolean>)
        if (this.platform === 'youtube' && this.yt && this.yt.ads && typeof this.yt.ads.requestRewardedAd === 'function') {
          if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
          this.gameplayStop();
          this._emitPause();
          Promise.resolve(this.yt.ads.requestRewardedAd(safeId))
            .then((res) => {
              this._emitResume();
              const earned = res === true || (typeof res === 'object' && res !== null && res.rewarded === true);
              if (!earned) this._showNotice('NO AD AVAILABLE', label || 'Reward Unavailable', 'Please try again in a moment.', 1100);
              finish(earned);
            })
            .catch(() => {
              this._emitResume();
              this._showNotice('NO AD AVAILABLE', label || 'Reward Unavailable', 'Please try again in a moment.', 1100);
              finish(false);
            });
          return;
        }

        // 2. CrazyGames v3 Rewarded Ad
        if (this.platform === 'crazygames' && this.cg && this.cg.ad && typeof this.cg.ad.requestAd === 'function') {
          this.gameplayStop();
          let settled = false;
          let started = false;
          const once = (ok, err) => {
            if (settled) return;
            settled = true;
            if (safetyTimer) clearTimeout(safetyTimer);
            if (started) this._emitResume();
            if (!ok) {
              const [tag, msg] = this._adErrorCopy(err);
              this._showNotice(tag, label || 'Reward Unavailable', msg, 1200).then(() => finish(false));
              return;
            }
            finish(ok);
          };
          this.initPromise.then(() => {
            if (!this._cgActive()) { once(false, { code: 'adsDisabled' }); return; }
            try {
              this.cg.ad.requestAd('rewarded', {
                adStarted: () => {
                  started = true;
                  if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
                  this._emitPause();
                },
                adFinished: () => { once(true); },
                adError: (err) => { once(false, err); }
              });
            } catch (err) {
              once(false, err);
            }
          }).catch((err) => once(false, err));
          return;
        }

        // 3. Poki v2 Rewarded Break
        if (this.platform === 'poki' && this.poki && typeof this.poki.rewardedBreak === 'function') {
          if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
          this.gameplayStop();
          this._emitPause();
          this.initPromise.then(() => {
            Promise.resolve(this.poki.rewardedBreak())
              .then((withReward) => {
                this._emitResume();
                if (withReward !== true) this._showNotice('NO AD AVAILABLE', label || 'Reward Unavailable', 'Please try again in a moment.', 1100);
                finish(withReward === true);
              })
              .catch(() => {
                this._emitResume();
                this._showNotice('NO AD AVAILABLE', label || 'Reward Unavailable', 'Please try again in a moment.', 1100);
                finish(false);
              });
          }).catch(() => {
            this._emitResume();
            finish(false);
          });
          return;
        }

        // 4. Playgama Bridge v2 Rewarded Ad (reward granted strictly on 'rewarded' state)
        if (this.platform === 'playgama' && this.pg && this.pg.advertisement) {
          this.gameplayStop();
          let settled = false;
          let rewarded = false;
          let opened = false;
          const once = (ok, errTag, errMsg) => {
            if (settled) return;
            settled = true;
            this._pgRewardCb = null;
            if (safetyTimer) clearTimeout(safetyTimer);
            if (opened) this._emitResume();
            if (!ok) {
              this._showNotice(errTag || 'NO AD AVAILABLE', label || 'Reward Unavailable', errMsg || 'Please try again in a moment.', 1150)
                .then(() => finish(false));
              return;
            }
            finish(true);
          };
          this.initPromise.then(() => {
            if (!this._pgReady || !this.pg.advertisement.isRewardedSupported || typeof this.pg.advertisement.showRewarded !== 'function') {
              once(false, 'ADS UNAVAILABLE', 'Bonus ads are not active on this platform yet');
              return;
            }
            this._pgRewardCb = (state) => {
              if (state === 'opened') {
                opened = true;
                if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
                this._emitPause();
              } else if (state === 'rewarded') {
                rewarded = true;
              } else if (state === 'closed') {
                once(rewarded, 'AD SKIPPED', 'Watch the full ad to claim the bonus');
              } else if (state === 'failed') {
                once(false, 'NO AD AVAILABLE', 'Please try again in a moment');
              }
            };
            try {
              this.pg.advertisement.showRewarded(this._pgPlacement(safeId));
            } catch (_) {
              once(false, 'NO AD AVAILABLE', 'Please try again in a moment');
            }
          }).catch(() => once(false));
          return;
        }

        // 5. Portal build whose SDK was blocked (e.g. adblocker): NEVER grant fake free reward!
        if (this.expectedPlatform !== 'standalone') {
          this._showNotice('AD UNAVAILABLE', label || 'Reward Unavailable', 'Please try again when ads are available.', 1100)
            .then(() => finish(false));
          return;
        }

        // 6. Honest standalone/preview bonus overlay (itch.io / local test)
        const isLocal = /^(localhost|127\.0\.0\.1|)$/.test(window.location.hostname || '');
        this._showNotice(
          isLocal ? 'AD PREVIEW' : 'BONUS REWARD',
          label || 'Claiming Bonus...',
          isLocal ? 'Native ad runs automatically on store portals.' : 'Thanks for playing Survive 99 Nights!',
          1200
        ).then(() => finish(true));
      });
    }

    // Natural break interstitial / midgame / commercialBreak.
    // On Playgama, let the Bridge manage ad frequency (no custom cooldown timer!).
    requestInterstitialAd(runsCompleted) {
      if (this._adBusy) return;
      if (this.platform !== 'playgama') {
        if ((runsCompleted || 0) < 2) return;
        const now = Date.now();
        if (now - this.lastInterstitialAt < this.interstitialCooldownMs) return;
        this.lastInterstitialAt = now;
      }

      try {
        if (this.platform === 'youtube' && this.yt && this.yt.ads && typeof this.yt.ads.requestInterstitialAd === 'function') {
          this._adBusy = true;
          this.gameplayStop();
          this._emitPause();
          Promise.resolve(this.yt.ads.requestInterstitialAd()).finally(() => {
            this._adBusy = false;
            this._emitResume();
          });
          return;
        }

        if (this.platform === 'crazygames' && this.cg && this.cg.ad && typeof this.cg.ad.requestAd === 'function') {
          this._adBusy = true;
          this.gameplayStop();
          let done = false;
          let started = false;
          const finish = () => {
            if (done) return;
            done = true;
            this._adBusy = false;
            if (started) this._emitResume();
          };
          this.initPromise.then(() => {
            if (!this._cgActive()) { finish(); return; }
            try {
              this.cg.ad.requestAd('midgame', {
                adStarted: () => { started = true; this._emitPause(); },
                adFinished: finish,
                adError: finish
              });
            } catch (_) {
              finish();
            }
          }).catch(finish);
          return;
        }

        if (this.platform === 'poki' && this.poki && typeof this.poki.commercialBreak === 'function') {
          this._adBusy = true;
          this.gameplayStop();
          this._emitPause();
          this.initPromise.then(() => {
            Promise.resolve(this.poki.commercialBreak()).finally(() => {
              this._adBusy = false;
              this._emitResume();
            });
          }).catch(() => {
            this._adBusy = false;
            this._emitResume();
          });
          return;
        }

        if (this.platform === 'playgama' && this.pg && this.pg.advertisement) {
          this._adBusy = true;
          this.gameplayStop();
          let done = false;
          let opened = false;
          let t = setTimeout(() => finish(), 12000);
          const finish = () => {
            if (done) return;
            done = true;
            this._pgInterstitialCb = null;
            if (t) { clearTimeout(t); t = null; }
            this._adBusy = false;
            if (opened) this._emitResume();
          };
          this.initPromise.then(() => {
            if (!this._pgReady || !this.pg.advertisement.isInterstitialSupported || typeof this.pg.advertisement.showInterstitial !== 'function') {
              finish(); return;
            }
            this._pgInterstitialCb = (state) => {
              if (state === 'opened') {
                opened = true;
                if (t) { clearTimeout(t); t = null; }
                this._emitPause();
              } else if (state === 'closed' || state === 'failed') {
                finish();
              }
            };
            try { this.pg.advertisement.showInterstitial('game_over'); } catch (_) { finish(); }
          }).catch(finish);
        }
      } catch (_) {
        this._adBusy = false;
      }
    }
  }

  window.LC.SDK = new PlatformSDK();
})();
