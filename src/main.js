(function () {
  function seedTitleEmbers() {
    const layer = document.getElementById('title-embers');
    if (layer) {
      layer.innerHTML = '';
      for (let i = 0; i < 38; i++) {
        const e = document.createElement('span');
        const bokeh = i >= 28;
        e.className = bokeh ? 'ui-ember bokeh' : 'ui-ember';
        const size = bokeh ? (8 + Math.random() * 8) : (2.8 + Math.random() * 5.2);
        e.style.width = `${size}px`;
        e.style.height = `${size}px`;
        e.style.left = `${6 + Math.random() * 88}%`;
        e.style.setProperty('--drift', `${(Math.random() - 0.5) * 105}px`);
        e.style.animationDuration = `${(bokeh ? 6.2 : 3.8) + Math.random() * 5.2}s`;
        e.style.animationDelay = `${Math.random() * 4.8}s`;
        layer.appendChild(e);
      }
    }
    const eyes = document.getElementById('title-eyes');
    if (eyes) {
      eyes.innerHTML = '';
      const spots = [
        [7, 36, '#ff4d6d', 0.2], [14, 44, '#c084fc', 1.8], [19, 31, '#ff4d6d', 3.4],
        [81, 34, '#c084fc', 0.9], [87, 45, '#ff4d6d', 2.5], [92, 32, '#ff4d6d', 4.1]
      ];
      spots.forEach(([x, y, col, delay]) => {
        const pair = document.createElement('span');
        pair.className = 'eye-pair';
        pair.style.left = `${x}%`;
        pair.style.top = `${y}%`;
        pair.style.setProperty('--eye-color', col);
        pair.style.animationDelay = `${delay}s`;
        pair.innerHTML = '<i></i><i></i>';
        eyes.appendChild(pair);
      });
    }
  }

  async function boot() {
    const { Save, SDK, UI, Game, Sprites, Audio } = window.LC;
    // Unlock ambient forest music on the very first tap/click/key anywhere (including the Title Screen!)
    const unlockOnce = () => {
      Audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('touchstart', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('touchstart', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    // Playgama Bridge v2 strictly requires initialization BEFORE loading assets/save or drawing.
    if (SDK.platform === 'playgama') {
      await SDK.initPromise;
      SDK.reportLoadingProgress(0);
    }
    seedTitleEmbers();
    const playBtn = document.getElementById('btn-play');
    if (playBtn) { playBtn.disabled = true; playBtn.textContent = 'LOADING...'; }
    // Fire firstFrameReady immediately once the painted title screen & logo are visible
    SDK.firstFrameReady();
    SDK.loadingStart();

    await Promise.all([
      Sprites.loadAll((pct) => {
        SDK.reportLoadingProgress(pct);
        if (playBtn && pct < 1) playBtn.textContent = `LOADING ${Math.round(pct * 100)}%`;
      }),
      Save.load()
    ]);

    SDK.reportLoadingProgress(1);
    SDK.loadingStop();
    if (playBtn) { playBtn.disabled = false; playBtn.textContent = 'PLAY'; }

    const canvas = document.getElementById('game-canvas');
    const game = new Game(canvas, UI);
    UI.attachGame(game);

    // Celebrate Daily Streak bonus visibly on load!
    if (Save.lastStreakBonus && Save.lastStreakBonus > 0) {
      setTimeout(() => {
        UI.showToast(`Daily Streak Day ${Save.data.streak}! +${Save.lastStreakBonus} Gold Coins`);
      }, 600);
    }

    SDK.gameReady();
    // Preload deferred hero & late-night enemy animation sheets quietly in the background
    if (typeof Sprites.loadDeferred === 'function') {
      setTimeout(() => Sprites.loadDeferred(), 120);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
