// Deep-space ambient starfield + full-page flowing field lines that shift color & mouse physics per section.
(() => {
  const canvas = document.getElementById('ambient-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: -1000, y: -1000, vx: 0, vy: 0, active: false };
  const stars = [];
  const motes = [];
  const strands = [];
  let w = 0, h = 0, dpr = 1, frame = 0, visible = true, last = 0, scrollY = 0;
  const starCount = Math.min(130, Math.max(65, Math.floor((window.innerWidth || 1200) / 11)));
  const moteCount = Math.min(34, Math.max(16, Math.floor((window.innerWidth || 1200) / 42)));

  // Scroll-driven atmospheric color worlds: each section fades both the dark background gradient & accent color,
  // while shifting the field lines' mouse physics.
  const sectionThemes = {
    home:         { r: 211, g: 243, b: 107, bg: [6, 7, 6],    mode: 'repel',    radius: 175, strength: 1.0,  wave: 1.0,  speed: 1.0  },
    work:         { r: 167, g: 232, b: 141, bg: [12, 19, 16], mode: 'stream',   radius: 190, strength: 1.05, wave: 0.85, speed: 1.15 },
    research:     { r: 111, g: 212, b: 196, bg: [9, 19, 21],  mode: 'attract',  radius: 200, strength: 1.1,  wave: 0.9,  speed: 0.9  },
    projects:     { r: 141, g: 180, b: 255, bg: [13, 16, 22], mode: 'vortex',   radius: 195, strength: 1.2,  wave: 1.1,  speed: 1.2  },
    achievements: { r: 229, g: 193, b: 113, bg: [20, 16, 11], mode: 'pulse',    radius: 210, strength: 1.15, wave: 1.25, speed: 1.05 },
    leadership:   { r: 143, g: 209, b: 154, bg: [14, 20, 16], mode: 'wave',     radius: 190, strength: 0.95, wave: 1.3,  speed: 0.9  },
    mun:          { r: 132, g: 184, b: 217, bg: [12, 17, 23], mode: 'converge', radius: 195, strength: 1.0,  wave: 0.75, speed: 0.8  },
    about:        { r: 216, g: 208, b: 186, bg: [19, 17, 16], mode: 'float',    radius: 220, strength: 0.75, wave: 0.7,  speed: 0.65 },
    contact:      { r: 211, g: 243, b: 107, bg: [7, 10, 8],   mode: 'attract',  radius: 225, strength: 1.25, wave: 1.05, speed: 1.05 }
  };
  const sectionOrder = Object.keys(sectionThemes);
  let activeSection = 'home';
  const curColor = {
    r: 211, g: 243, b: 107,
    br: 6, bg: 7, bb: 6,
    radius: 175, strength: 1.0, wave: 1.0, speed: 1.0
  };
  const targetBlend = {
    r: 211, g: 243, b: 107,
    br: 6, bg: 7, bb: 6,
    topBg: [6, 7, 6],
    bottomBg: [12, 19, 16],
    radius: 175, strength: 1.0, wave: 1.0, speed: 1.0
  };
  let lastCssKey = '';

  function mix(a, b, t) { return a + (b - a) * t; }
  function smoothstep(t) { return t * t * (3 - 2 * t); }
  function rgbStr(arr) { return `rgb(${Math.round(arr[0])},${Math.round(arr[1])},${Math.round(arr[2])})`; }

  function applyCssTheme(cr, cg, cb, br, bg, bb, topArr, botArr) {
    const rootStyle = document.documentElement && document.documentElement.style;
    if (!rootStyle || typeof rootStyle.setProperty !== 'function') return;
    const key = `${cr},${cg},${cb}|${br},${bg},${bb}|${Math.round(topArr[0])},${Math.round(topArr[1])},${Math.round(topArr[2])}|${Math.round(botArr[0])},${Math.round(botArr[1])},${Math.round(botArr[2])}`;
    if (key === lastCssKey) return;
    lastCssKey = key;
    const accent = `rgb(${cr},${cg},${cb})`;
    const bgMid = `rgb(${br},${bg},${bb})`;
    rootStyle.setProperty('--accent', accent);
    rootStyle.setProperty('--acid', accent);
    rootStyle.setProperty('--accent-rgb', `${cr},${cg},${cb}`);
    rootStyle.setProperty('--bg', bgMid);
    rootStyle.setProperty('--bg-mid', bgMid);
    rootStyle.setProperty('--bg-rgb', `${br},${bg},${bb}`);
    rootStyle.setProperty('--bg-top', rgbStr(topArr));
    rootStyle.setProperty('--bg-bottom', rgbStr(botArr));
  }

  function detectSection() {
    const anchors = [];
    const vh = window.innerHeight || 800;
    const focal = vh * 0.44;
    for (let i = 0; i < sectionOrder.length; i++) {
      const id = sectionOrder[i];
      const node = document.getElementById(id);
      if (!node || typeof node.getBoundingClientRect !== 'function') continue;
      const rect = node.getBoundingClientRect();
      // Anchor each section near its upper-middle so the fade arrives cleanly as you enter it.
      anchors.push({ id, pos: rect.top + Math.min(rect.height * 0.28, 220), top: rect.top, bottom: rect.bottom });
    }
    if (!anchors.length) return;

    // Discrete active mode = section covering focal point (or nearest).
    let bestModeId = anchors[0].id;
    let bestDist = Infinity;
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      if (a.top <= focal && a.bottom >= focal) { bestModeId = a.id; break; }
      const d = Math.min(Math.abs(a.top - focal), Math.abs(a.bottom - focal));
      if (d < bestDist) { bestDist = d; bestModeId = a.id; }
    }
    activeSection = bestModeId;

    // Continuous scroll blend between bracketing sections.
    let i0 = 0, i1 = 0, t = 0;
    if (focal <= anchors[0].pos) {
      i0 = 0; i1 = Math.min(1, anchors.length - 1); t = 0;
    } else if (focal >= anchors[anchors.length - 1].pos) {
      i0 = anchors.length - 1; i1 = i0; t = 0;
    } else {
      for (let i = 0; i < anchors.length - 1; i++) {
        if (focal >= anchors[i].pos && focal <= anchors[i + 1].pos) {
          i0 = i; i1 = i + 1;
          const span = Math.max(1, anchors[i + 1].pos - anchors[i].pos);
          t = smoothstep(Math.max(0, Math.min(1, (focal - anchors[i].pos) / span)));
          break;
        }
      }
    }

    const thA = sectionThemes[anchors[i0].id];
    const thB = sectionThemes[anchors[i1].id];
    targetBlend.r = mix(thA.r, thB.r, t);
    targetBlend.g = mix(thA.g, thB.g, t);
    targetBlend.b = mix(thA.b, thB.b, t);
    targetBlend.br = mix(thA.bg[0], thB.bg[0], t);
    targetBlend.bg = mix(thA.bg[1], thB.bg[1], t);
    targetBlend.bb = mix(thA.bg[2], thB.bg[2], t);
    targetBlend.radius = mix(thA.radius, thB.radius, t);
    targetBlend.strength = mix(thA.strength, thB.strength, t);
    targetBlend.wave = mix(thA.wave, thB.wave, t);
    targetBlend.speed = mix(thA.speed, thB.speed, t);

    // Top of screen leans toward previous section; bottom peeks toward the next section for a living vertical fade.
    const prevIdx = Math.max(0, i0 - 1);
    const nextIdx = Math.min(anchors.length - 1, i1 + 1);
    const thPrev = sectionThemes[anchors[prevIdx].id];
    const thNext = sectionThemes[anchors[nextIdx].id];
    const topMix = Math.min(1, (1 - t) * 0.45);
    const botMix = Math.min(1, t * 0.55 + 0.25);
    targetBlend.topBg = [
      mix(targetBlend.br, thPrev.bg[0], topMix),
      mix(targetBlend.bg, thPrev.bg[1], topMix),
      mix(targetBlend.bb, thPrev.bg[2], topMix)
    ];
    targetBlend.bottomBg = [
      mix(targetBlend.br, thNext.bg[0], botMix),
      mix(targetBlend.bg, thNext.bg[1], botMix),
      mix(targetBlend.bb, thNext.bg[2], botMix)
    ];

    if (reduced) {
      applyCssTheme(
        Math.round(targetBlend.r), Math.round(targetBlend.g), Math.round(targetBlend.b),
        Math.round(targetBlend.br), Math.round(targetBlend.bg), Math.round(targetBlend.bb),
        targetBlend.topBg, targetBlend.bottomBg
      );
    }
  }

  function buildStrands() {
    strands.length = 0;
    // Jittered grid gives full-page coverage with balanced breathing room behind typography.
    const cols = Math.min(20, Math.max(10, Math.floor((w || 1200) / 88)));
    const rows = Math.min(13, Math.max(7, Math.floor((h || 800) / 82)));
    const cellW = w / cols;
    const cellH = h / rows;
    for (let ry = 0; ry < rows; ry++) {
      for (let cx = 0; cx < cols; cx++) {
        strands.push({
          x: (cx + 0.15 + Math.random() * 0.7) * cellW,
          y: (ry + 0.15 + Math.random() * 0.7) * cellH,
          phase: Math.random() * Math.PI * 2,
          depth: 0.25 + Math.random() * 0.75,
          drift: 0.25 + Math.random() * 0.55
        });
      }
    }
  }

  function seed() {
    if (!stars.length) {
      for (let i = 0; i < starCount; i++) {
        const layer = Math.random();
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: layer > 0.88 ? 1.15 + Math.random() * 0.7 : 0.45 + Math.random() * 0.65,
          depth: 0.15 + layer * 0.85,
          phase: Math.random() * Math.PI * 2,
          speed: 0.00025 + Math.random() * 0.0006,
          tint: Math.random() > 0.68 ? 'acid' : 'sage'
        });
      }
    }
    if (!motes.length) {
      for (let i = 0; i < moteCount; i++) {
        motes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.12,
          vy: (Math.random() - 0.5) * 0.10,
          phase: Math.random() * Math.PI * 2,
          r: 0.7 + Math.random() * 1.1
        });
      }
    }
    buildStrands();
  }

  function resize() {
    w = window.innerWidth; h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    detectSection();
  }

  function draw(time) {
    frame = 0;
    if (!visible || document.hidden || reduced) return;
    const dt = Math.min(32, time - (last || time)); last = time;
    ctx.clearRect(0, 0, w, h);

    const theme = sectionThemes[activeSection] || sectionThemes.home;
    const lerp = Math.min(1, dt * 0.0085);
    curColor.r += (targetBlend.r - curColor.r) * lerp;
    curColor.g += (targetBlend.g - curColor.g) * lerp;
    curColor.b += (targetBlend.b - curColor.b) * lerp;
    curColor.br += (targetBlend.br - curColor.br) * lerp;
    curColor.bg += (targetBlend.bg - curColor.bg) * lerp;
    curColor.bb += (targetBlend.bb - curColor.bb) * lerp;
    curColor.radius += (targetBlend.radius - curColor.radius) * lerp;
    curColor.strength += (targetBlend.strength - curColor.strength) * lerp;
    curColor.wave += (targetBlend.wave - curColor.wave) * lerp;
    curColor.speed += (targetBlend.speed - curColor.speed) * lerp;
    pointer.vx *= 0.92;
    pointer.vy *= 0.92;

    const cr = Math.round(curColor.r);
    const cg = Math.round(curColor.g);
    const cb = Math.round(curColor.b);
    const br = Math.round(curColor.br);
    const bg = Math.round(curColor.bg);
    const bb = Math.round(curColor.bb);
    applyCssTheme(cr, cg, cb, br, bg, bb, targetBlend.topBg, targetBlend.bottomBg);
    const t = time * 0.00018 * curColor.speed;
    const scrollOffset = scrollY * 0.08;

    // Subtle deep-space background nebula bloom tinted to the active section
    const nebX = w * 0.78 + Math.sin(t * 0.5) * 35;
    const nebY = h * 0.24 + Math.cos(t * 0.4) * 28;
    const neb = ctx.createRadialGradient(nebX, nebY, 0, nebX, nebY, Math.max(w, h) * 0.45);
    neb.addColorStop(0, `rgba(${cr},${cg},${cb},0.075)`);
    neb.addColorStop(0.45, 'rgba(56,82,52,0.032)');
    neb.addColorStop(1, 'rgba(16,18,17,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);

    // Subtle distant floating event-horizon ghost far in the lower-left space
    const gx = w * 0.14 + Math.cos(t * 0.35) * 22 + (pointer.active ? (pointer.x - w * 0.5) * 0.015 : 0);
    const gy = h * 0.76 + Math.sin(t * 0.45) * 18 + (pointer.active ? (pointer.y - h * 0.5) * 0.015 : 0);
    const ghostHalo = ctx.createRadialGradient(gx, gy, 24, gx, gy, 190);
    ghostHalo.addColorStop(0, 'rgba(10,13,11,0.52)');
    ghostHalo.addColorStop(0.28, `rgba(${cr},${cg},${cb},0.06)`);
    ghostHalo.addColorStop(0.55, 'rgba(112,145,105,0.03)');
    ghostHalo.addColorStop(1, 'rgba(16,18,17,0)');
    ctx.fillStyle = ghostHalo;
    ctx.beginPath();
    ctx.arc(gx, gy, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.08)`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 88, 17, -0.32 + Math.sin(t * 0.3) * 0.04, 0, Math.PI * 2);
    ctx.stroke();

    // Twinkling multi-depth starfield with subtle scroll parallax
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.phase += dt * s.speed;
      const sx = (s.x + Math.sin(t * 0.3 + i) * 3 * s.depth + w) % w;
      const sy = ((s.y - scrollOffset * s.depth) % h + h) % h;
      const twinkle = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(s.phase * 2.2));
      const alpha = (0.14 + s.depth * 0.34) * twinkle;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.tint === 'acid'
        ? `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`
        : `rgba(196,214,185,${(alpha * 0.82).toFixed(3)})`;
      ctx.fill();
    }

    // Full-page flowing field lines (from the original hero study) with section-specific mouse reactions
    const mode = theme.mode;
    const rad = curColor.radius;
    const str = curColor.strength;
    for (let i = 0; i < strands.length; i++) {
      const s = strands[i];
      s.phase += dt * 0.00018 * s.drift * curColor.speed;
      const baseX = s.x;
      const baseY = ((s.y - scrollY * 0.14 * s.depth) % h + h) % h;

      const dx = baseX - pointer.x;
      const dy = baseY - pointer.y;
      const dist = Math.hypot(dx, dy) || 1;
      const inf = pointer.active ? Math.max(0, 1 - dist / rad) : 0;
      const smooth = inf * inf;

      let ox = Math.cos(s.phase + t * 1.4) * 5;
      let oy = (Math.sin(baseX * 0.011 + t * 4 + s.phase) * 10 + Math.cos(baseY * 0.014 - t * 3) * 7) * s.depth * curColor.wave;
      let angle = Math.atan2(Math.cos(baseX * 0.011 + t * 4) * 0.24, 1) + Math.sin(baseY * 0.009 + t * 2) * 0.18;
      let len = (6 + s.depth * 13) * (1 + smooth * 0.55);

      if (inf > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        const toCursorAngle = Math.atan2(-dy, -dx);
        if (mode === 'repel' || mode === 'float') {
          const push = (mode === 'float' ? 14 : 22) * str;
          ox += nx * inf * push;
          oy += ny * inf * push;
          angle += Math.atan2(ny, nx) * smooth * 0.5;
        } else if (mode === 'attract') {
          ox -= nx * inf * 18 * str;
          oy -= ny * inf * 18 * str;
          angle = angle * (1 - smooth * 0.85) + toCursorAngle * smooth * 0.85;
        } else if (mode === 'vortex') {
          const tx = -ny;
          const ty = nx;
          ox += tx * inf * 22 * str;
          oy += ty * inf * 22 * str;
          angle = angle * (1 - smooth * 0.9) + Math.atan2(ty, tx) * smooth * 0.9;
        } else if (mode === 'stream') {
          const flowAngle = Math.atan2(pointer.vy || -dy * 0.05, pointer.vx || -dx * 0.05);
          ox += nx * inf * 8 * str;
          oy += ny * inf * 8 * str;
          angle = angle * (1 - smooth * 0.85) + flowAngle * smooth * 0.85;
          len *= 1 + smooth * 0.45;
        } else if (mode === 'pulse') {
          const ripple = Math.sin(dist * 0.07 - time * 0.006);
          ox += nx * ripple * inf * 18 * str;
          oy += ny * ripple * inf * 18 * str;
          angle += ripple * smooth * 0.8;
        } else if (mode === 'wave') {
          const crest = Math.sin((baseX - pointer.x) * 0.025 + time * 0.004);
          oy += crest * inf * 22 * str;
          angle += crest * smooth * 0.65;
        } else if (mode === 'converge') {
          ox -= nx * inf * 12 * str;
          oy += Math.sign(dy) * Math.sin(inf * Math.PI) * 10 * str;
          angle = angle * (1 - smooth * 0.8) + Math.atan2(-dy * 0.3, -dx) * smooth * 0.8;
        }
      }

      const px = baseX + ox;
      const py = baseY + oy;
      const alpha = Math.min(0.68, 0.11 + s.depth * 0.21 + smooth * 0.36);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.55 + s.depth * 0.6 + smooth * 0.55;
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Soft orbital drifting dust motes with delicate constellation links
    for (let i = 0; i < motes.length; i++) {
      const p = motes[i];
      p.phase += dt * 0.0001;
      p.x += p.vx + Math.cos(t + p.phase) * 0.09;
      p.y += p.vy + Math.sin(t * 0.85 + p.phase) * 0.09;
      if (p.x < -14) p.x = w + 14; if (p.x > w + 14) p.x = -14;
      if (p.y < -14) p.y = h + 14; if (p.y > h + 14) p.y = -14;
      if (pointer.active) {
        const dx = p.x - pointer.x, dy = p.y - pointer.y, dist = Math.hypot(dx, dy);
        if (dist < 170 && dist > 1) {
          const pull = (1 - dist / 170) * 0.14;
          p.x += (-dy / dist) * pull * 0.9 + (dx / dist) * pull * 0.25;
          p.y += (dx / dist) * pull * 0.9 + (dy / dist) * pull * 0.25;
        }
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${(0.14 + 0.12 * (Math.sin(p.phase) + 1)).toFixed(3)})`;
      ctx.fill();
      for (let j = i + 1; j < motes.length; j++) {
        const q = motes[j], dd = Math.hypot(p.x - q.x, p.y - q.y);
        if (dd < 110) {
          const alpha = (1 - dd / 110) * 0.075;
          ctx.strokeStyle = `rgba(${cr},${cg},${cb},${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
    }

    if (pointer.active) {
      const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 145);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},0.075)`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(pointer.x - 145, pointer.y - 145, 290, 290);
    }
    frame = requestAnimationFrame(draw);
  }

  function start() { if (!frame && visible && !document.hidden && !reduced) frame = requestAnimationFrame(draw); }
  function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; }
  window.addEventListener('pointermove', e => {
    if (pointer.active) {
      pointer.vx = Math.max(-24, Math.min(24, e.clientX - pointer.x));
      pointer.vy = Math.max(-24, Math.min(24, e.clientY - pointer.y));
    }
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
  }, { passive: true });
  window.addEventListener('pointerleave', () => { pointer.active = false; });
  window.addEventListener('scroll', () => { scrollY = window.scrollY || 0; detectSection(); }, { passive: true });
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; visible ? start() : stop(); });
  observer.observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  detectSection();
  resize(); start();
})();

