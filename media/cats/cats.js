// I gatti di Colorful C: disegnati a mano su canvas, nessuna immagine esterna.
// Fatta da Manuel Polito.
(function () {
  'use strict';

  const vscode = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : null;
  const post = (m) => { if (vscode) { vscode.postMessage(m); } };
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const emptyBox = document.getElementById('empty');
  const DEMO = window.COLORFUL_CATS_DEMO || null;

  let W = 300;
  let H = 200;
  let DPR = 1;
  let S = 1.25; // scala dei gatti
  const cats = [];
  const particles = [];
  let yarn = null;
  let hoverCat = null;
  let time = 0;

  // ------------------------------------------------------------------ colori
  const PALETTES = {
    arancione: { body: '#F4A340', dark: '#A8571A', light: '#FFE6C4', stripe: '#D97A26' },
    nero: { body: '#34303B', dark: '#121016', light: '#4D4857', iris: '#D9E35A' },
    grigio: { body: '#A0A8B2', dark: '#5E666F', light: '#E3E7EC', stripe: '#868F99' },
    bianco: { body: '#F8F4EE', dark: '#A39A8D', light: '#FFFFFF', iris: '#78C3EE' },
    tigrato: { body: '#C9A27A', dark: '#6A4D33', light: '#F0E3D2', stripe: '#86613F' },
    calico: { body: '#FAF5EC', dark: '#9C8F80', light: '#FFFFFF', patches: ['#EF9F45', '#3B3336'] },
    siamese: { body: '#F2E4CB', dark: '#8A6C50', light: '#FFF7E8', points: '#5C4233', iris: '#6FB6F0' }
  };
  const YARN_COLORS = ['#FF4D8D', '#FF8A3D', '#FFD23F', '#3DDC97', '#36C5F0', '#8B5CF6'];

  function hexToRgb(h) {
    const n = parseInt(h.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  function shade(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    const t = amt < 0 ? 0 : 255;
    const k = Math.abs(amt);
    return rgbToHex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k);
  }
  function hslHex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
  }
  function paletteOf(cat) {
    if (cat.color === 'arcobaleno') {
      const h = (time * 50 + cat.seed * 360) % 360;
      const body = hslHex(h, 85, 66);
      return { body, dark: hslHex(h, 60, 32), light: hslHex((h + 40) % 360, 90, 88), stripe: hslHex((h + 180) % 360, 85, 62), rainbow: true };
    }
    return PALETTES[cat.color] || PALETTES.arancione;
  }

  // ------------------------------------------------------------------ primitive di disegno
  function ell(x, y, rx, ry, fill, stroke, lw) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.3; ctx.stroke(); }
  }
  function limb(x1, y1, x2, y2, color, outline, w) {
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = outline;
    ctx.lineWidth = w + 2.4;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function tailPath(points, color, outline, w) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [c, lw] of [[outline, w + 2.4], [color, w]]) {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 4) {
        ctx.quadraticCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3]);
      }
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  function tri(a, b, c, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.closePath();
    ctx.lineJoin = 'round';
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.3; ctx.stroke(); }
  }
  function clipEllipse(x, y, rx, ry, draw) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    draw();
    ctx.restore();
  }

  function bodyPattern(p, cx, cy, rx, ry, vertical) {
    clipEllipse(cx, cy, rx, ry, () => {
      if (p.patches) {
        ell(cx - rx * 0.35, cy - ry * 0.35, rx * 0.45, ry * 0.5, p.patches[0]);
        ell(cx + rx * 0.4, cy - ry * 0.55, rx * 0.3, ry * 0.35, p.patches[1]);
      }
      if (p.stripe) {
        ctx.strokeStyle = p.stripe;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        const n = vertical ? 3 : 4;
        for (let i = 0; i < n; i++) {
          ctx.beginPath();
          if (vertical) {
            const y = cy - ry * 0.55 + i * ry * 0.32;
            ctx.moveTo(cx - rx, y);
            ctx.quadraticCurveTo(cx - rx * 0.4, y + 2, cx - rx * 0.1, y + 1);
          } else {
            const x = cx - rx * 0.6 + i * rx * 0.36;
            ctx.moveTo(x, cy - ry);
            ctx.quadraticCurveTo(x + 2.5, cy - ry * 0.4, x + 1, cy - ry * 0.05);
          }
          ctx.stroke();
        }
      }
      if (p.points) {
        // siamese: sfumatura scura verso la coda
        const g = ctx.createLinearGradient(cx + rx, 0, cx - rx, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, p.points + '66');
        ctx.fillStyle = g;
        ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
      }
    });
  }

  function drawHead(p, hx, hy, face) {
    const outline = p.dark;
    const earCol = p.points || p.body;
    const flat = face.earsFlat;
    // orecchie
    const lt = flat ? [hx - 12, hy - 11] : [hx - 7, hy - 17.5];
    const rt = flat ? [hx + 12, hy - 11] : [hx + 7.5, hy - 17.5];
    tri([hx - 9, hy - 4.5], lt, [hx - 1.5, hy - 9.8], earCol, outline, 1.3);
    tri([hx + 1.5, hy - 9.8], rt, [hx + 9.2, hy - 4.5], earCol, outline, 1.3);
    tri([hx - 7.2, hy - 6.5], [lt[0] * 0.55 + (hx - 5.5) * 0.45, lt[1] * 0.55 + (hy - 7.5) * 0.45], [hx - 3.2, hy - 9], '#FFB3C7');
    tri([hx + 3.2, hy - 9], [rt[0] * 0.55 + (hx + 5.8) * 0.45, rt[1] * 0.55 + (hy - 7.5) * 0.45], [hx + 7.4, hy - 6.5], '#FFB3C7');
    // testa
    ell(hx, hy, 10.5, 9.8, p.body, outline, 1.3);
    clipEllipse(hx, hy, 10.5, 9.8, () => {
      if (p.patches) { ell(hx - 5, hy - 6, 6, 5, p.patches[0]); }
      if (p.points) { ell(hx, hy + 3.5, 6.5, 5.5, p.points + 'AA'); }
      if (p.stripe) {
        ctx.strokeStyle = p.stripe;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        for (const dx of [-2.8, 0, 2.8]) {
          ctx.beginPath();
          ctx.moveTo(hx + dx, hy - 10);
          ctx.lineTo(hx + dx * 0.8, hy - 6);
          ctx.stroke();
        }
      }
    });
    // occhi
    for (const ex of [hx - 4, hx + 4]) {
      const ey = hy - 0.8;
      ctx.strokeStyle = '#1E1A22';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      if (face.eyes === 'closed') {
        ctx.beginPath();
        ctx.arc(ex, ey - 0.6, 2, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else if (face.eyes === 'happy') {
        ctx.beginPath();
        ctx.moveTo(ex - 2, ey + 0.9);
        ctx.lineTo(ex, ey - 1.3);
        ctx.lineTo(ex + 2, ey + 0.9);
        ctx.stroke();
      } else if (face.blink) {
        ctx.beginPath();
        ctx.moveTo(ex - 2, ey);
        ctx.lineTo(ex + 2, ey);
        ctx.stroke();
      } else if (p.iris) {
        ell(ex, ey, 2.4, 2.8, p.iris);
        ell(ex + (face.look || 0) * 0.6, ey, 0.9, 2.2, '#111');
        ell(ex - 0.7, ey - 1, 0.65, 0.65, '#fff');
      } else {
        ell(ex + (face.look || 0) * 0.4, ey, 1.9, 2.5, '#1E1A22');
        ell(ex - 0.5 + (face.look || 0) * 0.4, ey - 0.9, 0.7, 0.7, '#fff');
      }
    }
    // guance, naso, bocca, baffi
    ell(hx - 6.8, hy + 3, 1.9, 1.4, 'rgba(255,120,150,0.35)');
    ell(hx + 6.8, hy + 3, 1.9, 1.4, 'rgba(255,120,150,0.35)');
    tri([hx - 1.5, hy + 1.8], [hx + 1.5, hy + 1.8], [hx, hy + 3.3], '#FF8FAE');
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    if (face.mouth === 'open') {
      ell(hx, hy + 5, 1.6, 1.4, '#7A2E45');
    } else {
      ctx.moveTo(hx - 2.2, hy + 4.2);
      ctx.quadraticCurveTo(hx - 1.1, hy + 5.4, hx, hy + 4.1);
      ctx.quadraticCurveTo(hx + 1.1, hy + 5.4, hx + 2.2, hy + 4.2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(40,30,40,0.45)';
    ctx.lineWidth = 0.7;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + s * 5.5, hy + 3);
      ctx.lineTo(hx + s * 13, hy + 1.6);
      ctx.moveTo(hx + s * 5.5, hy + 4.2);
      ctx.lineTo(hx + s * 13, hy + 5.4);
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------------ pose
  function drawWalk(cat, p, moving) {
    const ph = moving ? cat.phase : 0;
    const bob = moving ? Math.abs(Math.sin(ph)) * 1.1 : 0;
    const far = shade(p.body, -0.2);
    const legCol = p.points || p.body;
    const farLeg = p.points ? shade(p.points, -0.15) : far;
    const sw = (o) => Math.sin(ph + o) * (cat.state === 'chase' ? 4 : 3);
    const lift = (o) => (moving ? Math.max(0, Math.cos(ph + o)) * 2.2 : 0);
    const stretch = cat.state === 'jump' && cat.jumpY > 4;
    // coda
    const sway = Math.sin(time * 3 + cat.seed * 9) * 2.5;
    tailPath([-15, -17 - bob, -26, -19 + sway, -24, -33 + sway * 1.4], p.points || p.body, p.dark, 4.6);
    // zampe lontane
    limb(-9, -11 - bob, -9 + (stretch ? -4 : sw(Math.PI)), -1.5 - lift(Math.PI), farLeg, p.dark, 4.4);
    limb(10, -11 - bob, 10 + (stretch ? 4 : sw(0)), -1.5 - lift(0), farLeg, p.dark, 4.4);
    // corpo
    ell(0, -16 - bob, 17, 9.5, p.body, p.dark, 1.3);
    clipEllipse(0, -16 - bob, 17, 9.5, () => ell(2, -10.5 - bob, 11, 4.2, p.light));
    bodyPattern(p, 0, -16 - bob, 17, 9.5, false);
    // zampe vicine
    limb(-5, -11 - bob, -5 + (stretch ? -4 : sw(0)), -1.5 - lift(0), legCol, p.dark, 4.6);
    limb(14, -11 - bob, 14 + (stretch ? 4 : sw(Math.PI)), -1.5 - lift(Math.PI), legCol, p.dark, 4.6);
    drawHead(p, 18, -27 - bob, faceOf(cat));
  }

  function drawSit(cat, p) {
    const sway = Math.sin(time * 2 + cat.seed * 7) * 2;
    const purr = cat.purr > 0 ? Math.sin(time * 70) * 0.35 : 0;
    ctx.translate(purr, 0);
    tailPath([-8, -5, -21, -4 + sway * 0.3, -17, -1, -12, 1.8, -1, -0.6 + sway * 0.2], p.points || p.body, p.dark, 4.4);
    ell(-4, -8.5, 10.5, 8, p.body, p.dark, 1.3);
    bodyPattern(p, -4, -8.5, 10.5, 8, true);
    ell(3, -15.5, 8.8, 12, p.body, p.dark, 1.3);
    clipEllipse(3, -15.5, 8.8, 12, () => ell(5.5, -12.5, 4.6, 8, p.light));
    limb(2, -11, 2, -1.6, p.points || p.body, p.dark, 4.4);
    limb(7.6, -11, 7.6, -1.6, p.points || p.body, p.dark, 4.4);
    drawHead(p, 5, -31, faceOf(cat));
  }

  function drawSleep(cat, p) {
    const breathe = Math.sin(time * 2.2 + cat.seed * 5) * 0.6;
    ell(0, -8.5 - breathe * 0.5, 18, 8.5 + breathe, p.body, p.dark, 1.3);
    bodyPattern(p, 0, -8.5, 18, 8.5, false);
    tailPath([-16, -4, -13, 2.5, 3, 0.5], p.points || p.body, p.dark, 4.4);
    ctx.save();
    ctx.translate(13, -10.5);
    ctx.rotate(0.12);
    drawHead(p, 0, 0, { eyes: 'closed' });
    ctx.restore();
  }

  function faceOf(cat) {
    if (cat.state === 'sleep') { return { eyes: 'closed' }; }
    if (cat.state === 'jump' || cat.purr > 0) { return { eyes: 'happy', mouth: cat.state === 'jump' ? 'open' : null }; }
    if (cat.state === 'worried') { return { eyes: 'open', earsFlat: true, look: 0 }; }
    return { eyes: 'open', blink: cat.blink > 0, look: cat.state === 'chase' ? 1 : 0 };
  }

  function drawCat(cat) {
    const p = paletteOf(cat);
    const gx = cat.x;
    const gy = groundY();
    // ombra
    const shadowK = Math.max(0.4, 1 - cat.jumpY / 60);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(S, S);
    ell(cat.state === 'sit' || cat.state === 'worried' ? 1 : 0, 0.5, 17 * shadowK, 2.8 * shadowK, 'rgba(0,0,0,0.18)');
    ctx.restore();

    ctx.save();
    ctx.translate(gx, gy - cat.jumpY);
    ctx.scale(cat.dir * S, S);
    if (cat.alpha < 1) { ctx.globalAlpha = cat.alpha; }
    if (cat.state === 'sleep') {
      drawSleep(cat, p);
    } else if (cat.state === 'sit' || cat.state === 'worried') {
      drawSit(cat, p);
    } else {
      drawWalk(cat, p, cat.state === 'walk' || cat.state === 'chase' || cat.state === 'leaving');
    }
    ctx.restore();

    if (cat.demoHearts) {
      [[-9, 50, 0.9], [4, 58, 1.2], [12, 47, 0.8], [-2, 68, 0.7]].forEach(([dx, dy, s], k) => {
        heart(gx + dx * S, gy - dy * S, s * S, ['#FF4D8D', '#FF6FA5', '#FF8FB8'][k % 3]);
      });
    }
    if (cat === hoverCat || cat.showName > 0) {
      label(cat.name, gx, gy - 52 * S - cat.jumpY, cat.color === 'arcobaleno' ? p.body : null);
    }
    if (cat.bubble && cat.bubble.until > time) {
      bubble(cat.bubble.text, gx + cat.dir * 6 * S, gy - (cat.state === 'sleep' ? 30 : 48) * S - cat.jumpY - (cat === hoverCat ? 16 : 0));
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function label(text, x, y, accent) {
    ctx.font = '600 10.5px ' + uiFont();
    const w = ctx.measureText(text).width + 12;
    const lx = Math.max(2, Math.min(W - w - 2, x - w / 2));
    roundRect(lx, y - 9, w, 16, 8);
    ctx.fillStyle = accent || 'rgba(20, 15, 35, 0.78)';
    ctx.fill();
    ctx.fillStyle = accent ? '#1B1433' : '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, lx + 6, y - 1);
  }

  function bubble(text, x, y) {
    ctx.font = '600 11.5px ' + uiFont();
    const w = ctx.measureText(text).width + 16;
    const h = 22;
    const bx = Math.max(2, Math.min(W - w - 2, x - w / 2));
    const by = Math.max(2, y - h);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    roundRect(bx, by, w, h, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
    const px = Math.max(bx + 10, Math.min(bx + w - 10, x));
    tri([px - 5, by + h - 0.5], [px + 5, by + h - 0.5], [px, by + h + 6], '#FFFFFF');
    ctx.fillStyle = '#1B1433';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, bx + 8, by + h / 2 + 0.5);
  }

  let fontCache = null;
  function uiFont() {
    if (!fontCache) {
      fontCache = getComputedStyle(document.body).fontFamily || 'Segoe UI, sans-serif';
    }
    return fontCache;
  }

  // ------------------------------------------------------------------ particelle
  function heart(x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-6, -2, -3, -7, 0, -3.5);
    ctx.bezierCurveTo(3, -7, 6, -2, 0, 3);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  function star(x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.quadraticCurveTo(1.2, -1.2, 5, 0);
    ctx.quadraticCurveTo(1.2, 1.2, 0, 5);
    ctx.quadraticCurveTo(-1.2, 1.2, -5, 0);
    ctx.quadraticCurveTo(-1.2, -1.2, 0, -5);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  function spawnParticles(kind, x, y, n) {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind,
        x: x + (Math.random() - 0.5) * 18,
        y,
        vx: (Math.random() - 0.5) * 30,
        vy: -25 - Math.random() * 35,
        life: 1.4 + Math.random() * 0.6,
        max: 2,
        color: kind === 'heart' ? ['#FF4D8D', '#FF6FA5', '#FF8FB8'][i % 3] : YARN_COLORS[Math.floor(Math.random() * YARN_COLORS.length)],
        s: 0.8 + Math.random() * 0.6
      });
    }
  }
  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life -= dt;
      if (q.life <= 0) { particles.splice(i, 1); continue; }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.98;
      ctx.globalAlpha = Math.min(1, q.life);
      if (q.kind === 'heart') { heart(q.x, q.y, q.s * S, q.color); }
      else if (q.kind === 'star') { star(q.x, q.y, q.s * S * 0.9, q.color); }
      else if (q.kind === 'z') {
        ctx.font = `700 ${Math.round(9 + (2 - q.life) * 5)}px ${uiFont()}`;
        ctx.fillStyle = getComputedStyle(document.body).color || '#aaa';
        ctx.fillText('z', q.x, q.y);
      }
      ctx.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------ gomitolo
  function throwYarn() {
    const fromLeft = Math.random() < 0.5;
    yarn = {
      x: fromLeft ? 8 : W - 8,
      y: groundY() - Math.min(70, H * 0.5),
      vx: (fromLeft ? 1 : -1) * (150 + Math.random() * 90),
      vy: -120,
      r: 7 * S * 0.9,
      rot: 0,
      life: 14,
      color: YARN_COLORS[Math.floor(Math.random() * YARN_COLORS.length)]
    };
    for (const c of cats) {
      if (c.state === 'leaving') { continue; }
      if (c.state === 'sleep' && Math.random() < 0.4) { say(c, 'Zzz... dopo', 2); continue; }
      setState(c, 'chase');
      if (Math.random() < 0.5) { say(c, '!', 1); }
    }
  }
  function updateYarn(dt) {
    if (!yarn) { return; }
    const g = groundY();
    yarn.vy += 650 * dt;
    yarn.x += yarn.vx * dt;
    yarn.y += yarn.vy * dt;
    if (yarn.y > g - yarn.r) {
      yarn.y = g - yarn.r;
      yarn.vy = Math.abs(yarn.vy) > 40 ? -yarn.vy * 0.5 : 0;
      yarn.vx *= Math.pow(0.35, dt);
    }
    if (yarn.x < yarn.r) { yarn.x = yarn.r; yarn.vx = Math.abs(yarn.vx) * 0.6; }
    if (yarn.x > W - yarn.r) { yarn.x = W - yarn.r; yarn.vx = -Math.abs(yarn.vx) * 0.6; }
    yarn.rot += (yarn.vx * dt) / yarn.r;
    yarn.life -= dt;
    if (yarn.life <= 0) {
      yarn = null;
      for (const c of cats) { if (c.state === 'chase') { setState(c, 'sit'); } }
    }
  }
  function drawYarn() {
    if (!yarn) { return; }
    const { x, y, r } = yarn;
    ctx.globalAlpha = Math.min(1, yarn.life);
    // filo
    ctx.strokeStyle = yarn.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.6);
    ctx.quadraticCurveTo(x - Math.sign(yarn.vx || 1) * 14, y + r + 2, x - Math.sign(yarn.vx || 1) * 24, groundY() - 0.5);
    ctx.stroke();
    ell(x, y, r, r, yarn.color, shade(yarn.color, -0.35), 1.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(yarn.rot);
    ctx.strokeStyle = shade(yarn.color, -0.3);
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.95, r * (0.25 + Math.abs(i) * 0.15), i * 0.5, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ comportamento
  function groundY() { return H - 10; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeCat(data, enter) {
    const fromLeft = Math.random() < 0.5;
    const cat = {
      id: data.id,
      name: data.name,
      color: data.color,
      seed: Math.random(),
      x: enter ? (fromLeft ? -30 : W + 30) : rand(30, Math.max(40, W - 30)),
      dir: enter ? (fromLeft ? 1 : -1) : (Math.random() < 0.5 ? 1 : -1),
      state: 'walk',
      t: rand(2, 5),
      speed: rand(26, 40),
      phase: 0,
      jumpY: 0,
      jumpV: 0,
      hops: 0,
      blink: 0,
      nextBlink: rand(2, 5),
      purr: 0,
      bubble: null,
      showName: enter ? 3 : 0,
      targetX: rand(40, Math.max(50, W - 40)),
      alpha: 1,
      zTimer: 0
    };
    if (!enter && Math.random() < 0.5) { setState(cat, Math.random() < 0.6 ? 'sit' : 'sleep'); }
    if (enter) { say(cat, `Miao! Sono ${data.name}`, 3); }
    return cat;
  }

  function say(cat, text, seconds) {
    cat.bubble = { text, until: time + seconds };
  }

  function setState(cat, state) {
    cat.state = state;
    switch (state) {
      case 'walk': cat.t = rand(3, 7); cat.targetX = rand(30, Math.max(40, W - 30)); break;
      case 'idle': cat.t = rand(0.8, 2.2); break;
      case 'sit': cat.t = rand(3, 7); break;
      case 'sleep': cat.t = rand(9, 16); break;
      case 'jump': cat.t = 2.2; cat.hops = 2; cat.jumpV = 150; break;
      case 'worried': cat.t = 2.8; break;
      case 'chase': cat.t = 20; break;
      case 'leaving': cat.t = 30; cat.dir = cat.x < W / 2 ? -1 : 1; break;
    }
  }

  function updateCat(cat, dt) {
    if (cat.frozen) { return; }
    cat.t -= dt;
    cat.showName = Math.max(0, cat.showName - dt);
    cat.purr = Math.max(0, cat.purr - dt);
    cat.nextBlink -= dt;
    if (cat.nextBlink <= 0) { cat.blink = 0.14; cat.nextBlink = rand(2.5, 6); }
    cat.blink = Math.max(0, cat.blink - dt);

    // salto: fisica semplice
    if (cat.jumpY > 0 || cat.jumpV > 0) {
      cat.jumpV -= 520 * dt;
      cat.jumpY = Math.max(0, cat.jumpY + cat.jumpV * dt);
      if (cat.jumpY === 0 && cat.jumpV < 0) {
        cat.jumpV = 0;
        if (cat.state === 'jump' && cat.hops > 1) { cat.hops--; cat.jumpV = 130; }
      }
    }

    switch (cat.state) {
      case 'walk': {
        const dx = cat.targetX - cat.x;
        cat.dir = dx >= 0 ? 1 : -1;
        cat.x += cat.dir * cat.speed * dt;
        cat.phase += dt * cat.speed * 0.28;
        if (Math.abs(dx) < 3 || cat.t <= 0) {
          const r = Math.random();
          setState(cat, r < 0.45 ? 'sit' : r < 0.7 ? 'idle' : 'walk');
        }
        break;
      }
      case 'idle':
        if (cat.t <= 0) { setState(cat, Math.random() < 0.6 ? 'walk' : 'sit'); }
        break;
      case 'sit':
        if (cat.t <= 0) { setState(cat, Math.random() < 0.28 ? 'sleep' : 'walk'); }
        break;
      case 'sleep':
        cat.zTimer -= dt;
        if (cat.zTimer <= 0) {
          cat.zTimer = 1.1;
          particles.push({ kind: 'z', x: cat.x + cat.dir * 16 * S, y: groundY() - 26 * S, vx: cat.dir * 6, vy: -14, life: 2, max: 2, s: 1 });
        }
        if (cat.t <= 0) { setState(cat, 'sit'); say(cat, 'Mmh... che dormita', 2); }
        break;
      case 'jump':
        if (cat.t <= 0 && cat.jumpY === 0) { setState(cat, 'sit'); }
        break;
      case 'worried':
        if (cat.t <= 0) { setState(cat, 'sit'); }
        break;
      case 'chase': {
        if (!yarn) { setState(cat, 'sit'); break; }
        const dx = yarn.x - cat.x;
        cat.dir = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > 14 * S) {
          cat.x += cat.dir * 95 * dt;
          cat.phase += dt * 30;
        } else if (yarn.y > groundY() - yarn.r - 10) {
          yarn.vx = cat.dir * rand(150, 270);
          yarn.vy = -rand(110, 230);
          if (Math.random() < 0.3) { say(cat, ['Preso!', 'Mio!', 'Miao!'][Math.floor(Math.random() * 3)], 1.2); }
        }
        break;
      }
      case 'leaving':
        cat.x += cat.dir * 70 * dt;
        cat.phase += dt * 22;
        if (cat.x < -40 || cat.x > W + 40) {
          cats.splice(cats.indexOf(cat), 1);
          post({ type: 'removed', id: cat.id });
          updateEmpty();
        }
        break;
    }
    if (cat.state !== 'leaving') {
      cat.x = Math.max(-35, Math.min(W + 35, cat.x));
      if (cat.state === 'walk' || cat.state === 'chase') {
        if (cat.x < 18 && cat.dir < 0) { cat.targetX = rand(40, W - 30); }
        if (cat.x > W - 18 && cat.dir > 0) { cat.targetX = rand(30, W - 40); }
      }
    }
  }

  function hit(x, y) {
    const g = groundY();
    for (let i = cats.length - 1; i >= 0; i--) {
      const c = cats[i];
      const top = g - (c.state === 'sleep' ? 26 : 48) * S - c.jumpY;
      if (x > c.x - 26 * S && x < c.x + 26 * S && y > top && y < g + 4) { return c; }
    }
    return null;
  }

  function pet(cat) {
    if (cat.state === 'leaving') { return; }
    if (cat.state === 'sleep') {
      setState(cat, 'sit');
      say(cat, 'Mrr? Ero a nanna...', 2);
      return;
    }
    setState(cat, 'sit');
    cat.t = 3;
    cat.purr = 2.2;
    cat.showName = 2.5;
    const lines = ['Miao!', 'Prrr...', 'Ancora!', 'Ti voglio bene', `Sono ${cat.name}!`, 'Compiliamo?', 'Grattini!'];
    say(cat, lines[Math.floor(Math.random() * lines.length)], 2);
    spawnParticles('heart', cat.x, groundY() - 44 * S, 5);
  }

  function leave(cat) {
    say(cat, 'Ciao ciao!', 2);
    setState(cat, 'leaving');
  }

  function react(mood, text) {
    cats.forEach((c, i) => {
      if (c.state === 'leaving') { return; }
      setTimeout(() => {
        if (mood === 'happy') {
          setState(c, 'jump');
          spawnParticles('star', c.x, groundY() - 40 * S, 6);
          if (i === 0) { say(c, text || 'Compilato!', 2.5); }
          else if (Math.random() < 0.5) { say(c, ['Evviva!', 'Bravo!', 'Miao!'][i % 3], 2); }
        } else if (mood === 'warning') {
          setState(c, 'sit');
          if (i === 0) { say(c, text || 'Mmh, qualche avviso', 2.5); }
        } else {
          setState(c, 'worried');
          if (i === 0) { say(c, text || 'Miao? Errore!', 2.8); } else { say(c, '?', 2); }
        }
      }, i * 120);
    });
  }

  function updateEmpty() {
    emptyBox.hidden = cats.length > 0;
  }

  // ------------------------------------------------------------------ loop
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    ctx.clearRect(0, 0, W, H);
    updateYarn(dt);
    for (const c of [...cats]) { updateCat(c, dt); }
    // i gatti piu' in basso nello schermo davanti: qui conta l'ordine di x, per variare
    const order = [...cats].sort((a, b) => (a.state === 'sleep') - (b.state === 'sleep'));
    for (const c of order) { drawCat(c); }
    drawYarn();
    drawParticles(dt);
    requestAnimationFrame(frame);
  }

  function resize() {
    DPR = window.devicePixelRatio || 1;
    W = Math.max(60, document.body.clientWidth);
    H = Math.max(60, document.body.clientHeight);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    S = window.COLORFUL_CATS_SCALE || (H < 110 ? 1 : H < 180 ? 1.2 : 1.35);
    for (const c of cats) { c.x = Math.min(c.x, W + 30); }
  }

  // ------------------------------------------------------------------ eventi
  new ResizeObserver(resize).observe(document.body);
  resize();

  canvas.addEventListener('mousemove', (e) => {
    hoverCat = hit(e.offsetX, e.offsetY);
    canvas.style.cursor = hoverCat ? 'pointer' : 'default';
  });
  canvas.addEventListener('mouseleave', () => { hoverCat = null; document.body.classList.remove('hover'); });
  canvas.addEventListener('mouseenter', () => { if (cats.length) { document.body.classList.add('hover'); } });
  canvas.addEventListener('click', (e) => {
    const c = hit(e.offsetX, e.offsetY);
    if (c) { pet(c); }
  });
  canvas.addEventListener('dblclick', (e) => {
    const c = hit(e.offsetX, e.offsetY);
    if (c) { leave(c); }
  });
  document.getElementById('spawnBtn').addEventListener('click', () => post({ type: 'requestSpawn' }));

  window.addEventListener('message', (e) => {
    const m = e.data || {};
    switch (m.type) {
      case 'init':
        cats.length = 0;
        for (const d of m.cats || []) { cats.push(makeCat(d, false)); }
        if (DEMO) { applyDemo(); }
        updateEmpty();
        break;
      case 'spawn':
        if (!cats.some((c) => c.id === m.cat.id)) { cats.push(makeCat(m.cat, true)); }
        updateEmpty();
        break;
      case 'yarn':
        throwYarn();
        break;
      case 'clear':
        for (const c of cats) { leave(c); }
        break;
      case 'react':
        react(m.mood, m.text);
        break;
    }
  });

  // per gli screenshot del README: posizioni e pose fisse
  function applyDemo() {
    DEMO.forEach((d, i) => {
      const c = cats[i];
      if (!c) { return; }
      Object.assign(c, { x: d.x * W, dir: d.dir || 1, t: 999 });
      setState(c, d.state || 'sit');
      c.t = 999;
      if (d.say) { say(c, d.say, 999); }
      if (d.purr) { c.purr = 999; }
      if (d.name) { c.showName = 999; }
      if (d.jumpY) { c.jumpY = d.jumpY; c.jumpV = 0; c.state = 'jump'; c.hops = 0; }
      c.frozen = true;
      if (d.hearts) { c.demoHearts = true; }
    });
    if (DEMO.yarn) { throwYarn(); }
  }

  updateEmpty();
  requestAnimationFrame(frame);
  post({ type: 'ready' });
})();
