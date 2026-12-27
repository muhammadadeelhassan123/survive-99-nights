(function () {
  window.LC = window.LC || {};
  const { CONFIG, Textures, Sprites } = window.LC;

  // v3 Studio-Grade Renderer powered by 27 cohesive hand-painted transparent WebP sprites
  // with squash-and-stretch animation, directional flip, dynamic lighting, layered smoke/fire VFX,
  // clean hero-to-target glowing guide path, big readable loot, and animated score orbs!
  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.lightCanvas = document.createElement('canvas');
      this.lightCtx = this.lightCanvas.getContext('2d');
      this.flashCanvas = document.createElement('canvas');
      this.flashCanvas.width = 256;
      this.flashCanvas.height = 256;
      this.flashCtx = this.flashCanvas.getContext('2d');
      this.groundPattern = null;
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;
      this.zoom = 1;
    }

    resize(w, h) {
      if (!w || !h || w < 10 || h < 10) return;
      this.width = Math.max(320, Math.round(w));
      this.height = Math.max(320, Math.round(h));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = '';
      this.canvas.style.height = '';

      this.lightCanvas.width = Math.max(160, Math.round(this.width * 0.5));
      this.lightCanvas.height = Math.max(160, Math.round(this.height * 0.5));

      const minDim = Math.min(this.width, this.height);
      if (this.width < this.height) {
        this.zoom = Math.max(0.66, Math.min(0.95, minDim / 510));
      } else {
        this.zoom = Math.max(0.76, Math.min(1.08, minDim / 640));
      }
    }

    getFireLightRadius(game) {
      const ratio = Math.max(0, game.fireFuel / (game.maxFireFuel || CONFIG.FIRE_MAX_FUEL));
      const base = CONFIG.FIRE_MIN_LIGHT + (CONFIG.FIRE_MAX_LIGHT - CONFIG.FIRE_MIN_LIGHT) * Math.pow(ratio, 0.72);
      const upgradeBonus = 1 + (game.save.upgrades.hearth || 0) * 0.08 + game.runMods.lightBonus;
      const fog = game.currentEvent ? game.currentEvent.fogMult : 1;
      const flicker = Math.sin(game.time * 9.5) * 6 + Math.sin(game.time * 21.3) * 3;
      return (base * upgradeBonus * fog) + flicker;
    }

    drawSprite(ctx, img, cx, bottomY, targetH, opts = {}) {
      if (!img) return false;
      const ratio = img.width / Math.max(1, img.height);
      const h = targetH * (opts.scaleY || 1);
      const w = targetH * ratio * (opts.scaleX || 1);
      ctx.save();
      ctx.translate(cx, bottomY);
      if (opts.rot) ctx.rotate(opts.rot);
      if (opts.flipX) ctx.scale(-1, 1);
      if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
      ctx.drawImage(img, -w / 2, -h, w, h);

      // Crisp clean white hit-flash silhouette (zero boxy overlays!)
      if (opts.flash > 0.08) {
        const fc = this.flashCtx;
        const fw = this.flashCanvas.width;
        const fh = this.flashCanvas.height;
        fc.globalCompositeOperation = 'source-over';
        fc.clearRect(0, 0, fw, fh);
        fc.drawImage(img, 0, 0, fw, fh);
        fc.globalCompositeOperation = 'source-in';
        fc.fillStyle = opts.flashColor || '#ffffff';
        fc.fillRect(0, 0, fw, fh);
        const maxFlash = opts.maxFlash !== undefined ? opts.maxFlash : 0.72;
        ctx.globalAlpha = Math.min(maxFlash, opts.flash * maxFlash);
        ctx.drawImage(this.flashCanvas, -w / 2, -h, w, h);
      }
      ctx.restore();
      return true;
    }

    render(game) {
      const ctx = this.ctx;
      const tex = Textures.get();
      if (!this.groundPattern) this.groundPattern = ctx.createPattern(tex.ground, 'repeat');

      const w = this.width;
      const h = this.height;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 16 + game.shakeDirX * game.shake * 4 : 0;
      const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 16 + game.shakeDirY * game.shake * 4 : 0;
      const camX = game.camX + shakeX;
      const camY = game.camY + shakeY;

      ctx.fillStyle = '#09100f';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-camX, -camY);

      // 1. Seamless forest floor + warm clearing earth
      const worldR = game.currentWorldRadius || CONFIG.WORLD_RADIUS;
      const playR = game.currentPlayableRadius || CONFIG.PLAYABLE_RADIUS;
      const padBound = worldR + 900;
      ctx.fillStyle = this.groundPattern;
      ctx.fillRect(-padBound, -padBound, padBound * 2, padBound * 2);
      ctx.drawImage(tex.clearing, -320, -320, 640, 640);

      // Deep seamless outer mist fade
      const rimGrad = ctx.createRadialGradient(0, 0, playR - 180, 0, 0, worldR + 460);
      rimGrad.addColorStop(0, 'rgba(10, 18, 16, 0)');
      rimGrad.addColorStop(0.45, 'rgba(9, 17, 16, 0.36)');
      rimGrad.addColorStop(0.75, 'rgba(7, 12, 18, 0.7)');
      rimGrad.addColorStop(1, 'rgba(6, 10, 16, 0.94)');
      ctx.fillStyle = rimGrad;
      ctx.fillRect(-padBound, -padBound, padBound * 2, padBound * 2);

      // Drifting mist clouds
      if (game.world.mistClouds && !game.save.lowFx) {
        for (const m of game.world.mistClouds) {
          const mg = ctx.createRadialGradient(m.x, m.y, 10, m.x, m.y, m.rx);
          mg.addColorStop(0, 'rgba(196, 198, 184, 0.055)');
          mg.addColorStop(1, 'rgba(196, 198, 184, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath(); ctx.ellipse(m.x, m.y, m.rx, m.ry, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 2. Scorch craters, ponds, logs & ground flora
      this.drawCraters(ctx, game);
      this.drawPuddles(ctx, game);
      this.drawFallenLogs(ctx, game);
      this.drawDecor(ctx, game);

      // 3. Soft warm ember fuel arc beneath campfire
      this.drawFireGroundRing(ctx, game);

      // 4. Clean Hero-to-Target glowing dashed guide trail ON GROUND (below trees & hero!)
      this.drawGuidePath(ctx, game);

      // 5. Build pads & circular spiked moats (palisade wall logs enter depth-sorted drawList below!)
      this.drawTrapArcs(ctx, game);
      this.drawBuildPads(ctx, game);
      this.drawWallGroundShadows(ctx, game);

      // 6. Boss telegraphs & shockwaves
      this.drawTelegraphs(ctx, game);
      this.drawShockwaves(ctx, game);

      // 7. Ground contact shadows
      this.drawCastShadows(ctx, game);
      this.drawDashTrails(ctx, game);

      // 8. Depth-sorted illustrated world sprites
      const drawList = [];
      drawList.push({ y: 4, fn: () => this.drawCampfire(ctx, game) });

      for (const t of game.world.trees) {
        if (!t.alive) drawList.push({ y: t.y - 8, fn: () => this.drawStump(ctx, t, game.time) });
        else drawList.push({ y: t.y + 8, fn: () => this.drawTree(ctx, t, game.time, false) });
      }
      for (const rt of game.world.rimTrees) {
        drawList.push({ y: rt.y + 8, fn: () => this.drawTree(ctx, rt, game.time, true) });
      }
      for (const r of game.world.rocks) {
        if (r.alive) drawList.push({ y: r.y + 6, fn: () => this.drawRock(ctx, r) });
        else drawList.push({ y: r.y - 4, fn: () => this.drawRockRubble(ctx, r) });
      }
      for (const b of game.world.bushes) drawList.push({ y: b.y + 6, fn: () => this.drawBush(ctx, b, game.time) });
      for (const cr of game.world.crates) if (cr.alive) drawList.push({ y: cr.y + 6, fn: () => this.drawCrate(ctx, cr) });
      for (const pad of game.world.pads) {
        if (pad.building && pad.building.type !== 'trap' && pad.building.type !== 'wall') {
          drawList.push({ y: pad.y + 10, fn: () => this.drawBuilding(ctx, pad, game) });
        }
      }
      this.pushWallLogDrawItems(drawList, ctx, game);
      for (const chest of game.chests) drawList.push({ y: chest.y + 8, fn: () => this.drawChest(ctx, chest, game.time) });
      if (game.flares && game.flares.length) {
        for (const fl of game.flares) drawList.push({ y: fl.y + 10, fn: () => this.drawFlare(ctx, fl, game.time) });
      }
      for (const drop of game.drops) drawList.push({ y: drop.y + 4, fn: () => this.drawDrop(ctx, drop, game.time) });
      for (const e of game.enemies) drawList.push({ y: e.y + e.r * 0.4, fn: () => this.drawEnemy(ctx, e, game.time) });
      drawList.push({ y: game.player.y + 10, fn: () => this.drawPlayer(ctx, game) });

      drawList.sort((a, b) => a.y - b.y);
      for (const item of drawList) item.fn();
      this.drawWallOverlays(ctx, game);

      // 9. Curved ring fireballs, projectiles, weapon swing arc & particles
      this.drawRingFireballs(ctx, game);
      this.drawProjectiles(ctx, game);
      this.drawSwingArc(ctx, game);
      this.drawParticles(ctx, game);

      // 10. Warm golden lighting haze
      this.drawWarmLightHaze(ctx, game, tex);

      // 11. Fireflies & clean bouncing overhead Guide Arrow (NEVER cuts through tree trunk!)
      this.drawFireflies(ctx, game);
      this.drawGuideArrow(ctx, game);

      ctx.restore();

      // 12. Offscreen dynamic darkness layer
      this.drawDarknessLayer(ctx, game, camX, camY, tex);

      // 13. Glowing eyes, chest glint & crisp floating text OVER darkness
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-camX, -camY);
      this.drawOverDarknessGlows(ctx, game);
      this.drawFloatingTexts(ctx, game);
      ctx.restore();

      // 14. Screen-space flying Score Orbs + Spinning Gold Coins arcing into #hud-coins!
      this.drawScoreOrbs(ctx, game);
      this.drawCoinOrbs(ctx, game);

      // 15. Offscreen radar arrows
      this.drawPointers(ctx, game, camX, camY);

      // 16. Dawn sunrays, Blood Moon glow, Low-Fire & Low-HP danger vignettes
      this.drawScreenAtmosphere(ctx, game);

      ctx.restore();
    }

    drawCraters(ctx, game) {
      for (const cr of game.craters) {
        const a = Math.max(0, Math.min(1, cr.life / cr.maxLife));
        ctx.save();
        ctx.globalAlpha = a * 0.65;
        const g = ctx.createRadialGradient(cr.x, cr.y, 4, cr.x, cr.y, cr.r);
        g.addColorStop(0, 'rgba(18, 12, 10, 0.92)');
        g.addColorStop(0.65, 'rgba(38, 22, 14, 0.52)');
        g.addColorStop(1, 'rgba(38, 22, 14, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    drawShockwaves(ctx, game) {
      for (const sw of game.shockwaves) {
        const p = 1 - sw.life / sw.maxLife;
        const curR = sw.r * (0.2 + p * 0.85);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - p) * 0.85);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = Math.max(1.5, 9 * (1 - p));
        ctx.beginPath(); ctx.arc(sw.x, sw.y, curR, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = sw.color;
        ctx.globalAlpha = Math.max(0, (1 - p) * 0.22);
        ctx.beginPath(); ctx.arc(sw.x, sw.y, curR * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    drawPuddles(ctx, game) {
      const t = game.time;
      const fireFactor = Math.max(0.2, game.fireFuel / (game.maxFireFuel || CONFIG.FIRE_MAX_FUEL));
      const drawOrganic = (rx, ry, seed, inflate = 0) => {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          const wob = 1 + Math.sin(a * 3 + seed) * 0.08 + Math.cos(a * 5 - seed * 1.4) * 0.05;
          const px = Math.cos(a) * (rx + inflate) * wob;
          const py = Math.sin(a) * (ry + inflate) * wob;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      for (const p of game.world.puddles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        drawOrganic(p.rx, p.ry, p.seed, 9); ctx.fillStyle = '#1b271c'; ctx.fill();
        drawOrganic(p.rx, p.ry, p.seed, 3); ctx.fillStyle = '#3f4938'; ctx.fill();
        // Smooth bank pebbles around pond rim
        ctx.fillStyle = '#646c63';
        [[-0.85, -0.35, 5, 3.2], [0.78, -0.45, 4.5, 3], [0.92, 0.25, 5.5, 3.4], [-0.72, 0.65, 6, 3.5]].forEach(([px, py, rw, rh]) => {
          ctx.beginPath(); ctx.ellipse(p.rx * px, p.ry * py, rw, rh, p.seed, 0, Math.PI * 2); ctx.fill();
        });
        drawOrganic(p.rx, p.ry, p.seed, 0);
        const wg = ctx.createRadialGradient(-p.rx * 0.22, -p.ry * 0.24, 4, 0, 0, p.rx);
        if (game.darkness > 0.45) {
          wg.addColorStop(0, '#325a70'); wg.addColorStop(0.55, '#172e40'); wg.addColorStop(1, '#0c1a24');
        } else {
          wg.addColorStop(0, '#4f8c9f'); wg.addColorStop(0.58, '#254f63'); wg.addColorStop(1, '#122936');
        }
        ctx.fillStyle = wg; ctx.fill();
        ctx.strokeStyle = 'rgba(205, 232, 240, 0.18)'; ctx.lineWidth = 1.6; ctx.stroke();
        // Warm firelight reflection shimmer
        ctx.fillStyle = `rgba(255, 188, 82, ${(0.07 + fireFactor * 0.11) * (0.8 + Math.sin(t * 7 + p.ripple) * 0.2)})`;
        ctx.beginPath(); ctx.ellipse(p.x > 0 ? -p.rx * 0.28 : p.rx * 0.28, -2, p.rx * 0.3, p.ry * 0.2, 0, 0, Math.PI * 2); ctx.fill();
        const rp = (t * 0.38 + p.ripple) % 1;
        ctx.strokeStyle = `rgba(210, 238, 248, ${(1 - rp) * 0.26})`; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(-4, 2, p.rx * (0.16 + rp * 0.56), p.ry * (0.16 + rp * 0.56), 0, 0, Math.PI * 2); ctx.stroke();
        // Soft natural lotus leaf & blossom
        const lx = p.rx * 0.36, ly = -p.ry * 0.24;
        ctx.fillStyle = '#255c37'; ctx.strokeStyle = '#14331f'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(lx, ly, 7.5, 0.3, Math.PI * 2 - 0.3); ctx.lineTo(lx, ly); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e7a9be';
        ctx.beginPath(); ctx.arc(lx + 1.5, ly - 1.5, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    drawFallenLogs(ctx, game) {
      if (!game.world.logs) return;
      for (const l of game.world.logs) {
        ctx.save();
        ctx.translate(l.x, l.y); ctx.rotate(l.rot);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.roundRect(-l.len / 2 + 2, -5, l.len, 16, 7); ctx.fill();
        ctx.fillStyle = '#593923'; ctx.strokeStyle = '#2c1a0e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-l.len / 2, -8, l.len, 14, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#3f7a44';
        ctx.beginPath(); ctx.ellipse(-6, -6, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b08256';
        ctx.beginPath(); ctx.ellipse(l.len / 2 - 2, -1, 4.5, 6.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    drawDecor(ctx, game) {
      const t = game.time;
      for (const d of game.world.decor) {
        ctx.save(); ctx.translate(d.x, d.y);
        if (d.kind === 'shroom') {
          ctx.scale(d.scale, d.scale);
          ctx.fillStyle = '#d9ccb2'; ctx.fillRect(-2, -1, 4, 6);
          ctx.fillStyle = '#d64545'; ctx.strokeStyle = '#3a1414'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(0, -1, 5.8, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff5e0';
          ctx.beginPath(); ctx.arc(-2, -3.5, 1.1, 0, Math.PI * 2); ctx.arc(2.2, -2.5, 0.9, 0, Math.PI * 2); ctx.fill();
        } else if (d.kind === 'fern') {
          ctx.rotate(d.rot + Math.sin(t * 2 + d.phase) * 0.08);
          ctx.scale(d.scale, d.scale); ctx.fillStyle = '#2d6235';
          for (let i = 0; i < 5; i++) {
            ctx.rotate((Math.PI * 2) / 5);
            ctx.beginPath(); ctx.ellipse(6.5, 0, 6.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          ctx.scale(d.scale, d.scale); ctx.fillStyle = d.phase > 3 ? '#f4d35e' : '#f1ebe0';
          ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    drawFireGroundRing(ctx, game) {
      // Exact 2.5D perspective ellipse hugging the stone campfire pit center (0, -15)!
      const ratio = Math.max(0, game.fireFuel / (game.maxFireFuel || CONFIG.FIRE_MAX_FUEL));
      const cy = -15, rx = 68, ry = 50;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 175, 85, 0.16)';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();

      ctx.strokeStyle = ratio < 0.25
        ? `rgba(255, 68, 78, ${0.72 + Math.sin(game.time * 10) * 0.25})`
        : 'rgba(255, 186, 72, 0.68)';
      ctx.lineWidth = 3.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(0, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio); ctx.stroke();
      ctx.restore();
    }

    getGuideTarget(game) {
      if (game.questIdx >= 3 || game.phase !== 'day') return null;
      if (game.questIdx === 0) {
        let best = null, bd = 9999;
        for (const tr of game.world.trees) {
          if (!tr.alive) continue;
          const d = Math.hypot(tr.x - game.player.x, tr.y - game.player.y);
          if (d < bd) { bd = d; best = tr; }
        }
        return best ? { x: best.x, y: best.y, topY: best.y - 98 * best.scale, color: '#8ee4af', label: 'CHOP' } : null;
      }
      if (game.questIdx === 1) {
        return { x: 0, y: 0, topY: -96, color: '#ffb703', label: 'STOKE' };
      }
      if (game.questIdx === 2) {
        let best = null, bd = 9999;
        for (const p of game.world.pads) {
          if (p.building) continue;
          const d = Math.hypot(p.x - game.player.x, p.y - game.player.y);
          if (d < bd) { bd = d; best = p; }
        }
        if (!best) return null;
        if (game.ui.activePad && game.ui.activePad.id === best.id) return null;
        const isTouch = document.body.classList.contains('has-touch');
        return { x: best.x, y: best.y, topY: best.y - 54, color: '#ffd166', label: isTouch ? 'BUILD' : 'BUILD [B]', padId: best.id };
      }
      return null;
    }

    drawGuidePath(ctx, game) {
      const tgt = this.getGuideTarget(game);
      if (!tgt) return;
      const dx = tgt.x - game.player.x;
      const dy = tgt.y - game.player.y;
      const d = Math.hypot(dx, dy);
      if (d < 68) return;
      ctx.save();
      ctx.strokeStyle = tgt.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -game.time * 38;
      ctx.beginPath();
      ctx.moveTo(game.player.x, game.player.y + 4);
      ctx.lineTo(tgt.x, tgt.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Soft ground halo strictly flat beneath target base (NEVER cutting tree trunk!)
      ctx.globalAlpha = 0.25 + Math.sin(game.time * 6) * 0.1;
      ctx.fillStyle = tgt.color;
      ctx.beginPath();
      ctx.ellipse(tgt.x, tgt.y + 8, 36, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawFloatingPrompt(ctx, x, topY, bob, color, label) {
      const y = topY + bob;
      ctx.save();
      ctx.font = '900 11px system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = 'rgba(14, 20, 30, 0.92)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 36, tw, 20, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y - 26);

      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = color;
      ctx.strokeStyle = '#14191e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 10, y - 14);
      ctx.lineTo(x + 10, y - 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawGuideArrow(ctx, game) {
      const bob = Math.sin(game.time * 6) * 6;
      const tgt = this.getGuideTarget(game);
      if (tgt) this.drawFloatingPrompt(ctx, tgt.x, tgt.topY, bob, tgt.color, tgt.label);

      // Single unified bouncing BUILD [B] (or BUILD on touch) prompt for whichever empty plot hero stands near
      const np = game.nearestPad;
      if (np && !np.building && !np.rubble) {
        const drawerOpenHere = game.ui.activePad && game.ui.activePad.id === np.id;
        const alreadyShownByGuide = tgt && tgt.padId === np.id;
        if (!drawerOpenHere && !alreadyShownByGuide) {
          const isTouch = document.body.classList.contains('has-touch');
          this.drawFloatingPrompt(ctx, np.x, np.y - 54, bob, '#ffd166', isTouch ? 'BUILD' : 'BUILD [B]');
        }
      }
    }

    drawBuildPads(ctx, game) {
      const t = game.time;
      const trapImg = Sprites.get('trap');
      for (const pad of game.world.pads) {
        const isNear = game.nearestPad && game.nearestPad.id === pad.id;
        ctx.save();
        ctx.translate(pad.x, pad.y);

        if (pad.building && pad.building.type === 'trap') {
          // Only highlight & show compact LV badge when player walks near this plot!
          if (isNear) {
            ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)'; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.ellipse(0, 4, 30, 18, 0, 0, Math.PI * 2); ctx.stroke();
            this.drawLevelBadge(ctx, 0, 22, pad.building.level);
          }
          if (pad.building.hp < pad.building.maxHp) this.drawMiniBar(ctx, 0, -24, 42, 5.5, pad.building.hp / pad.building.maxHp, '#ffb703');
          ctx.restore();
          continue;
        }

        if (pad.rubble && !pad.building) {
          ctx.fillStyle = 'rgba(22, 16, 14, 0.78)';
          ctx.beginPath(); ctx.ellipse(0, 4, 28, 18, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#5c3c24';
          ctx.beginPath(); ctx.roundRect(-18, -4, 16, 6, 2); ctx.roundRect(2, -8, 15, 6, 2); ctx.fill();
          ctx.fillStyle = '#687078';
          ctx.beginPath(); ctx.ellipse(-6, 8, 7, 4.5, 0.3, 0, Math.PI * 2); ctx.ellipse(10, 6, 6, 4, -0.4, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(255, 200, 75, ${0.6 + Math.sin(t * 6) * 0.3})`; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(0, 2, 30, 20, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#ffd166'; ctx.font = '900 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('REBUILD', 0, 32);
          ctx.restore();
          continue;
        }

        if (!pad.building) {
          // Carved mossy stone camp foundation plot (NOT a boring flat dashed + circle!)
          const pulse = 0.4 + Math.sin(t * 3 + pad.pulse) * 0.16 + (isNear ? 0.44 : 0);
          ctx.fillStyle = isNear ? 'rgba(255, 209, 102, 0.24)' : 'rgba(24, 28, 22, 0.5)';
          ctx.beginPath(); ctx.ellipse(0, 4, 30, 20, 0, 0, Math.PI * 2); ctx.fill();
          // 4 wooden corner stakes
          ctx.fillStyle = '#6e492c';
          [[-21, -7], [21, -7], [-21, 13], [21, 13]].forEach(([sx, sy]) => {
            ctx.beginPath(); ctx.roundRect(sx - 3, sy - 6, 6, 11, 2); ctx.fill();
          });
          ctx.strokeStyle = isNear ? '#ffd166' : `rgba(232, 198, 134, ${pulse})`;
          ctx.lineWidth = isNear ? 2.8 : 2;
          ctx.beginPath(); ctx.ellipse(0, 4, 26, 16, 0, 0, Math.PI * 2); ctx.stroke();

          const drawerOpenHere = game.ui.activePad && game.ui.activePad.id === pad.id;
          if (!isNear && !drawerOpenHere) {
            ctx.fillStyle = 'rgba(255, 228, 175, 0.8)';
            ctx.font = '900 10px system-ui, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('PLOT', 0, 4);
          }
        } else if (isNear && pad.building.type !== 'wall') {
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.ellipse(0, 4, 34, 22, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawTelegraphs(ctx, game) {
      for (const e of game.enemies) {
        if (e.type === 'boss' && e.slamTelegraph > 0) {
          const progress = 1 - e.slamTelegraph / 1.15;
          // Small, subtle ground ellipse right under the boss so it warns cleanly without covering the view
          ctx.save(); ctx.translate(e.x, e.y + 8);
          ctx.fillStyle = `rgba(255, 70, 35, ${0.06 + progress * 0.1})`;
          ctx.strokeStyle = 'rgba(255, 110, 45, 0.55)'; ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.ellipse(0, 0, 56, 32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.52)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(0, 0, Math.max(8, 56 * progress), Math.max(5, 32 * progress), 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
    }

    drawCastShadows(ctx, game) {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 10, 12, 0.42)';
      const sh = (x, y, rx, ry) => {
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      };
      for (const t of game.world.trees) if (t.alive) sh(t.x, t.y + 8, 28 * t.scale * t.spawnScale, 12 * t.scale * t.spawnScale);
      for (const r of game.world.rocks) if (r.alive) sh(r.x, r.y + 6, 26 * r.spawnScale, 11 * r.spawnScale);
      for (const c of game.world.crates) if (c.alive) sh(c.x, c.y + 8, 20 * c.spawnScale, 9 * c.spawnScale);
      for (const b of game.world.bushes) sh(b.x, b.y + 7, 22, 9);
      for (const p of game.world.pads) if (p.building && p.building.type !== 'trap') sh(p.x, p.y + 10, 30, 13);
      for (const e of game.enemies) {
        const hopE = (e.moveBlend || 0) * Math.abs(Math.sin(e.walkPhase || 0));
        const scE = e.type === 'phantom' ? (0.86 + Math.sin(game.time * 4 + e.phase) * 0.14) : (1 - hopE * 0.22);
        sh(e.x, e.y + e.r * 0.45, e.r * 1.1 * scE, e.r * 0.42 * scE);
      }
      const pHop = (game.player.moveBlend || 0) * Math.abs(Math.sin(game.player.walkPhase || 0));
      sh(game.player.x, game.player.y + 12, 19 * (1 - pHop * 0.22), 8.5 * (1 - pHop * 0.22));
      ctx.restore();
    }

    drawDashTrails(ctx, game) {
      for (const tr of game.dashTrails) {
        ctx.save();
        ctx.globalAlpha = tr.life * 0.42;
        ctx.fillStyle = game.hero.accent;
        ctx.beginPath(); ctx.arc(tr.x, tr.y - 10, 14 * tr.life, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Unified seamless rounded Spike Pit moat with distinct Lv1 Wood / Lv2 Iron / Lv3 Forged Steel upgrade visuals:
    // stakes stay strictly centered inside the wide trench floor, and level dots sit on a crisp centered badge!
    drawLevelBadge(ctx, x, y, lvl) {
      const label = lvl >= 10 ? 'LV MAX' : `LV ${lvl}`;
      ctx.save();
      ctx.font = '900 9.5px system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
      ctx.strokeStyle = lvl >= 10 ? '#fb923c' : '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 8, tw, 16, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = lvl >= 10 ? '#fef08a' : '#ffd166';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 0.5);
      ctx.restore();
    }

    drawTrapArcs(ctx, game) {
      const { Entities } = window.LC;
      for (const pad of game.world.pads) {
        const span = Entities.getArcSpan(game.world.pads, pad, 'trap');
        if (!span) continue;
        const b = pad.building;
        const lvl = b.level || 1;
        const arcLen = Math.abs(span.endAng - span.startAng) * span.ringR;
        const steps = Math.max(16, Math.floor(arcLen / 12));
        const flash = b.flash > 0;
        const trace = () => {
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const a = span.startAng + (span.endAng - span.startAng) * (s / steps);
            const x = Math.cos(a) * span.ringR, y = Math.sin(a) * span.ringR + 4;
            if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
        };

        ctx.save();
        ctx.lineCap = span.prevLinked || span.nextLinked ? 'butt' : 'round';
        ctx.lineJoin = 'round';
        const outerRim = lvl >= 3 ? '#1e293b' : (lvl === 2 ? '#334155' : '#26150a');
        const curbDark = flash ? '#d9a46d' : (lvl >= 3 ? '#3b4754' : (lvl === 2 ? '#586575' : '#7a4d28'));
        const curbLit  = flash ? '#f5cba0' : (lvl >= 3 ? '#64748b' : (lvl === 2 ? '#94a3b8' : '#a97442'));
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.44)'; ctx.lineWidth = 46; trace(); ctx.stroke();
        ctx.strokeStyle = outerRim; ctx.lineWidth = 40; trace(); ctx.stroke();
        ctx.strokeStyle = curbDark; ctx.lineWidth = 35; trace(); ctx.stroke();
        ctx.strokeStyle = curbLit; ctx.lineWidth = 30; trace(); ctx.stroke();
        ctx.strokeStyle = '#1b110a'; ctx.lineWidth = 25; trace(); ctx.stroke();
        ctx.strokeStyle = '#2d1e14'; ctx.lineWidth = 21; trace(); ctx.stroke();
        ctx.strokeStyle = 'rgba(12, 8, 5, 0.88)'; ctx.lineWidth = 14; trace(); ctx.stroke();

        const tieCount = Math.max(3, Math.floor(arcLen / 64));
        for (let i = 0; i <= tieCount; i++) {
          const tFrac = i / tieCount;
          if (i === 0 && span.prevLinked) continue;
          const a = span.startAng + (span.endAng - span.startAng) * tFrac;
          const tx = Math.cos(a) * span.ringR, ty = Math.sin(a) * span.ringR + 4;
          ctx.save();
          ctx.translate(tx, ty);
          ctx.rotate(a);
          ctx.fillStyle = lvl >= 2 ? '#64748b' : '#8d5b2e';
          ctx.strokeStyle = lvl >= 2 ? '#0f172a' : '#26150a';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.roundRect(-19, -3.5, 7, 7, 1.5); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.roundRect(12, -3.5, 7, 7, 1.5); ctx.fill(); ctx.stroke();
          ctx.fillStyle = lvl >= 3 ? '#fb923c' : (lvl === 2 ? '#e2e8f0' : '#3d2412');
          ctx.beginPath(); ctx.arc(-15.5, 0, 1.2, 0, Math.PI * 2); ctx.arc(15.5, 0, 1.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        const spikes = [];
        const spSteps = Math.max(6, Math.floor(arcLen / 18));
        for (let s = 1; s < spSteps; s++) {
          const a = span.startAng + (span.endAng - span.startAng) * (s / spSteps);
          const off = s % 2 === 0 ? -3.0 : 3.0;
          spikes.push({
            x: Math.cos(a) * (span.ringR + off),
            y: Math.sin(a) * (span.ringR + off) + 6,
            lean: s % 2 === 0 ? -0.05 : 0.05,
            h: 10.5 + (s % 2) * 1.4 + (lvl - 1) * 1.1
          });
        }
        spikes.sort((u, v) => u.y - v.y);
        for (const sp of spikes) {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.lean);
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.beginPath(); ctx.ellipse(0, 1, 3.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = lvl >= 2 ? '#475569' : '#7c4d26';
          ctx.strokeStyle = '#18100a'; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.roundRect(-2.4, -sp.h * 0.34, 4.8, sp.h * 0.44, 1.2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-2.7, -sp.h * 0.30); ctx.lineTo(0, -sp.h); ctx.lineTo(2.7, -sp.h * 0.30); ctx.closePath();
          ctx.fillStyle = lvl >= 3 ? '#fb923c' : '#cbd5e1'; ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -sp.h); ctx.lineTo(-1.8, -sp.h * 0.34); ctx.lineTo(0, -sp.h * 0.34); ctx.closePath();
          ctx.fillStyle = lvl >= 3 ? '#fef08a' : '#f8fafc'; ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Soft rounded ground shadow under the entire circular palisade wall arc
    drawWallGroundShadows(ctx, game) {
      const { Entities } = window.LC;
      ctx.save();
      ctx.lineCap = 'round';
      for (const pad of game.world.pads) {
        const span = Entities.getArcSpan(game.world.pads, pad, 'wall');
        if (!span) continue;
        const steps = 22;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)'; ctx.lineWidth = 22;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const a = span.startAng + (span.endAng - span.startAng) * (s / steps);
          const x = Math.cos(a) * span.ringR, y = Math.sin(a) * span.ringR + 9;
          if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        // Highlight curved foundation when hero stands near this wall segment
        if (game.nearestPad && game.nearestPad.id === pad.id) {
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.62)'; ctx.lineWidth = 3;
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const a = span.startAng + (span.endAng - span.startAng) * (s / steps);
            const x = Math.cos(a) * (span.ringR + 12), y = Math.sin(a) * (span.ringR + 12) + 8;
            if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Build ONE seamless, rounded, 3D-shaded cylindrical log palisade circle matching struct_wall.webp!
    // Every log post enters drawList individually sorted by Y so hero & enemies walk naturally behind/in front!
    pushWallLogDrawItems(drawList, ctx, game) {
      const { Entities } = window.LC;
      const placed = [];
      for (const pad of game.world.pads) {
        const span = Entities.getArcSpan(game.world.pads, pad, 'wall');
        if (!span) continue;
        const b = pad.building;
        const hpRatio = Math.max(0, b.hp / b.maxHp);
        const arcLen = Math.abs(span.endAng - span.startAng) * span.ringR;
        const postSpacing = 11.8;
        const steps = Math.max(10, Math.round(arcLen / postSpacing));
        const lvl = b.level || 1;
        for (let s = 0; s <= steps; s++) {
          const frac = s / steps;
          const a = span.startAng + (span.endAng - span.startAng) * frac;
          const x = Math.cos(a) * span.ringR;
          const y = Math.sin(a) * span.ringR + 6;
          // Deduplicate midpoint seam posts where two walls join seamlessly!
          if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < 6.5)) continue;
          const isEndPost = (s === 0 && !span.prevLinked) || (s === steps && !span.nextLinked);
          const isCenterAnchor = Math.hypot(x - pad.x, y - (pad.y + 6)) < 10;
          const seed = (pad.id + 1) * 13 + s * 7;
          const h = (isEndPost || isCenterAnchor ? 52 : (40 + (seed % 3) * 4.5)) + (lvl - 1) * 4.5 + (b.bounce || 0) * 4;
          const w = isEndPost || isCenterAnchor ? 16.5 : 13.8;
          const tilt = hpRatio < 0.4 ? Math.sin(seed) * 0.09 : Math.sin(seed) * 0.02;
          const item = {
            x, y, a, h, w, tilt, seed, lvl,
            damaged: hpRatio < 0.45,
            flash: b.flash > 0,
            isEndPost,
            endDir: s === 0 ? -1 : 1,
            outX: Math.cos(a), outY: Math.sin(a)
          };
          placed.push(item);
          drawList.push({ y: y + 2, fn: () => this.drawPalisadeLog(ctx, item) });
        }
      }
    }

    drawPalisadeLog(ctx, p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.tilt);
      const hw = p.w * 0.5;
      const bodyTop = -p.h + 13;

      // Diagonal wooden buttress strut brace on outer end posts (just like struct_wall.webp!)
      if (p.isEndPost) {
        const bx = p.outX * 16;
        const by = p.outY * 8 + 4;
        ctx.strokeStyle = '#241409'; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -p.h * 0.42); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = p.damaged ? '#5e3c24' : '#8a592e'; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(0, -p.h * 0.42); ctx.lineTo(bx, by); ctx.stroke();
        ctx.fillStyle = '#332011';
        ctx.beginPath(); ctx.arc(bx * 0.14, -p.h * 0.40, 1.3, 0, Math.PI * 2); ctx.fill();
      }

      // 3D Cylindrical rounded pine log body (horizontal cylinder shading!)
      const g = ctx.createLinearGradient(-hw, 0, hw, 0);
      if (p.flash) {
        g.addColorStop(0, '#c89566'); g.addColorStop(0.35, '#f2cfa3'); g.addColorStop(1, '#9c693d');
      } else if (p.damaged) {
        g.addColorStop(0, '#3a2213'); g.addColorStop(0.35, '#663e24'); g.addColorStop(0.75, '#4b2d18'); g.addColorStop(1, '#2b180c');
      } else if (p.lvl >= 2) {
        g.addColorStop(0, '#462b17'); g.addColorStop(0.35, '#8f5d32'); g.addColorStop(0.72, '#694020'); g.addColorStop(1, '#331d0e');
      } else {
        g.addColorStop(0, '#533018'); g.addColorStop(0.35, '#a8703d'); g.addColorStop(0.72, '#7d4d26'); g.addColorStop(1, '#3d220f');
      }
      ctx.fillStyle = g;
      ctx.strokeStyle = '#221208';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-hw, 2);
      ctx.lineTo(-hw, bodyTop);
      ctx.quadraticCurveTo(0, bodyTop + 3.5, hw, bodyTop);
      ctx.lineTo(hw, 2);
      ctx.quadraticCurveTo(0, 6.5, -hw, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle vertical wood grain stroke
      ctx.strokeStyle = 'rgba(34, 18, 8, 0.28)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(((p.seed % 5) - 2) * 1.1, bodyTop + 5); ctx.lineTo(((p.seed % 5) - 2) * 0.8, 1); ctx.stroke();

      // Shaved conical pencil-point tan tip matching struct_wall.webp!
      const tipG = ctx.createLinearGradient(-hw, bodyTop, hw, bodyTop);
      tipG.addColorStop(0, p.damaged ? '#7d5b3e' : '#b2804e');
      tipG.addColorStop(0.38, p.damaged ? '#b38d65' : '#e6c18b');
      tipG.addColorStop(1, p.damaged ? '#5e422b' : '#8c5f36');
      ctx.fillStyle = tipG;
      ctx.strokeStyle = '#221208';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-hw + 0.4, bodyTop + 0.5);
      ctx.lineTo(0, -p.h);
      ctx.lineTo(hw - 0.4, bodyTop + 0.5);
      ctx.quadraticCurveTo(0, bodyTop + 3.2, -hw + 0.4, bodyTop + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Level 3 forged iron tip cap!
      if (p.lvl >= 3) {
        ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(-hw * 0.55, bodyTop - 4.5); ctx.lineTo(0, -p.h - 2); ctx.lineTo(hw * 0.55, bodyTop - 4.5); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.moveTo(-hw * 0.35, bodyTop - 4.5); ctx.lineTo(0, -p.h - 2); ctx.lineTo(0, bodyTop - 4.5); ctx.closePath(); ctx.fill();
      }

      // Twin braided hemp rope lashings (or riveted iron strap at Level 2+) wrapping rounded log face!
      for (const ry of [bodyTop + 10, -10]) {
        if (p.lvl >= 2) {
          ctx.fillStyle = '#475569'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-hw - 0.6, ry - 2.2); ctx.quadraticCurveTo(0, ry + 0.6, hw + 0.6, ry - 2.2);
          ctx.lineTo(hw + 0.6, ry + 2.2); ctx.quadraticCurveTo(0, ry + 5, -hw - 0.6, ry + 2.2);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); ctx.arc(0, ry + 1.5, 1.0, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = '#2b180b'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-hw - 0.6, ry); ctx.quadraticCurveTo(0, ry + 3.2, hw + 0.6, ry); ctx.stroke();
          ctx.strokeStyle = '#c89e64'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(-hw - 0.4, ry); ctx.quadraticCurveTo(0, ry + 3.0, hw + 0.4, ry); ctx.stroke();
          ctx.strokeStyle = '#8b6131'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(-hw * 0.45, ry - 0.8); ctx.lineTo(-hw * 0.15, ry + 2.4);
          ctx.moveTo(hw * 0.1, ry - 0.3); ctx.lineTo(hw * 0.42, ry + 2.1); ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Wall HP bar, level stars & urgent pulsing repair badge cleanly floating above plot anchor
    drawWallOverlays(ctx, game) {
      const t = game.time;
      for (const pad of game.world.pads) {
        if (!pad.building || pad.building.type !== 'wall') continue;
        const b = pad.building;
        const isNear = game.nearestPad && game.nearestPad.id === pad.id;
        const hpRatio = Math.max(0, b.hp / b.maxHp);
        const h = 48 + Math.min(b.level - 1, 9) * 2.2;
        ctx.save();
        ctx.translate(pad.x, pad.y);
        if (isNear) this.drawLevelBadge(ctx, 0, 22, b.level);
        if (hpRatio < 0.35) {
          const wb = Math.sin(t * 8) * 3;
          ctx.fillStyle = 'rgba(20, 14, 14, 0.9)'; ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(16, -h + wb, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffd166'; ctx.font = '900 12px system-ui, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('!', 16, -h + wb);
        }
        if (b.hp < b.maxHp) this.drawMiniBar(ctx, 0, -h - 8, 42, 6, hpRatio, hpRatio < 0.35 ? '#ff4d6d' : '#ffb703');
        ctx.restore();
      }
    }

    drawRingFireballs(ctx, game) {
      if (!game.ringFireballs || game.ringFireballs.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fb of game.ringFireballs) {
        if (fb.trail && fb.trail.length > 1) {
          for (let i = 1; i < fb.trail.length; i++) {
            const f = i / fb.trail.length;
            ctx.strokeStyle = `rgba(255, 130, 20, ${f * 0.55})`;
            ctx.lineWidth = 2 + f * 10;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(fb.trail[i - 1].x, fb.trail[i - 1].y);
            ctx.lineTo(fb.trail[i].x, fb.trail[i].y);
            ctx.stroke();
          }
        }
        const g = ctx.createRadialGradient(fb.x, fb.y, 1, fb.x, fb.y, 20);
        g.addColorStop(0, 'rgba(255, 252, 210, 0.98)');
        g.addColorStop(0.35, 'rgba(255, 185, 45, 0.85)');
        g.addColorStop(0.72, 'rgba(255, 90, 15, 0.35)');
        g.addColorStop(1, 'rgba(255, 60, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(fb.x, fb.y, 20, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Hand-painted 4-frame storybook roaring campfire flame (ZERO dummy triangles!)
    drawFlameTongues(ctx, x, baseY, scale, t, seed = 0, rich = false) {
      if (scale <= 0.05) return;
      const fireImg = Sprites.get('anim_fire');
      if (fireImg) {
        const fi = Math.floor((t * 9.5 + seed) % 4 + 4) % 4;
        const h = (rich ? 92 : 44) * scale * (0.96 + Math.sin(t * 14 + seed) * 0.05);
        const w = h * ((fireImg.width / 4) / Math.max(1, fireImg.height));
        // Soft natural warm ember halo under flame base
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const eg = ctx.createRadialGradient(x, baseY - h * 0.14, 2, x, baseY - h * 0.2, Math.max(10, w * 0.72));
        eg.addColorStop(0, rich ? 'rgba(255, 195, 70, 0.36)' : 'rgba(255, 185, 65, 0.28)');
        eg.addColorStop(1, 'rgba(255, 90, 0, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(x, baseY - h * 0.2, Math.max(10, w * 0.72), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        this.drawStripFrame(ctx, fireImg, 4, fi, x, baseY + h * 0.12, h, {
          flipX: Math.sin(t * 1.1 + seed) > 0.65 && !rich,
          alpha: rich ? 0.96 : 0.92
        });
        return;
      }
    }

    drawCampfire(ctx, game) {
      const t = game.time;
      const fuelRatio = Math.max(0, Math.min(1, game.fireFuel / (game.maxFireFuel || CONFIG.FIRE_MAX_FUEL)));
      const pitImg = Sprites.get('campfire_pit') || Sprites.get('campfire');
      const pitH = 92;
      const pitBottomY = 30;
      // Stone ring & crossed firewood stay 100% FIXED size — NEVER shrink, jump, or shift on resize!
      if (pitImg) {
        this.drawSprite(ctx, pitImg, 0, pitBottomY, pitH);
      }
      // Compute flame base strictly RELATIVE to the fixed pit geometry (dead-center of crossed logs)!
      const flameBaseY = pitBottomY - pitH * 0.44;
      const fireScale = fuelRatio <= 0.01 ? 0 : (0.20 + Math.pow(fuelRatio, 0.85) * 0.88);
      // Warm inner ember bed fading smoothly with light/fuel (+ Night tier Hearth glow!)
      if (fuelRatio > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const tier = game.powerTier || 0;
        const eg = ctx.createRadialGradient(0, flameBaseY, 2, 0, flameBaseY, 22 + fuelRatio * 24 + tier * 10);
        if (tier >= 3) {
          eg.addColorStop(0, `rgba(125, 240, 255, ${0.24 + fuelRatio * 0.28})`);
          eg.addColorStop(0.55, `rgba(255, 190, 60, ${0.18 + fuelRatio * 0.2})`);
        } else if (tier >= 1) {
          eg.addColorStop(0, `rgba(255, 225, 95, ${0.20 + fuelRatio * 0.3})`);
        } else {
          eg.addColorStop(0, `rgba(255, 175, 55, ${0.14 + fuelRatio * 0.28})`);
        }
        eg.addColorStop(1, 'rgba(255, 90, 0, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.ellipse(0, flameBaseY + 2, 24 + fuelRatio * 24 + tier * 10, 15 + fuelRatio * 14 + tier * 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // Rising soft smoke curls proportional to fuel height
      if (!game.save.lowFx && fuelRatio > 0.04) {
        for (let s = 0; s < 3; s++) {
          const sp = (t * 0.55 + s * 0.33) % 1;
          ctx.fillStyle = `rgba(185, 182, 176, ${(1 - sp) * (0.08 + fuelRatio * 0.08)})`;
          ctx.beginPath();
          ctx.arc(Math.sin(t * 2 + s * 2) * (6 + sp * 12), flameBaseY - 38 * fireScale - sp * 56, 6 + sp * 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Hand-painted 4f roaring flames (100% full lush fire -> 12% tiny dying ember!)
      this.drawFlameTongues(ctx, 0, flameBaseY, fireScale, t, 0, true);
    }

    drawTree(ctx, tr, t, isRim) {
      const img = Sprites.get(tr.kind === 'autumn' ? 'tree_autumn' : 'tree_pine');
      const sway = Math.sin(t * 1.55 + tr.swayOffset) * 0.025 + (tr.hitShake > 0 ? Math.sin(t * 58) * 0.08 * tr.hitShake : 0);
      const sc = tr.scale * (tr.spawnScale || 1);
      if (img) {
        const targetH = (isRim ? 116 : 96) * sc;
        this.drawSprite(ctx, img, tr.x, tr.y + 12, targetH, {
          rot: sway,
          alpha: tr.kind === 'darkpine' ? 0.88 : 1
        });
      }
      if (!isRim && tr.hp < tr.maxHp) this.drawMiniBar(ctx, tr.x, tr.y - 90 * sc, 34, 5.5, tr.hp / tr.maxHp, '#8ee4af');
    }

    drawStump(ctx, tr, t) {
      ctx.save(); ctx.translate(tr.x, tr.y);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(0, 6, 15, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#472c1c'; ctx.strokeStyle = '#20120a'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 2, 13, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9a6e47';
      ctx.beginPath(); ctx.ellipse(0, -1, 10, 5.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6c4729'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, -1, 5.5, 3.1, 0, 0, Math.PI * 2); ctx.stroke();
      if (tr.regrowTimer < 6) {
        const s = 1 - tr.regrowTimer / 6;
        ctx.fillStyle = '#3b8c58';
        ctx.beginPath(); ctx.arc(Math.sin(t * 3) * 1.2, -5 - s * 5, 3 + s * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    drawRock(ctx, r) {
      const img = Sprites.get('rock');
      const shake = r.hitShake > 0 ? Math.sin(performance.now() * 0.08) * 4 * r.hitShake : 0;
      if (img) this.drawSprite(ctx, img, r.x + shake, r.y + 12, 58 * (r.spawnScale || 1));
      if (r.hp < r.maxHp) this.drawMiniBar(ctx, r.x, r.y - 46, 32, 5.5, r.hp / r.maxHp, '#cbd5e1');
    }

    drawRockRubble(ctx, r) {
      ctx.save(); ctx.translate(r.x, r.y);
      ctx.fillStyle = '#525a62';
      ctx.beginPath(); ctx.ellipse(-6, 3, 6, 4, 0.3, 0, Math.PI * 2); ctx.ellipse(6, 1, 5, 3.5, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawBush(ctx, b, t) {
      // Switch visibly to bare green bush when berries === 0!
      const img = b.berries > 0 ? Sprites.get('bush') : (Sprites.get('bush_empty') || Sprites.get('bush'));
      const shake = b.hitShake > 0 ? Math.sin(t * 50) * 0.08 * b.hitShake : Math.sin(t * 1.8 + b.x) * 0.018;
      if (img) {
        this.drawSprite(ctx, img, b.x, b.y + 10, 48, { rot: shake, alpha: 1 });
      }
    }

    drawCrate(ctx, c) {
      const img = Sprites.get('crate');
      const shake = c.hitShake > 0 ? Math.sin(performance.now() * 0.09) * 4 * c.hitShake : 0;
      if (img) this.drawSprite(ctx, img, c.x + shake, c.y + 10, 44 * (c.spawnScale || 1));
      if (c.hp < c.maxHp) this.drawMiniBar(ctx, c.x, c.y - 38, 28, 5, c.hp / c.maxHp, '#ffd166');
    }

    drawBuilding(ctx, pad, game) {
      const b = pad.building;
      const t = game.time;
      const hpRatio = Math.max(0, b.hp / b.maxHp);
      const bounce = 1 + (b.bounce || 0) * 0.14;
      const img = Sprites.get(b.type);
      const sizes = { wall: 76, turret: 92, mortar: 72, brazier: 86, garden: 74, shrine: 86 };
      const targetH = (sizes[b.type] || 76) * (0.96 + Math.min(b.level, 10) * 0.024);
      const tilt = hpRatio < 0.35 ? Math.sin(t * 2.5 + pad.id) * 0.045 : 0;

      if (img) {
        this.drawSprite(ctx, img, pad.x, pad.y + 18, targetH, {
          scaleX: bounce, scaleY: bounce, rot: tilt,
          flash: b.flash, flipX: b.type === 'mortar' && Math.cos(b.angle || 0) < 0
        });
      }

      // Hand-painted animated flame tongues seated snugly inside Iron Brazier cage top & synced to fuel warmth!
      if (b.type === 'brazier') {
        const fuelRatio = Math.max(0.18, game.fireFuel / (game.maxFireFuel || CONFIG.FIRE_MAX_FUEL));
        const brazierFlameY = pad.y + 18 - targetH * 0.65;
        this.drawFlameTongues(ctx, pad.x, brazierFlameY, (0.58 + Math.min(b.level, 10) * 0.03) * (0.62 + fuelRatio * 0.42), t, pad.id * 1.9, false);
      }
      // Subtle floating gold glint on Gold Altar crystal
      if (b.type === 'shrine') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 220, 90, ${0.18 + Math.sin(t * 5 + pad.id) * 0.08})`;
        ctx.beginPath(); ctx.arc(pad.x, pad.y - 50, 16, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Age-of-Empires damage cracks & urgent pulsing repair badge!
      ctx.save();
      ctx.translate(pad.x, pad.y);
      if (hpRatio < 0.65) {
        ctx.strokeStyle = 'rgba(20, 12, 8, 0.85)'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-12, -26); ctx.lineTo(-4, -12); ctx.lineTo(-9, 0); ctx.stroke();
      }
      if (hpRatio < 0.35) {
        const wb = Math.sin(t * 8) * 3;
        ctx.fillStyle = 'rgba(20, 14, 14, 0.9)'; ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(20, -48 + wb, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffd166'; ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', 20, -48 + wb);
      }

      // Only show compact LV badge when player walks near this plot (zero permanent dots!)
      const isNear = game.nearestPad && game.nearestPad.id === pad.id;
      if (isNear) this.drawLevelBadge(ctx, 0, 22, b.level);
      if (b.hp < b.maxHp) this.drawMiniBar(ctx, 0, -targetH + 8, 42, 6, hpRatio, hpRatio < 0.35 ? '#ff4d6d' : '#ffb703');
      ctx.restore();
    }

    drawChest(ctx, c, t) {
      const bob = Math.sin(t * 4.2 + c.x) * 3;
      const img = Sprites.get('chest');
      const pulse = 0.85 + Math.sin(t * 4.5 + c.x) * 0.15;
      ctx.save(); ctx.translate(c.x, c.y + bob);
      // Soft feathered elliptical ground glow (zero hard circular edge, zero ring, zero dot!)
      ctx.save();
      ctx.translate(0, 8);
      ctx.scale(1, 0.55);
      const glowG = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
      glowG.addColorStop(0, c.rare ? `rgba(76, 201, 240, ${0.24 * pulse})` : `rgba(255, 210, 90, ${0.22 * pulse})`);
      glowG.addColorStop(0.55, c.rare ? `rgba(76, 201, 240, ${0.09 * pulse})` : `rgba(255, 195, 70, ${0.08 * pulse})`);
      glowG.addColorStop(1, 'rgba(255, 195, 70, 0)');
      ctx.fillStyle = glowG;
      ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
      // Pulsing + smoothly rotating ring beneath the chest (zero dots, crisp pickup indicator)
      const ringR = 30 + Math.sin(t * 5 + c.x) * 2.5;
      ctx.strokeStyle = c.rare
        ? `rgba(76, 201, 240, ${0.42 + Math.sin(t * 6) * 0.16})`
        : `rgba(255, 209, 102, ${0.38 + Math.sin(t * 6) * 0.14})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
      const rot = t * 2.4 + c.x * 0.01;
      ctx.lineCap = 'round';
      ctx.strokeStyle = c.rare ? 'rgba(165, 243, 252, 0.85)' : 'rgba(255, 238, 165, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, 0, ringR, rot, rot + Math.PI * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, ringR, rot + Math.PI, rot + Math.PI * 1.55); ctx.stroke();
      ctx.restore();
      if (img) this.drawSprite(ctx, img, 0, 14, 62);
      if (c.progress > 0) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, -14, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.progress); ctx.stroke();
      }
      ctx.restore();
    }

    drawDrop(ctx, d, t) {
      const bob = Math.sin(t * 5.8 + d.phase) * 3.5;
      ctx.save(); ctx.translate(d.x, d.y + bob);
      if (d.kind === 'coin') {
        const img = Sprites.get('coin');
        // Big crisp shiny pickup so progress pops clearly on the map!
        ctx.fillStyle = 'rgba(255, 209, 102, 0.22)';
        ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
        if (img) this.drawSprite(ctx, img, 0, 13, 30);
        else { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); }
      } else if (d.kind === 'gem') {
        const img = Sprites.get('gem');
        ctx.fillStyle = 'rgba(76, 201, 240, 0.26)';
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
        if (img) this.drawSprite(ctx, img, 0, 15, 34);
        else { ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); }
      } else if (d.kind === 'wood') {
        ctx.rotate(0.35);
        ctx.fillStyle = '#8d5524'; ctx.strokeStyle = '#381e0a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-12, -6, 24, 12, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c48f5a'; ctx.beginPath(); ctx.ellipse(10, 0, 3.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'stone') {
        ctx.fillStyle = '#8c9aa8'; ctx.strokeStyle = '#2d3748'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-4, -9); ctx.lineTo(8, -6); ctx.lineTo(11, 5); ctx.lineTo(-2, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (d.kind === 'berry') {
        ctx.fillStyle = '#ff3d68'; ctx.strokeStyle = '#4f0c1d'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(-4, 2, 6, 0, Math.PI * 2); ctx.arc(4, 1, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#52b788'; ctx.beginPath(); ctx.ellipse(0, -6, 5, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Zero-seam articulated biped walk cycle: hip-pivoted left/right leg stride + bobbing upper torso + lunge!
    drawArticulatedBiped(ctx, img, cx, bottomY, targetH, opts = {}) {
      if (!img) return;
      const iw = img.width, ih = img.height;
      const ratio = iw / Math.max(1, ih);
      const h = targetH, w = targetH * ratio;
      const hip = opts.hip || 0.69;
      const splitX = opts.splitX || 0.5;
      const legMin = opts.legMin !== undefined ? opts.legMin : (opts.staffCut || 0);
      const legMax = opts.legMax !== undefined ? opts.legMax : 1;
      const ph = opts.walkPhase || 0;
      const mb = opts.moveBlend || 0;
      const s = Math.sin(ph), c = Math.cos(ph);
      const hop = Math.abs(s) * (opts.hop || 6.5) * mb;
      const breath = (1 - mb) * Math.sin(opts.time * 3 + (opts.seed || 0)) * 0.024;
      const sx = (opts.scaleX || 1) * (1 - Math.abs(s) * 0.055 * mb - breath * 0.5);
      const sy = (opts.scaleY || 1) * (1 + Math.abs(s) * 0.065 * mb + breath);
      const legAng = opts.legAng || 0.34;
      const legLift = opts.legLift || 5.5;
      const bodyTilt = (opts.lean || 0) * mb + s * (opts.bodyRoll || 0.075) * mb + (opts.rot || 0);
      const lungeX = opts.lungeX || 0;
      const lungeY = opts.lungeY || 0;

      ctx.save();
      ctx.translate(cx + lungeX, bottomY + lungeY);
      if (opts.flipX) ctx.scale(-1, 1);
      if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;

      const drawLeg = (fromFrac, toFrac, phaseOffset, pivotFrac) => {
        const ang = Math.sin(ph + phaseOffset) * legAng * mb;
        const lift = Math.max(0, -Math.cos(ph + phaseOffset)) * legLift * mb;
        const px = (pivotFrac - 0.5) * w;
        const py = -(1 - hip + 0.02) * h;
        const sX = fromFrac * iw, sW = (toFrac - fromFrac) * iw;
        const sY = (hip - 0.05) * ih, sH = (1 - hip + 0.05) * ih;
        const dX = (fromFrac - 0.5) * w, dW = (toFrac - fromFrac) * w;
        const dH = (1 - hip + 0.05) * h;
        ctx.save();
        ctx.translate(px, py - lift - hop * 0.72);
        ctx.rotate(ang);
        ctx.drawImage(img, sX, sY, sW, sH, dX - px, -0.02 * h, dW, dH);
        ctx.restore();
      };

      // Back/left & front/right alternating legs pivoted inside the hips (zero seam, keeps outer arms/cloaks attached!)
      drawLeg(legMin, Math.min(legMax, splitX + 0.03), 0, Math.max(legMin + 0.06, splitX - 0.12));
      drawLeg(Math.max(legMin, splitX - 0.03), legMax, Math.PI, Math.min(legMax - 0.06, splitX + 0.12));

      // Upper body / torso / head / weapons with generous overlap, bounce, lean & squash-stretch
      ctx.save();
      ctx.translate(0, -hop);
      ctx.rotate(bodyTilt);
      ctx.scale(sx, sy);
      const upH = (hip + 0.06) * ih;
      const upDH = (hip + 0.06) * h;
      ctx.drawImage(img, 0, 0, iw, upH, -w / 2, -h, w, upDH);
      // Keep outer arms, giant fists, lantern poles & side cloaks attached to upper torso!
      if (legMin > 0) {
        const sW = legMin * iw, dW = legMin * w;
        ctx.drawImage(img, 0, (hip - 0.02) * ih, sW, (1 - hip + 0.02) * ih, -w / 2, -(1 - hip + 0.02) * h, dW, (1 - hip + 0.02) * h);
      }
      if (legMax < 1) {
        const sX = legMax * iw, sW = (1 - legMax) * iw;
        const dX = (legMax - 0.5) * w, dW = (1 - legMax) * w;
        ctx.drawImage(img, sX, (hip - 0.02) * ih, sW, (1 - hip + 0.02) * ih, dX, -(1 - hip + 0.02) * h, dW, (1 - hip + 0.02) * h);
      }
      ctx.restore();

      // Brief white hit-flash silhouette matched to current pose
      if (opts.flash > 0.08) {
        const fc = this.flashCtx, fw = this.flashCanvas.width, fh = this.flashCanvas.height;
        fc.globalCompositeOperation = 'source-over';
        fc.clearRect(0, 0, fw, fh);
        fc.drawImage(img, 0, 0, fw, fh);
        fc.globalCompositeOperation = 'source-in';
        fc.fillStyle = opts.flashColor || '#ffffff';
        fc.fillRect(0, 0, fw, fh);
        const maxFlash = opts.maxFlash !== undefined ? opts.maxFlash : 0.65;
        ctx.save();
        ctx.translate(0, -hop);
        ctx.rotate(bodyTilt);
        ctx.scale(sx, sy);
        ctx.globalAlpha = Math.min(maxFlash, opts.flash * maxFlash);
        ctx.drawImage(this.flashCanvas, -w / 2, -h, w, h);
        ctx.restore();
      }
      ctx.restore();
    }

    // Smooth horizontal ribbon wave (robe hem for Pyro, billowing cloak for Phantom, writhing Spitter plant!)
    drawRibbonWave(ctx, img, cx, bottomY, targetH, opts = {}) {
      if (!img) return;
      const iw = img.width, ih = img.height;
      const w = targetH * (iw / Math.max(1, ih)), h = targetH;
      const strips = 10;
      const ph = opts.wavePhase || 0;
      const amp = opts.amp || 5;
      const freq = opts.freq || 3.4;
      const anchorTop = opts.anchorTop !== false; // true: head/shoulders anchored, hem billows; false: roots anchored, head whips!
      ctx.save();
      ctx.translate(cx + (opts.lungeX || 0), bottomY + (opts.bob || 0));
      if (opts.flipX) ctx.scale(-1, 1);
      if (opts.rot) ctx.rotate(opts.rot);
      if (opts.scaleX || opts.scaleY) ctx.scale(opts.scaleX || 1, opts.scaleY || 1);
      if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;

      for (let i = 0; i < strips; i++) {
        const f0 = i / strips;
        const f1 = Math.min(1, (i + 1) / strips + 0.018);
        const flex = anchorTop ? Math.pow(f0, 1.5) : Math.pow(1 - f0, 1.35);
        const shift = Math.sin(ph - f0 * freq) * amp * flex;
        const sy = f0 * ih, sh = (f1 - f0) * ih;
        const dy = -h + f0 * h, dh = (f1 - f0) * h;
        ctx.drawImage(img, 0, sy, iw, sh, -w / 2 + shift, dy, w, dh);
      }

      if (opts.flash > 0.08) {
        const fc = this.flashCtx, fw = this.flashCanvas.width, fh = this.flashCanvas.height;
        fc.globalCompositeOperation = 'source-over';
        fc.clearRect(0, 0, fw, fh);
        fc.drawImage(img, 0, 0, fw, fh);
        fc.globalCompositeOperation = 'source-in';
        fc.fillStyle = opts.flashColor || '#ffffff';
        fc.fillRect(0, 0, fw, fh);
        const maxFlash = opts.maxFlash !== undefined ? opts.maxFlash : 0.65;
        ctx.globalAlpha = Math.min(maxFlash, opts.flash * maxFlash);
        ctx.drawImage(this.flashCanvas, -w / 2, -h, w, h);
      }
      ctx.restore();
    }

    // Bounding quadruped gallop (4 overlapping vertical segments: snout, chest+front paws, arched spine, rear+tail!)
    drawGallopQuadruped(ctx, img, cx, bottomY, targetH, opts = {}) {
      if (!img) return;
      const iw = img.width, ih = img.height;
      const w = targetH * (iw / Math.max(1, ih)), h = targetH;
      const ph = opts.walkPhase || 0;
      const mb = opts.moveBlend || 0;
      const hop = Math.abs(Math.sin(ph)) * 9 * mb;
      const stretchX = 1 + Math.cos(ph) * 0.12 * mb;
      const stretchY = 1 - Math.cos(ph) * 0.09 * mb;
      const segs = 4;

      ctx.save();
      ctx.translate(cx + (opts.lungeX || 0), bottomY - hop);
      if (opts.flipX) ctx.scale(-1, 1);
      if (opts.rot) ctx.rotate(opts.rot);
      ctx.scale(stretchX * (opts.scaleX || 1), stretchY * (opts.scaleY || 1));

      for (let i = 0; i < segs; i++) {
        const f0 = i / segs;
        const f1 = Math.min(1, (i + 1) / segs + 0.045);
        // Front reaches down as rear kicks up during wolf bound!
        const wave = Math.sin(ph + f0 * 3.1) * 5.2 * mb;
        const arch = -Math.sin(f0 * Math.PI) * Math.max(0, Math.cos(ph)) * 3.5 * mb;
        const sx = f0 * iw, sw = (f1 - f0) * iw;
        const dx = -w / 2 + f0 * w, dw = (f1 - f0) * w;
        ctx.drawImage(img, sx, 0, sw, ih, dx, -h + wave + arch, dw, h);
      }

      if (opts.flash > 0.08) {
        const fc = this.flashCtx, fw = this.flashCanvas.width, fh = this.flashCanvas.height;
        fc.globalCompositeOperation = 'source-over';
        fc.clearRect(0, 0, fw, fh);
        fc.drawImage(img, 0, 0, fw, fh);
        fc.globalCompositeOperation = 'source-in';
        fc.fillStyle = opts.flashColor || '#ffffff';
        fc.fillRect(0, 0, fw, fh);
        ctx.globalAlpha = Math.min(0.65, opts.flash * 0.65);
        ctx.drawImage(this.flashCanvas, -w / 2, -h, w, h);
      }
      ctx.restore();
    }

    // Crisp horizontal multi-frame sprite sheet player (real hand-painted Run / Attack frames!)
    drawStripFrame(ctx, stripImg, frameCount, frameIdx, cx, bottomY, targetH, opts = {}) {
      if (!stripImg || !stripImg.width) return false;
      const fw = stripImg.width / frameCount;
      const fh = stripImg.height;
      const ratio = fw / Math.max(1, fh);
      const h = targetH * (opts.scaleY || 1);
      const w = targetH * ratio * (opts.scaleX || 1);
      const fi = Math.max(0, Math.min(frameCount - 1, Math.floor(frameIdx)));
      const sx = fi * fw;
      ctx.save();
      ctx.translate(cx + (opts.offsetX || 0), bottomY + (opts.offsetY || 0));
      if (opts.flipX) ctx.scale(-1, 1);
      if (opts.rot) ctx.rotate(opts.rot);
      if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
      ctx.drawImage(stripImg, sx, 0, fw, fh, -w / 2, -h, w, h);
      if (opts.flash > 0.08) {
        const fc = this.flashCtx;
        fc.globalCompositeOperation = 'source-over';
        fc.clearRect(0, 0, fc.canvas.width, fc.canvas.height);
        fc.drawImage(stripImg, sx, 0, fw, fh, 0, 0, fc.canvas.width, fc.canvas.height);
        fc.globalCompositeOperation = 'source-in';
        fc.fillStyle = opts.flashColor || '#ffffff';
        fc.fillRect(0, 0, fc.canvas.width, fc.canvas.height);
        const maxFlash = opts.maxFlash !== undefined ? opts.maxFlash : 0.65;
        ctx.globalAlpha = Math.min(maxFlash, opts.flash * maxFlash);
        ctx.drawImage(this.flashCanvas, -w / 2, -h, w, h);
      }
      ctx.restore();
      return true;
    }

    drawPlayer(ctx, game) {
      const p = game.player;
      const hScale = game.heroScale || 1;
      const footX = p.x;
      const footY = p.y + 16;
      ctx.save();
      if (hScale !== 1) {
        ctx.translate(footX, footY);
        ctx.scale(hScale, hScale);
        ctx.translate(-footX, -footY);
      }
      try {
        this._drawPlayerInner(ctx, game);
      } finally {
        ctx.restore();
      }
    }

    _drawPlayerInner(ctx, game) {
      const p = game.player;
      const t = game.time;
      const img = Sprites.get(`hero_${game.hero.id}`) || Sprites.get('hero_lumberjack');
      if (!img) return;
      const alpha = (p.invuln > 0 && Math.floor(t * 20) % 2 === 0) ? 0.58 : 1;
      const mb = p.moveBlend !== undefined ? p.moveBlend : (Math.hypot(p.vx, p.vy) > 12 ? 1 : 0);
      const ph = p.walkPhase !== undefined ? p.walkPhase : t * 13;
      const swingProg = p.swingTimer > 0 ? (1 - p.swingTimer / 0.22) : 0;
      const swingCurve = p.swingTimer > 0 ? (swingProg < 0.28 ? -swingProg / 0.28 : Math.sin(((swingProg - 0.28) / 0.72) * Math.PI)) : 0;
      const swingTilt = swingCurve * 0.28 * p.facing;
      const lungeX = p.swingTimer > 0 ? Math.cos(p.aimAngle) * Math.max(0, swingCurve) * 10 : 0;
      const lungeY = p.swingTimer > 0 ? Math.sin(p.aimAngle) * Math.max(0, swingCurve) * 6 : 0;
      const flash = p.invuln > 0.45 ? 0.55 : 0;

      // TRUE frame-by-frame hand-painted animation for Woodcutter:
      // [1] Axe -> axe sprites; [2] Pistol / [3] Shotgun -> UNARMED gun-ready sprites + real hand-gripped firearm!
      // Anatomical Z-order: when running UP (facing away, showing BACK), the hero's hands are on their FRONT
      // (far side of torso) so the weapon renders BEHIND the back/cloak with the barrel/blade poking outward!
      // When running DOWN (facing viewer) or SIDE, the weapon renders cleanly IN FRONT of the body!
      const aimLeft = Math.abs(Math.cos(p.aimAngle)) < 0.35 ? (p.facing < 0) : (Math.cos(p.aimAngle) < 0);
      const isBackView = p.moveDir === 'back';
      if (game.hero.id === 'lumberjack') {
        const hasGun = game.currentWeapon !== 'axe';
        if (hasGun) {
          const gunBfStrip = Sprites.get('anim_woodcutter_gun_bf');
          if ((p.moveDir === 'back' || p.moveDir === 'front') && mb > 0.2 && gunBfStrip) {
            const step = Math.floor((((ph % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2)) % 2;
            const fi = (p.moveDir === 'back' ? 0 : 2) + step;
            const hop = step === 0 ? -3.5 : 1.5;
            const targetH = 82;
            const fw = (gunBfStrip.width / 4 / Math.max(1, gunBfStrip.height)) * targetH;
            // Exact pixel-measured outer left/right fists per frame!
            const bfLeft = [[0.242, 0.469], [0.258, 0.446], [0.252, 0.434], [0.230, 0.446]];
            const bfRight = [[0.745, 0.435], [0.764, 0.464], [0.764, 0.467], [0.739, 0.446]];
            const [gx, gy] = (aimLeft ? bfLeft[fi] : bfRight[fi]) || [aimLeft ? 0.25 : 0.75, 0.45];
            const outShift = isBackView ? (aimLeft ? -1 : 1) : 0;
            const hx = p.x + (gx - 0.5) * fw + outShift;
            const hy = p.y + 16 + hop - (1 - gy) * targetH + (isBackView ? -2 : 0);
            if (isBackView) this.drawHeldWeapon(ctx, game, hx, hy, '#6b4226', true);
            this.drawStripFrame(ctx, gunBfStrip, 4, fi, p.x, p.y + 16 + hop, targetH, {
              alpha, flash, flashColor: '#ff6b6b'
            });
            if (!isBackView) this.drawHeldWeapon(ctx, game, hx, hy, '#6b4226', true);
            return;
          }
          const gunStrip = Sprites.get('anim_woodcutter_gun');
          if (gunStrip) {
            const runOrder = [1, 2, 3, 2];
            const fi = mb > 0.2 ? runOrder[Math.floor(((ph % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4] : 0;
            const hop = (mb > 0.2 && (fi === 3)) ? -4.5 : (fi === 2 ? 1.5 : 0);
            const targetH = 82;
            const grips = [[0.772, 0.405], [0.766, 0.409], [0.749, 0.449], [0.76, 0.419]];
            const [gx, gy] = grips[fi] || grips[0];
            const fw = (gunStrip.width / 4 / Math.max(1, gunStrip.height)) * targetH;
            const handX = p.x + (p.facing < 0 ? -(gx - 0.5) : (gx - 0.5)) * fw;
            const handY = p.y + 16 + hop - (1 - gy) * targetH;
            this.drawStripFrame(ctx, gunStrip, 4, fi, p.x, p.y + 16, targetH, {
              flipX: p.facing < 0,
              offsetY: hop,
              alpha, flash, flashColor: '#ff6b6b'
            });
            this.drawHeldWeapon(ctx, game, handX, handY, '#6b4226', true);
            return;
          }
        }
        const atkStrip = Sprites.get('anim_woodcutter_atk');
        const runStrip = Sprites.get('anim_woodcutter_run');
        const backStrip = Sprites.get('anim_woodcutter_back');
        const frontStrip = Sprites.get('anim_woodcutter_front');
        if (p.swingTimer > 0 && !hasGun && atkStrip) {
          const fi = Math.min(3, Math.floor(swingProg * 4));
          this.drawStripFrame(ctx, atkStrip, 4, fi, p.x, p.y + 16, 84, {
            flipX: p.facing < 0,
            offsetX: Math.cos(p.aimAngle) * (fi === 2 ? 10 : (fi === 1 ? 5 : 0)),
            offsetY: Math.sin(p.aimAngle) * (fi === 2 ? 5 : 0),
            alpha, flash, flashColor: '#ff6b6b'
          });
          return;
        }
        if (mb > 0.2 && p.moveDir === 'back' && backStrip && !hasGun) {
          const fi = Math.floor(((ph % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          this.drawStripFrame(ctx, backStrip, 4, fi, p.x, p.y + 16, 82, {
            offsetY: fi === 3 ? -4 : (fi === 1 ? 1.5 : -1),
            alpha, flash, flashColor: '#ff6b6b'
          });
          return;
        }
        if (mb > 0.2 && p.moveDir === 'front' && frontStrip && !hasGun) {
          const fi = Math.floor(((ph % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          this.drawStripFrame(ctx, frontStrip, 4, fi, p.x, p.y + 16, 82, {
            offsetY: fi === 3 ? -4 : (fi === 1 ? 1.5 : -1),
            alpha, flash, flashColor: '#ff6b6b'
          });
          return;
        }
        if (mb > 0.2 && runStrip) {
          const fi = Math.floor(((ph % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          const hop = (fi === 3 ? -5 : (fi === 1 ? 1.5 : -1));
          this.drawStripFrame(ctx, runStrip, 4, fi, p.x, p.y + 16, 82, {
            flipX: p.facing < 0,
            offsetY: hop,
            scaleX: fi === 1 ? 1.04 : 1,
            scaleY: fi === 1 ? 0.96 : 1,
            alpha, flash, flashColor: '#ff6b6b'
          });
          return;
        }
        const br = Math.sin(t * 3.0) * 0.025;
        this.drawSprite(ctx, img, p.x, p.y + 15, 76, {
          flipX: p.facing < 0,
          scaleX: 1 - br * 0.5, scaleY: 1 + br,
          alpha, flash, flashColor: '#ff6b6b'
        });
        return;
      }

      // Generic 4-way unarmed animation sheet hookup for Scout, Ember Keeper, Iron Warden & Shadow Hunter!
      // Plays automatically whenever anim_{id}_run & anim_{id}_bf sheets are present on disk!
      const HERO_HANDS = {
        scout: {
          dx: 0.36, dy: 0.46, glove: '#6e4427',
          grips: [[0.754, 0.374], [0.799, 0.401], [0.755, 0.470], [0.821, 0.423]],
          bfLeft: [[0.267, 0.475], [0.300, 0.459], [0.261, 0.472], [0.242, 0.482]],
          bfRight: [[0.697, 0.456], [0.733, 0.476], [0.758, 0.480], [0.739, 0.472]]
        },
        pyro: {
          dx: 0.28, dy: 0.43, glove: '#e8c4a6',
          grips: [[0.719, 0.446], [0.800, 0.417], [0.720, 0.489], [0.804, 0.455]],
          bfLeft: [[0.255, 0.470], [0.242, 0.480], [0.352, 0.432], [0.278, 0.470]],
          bfRight: [[0.768, 0.488], [0.755, 0.470], [0.722, 0.470], [0.648, 0.432]]
        },
        warden: {
          dx: 0.24, dy: 0.40, glove: '#69727b',
          grips: [[0.752, 0.483], [0.773, 0.434], [0.734, 0.471], [0.768, 0.466]],
          bfLeft: [[0.268, 0.548], [0.272, 0.548], [0.302, 0.506], [0.302, 0.506]],
          bfRight: [[0.726, 0.548], [0.732, 0.548], [0.696, 0.506], [0.696, 0.506]]
        },
        hunter: {
          dx: 0.22, dy: 0.42, glove: '#5a3d28',
          grips: [[0.711, 0.382], [0.729, 0.388], [0.715, 0.445], [0.725, 0.398]],
          bfLeft: [[0.298, 0.530], [0.295, 0.532], [0.335, 0.472], [0.298, 0.508]],
          bfRight: [[0.708, 0.536], [0.702, 0.530], [0.696, 0.508], [0.665, 0.472]]
        }
      };
      const hh = HERO_HANDS[game.hero.id] || HERO_HANDS.scout;
      const heroBf = Sprites.get(`anim_${game.hero.id}_bf`);
      const heroRun = Sprites.get(`anim_${game.hero.id}_run`);
      if ((p.moveDir === 'back' || p.moveDir === 'front') && mb > 0.2 && heroBf) {
        const step = Math.floor((((ph % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2)) % 2;
        const fi = (p.moveDir === 'back' ? 0 : 2) + step;
        const hop = step === 0 ? -3.5 : 1.5;
        const targetH = 80;
        const fw = (heroBf.width / 4 / Math.max(1, heroBf.height)) * targetH;
        const bl = hh.bfLeft || [[0.25, 0.46], [0.25, 0.46], [0.25, 0.46], [0.25, 0.46]];
        const br = hh.bfRight || [[0.75, 0.46], [0.75, 0.46], [0.75, 0.46], [0.75, 0.46]];
        const [gx, gy] = aimLeft ? bl[fi] : br[fi];
        const outShift = isBackView ? (aimLeft ? -1 : 1) : 0;
        const hx = p.x + (gx - 0.5) * fw + outShift;
        const hy = p.y + 16 + hop - (1 - gy) * targetH + (isBackView ? -2 : 0);
        if (isBackView) this.drawHeldWeapon(ctx, game, hx, hy, hh.glove, true);
        this.drawStripFrame(ctx, heroBf, 4, fi, p.x, p.y + 16 + hop, targetH, {
          alpha, flash, flashColor: '#ff6b6b'
        });
        if (!isBackView) this.drawHeldWeapon(ctx, game, hx, hy, hh.glove, true);
        return;
      }
      if (heroRun) {
        // Use clean unarmed run sheet for ALL directions (prevents falling back to baked staff/hammer portraits!)
        const runOrder = [1, 2, 3, 2];
        const fi = mb > 0.2 ? runOrder[Math.floor(((ph % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4] : 0;
        const hop = (mb > 0.2 && fi === 3) ? -4.5 : (fi === 2 ? 1.5 : 0);
        const dirTilt = (mb > 0.2 && p.moveDir === 'back') ? -0.06 : (mb > 0.2 && p.moveDir === 'front' ? 0.06 : 0);
        const atkLungeX = (game.currentWeapon === 'axe' && p.swingTimer > 0) ? lungeX * 0.5 : 0;
        const atkLungeY = (game.currentWeapon === 'axe' && p.swingTimer > 0) ? lungeY * 0.5 : 0;
        const targetH = 82;
        let hx = p.x + atkLungeX + (p.facing < 0 ? -17 : 17);
        let hy = p.y + 16 + hop + atkLungeY - 34;
        if (hh.grips) {
          const [gx, gy] = hh.grips[fi] || hh.grips[0];
          const fw = (heroRun.width / 4 / Math.max(1, heroRun.height)) * targetH;
          hx = p.x + atkLungeX + (p.facing < 0 ? -(gx - 0.5) : (gx - 0.5)) * fw;
          hy = p.y + 16 + hop + atkLungeY - (1 - gy) * targetH;
        }
        this.drawStripFrame(ctx, heroRun, 4, fi, p.x + atkLungeX, p.y + 16 + hop + atkLungeY, targetH, {
          flipX: p.facing < 0,
          rot: dirTilt * (p.facing < 0 ? -1 : 1),
          alpha, flash, flashColor: '#ff6b6b'
        });
        this.drawHeldWeapon(ctx, game, hx, hy, hh.glove, true);
        return;
      }

      const heroW = 76 * (img.width / Math.max(1, img.height));
      const heroHop = Math.abs(Math.sin(ph)) * (game.hero.id === 'pyro' ? 6.2 : 6.5) * mb;
      const hX = p.x + lungeX + (p.facing < 0 ? -hh.dx : hh.dx) * heroW;
      const hY = p.y + 15 + lungeY - heroHop - hh.dy * 76;

      if (game.hero.id === 'pyro') {
        this.drawRibbonWave(ctx, img, p.x, p.y + 15, 76, {
          flipX: p.facing < 0,
          wavePhase: ph * 1.15 + t * 2.8,
          amp: 2.8 + mb * 6.5,
          freq: 3.8,
          anchorTop: true,
          bob: -heroHop + Math.sin(t * 3.2) * 1.6 * (1 - mb),
          scaleX: 1 - Math.abs(Math.sin(ph)) * 0.05 * mb,
          scaleY: 1 + Math.abs(Math.sin(ph)) * 0.06 * mb,
          rot: (p.moveDir === 'back' ? -0.05 : 0.1) * mb * (p.facing < 0 ? -1 : 1) + Math.sin(ph) * 0.055 * mb + swingTilt * (p.facing < 0 ? -1 : 1),
          lungeX,
          alpha, flash, flashColor: '#ff6b6b'
        });
      } else {
        this.drawArticulatedBiped(ctx, img, p.x, p.y + 15, 76, {
          flipX: p.facing < 0,
          walkPhase: ph,
          moveBlend: mb,
          hip: game.hero.id === 'warden' ? 0.67 : 0.70,
          splitX: 0.5,
          legMin: game.hero.id === 'scout' ? 0.30 : (game.hero.id === 'hunter' ? 0.16 : 0.14),
          legMax: game.hero.id === 'warden' ? 0.86 : 0.88,
          hop: 7.0,
          legAng: game.hero.id === 'warden' ? 0.30 : 0.42,
          legLift: 6.5,
          lean: 0.13,
          bodyRoll: 0.09,
          rot: swingTilt * (p.facing < 0 ? -1 : 1),
          lungeX, lungeY,
          time: t, alpha, flash, flashColor: '#ff6b6b'
        });
      }
      this.drawHeldWeapon(ctx, game, hX, hY, hh.glove, true);
    }

    drawEnemy(ctx, e, t) {
      const NEW_SHEETS = {
        bone_archer: { h: 68, barW: 32, barC: '#fde047' },
        wolf:        { h: 56, barW: 30, barC: '#fb923c' },
        bomber:      { h: 60, barW: 30, barC: '#ff7b00' },
        golem:       { h: 90, barW: 44, barC: '#38bdf8' },
        shaman:      { h: 74, barW: 34, barC: '#34d399' }
      };
      if (NEW_SHEETS[e.type]) {
        const cfg = NEW_SHEETS[e.type];
        const phN = (e.walkPhase || 0) + e.phase;
        const mbN = e.moveBlend !== undefined ? e.moveBlend : 1;
        const bf = Sprites.get(`anim_${e.type}_bf`);
        const rn = Sprites.get(`anim_${e.type}_run`) || Sprites.get('anim_stalker_run');
        if ((e.moveDir === 'back' || e.moveDir === 'front') && bf) {
          const step = Math.floor((((phN * (e.type === 'wolf' ? 1.25 : 0.95)) % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2) % 2;
          const fi = (e.moveDir === 'back' ? 0 : 2) + step;
          const hop = step === 0 ? -3.5 : 1.0;
          const dx = e.diagX || 0;
          this.drawStripFrame(ctx, bf, 4, fi, e.x, e.y + e.r * 0.55 + hop * mbN, cfg.h, {
            flipX: dx < 0, rot: dx * 0.07, flash: e.hitFlash
          });
        } else if (rn) {
          const fi = Math.floor((((phN * (e.type === 'wolf' ? 1.25 : 0.95)) % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          const hop = (fi === 0 || fi === 3) ? -3.5 : 0.5;
          const dPitch = Math.max(-0.12, Math.min(0.12, (e.diagY || 0) * 0.12)) * (e.facing < 0 ? -1 : 1);
          this.drawStripFrame(ctx, rn, 4, fi, e.x, e.y + e.r * 0.55 + hop * mbN, cfg.h, {
            flipX: e.facing < 0, rot: dPitch, flash: e.hitFlash
          });
        }
        if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - cfg.h * 0.92, cfg.barW, 5.5, e.hp / e.maxHp, cfg.barC);
        return;
      }
      const key = e.type === 'siege' ? 'enemy_brute' : `enemy_${e.type}`;
      const img = Sprites.get(key);
      if (!img) return;
      const heights = { boss: 148, siege: 94, brute: 80, spitter: 66, thief: 62, phantom: 72, stalker: 60 };
      const targetH = heights[e.type] || 60;
      const mb = e.moveBlend !== undefined ? e.moveBlend : 1;
      const ph = (e.walkPhase || 0) + e.phase;
      // ALL monster source sprites face LEFT by default -> flipX when moving RIGHT (e.facing > 0)!
      const flipX = e.facing > 0;
      const atkP = e.attackTimer > 0 ? Math.sin((e.attackTimer / 0.3) * Math.PI) : 0;
      const lungeX = atkP * (e.isBig ? 14 : 11) * (flipX ? 1 : -1);

      if (e.type === 'stalker') {
        const atkStrip = Sprites.get('anim_stalker_atk');
        const bfStrip = Sprites.get('anim_stalker_bf');
        const runStrip = Sprites.get('anim_stalker_run');
        if (e.attackTimer > 0 && atkStrip) {
          const ap = 1 - Math.min(1, e.attackTimer / 0.28);
          const fi = Math.min(2, Math.floor(ap * 3));
          this.drawStripFrame(ctx, atkStrip, 3, fi, e.x, e.y + e.r * 0.55, 62, {
            flipX: e.facing < 0,
            offsetX: (e.facing < 0 ? -1 : 1) * (fi === 1 ? 12 : 4),
            offsetY: fi === 1 ? -6 : 0,
            flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        // TRUE 8-direction wolf running: Back UP (0,1), Front DOWN (2,3) + diagonal SE/SW/NE/NW lean & flip!
        if ((e.moveDir === 'back' || e.moveDir === 'front') && bfStrip) {
          const step = Math.floor((((ph * 1.15) % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2) % 2;
          const fi = (e.moveDir === 'back' ? 0 : 2) + step;
          const hop = step === 0 ? -4 : 1;
          const dx = e.diagX || 0;
          this.drawStripFrame(ctx, bfStrip, 4, fi, e.x, e.y + e.r * 0.55 + hop * mb, 64, {
            flipX: dx < 0,
            rot: dx * (e.moveDir === 'back' ? 0.08 : 0.09),
            flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        if (runStrip) {
          const fi = Math.floor((((ph * 1.1) % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          const hop = (fi === 0 || fi === 3) ? -4.5 : 0.5;
          const dPitch = Math.max(-0.14, Math.min(0.14, (e.diagY || 0) * 0.14)) * (e.facing < 0 ? -1 : 1);
          this.drawStripFrame(ctx, runStrip, 4, fi, e.x, e.y + e.r * 0.55, 62, {
            flipX: e.facing < 0,
            offsetY: hop * mb,
            rot: dPitch,
            flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        this.drawGallopQuadruped(ctx, img, e.x, e.y + e.r * 0.55, targetH, {
          flipX, walkPhase: ph, moveBlend: mb, lungeX,
          rot: Math.sin(ph) * 0.09 * mb - atkP * 0.18,
          flash: e.hitFlash
        });
      } else if (e.type === 'phantom') {
        const pBfStrip = Sprites.get('anim_phantom_bf');
        const pStrip = Sprites.get('anim_phantom_run');
        if ((e.moveDir === 'back' || e.moveDir === 'front') && pBfStrip) {
          const step = Math.floor((((t * 1.4 + e.phase) % 1) * 2) + 2) % 2;
          const fi = (e.moveDir === 'back' ? 0 : 2) + step;
          const dx = e.diagX || 0;
          this.drawStripFrame(ctx, pBfStrip, 4, fi, e.x, e.y + e.r * 0.55 - 8 + Math.sin(t * 3.8 + e.phase) * 5, 76, {
            flipX: dx < 0, rot: dx * 0.08, alpha: 0.88, flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        if (pStrip) {
          const fi = Math.floor((((t * 1.45 + e.phase) % 1) * 4) + 4) % 4;
          const dPitch = Math.max(-0.14, Math.min(0.14, (e.diagY || 0) * 0.14)) * (e.facing < 0 ? -1 : 1);
          const vSq = (e.moveDir === 'back' || e.moveDir === 'front') ? 0.91 : 1;
          this.drawStripFrame(ctx, pStrip, 4, fi, e.x, e.y + e.r * 0.55 - 8 + Math.sin(t * 3.8 + e.phase) * 5, 76, {
            flipX: e.facing < 0, scaleX: vSq, rot: dPitch,
            alpha: e.moveDir === 'back' ? 0.78 : 0.9, flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        this.drawRibbonWave(ctx, img, e.x, e.y + e.r * 0.55, targetH, {
          flipX, wavePhase: t * 5.6 + e.phase, amp: 7.5, freq: 4.2, anchorTop: true,
          bob: -9 + Math.sin(t * 3.8 + e.phase) * 5.5,
          rot: -0.1 * mb + Math.sin(t * 2.5 + e.phase) * 0.05 - atkP * 0.22,
          lungeX,
          alpha: 0.8 + Math.sin(t * 8 + e.phase) * 0.15,
          flash: e.hitFlash
        });
      } else if (e.type === 'spitter') {
        const spBfStrip = Sprites.get('anim_spitter_bf');
        const spRunStrip = Sprites.get('anim_spitter_run');
        if ((e.moveDir === 'back' || e.moveDir === 'front') && spBfStrip) {
          const step = Math.floor((((ph * 1.1) % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2) % 2;
          const fi = (e.moveDir === 'back' ? 0 : 2) + step;
          const dx = e.diagX || 0;
          this.drawStripFrame(ctx, spBfStrip, 4, fi, e.x, e.y + e.r * 0.55, targetH + 2, {
            flipX: dx < 0, rot: dx * 0.08, flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        if (spRunStrip) {
          const fi = Math.floor((((ph * 1.1) % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          const dPitch = Math.max(-0.12, Math.min(0.12, (e.diagY || 0) * 0.12)) * (e.facing < 0 ? -1 : 1);
          this.drawStripFrame(ctx, spRunStrip, 4, fi, e.x, e.y + e.r * 0.55, targetH + 2, {
            flipX: e.facing < 0, rot: dPitch, flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        this.drawRibbonWave(ctx, img, e.x, e.y + e.r * 0.55, targetH, {
          flipX, wavePhase: t * 5.8 + e.phase, amp: 5.5 + atkP * 6, freq: 3.2, anchorTop: false,
          bob: -Math.abs(Math.sin(ph)) * 3.2 * mb,
          scaleX: 1 + atkP * 0.18, scaleY: 1 - atkP * 0.12,
          lungeX,
          flash: e.hitFlash
        });
      } else if (e.type === 'boss') {
        const bBfStrip = Sprites.get('anim_boss_bf');
        const bStrip = Sprites.get('anim_boss_run');
        const crouch = e.slamTelegraph > 0 ? Math.sin(Math.min(1, 1 - e.slamTelegraph / 1.15) * Math.PI) : 0;
        if ((e.moveDir === 'back' || e.moveDir === 'front') && bBfStrip) {
          const step = Math.floor((((ph * 0.8) % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2) % 2;
          const fi = (e.moveDir === 'back' ? 0 : 2) + step;
          const dx = e.diagX || 0;
          this.drawStripFrame(ctx, bBfStrip, 4, fi, e.x + lungeX * 0.4, e.y + e.r * 0.55, targetH, {
            flipX: dx < 0, rot: dx * 0.06,
            scaleX: 1 + crouch * 0.15, scaleY: 1 - crouch * 0.16,
            flash: e.hitFlash, maxFlash: 0.45
          });
          return;
        }
        if (bStrip) {
          const fi = Math.floor((((ph * 0.72) % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          const dPitch = Math.max(-0.10, Math.min(0.10, (e.diagY || 0) * 0.10)) * (e.facing < 0 ? -1 : 1);
          const vSq = (e.moveDir === 'back' || e.moveDir === 'front') ? 0.93 : 1;
          this.drawStripFrame(ctx, bStrip, 4, fi, e.x + lungeX, e.y + e.r * 0.55, targetH, {
            flipX: e.facing < 0, rot: dPitch,
            scaleX: vSq * (1 + crouch * 0.15), scaleY: 1 - crouch * 0.16,
            flash: e.hitFlash, maxFlash: 0.45
          });
          return;
        }
        this.drawArticulatedBiped(ctx, img, e.x, e.y + e.r * 0.55, targetH, {
          flipX, walkPhase: ph, moveBlend: mb,
          hip: 0.69, splitX: 0.5, legMin: 0.25, legMax: 0.72, hop: 8, legAng: 0.28, legLift: 8, lean: -0.06, bodyRoll: 0.09,
          scaleX: 1 + crouch * 0.16, scaleY: 1 - crouch * 0.18,
          rot: -atkP * 0.2,
          lungeX, time: t, seed: e.phase, flash: e.hitFlash, maxFlash: 0.48
        });
      } else if (e.type === 'thief') {
        const tBfStrip = Sprites.get('anim_thief_bf');
        const tStrip = Sprites.get('anim_thief_run');
        if ((e.moveDir === 'back' || e.moveDir === 'front') && tBfStrip) {
          const step = Math.floor((((ph * 1.25) % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2) % 2;
          const fi = (e.moveDir === 'back' ? 0 : 2) + step;
          const vHop = step === 0 ? -4 : 1.5;
          const dx = e.diagX || 0;
          this.drawStripFrame(ctx, tBfStrip, 4, fi, e.x, e.y + e.r * 0.55 + vHop * mb, targetH + 4, {
            flipX: dx < 0, rot: dx * 0.08, flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        if (tStrip) {
          const fi = Math.floor((((ph * 1.32) % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          const vSqueeze = e.moveDir === 'front' || e.moveDir === 'back' ? 0.90 : 1;
          const vHop = fi === 3 ? -5 : (fi === 1 ? 1.5 : -1);
          const dPitch = Math.max(-0.14, Math.min(0.14, (e.diagY || 0) * 0.14)) * (e.facing < 0 ? -1 : 1);
          this.drawStripFrame(ctx, tStrip, 4, fi, e.x + lungeX * 0.4, e.y + e.r * 0.55 + vHop * mb, targetH + 4, {
            flipX: e.facing < 0, scaleX: vSqueeze, scaleY: 1 + (1 - vSqueeze) * 0.45,
            rot: dPitch, alpha: e.moveDir === 'back' ? 0.92 : 1,
            flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 30, 5.5, e.hp / e.maxHp, '#ff4d6d');
          return;
        }
        this.drawArticulatedBiped(ctx, img, e.x, e.y + e.r * 0.55, targetH, {
          flipX, walkPhase: ph * 1.25, moveBlend: mb,
          hip: 0.72, splitX: 0.5, legMin: 0.14, legMax: 0.84, hop: 7.5, legAng: 0.46, legLift: 7, lean: -0.14, bodyRoll: 0.11,
          rot: -atkP * 0.24,
          lungeX, time: t, seed: e.phase, flash: e.hitFlash
        });
      } else {
        // Brute & Siege stone golems: TRUE 4-direction running (Back UP + Front DOWN + Side 4f stomp)!
        const gBfStrip = Sprites.get('anim_brute_bf');
        const gStrip = Sprites.get('anim_brute_run');
        if (e.type === 'siege') {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 145, 25, 0.58)'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.ellipse(e.x, e.y + 12, 34, 14, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if ((e.moveDir === 'back' || e.moveDir === 'front') && gBfStrip) {
          const step = Math.floor((((ph * 0.9) % (Math.PI * 2)) / (Math.PI * 2)) * 2 + 2) % 2;
          const fi = (e.moveDir === 'back' ? 0 : 2) + step;
          const gHop = step === 0 ? -3.5 : 1.5;
          const dx = e.diagX || 0;
          this.drawStripFrame(ctx, gBfStrip, 4, fi, e.x, e.y + e.r * 0.55 + gHop * mb, targetH + 4, {
            flipX: dx < 0,
            rot: dx * (e.moveDir === 'back' ? 0.07 : 0.08),
            flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 42, 5.5, e.hp / e.maxHp, e.type === 'siege' ? '#ff9f1c' : '#ff4d6d');
          return;
        }
        if (gStrip) {
          const fi = Math.floor((((ph * 0.82) % (Math.PI * 2)) / (Math.PI * 2)) * 4 + 4) % 4;
          const gHop = fi === 1 ? 2 : (fi === 3 ? -3.5 : 0);
          const dPitch = Math.max(-0.10, Math.min(0.10, (e.diagY || 0) * 0.10)) * (e.facing < 0 ? -1 : 1);
          this.drawStripFrame(ctx, gStrip, 4, fi, e.x + lungeX * 0.4, e.y + e.r * 0.55 + gHop * mb, targetH + 4, {
            flipX: e.facing < 0, rot: dPitch,
            flash: e.hitFlash
          });
          if (e.hp < e.maxHp) this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, 42, 5.5, e.hp / e.maxHp, e.type === 'siege' ? '#ff9f1c' : '#ff4d6d');
          return;
        }
        this.drawArticulatedBiped(ctx, img, e.x, e.y + e.r * 0.55, targetH, {
          flipX, walkPhase: ph, moveBlend: mb,
          hip: 0.69, splitX: 0.5, legMin: 0.23, legMax: 0.77, hop: 6, legAng: 0.26, legLift: 7.5, lean: -0.07, bodyRoll: 0.11,
          rot: -atkP * 0.25,
          lungeX, time: t, seed: e.phase, flash: e.hitFlash
        });
      }

      if (e.type === 'siege') {
        // Distinct fiery amber aura around Siege Beast so player spots wall-breakers immediately!
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 145, 25, 0.55)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(e.x, e.y + 12, 34, 14, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (e.burnTimer > 0) {
        ctx.fillStyle = 'rgba(255, 140, 25, 0.85)';
        ctx.beginPath(); ctx.arc(e.x + (Math.random() - 0.5) * 16, e.y - targetH * 0.45, 5, 0, Math.PI * 2); ctx.fill();
      }
      if (e.type !== 'boss' && e.hp < e.maxHp) {
        this.drawMiniBar(ctx, e.x, e.y - targetH * 0.92, e.isBig ? 42 : 30, 5.5, e.hp / e.maxHp, e.type === 'siege' ? '#ff9f1c' : '#ff4d6d');
      }
    }

    // Real hand-painted Battle Axe, Flintlock Pistol & Blunderbuss Shotgun gripped firmly at hero's hand pivot!
    // Transform order: flipX FIRST (so trigger/grip ALWAYS stays underneath & sights on top!),
    // THEN apply clamped 2.5D isometric pitch so gun NEVER dangles vertically or flips its trigger outward!
    drawHeldWeapon(ctx, game, handX, handY) {
      const p = game.player;
      const isAxe = game.currentWeapon === 'axe';
      const isPistol = game.currentWeapon === 'flintlock';
      const wepImg = Sprites.get(isAxe ? 'wep_axe' : (isPistol ? 'wep_flintlock' : 'wep_scatter'));
      if (!wepImg) return;
      const swingDur = p.isGatherSwing ? 0.19 : 0.22;
      const swingProg = p.swingTimer > 0 ? Math.max(0, Math.min(1, 1 - p.swingTimer / swingDur)) : 0;
      const rawAng = p.aimAngle;
      const aimLeft = Math.abs(Math.cos(rawAng)) < 0.35 ? (p.facing < 0) : (Math.cos(rawAng) < 0);
      const rawPitch = Math.atan2(Math.sin(rawAng), Math.abs(Math.cos(rawAng)));

      let visPitch = 0;
      let scaleX = 1;
      let recoilX = 0;
      let kickRot = 0;

      if (isAxe) {
        if (p.swingTimer > 0) {
          // Real 3-phase power chop pivoted tightly at the hero's fist (NEVER detaches from hand!):
          if (swingProg < 0.22) {
            const k = swingProg / 0.22;
            visPitch = -0.52 - k * 0.85;
          } else if (swingProg < 0.52) {
            const k = (swingProg - 0.22) / 0.30;
            const e = 1 - Math.pow(1 - k, 2);
            visPitch = -1.37 + e * 2.35;
          } else if (swingProg < 0.72) {
            const k = (swingProg - 0.52) / 0.20;
            visPitch = 0.98 - k * 0.16;
          } else {
            const k = (swingProg - 0.72) / 0.28;
            visPitch = 0.82 - k * 1.34;
          }
        } else {
          visPitch = p.moveDir === 'back' ? -0.68 : (p.moveDir === 'front' ? -0.34 : -0.52);
        }
      } else {
        const flashMax = isPistol ? 0.12 : 0.15;
        const rFrac = p.shootFlash > 0 ? Math.min(1, p.shootFlash / flashMax) : 0;
        const activeFire = rFrac > 0;
        if (!activeFire && p.moveDir === 'back') visPitch = -0.36;
        else if (!activeFire && p.moveDir === 'front') visPitch = 0.18;
        else visPitch = Math.max(-0.56, Math.min(0.42, rawPitch));
        scaleX = 1 - Math.abs(Math.sin(rawPitch)) * 0.16;
        // Crisp seated recoil + upward barrel kick (stays locked in grip!)
        recoilX = activeFire ? -(isPistol ? 4.0 : 5.5) * rFrac * rFrac : 0;
        kickRot = activeFire ? -(isPistol ? 0.28 : 0.36) * rFrac : 0;
        if (!activeFire && p.isGatherSwing && p.swingTimer > 0) {
          visPitch += Math.sin(swingProg * Math.PI) * 0.22;
        }
      }

      const gx = handX !== undefined ? handX : p.x + (aimLeft ? -16 : 16);
      const gy = handY !== undefined ? handY : p.y - 25;

      ctx.save();
      ctx.translate(gx, gy);
      if (aimLeft) ctx.scale(-1, 1);
      ctx.rotate(visPitch + kickRot);
      // Keep weapon growth proportional to hero so axe/guns feel slightly stronger, never oversized!
      const extraWepScale = Math.min(1.04, Math.max(0.96, (game.weaponScale || 1) / Math.max(1, game.heroScale || 1)));
      ctx.scale(scaleX * extraWepScale, extraWepScale);
      ctx.translate(recoilX, 0);

      const w = isAxe ? 42 : (isPistol ? 36 : 48);
      const h = w * (wepImg.height / Math.max(1, wepImg.width));
      const ox = isAxe ? -w * 0.22 : (isPistol ? -w * 0.24 : -w * 0.34);
      const oy = isAxe ? -h * 0.67 : (isPistol ? -h * 0.50 : -h * 0.52);
      ctx.drawImage(wepImg, ox, oy, w, h);

      // Compact fiery gunpowder muzzle burst right at the barrel mouth!
      if (!isAxe && p.shootFlash > 0) {
        const mf = Math.min(1, p.shootFlash / (isPistol ? 0.12 : 0.15));
        const mx = ox + w + 1;
        const my = isPistol ? oy + h * 0.34 : oy + h * 0.38;
        const sz = (isPistol ? 6.5 : 9.2) * (0.65 + 0.45 * mf);
        ctx.save();
        ctx.translate(mx, my);
        // Soft warm glow halo
        ctx.fillStyle = `rgba(255, 165, 50, ${0.38 * mf})`;
        ctx.beginPath(); ctx.arc(sz * 0.35, 0, sz * 1.15, 0, Math.PI * 2); ctx.fill();
        // Irregular fiery gunpowder star
        ctx.fillStyle = `rgba(251, 146, 60, ${0.9 * mf})`;
        ctx.beginPath();
        ctx.moveTo(sz * 1.3, 0);
        ctx.lineTo(sz * 0.42, -sz * 0.26);
        ctx.lineTo(sz * 0.62, -sz * 0.72);
        ctx.lineTo(sz * 0.08, -sz * 0.30);
        ctx.lineTo(-sz * 0.05, -sz * 0.55);
        ctx.lineTo(-sz * 0.12, 0);
        ctx.lineTo(-sz * 0.05, sz * 0.55);
        ctx.lineTo(sz * 0.08, sz * 0.30);
        ctx.lineTo(sz * 0.62, sz * 0.72);
        ctx.lineTo(sz * 0.42, sz * 0.26);
        ctx.closePath(); ctx.fill();
        // Hot cream core
        ctx.fillStyle = `rgba(255, 251, 235, ${0.98 * mf})`;
        ctx.beginPath(); ctx.ellipse(sz * 0.28, 0, sz * 0.38, sz * 0.20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    drawProjectiles(ctx, game) {
      const bombImg = Sprites.get('proj_mortar_bomb');
      for (const pr of game.projectiles) {
        ctx.save();
        if (pr.isBomb) {
          const prog = Math.max(0, Math.min(1, 1 - pr.life / pr.maxLife));
          const arcH = Math.sin(prog * Math.PI) * 86;
          // Clean flying cannonball with subtle ground shadow only (no giant landing reticle circle!)
          ctx.fillStyle = `rgba(0,0,0,${0.36 - prog * 0.08})`;
          ctx.beginPath(); ctx.ellipse(pr.x, pr.y + 4, 13 - prog * 2, 6.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.translate(pr.x, pr.y - arcH);
          ctx.rotate(prog * Math.PI * 2.2 * (pr.vx >= 0 ? 1 : -1));
          if (bombImg) {
            const bw = 34;
            const bh = bw * (bombImg.height / Math.max(1, bombImg.width));
            ctx.drawImage(bombImg, -bw / 2, -bh / 2, bw, bh);
          } else {
            ctx.fillStyle = '#334155'; ctx.strokeStyle = '#ff7b00'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        } else {
          ctx.translate(pr.x, pr.y);
          ctx.rotate(Math.atan2(pr.vy, pr.vx));
          if (pr.fromEnemy) {
            ctx.fillStyle = '#a3e635'; ctx.beginPath(); ctx.arc(0, 0, pr.r + 1.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1a2e05'; ctx.beginPath(); ctx.arc(0, 0, pr.r * 0.45, 0, Math.PI * 2); ctx.fill();
          } else if (pr.isBullet) {
            // Crisp bright flintlock / scatter tracer streak!
            ctx.fillStyle = 'rgba(255, 220, 90, 0.35)';
            ctx.fillRect(-20, -2, 22, 4);
            ctx.fillStyle = pr.flaming ? '#fb923c' : '#fef08a';
            ctx.beginPath(); ctx.ellipse(2, 0, 5.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
          } else {
            // Detailed feathered wooden arrow (Watchtower & Shadow Hunter)
            ctx.fillStyle = '#a16207'; ctx.fillRect(-13, -1.6, 22, 3.2);
            ctx.fillStyle = pr.flaming ? '#ff7b00' : '#f1f5f9';
            ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(5, -4.8); ctx.lineTo(5, 4.8); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#fde68a';
            ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-17, -4); ctx.lineTo(-9, -1.5); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-17, 4); ctx.lineTo(-9, 1.5); ctx.closePath(); ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    drawSwingArc(ctx, game) {
      const p = game.player;
      // NEVER flash an axe slash arc when firing a Pistol or Shotgun!
      if (p.swingTimer <= 0 || game.currentWeapon !== 'axe') return;
      const swingDur = p.isGatherSwing ? 0.19 : 0.22;
      const prog = Math.max(0, Math.min(1, 1 - p.swingTimer / swingDur));
      if (prog < 0.18 || prog > 0.85) return;
      const k = (prog - 0.18) / 0.67;
      const alpha = Math.sin(k * Math.PI);
      ctx.save();
      ctx.translate(p.x + Math.cos(p.aimAngle) * 14, p.y - 24);
      ctx.rotate(p.aimAngle);
      const startA = -1.10 + k * 0.65;
      const endA = -0.35 + k * 1.35;
      const grad = ctx.createLinearGradient(0, -36, 0, 36);
      if (game.hero.stats.burnOnHit) {
        grad.addColorStop(0, `rgba(255, 195, 65, 0)`);
        grad.addColorStop(0.55, `rgba(255, 160, 40, ${alpha * 0.85})`);
        grad.addColorStop(1, `rgba(255, 240, 175, ${alpha * 0.92})`);
      } else {
        grad.addColorStop(0, `rgba(255, 248, 220, 0)`);
        grad.addColorStop(0.55, `rgba(255, 244, 210, ${alpha * 0.80})`);
        grad.addColorStop(1, `rgba(255, 255, 245, ${alpha * 0.92})`);
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = 7 * alpha;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 36, startA, endA); ctx.stroke();
      ctx.restore();
    }

    drawParticles(ctx, game) {
      for (const pt of game.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    drawWarmLightHaze(ctx, game, tex) {
      // Soft atmospheric warmth cut by ~60% so night forest stays crisp & moody (NOT washed-out yellow!)
      const lr = this.getFireLightRadius(game);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.08 + game.darkness * 0.14;
      ctx.drawImage(tex.warmGlow, -lr * 0.85, -lr * 0.85, lr * 1.7, lr * 1.7);
      for (const pad of game.world.pads) {
        if (pad.building && pad.building.type === 'brazier') {
          const br = 96 + Math.min(pad.building.level, 10) * 10;
          ctx.globalAlpha = 0.08 + game.darkness * 0.11;
          ctx.drawImage(tex.warmGlow, pad.x - br, pad.y - br, br * 2, br * 2);
        }
      }
      const pr = 78;
      ctx.globalAlpha = 0.05 + game.darkness * 0.09;
      ctx.drawImage(tex.warmGlow, game.player.x - pr, game.player.y - pr, pr * 2, pr * 2);
      ctx.restore();
    }

    drawFireflies(ctx, game) {
      const alphaBase = 0.22 + game.darkness * 0.72;
      for (const f of game.world.fireflies) {
        ctx.fillStyle = f.color;
        ctx.globalAlpha = alphaBase * (0.4 + Math.sin(game.time * 4 + f.phase) * 0.4);
        ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawDarknessLayer(ctx, game, camX, camY, tex) {
      const dark = game.darkness;
      if (dark <= 0.02) return;
      const lctx = this.lightCtx;
      const lw = this.lightCanvas.width, lh = this.lightCanvas.height;
      const sx = lw / this.width, sy = lh / this.height;

      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, lw, lh);
      if (game.currentEvent && game.currentEvent.id === 'blood') lctx.fillStyle = `rgba(34, 8, 22, ${Math.min(0.84, dark * 0.86)})`;
      else if (game.phase === 'twilight') lctx.fillStyle = `rgba(28, 18, 42, ${Math.min(0.8, dark * 0.82)})`;
      else lctx.fillStyle = `rgba(12, 11, 20, ${Math.min(0.86, dark * 0.88)})`;
      lctx.fillRect(0, 0, lw, lh);

      lctx.globalCompositeOperation = 'destination-out';
      const punch = (wx, wy, rad) => {
        const scX = (this.width / 2 + (wx - camX) * this.zoom) * sx;
        const scY = (this.height / 2 + (wy - camY) * this.zoom) * sy;
        const rr = rad * this.zoom * sx;
        if (scX + rr < 0 || scX - rr > lw || scY + rr < 0 || scY - rr > lh) return;
        lctx.drawImage(tex.lightCutout, scX - rr, scY - rr, rr * 2, rr * 2);
      };

      punch(0, 0, this.getFireLightRadius(game));
      const lanternR = (game.hero.stats.lantern + game.runMods.lanternBonus) * (game.currentEvent ? game.currentEvent.fogMult : 1);
      punch(game.player.x, game.player.y, lanternR);
      for (const pad of game.world.pads) {
        if (!pad.building) continue;
        if (pad.building.type === 'brazier') punch(pad.x, pad.y, 152 + Math.min(pad.building.level, 10) * 16 + game.runMods.lanternBonus * 0.5);
        else if (pad.building.type === 'shrine') punch(pad.x, pad.y, 98);
      }
      for (const c of game.chests) punch(c.x, c.y, 88 + Math.sin(game.time * 5) * 10);
      for (const sw of game.shockwaves) punch(sw.x, sw.y, sw.r * 1.3);
      for (const pr of game.projectiles) punch(pr.x, pr.y, pr.isBomb ? 55 : (pr.fromEnemy ? 34 : 26));

      ctx.drawImage(this.lightCanvas, 0, 0, this.width, this.height);
    }

    drawOverDarknessGlows(ctx, game) {
      const t = game.time;
      if (game.darkness > 0.25) {
        for (const eye of game.world.ambientEyes) {
          if (eye.blinkOpen <= 0.15) continue;
          ctx.globalAlpha = Math.min(0.9, (game.darkness - 0.2) * 1.15);
          ctx.fillStyle = eye.color;
          ctx.beginPath();
          ctx.ellipse(eye.x - 5, eye.y, 3.2, 2.2 * eye.blinkOpen, 0, 0, Math.PI * 2);
          ctx.ellipse(eye.x + 5, eye.y, 3.2, 2.2 * eye.blinkOpen, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      for (const c of game.chests) {
        // Soft feathered radial shimmer instead of a hard yellow dot on the chest lock!
        const gg = ctx.createRadialGradient(c.x, c.y - 10, 1, c.x, c.y - 10, 26);
        gg.addColorStop(0, `rgba(255, 224, 130, ${0.22 + Math.sin(t * 4.5) * 0.08})`);
        gg.addColorStop(1, 'rgba(255, 210, 90, 0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(c.x, c.y - 10, 26, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawFloatingTexts(ctx, game) {
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const ft of game.floatingTexts) {
        const a = Math.min(1, (ft.life / ft.maxLife) * 1.55);
        ctx.globalAlpha = a;
        ctx.font = `900 ${ft.size}px system-ui, -apple-system, sans-serif`;
        ctx.lineWidth = 5.2; ctx.strokeStyle = 'rgba(10, 8, 6, 0.95)';
        ctx.lineJoin = 'round';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    drawCoinOrbs(ctx, game) {
      if (!game.coinOrbs || game.coinOrbs.length === 0) return;
      for (const co of game.coinOrbs) {
        if (co.t < 0) continue;
        const u = Math.max(0, Math.min(1, co.t / co.dur));
        const inv = 1 - u;
        const x = inv * inv * co.sx + 2 * inv * u * co.cx + u * u * co.tx;
        const y = inv * inv * co.sy + 2 * inv * u * co.cy + u * u * co.ty;
        const spin = Math.abs(Math.cos(co.t * 18)) * 0.65 + 0.35;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(spin * (1.15 - u * 0.28), 1.15 - u * 0.28);
        ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    drawScoreOrbs(ctx, game) {
      if (!game.scoreOrbs || game.scoreOrbs.length === 0) return;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const o of game.scoreOrbs) {
        const a = Math.max(0, Math.min(1, (o.life / o.maxLife) * 1.5));
        ctx.globalAlpha = a;
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.strokeStyle = '#14191e'; ctx.lineWidth = 3.5;
        ctx.strokeText(o.text, o.x, o.y);
        ctx.fillStyle = '#ffe066'; ctx.fillText(o.text, o.x, o.y);
      }
      ctx.restore();
    }

    drawFlare(ctx, fl, t) {
      const pulse = 0.85 + Math.sin(t * 4.8 + fl.pulse) * 0.15;
      ctx.save();
      // Soft feathered elliptical ground glow (zero hard circular edge, zero ring, zero dots!)
      ctx.save();
      ctx.translate(fl.x, fl.y + 6);
      ctx.scale(1, 0.55);
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
      halo.addColorStop(0, `rgba(255, 220, 100, ${0.25 * pulse})`);
      halo.addColorStop(0.55, `rgba(255, 195, 70, ${0.09 * pulse})`);
      halo.addColorStop(1, 'rgba(255, 180, 50, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
      // Pulsing + smoothly rotating ring beneath the bonus crate
      const ringR = 26 * pulse + 4;
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.42 * pulse})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
      const rot = t * 2.6 + fl.pulse;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255, 242, 175, 0.88)';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, 0, ringR, rot, rot + Math.PI * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, ringR, rot + Math.PI, rot + Math.PI * 1.55); ctx.stroke();
      ctx.restore();
      const crateImg = Sprites.get('crate') || Sprites.get('chest');
      if (crateImg) this.drawSprite(ctx, crateImg, fl.x, fl.y + 10, 48);
      this.drawMiniBar(ctx, fl.x, fl.y - 40, 38, 5.5, fl.life / fl.maxLife, '#ffe066');
      ctx.restore();
    }

    drawPointers(ctx, game, camX, camY) {
      const w = this.width, h = this.height;
      const targets = [];
      for (const c of game.chests) targets.push({ x: c.x, y: c.y, color: '#ffd166' });
      if (game.flares) for (const fl of game.flares) targets.push({ x: fl.x, y: fl.y, color: '#7cf7e4' });
      for (const e of game.enemies) if (e.type === 'boss' || e.type === 'siege') targets.push({ x: e.x, y: e.y, color: '#ff7b00' });
      if (Math.hypot(game.player.x, game.player.y) > 310) targets.push({ x: 0, y: 0, color: '#ff9f1c' });

      for (const tg of targets) {
        const sx = w / 2 + (tg.x - camX) * this.zoom;
        const sy = h / 2 + (tg.y - camY) * this.zoom;
        if (sx > 48 && sx < w - 48 && sy > 76 && sy < h - 82) continue;
        const ang = Math.atan2(sy - h / 2, sx - w / 2);
        const edgeX = Math.max(46, Math.min(w - 46, w / 2 + Math.cos(ang) * (w * 0.42)));
        const edgeY = Math.max(82, Math.min(h - 94, h / 2 + Math.sin(ang) * (h * 0.36)));
        ctx.save(); ctx.translate(edgeX, edgeY); ctx.rotate(ang);
        ctx.fillStyle = tg.color; ctx.strokeStyle = '#15151a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-9, -9); ctx.lineTo(-5, 0); ctx.lineTo(-9, 9); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    drawScreenAtmosphere(ctx, game) {
      const w = this.width, h = this.height;
      const maxF = game.maxFireFuel || CONFIG.FIRE_MAX_FUEL;
      const firePctNow = game.fireFuel / maxF;
      // Red danger vignette on low FIRE (< 26%) OR low PLAYER HP (< 30%)!
      const lowFire = firePctNow < 0.26;
      const lowHp = (game.player.hp / game.player.maxHp) < 0.3;
      if (game.screenState === 'playing' && (lowFire || lowHp)) {
        const sev = Math.max(lowFire ? (1 - firePctNow / 0.26) : 0, lowHp ? (1 - (game.player.hp / game.player.maxHp) / 0.3) : 0);
        const pulse = (0.28 + Math.sin(game.time * 7.8) * 0.22) * sev;
        const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.24, w / 2, h / 2, Math.max(w, h) * 0.68);
        vg.addColorStop(0, 'rgba(200, 0, 20, 0)');
        vg.addColorStop(1, `rgba(190, 12, 28, ${pulse})`);
        ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      }
      // Subtle golden sunrise anticipation glow during the final 5 seconds of a night!
      if (game.screenState === 'playing' && game.phase === 'night' && game.phaseTimer <= 5 && game.phaseTimer > 0) {
        const p5 = 1 - game.phaseTimer / 5;
        const sg = ctx.createLinearGradient(0, 0, 0, h * 0.55);
        sg.addColorStop(0, `rgba(255, 210, 90, ${p5 * 0.24})`);
        sg.addColorStop(1, 'rgba(255, 160, 40, 0)');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h * 0.55);
      }
      // Subtle Blood Moon crimson top halo
      if (game.phase === 'night' && game.currentEvent && game.currentEvent.id === 'blood') {
        const bg = ctx.createRadialGradient(w * 0.5, -40, 20, w * 0.5, -40, Math.max(w, h) * 0.6);
        bg.addColorStop(0, 'rgba(220, 38, 70, 0.22)');
        bg.addColorStop(1, 'rgba(220, 38, 70, 0)');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      }
      if (game.hurtFlash > 0) {
        ctx.fillStyle = `rgba(255, 45, 65, ${game.hurtFlash * 0.32})`; ctx.fillRect(0, 0, w, h);
      }
      // Warm sunrise diagonal rays at Dawn!
      if (game.dawnFlash > 0) {
        ctx.fillStyle = `rgba(255, 224, 130, ${game.dawnFlash * 0.26})`; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.globalAlpha = game.dawnFlash * 0.22; ctx.fillStyle = '#ffe599';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(w * (0.1 + i * 0.24), 0); ctx.lineTo(w * (0.2 + i * 0.24), 0);
          ctx.lineTo(w * (0.04 + i * 0.24), h); ctx.lineTo(w * (-0.06 + i * 0.24), h); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      const frame = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.max(w, h) * 0.72);
      frame.addColorStop(0, 'rgba(0,0,0,0)'); frame.addColorStop(1, 'rgba(4, 8, 12, 0.36)');
      ctx.fillStyle = frame; ctx.fillRect(0, 0, w, h);
    }

    drawMiniBar(ctx, x, y, w, h, ratio, color) {
      const r = Math.max(0, Math.min(1, ratio));
      ctx.fillStyle = 'rgba(10, 12, 16, 0.84)';
      ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 3); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.roundRect(x - w / 2 + 1, y - h / 2 + 1, (w - 2) * r, h - 2, 2); ctx.fill();
    }
  }

  window.LC.Renderer = GameRenderer;
})();