'use strict';

// Hero study: a floating black hole & gravitationally lensed event horizon in the portfolio's green palette.
(() => {
  const canvas = document.getElementById('field-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false };
  const bgStars = [];
  const diskParticles = [];
  const haloParticles = [];
  const starCount = 115;
  const diskCount = 260;
  const haloCount = 110;
  let width = 0, height = 0, dpr = 1, raf = 0, visible = true, last = 0;

  function seed() {
    if (!bgStars.length) {
      for (let i = 0; i < starCount; i++) {
        bgStars.push({
          nx: Math.random(),
          ny: Math.random(),
          r: 0.45 + Math.random() * 1.15,
          phase: Math.random() * Math.PI * 2,
          twinkle: 0.4 + Math.random() * 1.4,
          tint: Math.random() > 0.6 ? 'acid' : 'sage'
        });
      }
    }
    if (!diskParticles.length) {
      for (let i = 0; i < diskCount; i++) {
        // Concentrate particles closer to the photon ring for a luminous inner edge
        const u = Math.pow(Math.random(), 1.65);
        const radius = 1.24 + u * 2.25; // relative to event horizon radius R
        diskParticles.push({
          angle: Math.random() * Math.PI * 2,
          radius,
          speed: (0.65 / Math.pow(radius, 1.35)) * (0.85 + Math.random() * 0.3),
          arcLen: 0.08 + Math.random() * 0.24 * (1.2 - u * 0.5),
          size: 0.7 + (1 - u) * 1.45 + Math.random() * 0.65,
          yOff: (Math.random() - 0.5) * 0.085 * (0.4 + u * 0.8),
          alpha: 0.2 + (1 - u) * 0.68,
          hot: u < 0.26 && Math.random() > 0.35
        });
      }
    }
    if (!haloParticles.length) {
      for (let i = 0; i < haloCount; i++) {
        const top = Math.random() > 0.45 ? -1 : 1;
        haloParticles.push({
          angle: (Math.random() - 0.5) * Math.PI * 1.1,
          side: top,
          radius: 1.07 + Math.pow(Math.random(), 1.8) * 0.72,
          speed: (0.28 + Math.random() * 0.45) * (top < 0 ? 1 : -1),
          size: 0.6 + Math.random() * 1.1,
          alpha: 0.14 + Math.random() * 0.44
        });
      }
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }

  function drawDiskLayer(cx, cy, R, tilt, cosT, sinT, squash, isFront, t) {
    // Soft glowing concentric plasma ribbons for the accretion disk
    const ringCount = 5;
    for (let k = 0; k < ringCount; k++) {
      const frac = k / (ringCount - 1);
      const rx = R * (1.32 + frac * 1.82);
      const ry = rx * squash;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.beginPath();
      if (isFront) {
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI, false);
      } else {
        ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2, false);
      }
      const baseAlpha = (isFront ? 0.24 : 0.13) * (1 - frac * 0.68);
      ctx.strokeStyle = k <= 1
        ? `rgba(211,243,107,${baseAlpha.toFixed(3)})`
        : `rgba(134,173,116,${baseAlpha.toFixed(3)})`;
      ctx.lineWidth = (1 - frac * 0.55) * (isFront ? 7.5 : 5.5);
      ctx.stroke();
      ctx.restore();
    }

    // Orbiting Keplerian plasma filaments sorted into back vs front hemisphere
    for (let i = 0; i < diskParticles.length; i++) {
      const p = diskParticles[i];
      const sinA = Math.sin(p.angle);
      const frontParticle = sinA >= 0;
      if (frontParticle !== isFront) continue;

      const rPx = R * p.radius;
      const a0 = p.angle;
      const a1 = p.angle - p.arcLen;
      const lx0 = Math.cos(a0) * rPx;
      const ly0 = Math.sin(a0) * rPx * squash + p.yOff * R;
      const lx1 = Math.cos(a1) * rPx;
      const ly1 = Math.sin(a1) * rPx * squash + p.yOff * R;

      const x0 = cx + lx0 * cosT - ly0 * sinT;
      const y0 = cy + lx0 * sinT + ly0 * cosT;
      const x1 = cx + lx1 * cosT - ly1 * sinT;
      const y1 = cy + lx1 * sinT + ly1 * cosT;

      // Subtle relativistic Doppler brightening on the approaching left limb
      const doppler = 0.72 + 0.42 * (-Math.cos(p.angle) * 0.5 + 0.5);
      const shimmer = 0.85 + 0.15 * Math.sin(t * 2.2 + i * 0.7);
      const alpha = Math.min(0.95, p.alpha * doppler * shimmer * (isFront ? 1.0 : 0.58));

      ctx.strokeStyle = p.hot
        ? `rgba(229,250,158,${alpha.toFixed(3)})`
        : p.radius < 1.9
          ? `rgba(211,243,107,${alpha.toFixed(3)})`
          : `rgba(128,168,112,${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = p.size * (isFront ? 1.15 : 0.85);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x0, y0);
      ctx.stroke();
    }
  }

  function draw(time) {
    raf = 0;
    if (!visible || document.hidden || reduced) return;
    const dt = Math.min(34, time - (last || time)); last = time;
    const t = time * 0.001;

    // Smooth pointer parallax easing
    const ease = 0.06;
    pointer.x += (pointer.targetX - pointer.x) * ease;
    pointer.y += (pointer.targetY - pointer.y) * ease;

    ctx.clearRect(0, 0, width, height);

    const minDim = Math.min(width, height);
    const R = Math.max(40, Math.min(82, minDim * 0.155));

    // Floating event horizon center with gentle organic bob + subtle cursor drift
    const cx = width * 0.5 + Math.sin(t * 0.55) * 6 + pointer.x * 18;
    const cy = height * 0.5 + Math.cos(t * 0.42) * 8 + pointer.y * 14;
    const tilt = -0.27 + Math.sin(t * 0.35) * 0.035 + pointer.x * 0.09;
    const squash = 0.24 + Math.cos(t * 0.28) * 0.015 + Math.abs(pointer.y) * 0.04;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    // 1. Background starfield with gravitational lensing deflection around the void
    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      let sx = s.nx * width;
      let sy = s.ny * height;
      const dx = sx - cx, dy = sy - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > R * 0.9 && dist < R * 4.5) {
        // Approximate light bending pushing distant stars slightly outward around the Einstein ring
        const bend = (R * R * 0.55) / (dist + 1);
        sx += (dx / dist) * bend;
        sy += (dy / dist) * bend;
      }
      if (dist < R * 1.02) continue;
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.twinkle + s.phase));
      const edgeBoost = dist < R * 1.8 ? 1.35 : 1;
      const alpha = Math.min(0.85, (0.2 + s.r * 0.26) * twinkle * edgeBoost);
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.tint === 'acid'
        ? `rgba(211,243,107,${alpha.toFixed(3)})`
        : `rgba(195,212,184,${(alpha * 0.85).toFixed(3)})`;
      ctx.fill();
    }

    // 2. Outer atmospheric gravitational halo / nebula glow
    const outerGlow = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 3.6);
    outerGlow.addColorStop(0, 'rgba(211,243,107,0.22)');
    outerGlow.addColorStop(0.24, 'rgba(138,184,112,0.13)');
    outerGlow.addColorStop(0.55, 'rgba(65,98,62,0.06)');
    outerGlow.addColorStop(1, 'rgba(16,18,17,0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 3.6, 0, Math.PI * 2);
    ctx.fill();

    // 3. Gravitationally lensed upper & lower arches (light bent behind/over the black hole)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    const upperGrad = ctx.createRadialGradient(0, -R * 0.08, R * 0.92, 0, -R * 0.08, R * 1.55);
    upperGrad.addColorStop(0, 'rgba(229,250,158,0.42)');
    upperGrad.addColorStop(0.32, 'rgba(211,243,107,0.24)');
    upperGrad.addColorStop(0.7, 'rgba(112,145,105,0.07)');
    upperGrad.addColorStop(1, 'rgba(16,18,17,0)');
    ctx.fillStyle = upperGrad;
    ctx.beginPath();
    ctx.ellipse(0, -R * 0.04, R * 1.52, R * 1.44, 0, Math.PI, Math.PI * 2, false);
    ctx.fill();

    const lowerGrad = ctx.createRadialGradient(0, R * 0.06, R * 0.92, 0, R * 0.06, R * 1.38);
    lowerGrad.addColorStop(0, 'rgba(211,243,107,0.28)');
    lowerGrad.addColorStop(0.38, 'rgba(128,168,112,0.12)');
    lowerGrad.addColorStop(1, 'rgba(16,18,17,0)');
    ctx.fillStyle = lowerGrad;
    ctx.beginPath();
    ctx.ellipse(0, R * 0.04, R * 1.38, R * 1.28, 0, 0, Math.PI, false);
    ctx.fill();

    // Swirling sparks along the lensed photon arches
    for (let i = 0; i < haloParticles.length; i++) {
      const h = haloParticles[i];
      h.angle += dt * 0.0005 * h.speed;
      if (h.angle > Math.PI * 0.56) h.angle = -Math.PI * 0.56;
      if (h.angle < -Math.PI * 0.56) h.angle = Math.PI * 0.56;
      const a = h.side < 0 ? -Math.PI * 0.5 + h.angle : Math.PI * 0.5 + h.angle;
      const rx = R * h.radius * 1.03;
      const ry = R * h.radius * (h.side < 0 ? 1.08 : 0.98);
      const px = Math.cos(a) * rx;
      const py = Math.sin(a) * ry;
      const fade = Math.max(0, 1 - Math.abs(h.angle) / (Math.PI * 0.56));
      ctx.beginPath();
      ctx.arc(px, py, h.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(211,243,107,${(h.alpha * fade).toFixed(3)})`;
      ctx.fill();
    }
    ctx.restore();

    // 4. Advance disk particles
    for (let i = 0; i < diskParticles.length; i++) {
      diskParticles[i].angle += dt * 0.00095 * diskParticles[i].speed;
    }

    // 5. Back half of the accretion disk (passes behind the black hole shadow)
    drawDiskLayer(cx, cy, R, tilt, cosT, sinT, squash, false, t);

    // 6. Pitch-black event horizon shadow (singularity void)
    const voidGrad = ctx.createRadialGradient(cx, cy, R * 0.45, cx, cy, R * 1.02);
    voidGrad.addColorStop(0, '#040605');
    voidGrad.addColorStop(0.84, '#050706');
    voidGrad.addColorStop(0.95, '#0b0f0c');
    voidGrad.addColorStop(1, 'rgba(16,18,17,0)');
    ctx.fillStyle = voidGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.02, 0, Math.PI * 2);
    ctx.fill();

    // 7. Crisp luminous photon ring around the event horizon
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.995, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(229,250,158,0.72)';
    ctx.lineWidth = 1.65;
    ctx.shadowColor = 'rgba(211,243,107,0.85)';
    ctx.shadowBlur = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.045, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(154,196,122,0.28)';
    ctx.lineWidth = 1;
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.restore();

    // 8. Front half of the accretion disk (sweeps across in front of the event horizon!)
    drawDiskLayer(cx, cy, R, tilt, cosT, sinT, squash, true, t);

    // 9. Faint relativistic horizontal core flare across the equator
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    const flare = ctx.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 3.15);
    flare.addColorStop(0, 'rgba(229,250,158,0.34)');
    flare.addColorStop(0.35, 'rgba(211,243,107,0.12)');
    flare.addColorStop(1, 'rgba(211,243,107,0)');
    ctx.fillStyle = flare;
    ctx.scale(1, 0.10);
    ctx.beginPath();
    ctx.arc(0, 0, R * 3.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 10. Soft cursor lensing ripple inside the hero viewport
    if (pointer.active) {
      const mx = width * 0.5 + pointer.x * width * 0.5;
      const my = height * 0.5 + pointer.y * height * 0.5;
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, 90);
      g.addColorStop(0, 'rgba(211,243,107,0.08)');
      g.addColorStop(1, 'rgba(211,243,107,0)');
      ctx.fillStyle = g;
      ctx.fillRect(mx - 90, my - 90, 180, 180);
    }

    raf = requestAnimationFrame(draw);
  }

  function start() { if (!raf && visible && !document.hidden && !reduced) raf = requestAnimationFrame(draw); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; visible ? start() : stop(); });
  observer.observe(canvas);
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    pointer.targetX = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    pointer.targetY = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
    pointer.active = true;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.targetX = 0;
    pointer.targetY = 0;
    pointer.active = false;
  });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  window.addEventListener('resize', resize, { passive: true });
  resize(); start();
})();

