// Genera il logo di Colorful C (media/logo.svg) e l'icona della barra attivita' (media/activity.svg).
// La "C" e' un anello arcobaleno con orecchie da gatto: e' il gatto di Colorful C.
const fs = require('fs');
const path = require('path');

const STOPS = ['#FF4D8D', '#FF8A3D', '#FFD23F', '#3DDC97', '#36C5F0', '#8B5CF6'];

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(t) {
  const x = Math.min(0.99999, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = hexToRgb(STOPS[i]);
  const b = hexToRgb(STOPS[i + 1]);
  const c = a.map((v, k) => Math.round(v + (b[k] - v) * f));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}
const rad = (d) => (d * Math.PI) / 180;
const f2 = (n) => Math.round(n * 100) / 100;

function logo() {
  const cx = 128;
  const cy = 142;
  const r = 64;
  const sw = 30;
  const start = -38; // gradi, in alto a destra
  const sweep = 284; // la C e' aperta a destra
  const N = 90;
  const pt = (a, rr = r) => [cx + rr * Math.cos(rad(a)), cy + rr * Math.sin(rad(a))];
  const colorAt = (a) => mix((start - a) / sweep);

  const segs = [];
  for (let i = 0; i < N; i++) {
    const a0 = start - (i * sweep) / N;
    const a1 = start - ((i + 1) * sweep) / N - (i < N - 1 ? 0.6 : 0);
    const [x0, y0] = pt(a0);
    const [x1, y1] = pt(a1);
    segs.push(`<path d="M${f2(x0)} ${f2(y0)} A${r} ${r} 0 0 0 ${f2(x1)} ${f2(y1)}" stroke="${mix(i / (N - 1))}"/>`);
  }
  const [sx, sy] = pt(start);
  const [ex, ey] = pt(start - sweep);

  function ear(a, tilt) {
    const u = [Math.cos(rad(a)), Math.sin(rad(a))];
    const v = [-u[1], u[0]];
    const base = r + 6;
    const b1 = [cx + u[0] * base + v[0] * 21, cy + u[1] * base + v[1] * 21];
    const b2 = [cx + u[0] * base - v[0] * 21, cy + u[1] * base - v[1] * 21];
    const ap = pt(a + tilt, r + 50);
    const col = colorAt(a);
    const cen = [(b1[0] + b2[0] + ap[0]) / 3, (b1[1] + b2[1] + ap[1]) / 3];
    const shrink = (p, k) => [cen[0] + (p[0] - cen[0]) * k, cen[1] + (p[1] - cen[1]) * k];
    const i1 = shrink(b1, 0.45);
    const i2 = shrink(b2, 0.45);
    const ia = shrink(ap, 0.62);
    const poly = (ps) => ps.map((p) => `${f2(p[0])},${f2(p[1])}`).join(' ');
    return `<polygon points="${poly([b1, ap, b2])}" fill="${col}" stroke="${col}" stroke-width="12" stroke-linejoin="round"/>
    <polygon points="${poly([i1, ia, i2])}" fill="#FFC6DA" opacity="0.9" stroke="#FFC6DA" stroke-width="4" stroke-linejoin="round"/>`;
  }

  function star(x, y, s, color) {
    const k = s * 0.28;
    return `<path d="M${x} ${y - s} Q${x + k} ${y - k} ${x + s} ${y} Q${x + k} ${y + k} ${x} ${y + s} Q${x - k} ${y + k} ${x - s} ${y} Q${x - k} ${y - k} ${x} ${y - s}Z" fill="${color}"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2E2058"/>
      <stop offset="1" stop-color="#130D26"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.3" cy="0.22" r="0.7">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.13"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="halo" cx="0.5" cy="0.56" r="0.5">
      <stop offset="0.55" stop-color="#FF4D8D" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="8" y="8" width="240" height="240" rx="58" fill="url(#bg)"/>
  <rect x="8" y="8" width="240" height="240" rx="58" fill="url(#glow)"/>
  <circle cx="${cx}" cy="${cy}" r="104" fill="url(#halo)"/>
  <rect x="8.75" y="8.75" width="238.5" height="238.5" rx="57.25" fill="none" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1.5"/>
  ${star(204, 54, 15, '#FFD23F')}
  ${star(228, 90, 8, '#36C5F0')}
  ${star(46, 214, 7, '#FF8FD8')}
  ${ear(-121, -6)}
  ${ear(-63, 6)}
  <g fill="none" stroke-width="${sw}" stroke-linecap="butt">
    ${segs.join('\n    ')}
  </g>
  <circle cx="${f2(sx)}" cy="${f2(sy)}" r="${sw / 2}" fill="${mix(0)}"/>
  <circle cx="${f2(ex)}" cy="${f2(ey)}" r="${sw / 2}" fill="${mix(1)}"/>
  <g>
    <ellipse cx="111" cy="138" rx="9" ry="11" fill="#F6F1FF"/>
    <ellipse cx="145" cy="138" rx="9" ry="11" fill="#F6F1FF"/>
    <ellipse cx="113.5" cy="139.5" rx="5" ry="7.5" fill="#1B1433"/>
    <ellipse cx="147.5" cy="139.5" rx="5" ry="7.5" fill="#1B1433"/>
    <circle cx="111.5" cy="135.5" r="2.2" fill="#FFFFFF"/>
    <circle cx="145.5" cy="135.5" r="2.2" fill="#FFFFFF"/>
    <path d="M122.5 154 h11 q2 0 0.8 1.8 l-4.4 4.6 q-1.4 1.4 -2.8 0 l-4.4 -4.6 q-1.2 -1.8 0.8 -1.8z" fill="#FF8FB8"/>
    <path d="M118.5 164 q4.75 5.5 9.5 0 q4.75 5.5 9.5 0" fill="none" stroke="#FF8FB8" stroke-width="3" stroke-linecap="round"/>
    <g stroke="#F3EEFF" stroke-opacity="0.55" stroke-width="2.6" stroke-linecap="round">
      <path d="M101 157 L86 153"/>
      <path d="M101 163 L86 166"/>
      <path d="M155 157 L202 147"/>
      <path d="M155 163 L202 169"/>
    </g>
  </g>
</svg>
`;
}

function activity() {
  // icona monocromatica 24x24 per la barra attivita' di VS Code
  const cx = 12;
  const cy = 13.4;
  const r = 6.6;
  const pt = (a, rr = r) => [cx + rr * Math.cos(rad(a)), cy + rr * Math.sin(rad(a))];
  const [x0, y0] = pt(-40);
  const [x1, y1] = pt(40);
  function ear(a, tilt) {
    const u = [Math.cos(rad(a)), Math.sin(rad(a))];
    const v = [-u[1], u[0]];
    const b1 = [cx + u[0] * (r + 0.6) + v[0] * 2.4, cy + u[1] * (r + 0.6) + v[1] * 2.4];
    const b2 = [cx + u[0] * (r + 0.6) - v[0] * 2.4, cy + u[1] * (r + 0.6) - v[1] * 2.4];
    const ap = pt(a + tilt, r + 5.2);
    return `<polygon points="${[b1, ap, b2].map((p) => `${f2(p[0])},${f2(p[1])}`).join(' ')}" stroke-linejoin="round" stroke-width="1.2" stroke="#C5C5C5" fill="#C5C5C5"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  ${ear(-122, -7)}
  ${ear(-62, 7)}
  <path d="M${f2(x0)} ${f2(y0)} A${r} ${r} 0 1 0 ${f2(x1)} ${f2(y1)}" fill="none" stroke="#C5C5C5" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="10.2" cy="13" r="1.05" fill="#C5C5C5"/>
  <circle cx="13.8" cy="13" r="1.05" fill="#C5C5C5"/>
</svg>
`;
}

const media = path.join(__dirname, '..', 'media');
fs.writeFileSync(path.join(media, 'logo.svg'), logo());
fs.writeFileSync(path.join(media, 'activity.svg'), activity());
console.log('logo.svg e activity.svg generati');
