(function () {
  window.LC = window.LC || {};
  const { CONFIG } = window.LC;

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function createWorld() {
    const trees = [];
    const rocks = [];
    const bushes = [];
    const crates = [];
    const puddles = [];
    const pads = [];
    const ambientEyes = [];
    const fireflies = [];
    const decor = [];
    const logs = [];
    const mistClouds = [];

    for (const s of CONFIG.PAD_SLOTS) {
      pads.push({
        id: s.id,
        x: Math.cos(s.angle) * s.dist,
        y: Math.sin(s.angle) * s.dist,
        hint: s.hint,
        building: null,
        rubble: null,
        pulse: Math.random() * Math.PI * 2
      });
    }

    // Two organic wavy forest spring ponds cleanly outside pads & paths (with collision!)
    puddles.push(
      { x: -335, y: 162, rx: 56, ry: 34, rot: -0.22, ripple: 0, seed: 1.2 },
      { x: 342, y: -158, rx: 48, ry: 30, rot: 0.32, ripple: 1.7, seed: 3.4 }
    );

    logs.push(
      { x: -190, y: -285, rot: 0.38, len: 52 },
      { x: 255, y: 282, rot: -0.42, len: 48 },
      { x: -415, y: -84, rot: 1.12, len: 56 }
    );

    const insidePuddle = (x, y, pad) => {
      for (const w of puddles) {
        if (Math.hypot(x - w.x, y - w.y) < Math.max(w.rx, w.ry) + 28 + pad) return true;
      }
      return false;
    };

    const occupied = (x, y, pad) => {
      if (Math.hypot(x, y) < 130 + pad) return true;
      for (const p of pads) {
        if (Math.hypot(x - p.x, y - p.y) < 78 + pad) return true;
      }
      if (insidePuddle(x, y, pad)) return true;
      for (const l of logs) if (Math.hypot(x - l.x, y - l.y) < 40 + pad) return true;
      for (const t of trees) if (Math.hypot(x - t.x, y - t.y) < t.r + 38 + pad) return true;
      for (const r of rocks) if (Math.hypot(x - r.x, y - r.y) < r.r + 34 + pad) return true;
      for (const b of bushes) if (Math.hypot(x - b.x, y - b.y) < b.r + 30 + pad) return true;
      for (const c of crates) if (Math.hypot(x - c.x, y - c.y) < c.r + 28 + pad) return true;
      return false;
    };

    // Starter ring of accessible trees cleanly outside pads
    const starterAngles = [-0.5, 0.56, 2.02, -2.18, -0.02, 2.75];
    starterAngles.forEach((a, i) => {
      const dist = 330 + (i % 2) * 32;
      const x = Math.cos(a) * dist;
      const y = Math.sin(a) * dist;
      if (insidePuddle(x, y, 24)) return;
      trees.push({
        x, y, r: 22,
        scale: randRange(0.96, 1.15),
        spawnScale: 1,
        hp: 3, maxHp: 3,
        kind: i % 3 === 0 ? 'autumn' : 'pine',
        swayOffset: Math.random() * Math.PI * 2,
        hitShake: 0, regrowTimer: 0, alive: true
      });
    });

    let attempts = 0;
    while (trees.length < 44 && attempts < 1100) {
      attempts++;
      const a = Math.random() * Math.PI * 2;
      const dist = randRange(345, CONFIG.WORLD_RADIUS - 42);
      const x = Math.cos(a) * dist;
      const y = Math.sin(a) * dist;
      if (occupied(x, y, 22)) continue;
      trees.push({
        x, y, r: 20 + Math.random() * 6,
        scale: randRange(0.88, 1.24),
        spawnScale: 1,
        hp: 3, maxHp: 3,
        kind: Math.random() < 0.22 ? 'autumn' : (Math.random() < 0.52 ? 'pine' : 'darkpine'),
        swayOffset: Math.random() * Math.PI * 2,
        hitShake: 0, regrowTimer: 0, alive: true
      });
    }

    // Lush double-layer dark rim canopy
    const rimTrees = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + randRange(-0.03, 0.03);
      const dist = CONFIG.WORLD_RADIUS + randRange(8, 52);
      const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
      rimTrees.push({
        x, y, baseX: x, baseY: y,
        scale: randRange(1.28, 1.65), swayOffset: Math.random() * Math.PI * 2,
        kind: i % 5 === 0 ? 'autumn' : 'darkpine'
      });
    }
    for (let i = 0; i < 52; i++) {
      const a = (i / 52) * Math.PI * 2 + randRange(-0.04, 0.04);
      const dist = CONFIG.WORLD_RADIUS + randRange(85, 165);
      const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
      rimTrees.push({
        x, y, baseX: x, baseY: y,
        scale: randRange(1.48, 1.95), swayOffset: Math.random() * Math.PI * 2,
        kind: 'darkpine'
      });
    }

    // Gold-vein mineral boulders with smooth pop-in regrowth
    const starterRocks = [{ a: 1.26, d: 325 }, { a: -1.16, d: 332 }];
    starterRocks.forEach((sr) => {
      const x = Math.cos(sr.a) * sr.d, y = Math.sin(sr.a) * sr.d;
      if (!occupied(x, y, 8)) {
        rocks.push({
          x, y, r: 22, hp: 4, maxHp: 4, spawnScale: 1,
          hitShake: 0, regrowTimer: 0, alive: true,
          rot: Math.random() * Math.PI * 2, goldVein: true
        });
      }
    });

    attempts = 0;
    while (rocks.length < 15 && attempts < 600) {
      attempts++;
      const a = Math.random() * Math.PI * 2;
      const dist = randRange(340, CONFIG.PLAYABLE_RADIUS - 35);
      const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
      if (occupied(x, y, 16)) continue;
      rocks.push({
        x, y, r: 19 + Math.random() * 7, hp: 4, maxHp: 4, spawnScale: 1,
        hitShake: 0, regrowTimer: 0, alive: true,
        rot: Math.random() * Math.PI * 2, goldVein: Math.random() < 0.35
      });
    }

    // Wild berry bushes
    const starterBushes = [-0.88, 2.38, 0.32];
    starterBushes.forEach((a) => {
      const dist = 322 + Math.random() * 35;
      const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
      if (!insidePuddle(x, y, 14)) {
        bushes.push({ x, y, r: 17, berries: 3, maxBerries: 3, regrowTimer: 0, hitShake: 0 });
      }
    });

    attempts = 0;
    while (bushes.length < 11 && attempts < 500) {
      attempts++;
      const a = Math.random() * Math.PI * 2;
      const dist = randRange(335, CONFIG.PLAYABLE_RADIUS - 55);
      const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
      if (occupied(x, y, 14)) continue;
      bushes.push({ x, y, r: 16, berries: 3, maxBerries: 3, regrowTimer: 0, hitShake: 0 });
    }

    // Smashable interactive wooden supply crates scattered across the forest!
    attempts = 0;
    while (crates.length < 7 && attempts < 400) {
      attempts++;
      const a = Math.random() * Math.PI * 2;
      const dist = crates.length === 0 ? 295 : randRange(320, CONFIG.PLAYABLE_RADIUS - 65);
      const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
      if (occupied(x, y, 12)) continue;
      crates.push({
        x, y, r: 18, hp: 2, maxHp: 2, alive: true, hitShake: 0, regrowTimer: 0, spawnScale: 1
      });
    }

    // Ground flora strictly outside puddles & pads
    attempts = 0;
    while (decor.length < 60 && attempts < 400) {
      attempts++;
      const a = Math.random() * Math.PI * 2;
      const dist = randRange(86, CONFIG.PLAYABLE_RADIUS);
      const x = Math.cos(a) * dist, y = Math.sin(a) * dist;
      if (insidePuddle(x, y, 8)) continue;
      let onPad = false;
      for (const p of pads) if (Math.hypot(x - p.x, y - p.y) < 38) { onPad = true; break; }
      if (onPad) continue;
      decor.push({
        x, y,
        kind: decor.length % 5 === 0 ? 'shroom' : (decor.length % 3 === 0 ? 'fern' : 'flower'),
        scale: randRange(0.75, 1.3),
        rot: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = randRange(180, 650);
      mistClouds.push({
        x: Math.cos(a) * dist, y: Math.sin(a) * dist,
        rx: randRange(95, 185), ry: randRange(44, 78),
        vx: randRange(8, 18), phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + randRange(-0.15, 0.15);
      const dist = randRange(450, CONFIG.WORLD_RADIUS - 25);
      ambientEyes.push({
        baseAngle: a, dist,
        x: Math.cos(a) * dist, y: Math.sin(a) * dist,
        color: i % 3 === 0 ? '#ff4d6d' : '#ff9f1c',
        blinkTimer: randRange(0.5, 4.5), blinkOpen: 1,
        driftPhase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = randRange(95, 580);
      fireflies.push({
        x: Math.cos(a) * dist, y: Math.sin(a) * dist,
        vx: randRange(-14, 14), vy: randRange(-14, 14),
        phase: Math.random() * Math.PI * 2,
        size: randRange(2.0, 3.4),
        color: Math.random() < 0.72 ? '#ffe680' : '#ffb86c'
      });
    }

    return { trees, rimTrees, rocks, bushes, crates, puddles, logs, pads, ambientEyes, fireflies, decor, mistClouds };
  }

  function createEnemy(type, x, y, night, eventMult, defScale = null) {
    // Smooth Night 1 -> 99 S-curve: approachable early, fair steady climb to Night 99 (never sudden wall!)
    const n = Math.max(1, night);
    const scale = 1 + Math.min(n - 1, 10) * 0.20 + Math.max(0, n - 11) * 0.13;
    const dmgScale = 1 + Math.min(n - 1, 12) * 0.09 + Math.max(0, n - 13) * 0.05;
    const speedM = (eventMult.speedMult || 1) * (defScale ? defScale.speedMult : 1);
    const hpM = (eventMult.hpMult || 1) * (defScale ? defScale.hpMult : 1);

    if (type === 'boss') {
      const maxHp = Math.round((950 + Math.max(0, n - 5) * 145) * Math.max(1, hpM));
      return {
        id: Math.random().toString(36).slice(2),
        type: 'boss',
        name: n >= 99 ? 'SHADOW EMPEROR' : (n >= 10 ? 'ELDER HOLLOW KING' : 'ELDER HOLLOW'),
        x, y, r: 44, hp: maxHp, maxHp,
        speed: Math.min(92, (64 + Math.min(n, 30) * 0.45) * speedM), dmg: Math.round(20 * dmgScale), structDmg: Math.round(38 * dmgScale), fireDmg: Math.min(18, 9 + n * 0.08),
        coins: 55 + n * 4, gems: n >= 99 ? 5 : 2, score: 650,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 1.05, slamCd: 4.4, slamTelegraph: 0, summonCd: 7.2,
        eyeColor: n >= 10 ? '#38bdf8' : '#ff7b00', phase: Math.random() * Math.PI * 2, isBig: true, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'siege') {
      const maxHp = Math.round(185 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type: 'siege', x, y, r: 30, hp: maxHp, maxHp,
        speed: 66 * speedM, dmg: Math.round(16 * dmgScale), structDmg: Math.round(34 * dmgScale), fireDmg: 8,
        coins: 11, gems: 0, score: 90,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 1.05,
        eyeColor: '#ff9f1c', phase: Math.random() * Math.PI * 2, isBig: true, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'brute') {
      const maxHp = Math.round(125 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type, x, y, r: 24, hp: maxHp, maxHp,
        speed: 70 * speedM, dmg: Math.round(15 * dmgScale), structDmg: Math.round(24 * dmgScale), fireDmg: 6,
        coins: 8, gems: 0, score: 60,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 0.95,
        eyeColor: '#ff3b30', phase: Math.random() * Math.PI * 2, isBig: true, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'spitter') {
      const maxHp = Math.round(62 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type, x, y, r: 18, hp: maxHp, maxHp,
        speed: 82 * speedM, dmg: Math.round(11 * dmgScale), structDmg: 14, fireDmg: 2.5,
        coins: 6, gems: 0, score: 48,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 1.4, shootCd: 2.1,
        eyeColor: '#66ff99', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'thief') {
      const maxHp = Math.round(54 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type, x, y, r: 17, hp: maxHp, maxHp,
        speed: 132 * speedM, dmg: Math.round(9 * dmgScale), structDmg: 12, fireDmg: 4,
        coins: 12, gems: Math.random() < 0.1 ? 1 : 0, score: 65,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 0.65,
        eyeColor: '#ffd166', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'phantom') {
      const maxHp = Math.round(70 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type, x, y, r: 19, hp: maxHp, maxHp,
        speed: 100 * speedM, dmg: Math.round(12 * dmgScale), structDmg: 16, fireDmg: 3.5,
        coins: 8, gems: 0, score: 56,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 0.85, blinkCd: 3.4,
        eyeColor: '#e0aaff', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'bone_archer') {
      const maxHp = Math.round(58 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type: 'bone_archer', x, y, r: 17, hp: maxHp, maxHp,
        speed: 85 * speedM, dmg: Math.round(11 * dmgScale), structDmg: 13, fireDmg: 2.5,
        coins: 7, gems: 0, score: 54,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 1.45, shootCd: 2.1,
        eyeColor: '#fde047', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'wolf') {
      const maxHp = Math.round(45 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type: 'wolf', x, y, r: 17, hp: maxHp, maxHp,
        speed: 140 * speedM, dmg: Math.round(10 * dmgScale), structDmg: 12, fireDmg: 3.5,
        coins: 6, gems: 0, score: 45,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 0.65,
        eyeColor: '#fb923c', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'bomber') {
      const maxHp = Math.round(48 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type: 'bomber', x, y, r: 18, hp: maxHp, maxHp,
        speed: 108 * speedM, dmg: Math.round(22 * dmgScale), structDmg: Math.round(48 * dmgScale), fireDmg: 9,
        coins: 9, gems: 0, score: 72,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 0.72,
        eyeColor: '#facc15', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'golem') {
      const maxHp = Math.round(205 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type: 'golem', x, y, r: 28, hp: maxHp, maxHp,
        speed: 58 * speedM, dmg: Math.round(17 * dmgScale), structDmg: Math.round(28 * dmgScale), fireDmg: 7,
        coins: 14, gems: 0, score: 110, arrowResist: 0.45, chillOnHit: true,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 1.15,
        eyeColor: '#38bdf8', phase: Math.random() * Math.PI * 2, isBig: true, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    if (type === 'shaman') {
      const maxHp = Math.round(84 * scale * hpM);
      return {
        id: Math.random().toString(36).slice(2),
        type: 'shaman', x, y, r: 19, hp: maxHp, maxHp,
        speed: 74 * speedM, dmg: Math.round(11 * dmgScale), structDmg: 13, fireDmg: 3,
        coins: 13, gems: Math.random() < 0.14 ? 1 : 0, score: 95,
        hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 1.25, healCd: 4.0,
        eyeColor: '#34d399', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
      };
    }
    const maxHp = Math.round(52 * scale * hpM);
    return {
      id: Math.random().toString(36).slice(2),
      type: 'stalker', x, y, r: 18, hp: maxHp, maxHp,
      speed: 98 * speedM, dmg: Math.round(9 * dmgScale), structDmg: 14, fireDmg: 3,
      coins: 4, gems: 0, score: 30,
      hitFlash: 0, burnTimer: 0, slowTimer: 0, attackCd: 0.78,
      eyeColor: '#ff4d6d', phase: Math.random() * Math.PI * 2, facing: -1, walkPhase: 0, attackTimer: 0, stepAcc: 0
    };
  }

  // Single source of truth for plot-to-plot circular fortress Wall & Spike Moat arc spans!
  // Placing even 1 Wall or Spike Pit expands along its ring toward both adjacent plots;
  // placing 4 around a ring seals a continuous 360° circular home!
  function getArcSpan(pads, pad, matchType) {
    if (!pad?.building || pad.building.type !== matchType) return null;
    const rings = [[0, 1, 2, 3], [4, 5, 6, 7]];
    const ring = rings.find((r) => r.includes(pad.id));
    if (!ring) return null;
    const pos = ring.indexOf(pad.id);
    const prevPad = pads[ring[(pos + 3) % 4]];
    const nextPad = pads[ring[(pos + 1) % 4]];
    const angle = Math.atan2(pad.y, pad.x);
    const ringR = Math.hypot(pad.x, pad.y);
    const spanFor = (nb) => {
      if (!nb?.building) return Math.PI * 0.25; // Seamless midpoint halfway to neighbor plot!
      if (nb.building.type === matchType) return Math.PI * 0.25; // Joins seamlessly with neighbor wall/pit!
      return Math.PI * 0.19; // Stops cleanly before a different tower/brazier!
    };
    return {
      ringR,
      centerAng: angle,
      startAng: angle - spanFor(prevPad),
      endAng: angle + spanFor(nextPad),
      prevLinked: Boolean(prevPad?.building && prevPad.building.type === matchType),
      nextLinked: Boolean(nextPad?.building && nextPad.building.type === matchType)
    };
  }

  window.LC.Entities = { createWorld, createEnemy, randRange, getArcSpan };
})();