const achievements = {
  code: { id:'001', category:'COMPETITIVE PROGRAMMING', title:'Code-O-Bingo', kicker:'01 / FIRST PLACE', date:'14 NOV 2023', recognition:'1ST PLACE', team:'INDIVIDUAL', description:'Secured first place in Code-O-Bingo, organised by the Computer Science and Engineering Association at PSG College of Technology.', className:'artefact-code' },
  quiz: { id:'002', category:'QUIZ COMPETITION', title:'Quiz Quest', kicker:'02 / SECOND PLACE', date:'26 MAR 2024', recognition:'2ND PLACE', team:'INDIVIDUAL', description:'Earned second place in Quiz Quest, a CSE Association event at PSG College of Technology.', className:'artefact-quiz' },
  ideathon: { id:'003', category:'TEAM INNOVATION', title:'Ideathon 2024', kicker:'03 / THIRD PRIZE', date:'14 SEP 2024', recognition:'3RD PRIZE', team:'TEAM OF FIVE', description:'Part of a five-person team recognised with third prize at Ideathon 2024, conducted by the Coding Club of PSG College of Technology.', className:'artefact-ideathon' },
  cipher: { id:'004', category:'TECHNICAL EVENT', title:'OE-Cipher', kicker:'04 / FIRST PLACE', date:'16 OCT 2024', recognition:'1ST PLACE', team:'INDIVIDUAL', description:'Secured first place in OE-Cipher, organised by the Computer Science and Engineering Association at PSG College of Technology.', className:'artefact-cipher' },
  hack: { id:'005', category:'HACKATHON', title:"PSG HackSphere '25", kicker:'05 / THIRD PRIZE', date:'14 FEB 2025', recognition:'3RD PRIZE', team:'TEAM OF THREE', description:'Recognised as second runner-up as part of a three-person team at PSG HackSphere ’25, conducted by the Coding Club during the even semester of 2024–25.', className:'artefact-hack' },
  breach: { id:'006', category:'COMMUNITY & ORGANISING', title:'Breach II: HackTheWorld', kicker:'06 / COMMENDATION', date:'25–27 OCT 2023', recognition:'COMMENDATION', team:'ORGANISING TEAM', description:'Received a certificate of commendation for organisational efforts in coordinating the Breach II: HackTheWorld workshop.', className:'artefact-breach' },
  axios: { id:'007', category:'INTER-COLLEGIATE FEST', title:'AXIOS 2024', kicker:'07 / PARTICIPATION', date:'01–02 OCT 2024', recognition:'PARTICIPATION', team:'PARTICIPANT', description:'Participated in Game Over at AXIOS 2024, the inter-collegiate technical fest conducted at PSG College of Technology.', className:'artefact-axios' }
};

