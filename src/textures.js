(function () {
  window.LC = window.LC || {};

  // Seamless toroidal procedural diorama textures — ZERO visible tile edges!
  function createNoiseGroundPattern() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#29422f';
    ctx.fillRect(0, 0, size, size);

    const drawToroidal = (fn) => {
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          ctx.save();
          ctx.translate(ox * size, oy * size);
          fn();
          ctx.restore();
        }
      }
    };

    let seed = 4207;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Subtle painterly moss blotches wrapped toroidally on all 9 offsets
    const patches = ['#314f37', '#233a29', '#38583c', '#203526', '#2e4c34'];
    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 18 + rand() * 34;
      const ry = rx * (0.65 + rand() * 0.38);
      const rot = rand() * Math.PI;
      const col = patches[Math.floor(rand() * patches.length)];
      const alpha = 0.22 + rand() * 0.22;
      drawToroidal(() => {
        ctx.fillStyle = col;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Soft organic dirt speckles & pine needles
    for (let i = 0; i < 150; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 3 + rand() * 6;
      const ang = rand() * Math.PI * 2;
      const col = rand() > 0.35 ? '#48704a' : (rand() > 0.5 ? '#1c2f20' : '#6e5840');
      const alpha = 0.26 + rand() * 0.24;
      drawToroidal(() => {
        ctx.strokeStyle = col;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      });
    }

    // Subtle grass tufts (3-blade storybook clusters)
    for (let i = 0; i < 24; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const col = rand() > 0.5 ? '#3d6941' : '#4a7a4b';
      drawToroidal(() => {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 6);
        ctx.moveTo(x, y); ctx.lineTo(x + 0.5, y - 8);
        ctx.moveTo(x, y); ctx.lineTo(x + 4, y - 5.5);
        ctx.stroke();
      });
    }

    // Tiny pebbles & wildflowers
    for (let i = 0; i < 18; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const isFlower = i < 7;
      const col = isFlower ? (i % 2 === 0 ? '#f3e5ab' : '#f4a261') : '#526158';
      const r = isFlower ? 1.8 : 2.1 + rand() * 1.6;
      drawToroidal(() => {
        ctx.fillStyle = col;
        ctx.globalAlpha = isFlower ? 0.65 : 0.34;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.globalAlpha = 1;
    return c;
  }

  function createDirtClearingSprite() {
    const size = 600;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2;

    // Warm worn-earth clearing blending smoothly into forest moss
    const g = ctx.createRadialGradient(cx, cy, 38, cx, cy, 290);
    g.addColorStop(0, 'rgba(138, 92, 54, 0.94)');
    g.addColorStop(0.28, 'rgba(108, 76, 48, 0.86)');
    g.addColorStop(0.55, 'rgba(72, 66, 42, 0.58)');
    g.addColorStop(0.82, 'rgba(42, 66, 44, 0.22)');
    g.addColorStop(1, 'rgba(42, 66, 44, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 290, 0, Math.PI * 2);
    ctx.fill();

    // Subtle organic earth scuff patches
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + Math.sin(i * 3.1) * 0.2;
      const d = 64 + (i % 5) * 32;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(166, 118, 72, 0.14)' : 'rgba(62, 42, 26, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 18 + (i % 4) * 5, 11, a, 0, Math.PI * 2);
      ctx.fill();
    }

    // Concentric camp rings
    ctx.strokeStyle = 'rgba(255, 226, 170, 0.08)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 158, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 226, 170, 0.05)';
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.arc(cx, cy, 235, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cobblestone stepping paths radiating to the 8 build pads
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.75 + i * (Math.PI / 4);
      const steps = i % 2 === 0 ? 4 : 6;
      for (let s = 1; s <= steps; s++) {
        const dist = 58 + s * 28;
        const sx = cx + Math.cos(a) * dist + Math.sin(i * 3 + s) * 3.5;
        const sy = cy + Math.sin(a) * dist + Math.cos(i * 2 + s) * 3.5;
        ctx.fillStyle = 'rgba(30, 22, 16, 0.25)';
        ctx.beginPath();
        ctx.ellipse(sx + 1, sy + 2, 9 + (s % 2) * 2, 6, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(130, 122, 110, 0.4)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 8.5 + (s % 2) * 2, 5.5, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Scorched campfire stone-pit bed
    const ash = ctx.createRadialGradient(cx, cy, 10, cx, cy, 68);
    ash.addColorStop(0, 'rgba(18, 12, 10, 0.85)');
    ash.addColorStop(0.58, 'rgba(46, 30, 20, 0.56)');
    ash.addColorStop(1, 'rgba(46, 30, 20, 0)');
    ctx.fillStyle = ash;
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.fill();

    return c;
  }

  function createWarmGlowSprite() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
    g.addColorStop(0, 'rgba(255, 228, 138, 0.72)');
    g.addColorStop(0.28, 'rgba(255, 152, 46, 0.42)');
    g.addColorStop(0.62, 'rgba(235, 92, 24, 0.14)');
    g.addColorStop(1, 'rgba(235, 92, 24, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  function createCutoutMaskSprite() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.52, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  let cached = null;
  window.LC.Textures = {
    get() {
      if (!cached) {
        cached = {
          ground: createNoiseGroundPattern(),
          clearing: createDirtClearingSprite(),
          warmGlow: createWarmGlowSprite(),
          lightCutout: createCutoutMaskSprite()
        };
      }
      return cached;
    }
  };
})();
