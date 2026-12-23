(function () {
  window.LC = window.LC || {};

  // Multi-platform HTML5 SDK adapter (YouTube Playables, CrazyGames v3, Poki v2, Standalone).
  // Strictly privacy-first: zero cookies, zero tracking, zero PII, static non-user rewardId strings only.
  class PlatformSDK {
    constructor() {
      this.expectedPlatform = window.LC_PLATFORM || 'standalone';
      this.platform = 'standalone';
      this.yt = null;
      this.cg = null;
      this.poki = null;
      this.isYouTube = false;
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
      return this.expectedPlatform !== 'standalone' || this.platform !== 'standalone';
    }

    init() {
      try {
        // 1. YouTube Playables SDK
        if (window.ytgame && window.ytgame.game && typeof window.ytgame.game.firstFrameReady === 'function') {
          this.yt = window.ytgame;
          this.isYouTube = true;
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

        // 2. CrazyGames HTML5 SDK v3
        if (window.CrazyGames && window.CrazyGames.SDK && typeof window.CrazyGames.SDK.init === 'function') {
          this.cg = window.CrazyGames.SDK;
          this.platform = 'crazygames';
          this.initPromise = Promise.resolve(this.cg.init()).catch(() => {});
          return;
        }

        // 3. Poki HTML5 SDK v2
        if (window.PokiSDK && typeof window.PokiSDK.init === 'function') {
          this.poki = window.PokiSDK;
          this.platform = 'poki';
          this.initPromise = Promise.resolve(this.poki.init()).catch(() => {});
          return;
        }
      } catch (_) {
        this.platform = 'standalone';
        this.isYouTube = false;
        this.yt = null;
        this.cg = null;
        this.poki = null;
      }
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
        this._enqueue(() => this.cg.game.loadingStart());
      }
    }

    loadingStop() {
      if (this._loadingStopped) return;
      this._loadingStopped = true;
      if (this.platform === 'crazygames' && this.cg && this.cg.game && typeof this.cg.game.loadingStop === 'function') {
        this._enqueue(() => this.cg.game.loadingStop());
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
        }
      } catch (_) {}
    }

    gameplayStart() {
      if (this._gameplayActive) return;
      this._gameplayActive = true;
      if (this.platform === 'crazygames' && this.cg && this.cg.game && typeof this.cg.game.gameplayStart === 'function') {
        this._enqueue(() => this.cg.game.gameplayStart());
      } else if (this.platform === 'poki' && this.poki && typeof this.poki.gameplayStart === 'function') {
        this._enqueue(() => this.poki.gameplayStart());
      }
    }

    gameplayStop() {
      if (!this._gameplayActive) return;
      this._gameplayActive = false;
      if (this.platform === 'crazygames' && this.cg && this.cg.game && typeof this.cg.game.gameplayStop === 'function') {
        this._enqueue(() => this.cg.game.gameplayStop());
      } else if (this.platform === 'poki' && this.poki && typeof this.poki.gameplayStop === 'function') {
        this._enqueue(() => this.poki.gameplayStop());
      }
    }

    sendScore(score) {
      try {
        const val = Math.max(0, Math.floor(score));
        if (this.isYouTube && this.yt.engagement && this.yt.engagement.sendScore) {
          this.yt.engagement.sendScore({ value: val });
        }
      } catch (_) {}
    }

    async loadData(key) {
      if (this.isYouTube && this.yt.game && typeof this.yt.game.loadData === 'function') {
        try {
          const data = await this.yt.game.loadData();
          if (data && typeof data === 'string') return data;
        } catch (_) {}
      }
      try {
        return localStorage.getItem(key);
      } catch (_) {
        return null;
      }
    }

    saveData(key, jsonStr) {
      try {
        localStorage.setItem(key, jsonStr);
      } catch (_) {}
      if (this.isYouTube && this.yt.game && typeof this.yt.game.saveData === 'function') {
        try {
          this.yt.game.saveData(jsonStr);
        } catch (_) {}
      }
    }

    onAudioChange(cb) { this.audioCallbacks.push(cb); }
    onPause(cb) { this.pauseCallbacks.push(cb); }
    onResume(cb) { this.resumeCallbacks.push(cb); }

    // Opt-in Rewarded Ad flow with static non-PII rewardId, re-entrancy lock & strict portal compliance.
    requestRewardedAd(label, rewardId = 'bonus-reward') {
      if (this._adBusy) return Promise.resolve(false);
      this._adBusy = true;
      const safeId = this._sanitizeRewardId(rewardId);

      return new Promise((resolve) => {
        const finish = (ok) => {
          this._adBusy = false;
          resolve(Boolean(ok));
        };

        // 1. YouTube Playables (requires static string rewardId; resolves Promise<boolean>)
        if (this.platform === 'youtube' && this.yt && this.yt.ads && typeof this.yt.ads.requestRewardedAd === 'function') {
          this.gameplayStop();
          this._emitPause();
          Promise.resolve(this.yt.ads.requestRewardedAd(safeId))
            .then((res) => {
              this._emitResume();
              const earned = res === true || (typeof res === 'object' && res !== null && res.rewarded === true);
              finish(earned);
            })
            .catch(() => {
              this._emitResume();
              finish(false);
            });
          return;
        }

        // 2. CrazyGames v3 Rewarded Ad
        if (this.platform === 'crazygames' && this.cg && this.cg.ad && typeof this.cg.ad.requestAd === 'function') {
          this.gameplayStop();
          let settled = false;
          const once = (ok) => { if (settled) return; settled = true; this._emitResume(); finish(ok); };
          this.initPromise.then(() => {
            try {
              this.cg.ad.requestAd('rewarded', {
                adStarted: () => { this._emitPause(); },
                adFinished: () => { once(true); },
                adError: () => { once(false); }
              });
            } catch (_) {
              once(false);
            }
          }).catch(() => once(false));
          return;
        }

        // 3. Poki v2 Rewarded Break
        if (this.platform === 'poki' && this.poki && typeof this.poki.rewardedBreak === 'function') {
          this.gameplayStop();
          this._emitPause();
          this.initPromise.then(() => {
            Promise.resolve(this.poki.rewardedBreak())
              .then((withReward) => {
                this._emitResume();
                finish(withReward === true);
              })
              .catch(() => {
                this._emitResume();
                finish(false);
              });
          }).catch(() => {
            this._emitResume();
            finish(false);
          });
          return;
        }

        // 4. Portal build whose SDK was blocked (e.g. adblocker): NEVER grant fake free reward!
        if (this.expectedPlatform !== 'standalone') {
          this._showNotice('AD UNAVAILABLE', label || 'Reward Unavailable', 'Please try again when ads are available.', 1100)
            .then(() => finish(false));
          return;
        }

        // 5. Honest standalone/preview bonus overlay (itch.io / local test)
        const isLocal = /^(localhost|127\.0\.0\.1|)$/.test(window.location.hostname || '');
        this._showNotice(
          isLocal ? 'AD PREVIEW' : 'BONUS REWARD',
          label || 'Claiming Bonus...',
          isLocal ? 'Native ad runs automatically on store portals.' : 'Thanks for playing Survive 99 Nights!',
          1200
        ).then(() => finish(true));
      });
    }

    // Natural break interstitial / midgame / commercialBreak (cooldown-protected, skipped on first run).
    requestInterstitialAd(runsCompleted) {
      if (this._adBusy || (runsCompleted || 0) < 2) return;
      const now = Date.now();
      if (now - this.lastInterstitialAt < this.interstitialCooldownMs) return;
      this.lastInterstitialAt = now;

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
          const finish = () => { if (done) return; done = true; this._adBusy = false; this._emitResume(); };
          this.initPromise.then(() => {
            try {
              this.cg.ad.requestAd('midgame', {
                adStarted: () => { this._emitPause(); },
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
        }
      } catch (_) {
        this._adBusy = false;
      }
    }
  }

  window.LC.SDK = new PlatformSDK();
})();