(() => {
  const list = document.getElementById('achievement-list');
  const object = document.getElementById('artefact');
  if (!list || !object) return;
  const buttons = [...list.querySelectorAll('.achievement-choice')];
  const fields = { category:'stage-category', id:'stage-id', kicker:'detail-kicker', title:'detail-title', description:'detail-description', date:'detail-date', recognition:'detail-recognition', team:'detail-team' };
  let active = 'code', rx = -18, ry = -28, zoom = 1, dragging = false, startX = 0, startY = 0, baseX = 0, baseY = 0, auto = !window.matchMedia('(prefers-reduced-motion: reduce)').matches, autoFrame = 0;
  const world = document.getElementById('object-world');
  const toast = document.getElementById('toast');
  function announce(message) { if (!toast) return; toast.textContent = message; toast.classList.add('show'); clearTimeout(announce.timer); announce.timer = setTimeout(() => toast.classList.remove('show'), 1500); }
  function render() { object.style.transform = `scale(${zoom}) rotateX(${rx}deg) rotateY(${ry}deg)`; }
  function select(id) {
    const item = achievements[id]; if (!item) return;
    active = id;
    buttons.forEach(b => { const chosen = b.dataset.id === id; b.classList.toggle('active', chosen); b.setAttribute('aria-selected', String(chosen)); });
    Object.entries(fields).forEach(([key, el]) => { const node = document.getElementById(el); if (node) node.textContent = item[key]; });
    object.className = `artefact ${item.className}`;
    world.setAttribute('aria-label', `Three-dimensional abstract artefact representing ${item.title}. Use the rotate controls to inspect it.`);
    rx = -18; ry = -28; zoom = 1; render();
  }
  buttons.forEach((b, i) => { b.addEventListener('click', () => select(b.dataset.id)); b.addEventListener('keydown', e => { let next = null; if (e.key === 'ArrowDown') next = (i + 1) % buttons.length; if (e.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length; if (next !== null) { e.preventDefault(); buttons[next].focus(); buttons[next].click(); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } }); });
  document.getElementById('rotate-left').addEventListener('click', () => { ry -= 24; render(); });
  document.getElementById('rotate-right').addEventListener('click', () => { ry += 24; render(); });
  document.getElementById('reset-object').addEventListener('click', () => { rx = -18; ry = -28; zoom = 1; render(); announce('Object view reset'); });
  const autoButton = document.getElementById('auto-rotate');
  autoButton.setAttribute('aria-pressed', String(auto));
  autoButton.textContent = auto ? 'Pause motion' : 'Resume motion';
  if (auto) runAuto();
  autoButton.addEventListener('click', () => { auto = !auto; autoButton.setAttribute('aria-pressed', String(auto)); autoButton.textContent = auto ? 'Pause motion' : 'Resume motion'; auto ? runAuto() : cancelAnimationFrame(autoFrame); });
  function runAuto() { if (!auto || document.hidden) return; ry += .18; render(); autoFrame = requestAnimationFrame(runAuto); }
  world.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; dragging = true; startX = e.clientX; startY = e.clientY; baseX = ry; baseY = rx; world.setPointerCapture(e.pointerId); world.style.cursor = 'grabbing'; });
  world.addEventListener('pointermove', e => { if (!dragging) return; ry = baseX + (e.clientX - startX) * .55; rx = Math.max(-80, Math.min(80, baseY - (e.clientY - startY) * .45)); render(); });
  function endDrag() { dragging = false; world.style.cursor = 'grab'; }
  world.addEventListener('pointerup', endDrag); world.addEventListener('pointercancel', endDrag);
  world.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(.72, Math.min(1.28, zoom - Math.sign(e.deltaY) * .06)); render(); }, { passive:false });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(autoFrame); else if (auto) runAuto(); });
  select(active);
})();

