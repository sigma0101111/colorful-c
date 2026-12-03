// Rende le immagini del brand:
//  - media/icon.png (icona del marketplace) dal logo SVG, con resvg
//  - le immagini del README (branding/*.html -> media/readme/*.png) con Edge/Chrome headless
// Uso: node scripts/render-branding.js [icon|readme|all]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const what = process.argv[2] || 'all';

function renderIcon() {
  const { Resvg } = require('@resvg/resvg-js');
  const svg = fs.readFileSync(path.join(root, 'media', 'logo.svg'), 'utf8');
  for (const [file, size] of [['icon.png', 256]]) {
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
    fs.writeFileSync(path.join(root, 'media', file), png);
    console.log(`media/${file} (${size}px)`);
  }
}

function findBrowser() {
  const candidates = [
    process.env.BROWSER_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

// [file html in branding/, png in media/readme/, larghezza, altezza, scala]
const SHOTS = [
  ['banner.html', 'banner.png', 1280, 640, 1],
  ['studio-shot.html', 'studio.png', 1440, 900, 1],
  ['features.html', 'features.png', 1280, 820, 1],
  ['cats-shot.html', 'cats.png', 640, 200, 2],
  ['errors.html', 'errors.png', 1280, 600, 1]
];

function renderReadme(only) {
  const browser = findBrowser();
  if (!browser) { throw new Error('Edge/Chrome non trovato: imposta BROWSER_PATH'); }
  const out = path.join(root, 'media', 'readme');
  fs.mkdirSync(out, { recursive: true });
  // dati condivisi per le pagine di anteprima (file:// non puo' leggere i JSON con fetch)
  const data = fs.readFileSync(path.join(root, 'media', 'presets.json'), 'utf8');
  fs.writeFileSync(path.join(root, 'branding', '_data.js'), `window.COLORFUL_DATA = ${data};\n`);
  const profile = path.join(require('os').tmpdir(), 'colorfulc-shot-profile');
  for (const [html, png, w, h, scale] of SHOTS) {
    if (only && !html.startsWith(only)) { continue; }
    const src = path.join(root, 'branding', html);
    if (!fs.existsSync(src)) { console.log(`(salto ${html}: non esiste)`); continue; }
    const target = path.join(out, png);
    execFileSync(browser, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', `--force-device-scale-factor=${scale}`,
      `--user-data-dir=${profile}`, '--allow-file-access-from-files',
      '--virtual-time-budget=4000', `--window-size=${w},${h}`, `--screenshot=${target}`,
      'file:///' + src.replace(/\\/g, '/')
    ], { stdio: 'ignore', timeout: 60000 });
    console.log(`media/readme/${png} (${w * scale}x${h * scale})`);
  }
}

if (what === 'icon' || what === 'all') { renderIcon(); }
if (what === 'readme' || what === 'all') { renderReadme(process.argv[3]); }