(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.desktop-nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', () => { const open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); toggle.textContent = open ? '×' : '☰'; });
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded','false'); toggle.setAttribute('aria-label','Open navigation'); toggle.textContent='☰'; }));
})();


// Small, local research explainers. These are teaching illustrations, not research implementations.
(() => {
  const byId = id => document.getElementById(id);
  const goal = byId('mint-goal'), task = byId('mint-task'), mintOut = byId('mint-output');
  byId('mint-run')?.addEventListener('click', () => {
    const taskText = (task?.value || 'Describe the topic').trim().slice(0,100);
    const instructions = {
      inform: 'Write a clear, factual explanation. Define key terms, use a neutral tone, and organize the answer from basics to detail.',
      persuade: 'Build a persuasive case for the intended audience. State a clear position, support it with reasons, anticipate one objection, and end with a call to action.',
      entertain: 'Explain the idea in an engaging, memorable way. Use a vivid analogy, a lively voice, and a concise takeaway without sacrificing accuracy.'
    };
    if (mintOut) mintOut.textContent = `TASK: ${taskText}\nGOAL: ${goal?.selectedOptions?.[0]?.textContent || 'Explain clearly'}\n\nADAPTED PROMPT\n${instructions[goal?.value || 'inform']}`;
  });
  let defenceStep = 0;
  const captions = [
    'The agent inspects the input, applies a transformation only when useful, and can stop early.',
    'Step 1: a light normalization reduces some of the visible perturbation.',
    'Step 2: a second transformation is selected because the signal still looks uncertain.',
    'Step 3: the signal is clearer. The agent can now compare the benefit of another step with its cost.',
    'Step 4: the demo signal is stable enough to stop. Real stopping decisions depend on the learned policy.',
    'STOP: no more transformations are applied. The point is adaptive processing—not filtering every image repeatedly.'
  ];
  const updateDefence = () => {
    const signal=byId('defence-signal'), step=byId('defence-step'), clarity=byId('defence-clarity'), caption=byId('defence-caption'), btn=byId('defence-step-btn');
    if (!signal) return;
    signal.dataset.step=String(defenceStep); if(step)step.textContent=`${defenceStep} / 5`;
    if(clarity)clarity.textContent=['Unassessed','Low','Improving','Clearer','Stable','Stopped'][defenceStep];
    if(caption)caption.textContent=captions[defenceStep]; if(btn)btn.textContent=defenceStep>=5?'Stopped — reset to replay':'Apply next action';
    if(btn)btn.disabled=defenceStep>=5;
  };
  byId('defence-step-btn')?.addEventListener('click',()=>{defenceStep=Math.min(5,defenceStep+1);updateDefence();});
  byId('defence-reset')?.addEventListener('click',()=>{defenceStep=0;updateDefence();}); updateDefence();
  let spearShown=false;
  byId('spear-toggle')?.addEventListener('click',e=>{
    spearShown=!spearShown; const button=e.currentTarget; button.setAttribute('aria-pressed',String(spearShown));
    button.textContent=spearShown?'Hide visibility explanation':'Show what the service can see';
    const caption=byId('spear-caption'); if(caption)caption.textContent=spearShown?'Conceptually, the service works with protected values and can compute a similarity result. It should not need the original readable voice sample. This diagram is not a cryptographic implementation.':'The service receives a protected representation. This concept demo is not performing real encryption or voice recognition.';
  });
  const catMarket=byId('cat-market'), catFocus=byId('cat-focus');
  const catDestination=byId('cat-destination'), catDestinationNote=byId('cat-destination-note');
  const catOutput=byId('cat-output');
  catMarket?.addEventListener('change',()=>{ if(catDestination)catDestination.textContent=catMarket.value; if(catDestinationNote)catDestinationNote.textContent=`Illustrative ${catMarket.value} market context`; if(catOutput)catOutput.textContent='Destination changed. Explore the transferred signal to see the example.'; });
  byId('cat-transfer')?.addEventListener('click',()=>{
    const market=catMarket?.value || 'UK';
    const focus=catFocus?.value || 'balanced';
    const examples={
      balanced:`For ${market}: combine likely next-item relevance with a balanced view of seller competitiveness, sales velocity and inventory health.`,
      price:`For ${market}: prioritise products whose illustrative price position is competitive within their category. A real system would need current local prices and costs.`,
      inventory:`For ${market}: favour products with a healthier balance between demand and stock. A real system would need reliable local inventory and recency signals.`,
      velocity:`For ${market}: prioritise products with stronger recent sales movement, while checking that demand is not only a short-lived spike.`,
      novelty:`For ${market}: surface a less-popular but relevant product alongside familiar choices, helping reduce over-reliance on the same popular items.`
    };
    if(catOutput)catOutput.textContent=`ILLUSTRATIVE TRANSFER · US → ${market}\n\n${examples[focus]}\n\nThe point: transfer can provide a starting signal, but market-specific context still matters. This is a hand-authored example—not a model prediction.`;
  });
  // All four research PDFs are included directly under /papers and linked in index.html.
})();
