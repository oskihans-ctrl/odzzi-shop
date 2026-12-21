// Generates 47 pure-vector European national flag ski/snowboard wrap SVGs (120 x 1700, fit: true)
// into content/designs/flaga-<iso2>.svg and updates their entries in content/designs/designs.json.
// Re-runnable: node scripts/gen-flag-designs.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const DESIGNS_DIR = path.join(root, 'content/designs');
const DESIGNS_JSON = path.join(DESIGNS_DIR, 'designs.json');
const EMBLEMS = JSON.parse(fs.readFileSync(path.join(__dirname, 'flag-emblems.json'), 'utf8'));

const W = 120;
const H = 1700;

const fmt = (n) => {
  const s = (Math.round(n * 10) / 10).toFixed(1);
  return s.endsWith('.0') ? s.slice(0, -2) : s;
};
const fmt2 = (n) => {
  const s = (Math.round(n * 100) / 100).toFixed(2);
  return s.replace(/\.?0+$/, '');
};

// Translate / scale an emblem SVG fragment around (cx, cy) without distorting aspect ratio
function placeEmblem(svg, { dx = 0, dy = 0, scale = 1, cx = 60, cy = 450 } = {}) {
  const ops = [];
  if (dx || dy) ops.push(`translate(${fmt(dx)} ${fmt(dy)})`);
  if (scale !== 1) ops.push(`translate(${fmt(cx)} ${fmt(cy)}) scale(${fmt2(scale)}) translate(${fmt(-cx)} ${fmt(-cy)})`);
  return ops.length ? `<g transform="${ops.join(' ')}">${svg}</g>` : svg;
}

// 5-pointed upright star centered at (cx, cy) with outer radius R and inner radius r
function starPath(cx, cy, R, r = R * 0.382) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${fmt(cx + Math.cos(a) * rad)} ${fmt(cy + Math.sin(a) * rad)}`);
  }
  return `M${pts[0]}L${pts.slice(1).join('L')}Z`;
}

// Helper for 2-band or 3-band lengthwise stripes
function bands(specs) {
  return specs.map(([x, w, fill]) => `<rect x="${fmt(x)}" y="0" width="${fmt(w)}" height="${H}" fill="${fill}"/>`).join('');
}

// Helper for Nordic cross (background c1, cross c2, optional inner fimbriated cross c3)
function nordic(outerW, innerW = 0, crossY = 450) {
  let s = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  s += `<rect x="${fmt((W - outerW) / 2)}" y="0" width="${fmt(outerW)}" height="${H}" fill="var(--c2)"/>`;
  s += `<rect x="0" y="${fmt(crossY - outerW / 2)}" width="${W}" height="${fmt(outerW)}" fill="var(--c2)"/>`;
  if (innerW > 0) {
    s += `<rect x="${fmt((W - innerW) / 2)}" y="0" width="${fmt(innerW)}" height="${H}" fill="var(--c3)"/>`;
    s += `<rect x="0" y="${fmt(crossY - innerW / 2)}" width="${W}" height="${fmt(innerW)}" fill="var(--c3)"/>`;
  }
  return s;
}

// Special custom vector flag builders (no external emblem needed)
function buildGb() {
  // Royal blue field + full-length St George vertical spine + 1:1 focal Union Jack cross & saltires at y=370..530
  // Using 4:3 turned 90deg -> 120 x 160 box at y=370..530 (exact 1:1 proportions)
  const y0 = 370, boxH = 160;
  const sx = 120 / 480, sy = boxH / 640; // both 0.25 -> exact 1:1 aspect ratio
  // Union Jack saltire diagonals in 120 x 160 box (rotated 90deg from 640x480: x_new = 120 - y_old*0.25, y_new = y0 + x_old*0.25)
  // Clean explicit polygons inside [0..120] x [370..530]:
  let s = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  // White diagonal saltire (width ~20 perpendicular)
  s += `<polygon points="0,${y0} 15,${y0} 120,${y0 + 140} 120,${y0 + boxH} 105,${y0 + boxH} 0,${y0 + 20}" fill="var(--c2)"/>`;
  s += `<polygon points="105,${y0} 120,${y0} 120,${y0 + 20} 15,${y0 + boxH} 0,${y0 + boxH} 0,${y0 + 140}" fill="var(--c2)"/>`;
  // Counterchanged red St Patrick diagonal stripes
  s += `<polygon points="0,${y0} 60,${y0 + 80} 60,${y0 + 66.7} 10,${y0}" fill="var(--c3)"/>`;
  s += `<polygon points="120,${y0 + boxH} 60,${y0 + 80} 60,${y0 + 93.3} 110,${y0 + boxH}" fill="var(--c3)"/>`;
  s += `<polygon points="120,${y0} 60,${y0 + 80} 50,${y0 + 80} 110,${y0}" fill="var(--c3)"/>`;
  s += `<polygon points="0,${y0 + boxH} 60,${y0 + 80} 70,${y0 + 80} 10,${y0 + boxH}" fill="var(--c3)"/>`;
  // Horizontal St George cross (white fimbriation + red bar)
  s += `<rect x="0" y="${y0 + 60}" width="${W}" height="40" fill="var(--c2)"/>`;
  // Full-length vertical St George spine (white fimbriation + red bar)
  s += `<rect x="40" y="0" width="40" height="${H}" fill="var(--c2)"/>`;
  s += `<rect x="48" y="0" width="24" height="${H}" fill="var(--c3)"/>`;
  s += `<rect x="0" y="${y0 + 68}" width="${W}" height="24" fill="var(--c3)"/>`;
  return s;
}

function buildGr() {
  // 9 equal stripes across full 120 width (official Greek 5:9 canton ratio)
  const sw = W / 9;
  const cw = sw * 5; // 66.67 (stripes 0..4)
  let s = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  for (let i = 1; i < 9; i += 2) {
    s += `<rect x="${fmt2(i * sw)}" y="0" width="${fmt2(sw)}" height="${H}" fill="var(--c2)"/>`;
  }
  // Blue canton covering first 5 stripes at tip (y=0..250) with centered full-width white cross (arm = 1 stripe)
  // Exact 5x5 square cross (66.67 x 66.67) spanning full canton width, centered at x = cw/2 (33.33),
  // with 2 stripes (26.67) blue margin below the horizontal bar
  const crossBot = 250;
  const barY = crossBot - 3 * sw; // 210..223.33
  const vX = 2 * sw;              // 26.67..40 (exact center of 5 stripes!)
  s += `<rect x="0" y="0" width="${fmt2(cw)}" height="${fmt2(crossBot)}" fill="var(--c1)"/>`;
  s += `<rect x="${fmt2(vX)}" y="${fmt2(barY - 2 * sw)}" width="${fmt2(sw)}" height="${fmt2(cw)}" fill="var(--c2)"/>`;
  s += `<rect x="0" y="${fmt2(barY)}" width="${fmt2(cw)}" height="${fmt2(sw)}" fill="var(--c2)"/>`;
  return s;
}

function buildCh() {
  // Official Swiss cross: width 20/32 * 120 = 75, arm thickness 6/32 * 120 = 22.5, centered at (60, 450)
  let s = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  s += `<rect x="48.75" y="412.5" width="22.5" height="75" fill="var(--c2)"/>`;
  s += `<rect x="22.5" y="438.75" width="75" height="22.5" fill="var(--c2)"/>`;
  return s;
}

function buildCz() {
  let s = bands([[0, 60, 'var(--c1)'], [60, 60, 'var(--c2)']]);
  s += `<polygon points="0,0 120,0 60,480" fill="var(--c3)"/>`;
  return s;
}

function buildMk() {
  // Macedonian sun centered at (60, 450) with 8 rays reaching ski edges & tip/tail
  const cy = 450;
  let s = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  let rays = '';
  // Top & bottom vertical rays
  rays += `M51 0L69 0L60 ${cy}Z`;
  rays += `M46 ${H}L74 ${H}L60 ${cy}Z`;
  // Left & right horizontal rays
  rays += `M0 ${cy - 14}L0 ${cy + 14}L60 ${cy}Z`;
  rays += `M${W} ${cy - 14}L${W} ${cy + 14}L60 ${cy}Z`;
  // 4 diagonal rays
  rays += `M0 ${cy - 165}L0 ${cy - 125}L60 ${cy}Z`;
  rays += `M${W} ${cy - 165}L${W} ${cy - 125}L60 ${cy}Z`;
  rays += `M0 ${cy + 125}L0 ${cy + 165}L60 ${cy}Z`;
  rays += `M${W} ${cy + 125}L${W} ${cy + 165}L60 ${cy}Z`;
  s += `<path d="${rays}" fill="var(--c2)"/>`;
  s += `<circle cx="60" cy="${cy}" r="24" fill="var(--c1)"/>`;
  s += `<circle cx="60" cy="${cy}" r="19" fill="var(--c2)"/>`;
  return s;
}

function buildBa() {
  // Bosnia & Herzegovina: blue field, yellow triangle in forebody, 7 upright white stars strictly parallel to hypotenuse
  const x1 = 26, y1 = 270, x2 = 120, y2 = 590;
  let s = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  s += `<polygon points="${x1},${y1} ${x2},${y1} ${x2},${y2}" fill="var(--c2)"/>`;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  // Outward unit normal pointing left-down away from the triangle
  const nx = -dy / len, ny = dx / len;
  const offset = 12;
  let stars = '';
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = 0.03 + (i / (n - 1)) * 0.94;
    const x = x1 + t * dx + nx * offset;
    const y = y1 + t * dy + ny * offset;
    stars += starPath(x, y, 8);
  }
  s += `<path d="${stars}" fill="var(--c3)"/>`;
  return s;
}

function buildMe() {
  let s = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  // Gold border trim at edges and tip/tail
  s += `<rect x="0" y="0" width="4" height="${H}" fill="var(--c2)"/>`;
  s += `<rect x="${W - 4}" y="0" width="4" height="${H}" fill="var(--c2)"/>`;
  s += `<rect x="0" y="0" width="${W}" height="6" fill="var(--c2)"/>`;
  s += `<rect x="0" y="${H - 6}" width="${W}" height="6" fill="var(--c2)"/>`;
  s += EMBLEMS.me;
  return s;
}

function buildBy() {
  let s = bands([[0, 80, 'var(--c1)'], [80, 40, 'var(--c2)']]);
  s += `<rect x="0" y="208.5" width="${W}" height="29" fill="var(--c1)"/>`;
  s += EMBLEMS.by;
  return s;
}

// 47 European countries (ordered with Alpine/major ski countries first)
const FLAGS = [
  {
    iso: 'pl',
    name: { pl: 'Polska', en: 'Poland', de: 'Polen', fr: 'Pologne', it: 'Polonia' },
    palette: { c1: '#ffffff', c2: '#dc143c', c3: '#dc143c' },
    body: () => bands([[0, 60, 'var(--c1)'], [60, 60, 'var(--c2)']]),
  },
  {
    iso: 'de',
    name: { pl: 'Niemcy', en: 'Germany', de: 'Deutschland', fr: 'Allemagne', it: 'Germania' },
    palette: { c1: '#dd0000', c2: '#ffcc00', c3: '#000000' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'at',
    name: { pl: 'Austria', en: 'Austria', de: 'Österreich', fr: 'Autriche', it: 'Austria' },
    palette: { c1: '#ffffff', c2: '#c8102e', c3: '#c8102e' },
    body: () => bands([[0, 40, 'var(--c2)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'ch',
    name: { pl: 'Szwajcaria', en: 'Switzerland', de: 'Schweiz', fr: 'Suisse', it: 'Svizzera' },
    palette: { c1: '#da291c', c2: '#ffffff', c3: '#ffffff' },
    body: buildCh,
  },
  {
    iso: 'it',
    name: { pl: 'Włochy', en: 'Italy', de: 'Italien', fr: 'Italie', it: 'Italia' },
    palette: { c1: '#ffffff', c2: '#ce2b37', c3: '#009246' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'fr',
    name: { pl: 'Francja', en: 'France', de: 'Frankreich', fr: 'France', it: 'Francia' },
    palette: { c1: '#ffffff', c2: '#ce1126', c3: '#002654' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'es',
    name: { pl: 'Hiszpania', en: 'Spain', de: 'Spanien', fr: 'Espagne', it: 'Spagna' },
    palette: { c1: '#f1bf00', c2: '#aa151b', c3: '#005bbf' },
    body: () => bands([[0, 30, 'var(--c2)'], [30, 60, 'var(--c1)'], [90, 30, 'var(--c2)']]) + EMBLEMS.es,
  },
  {
    iso: 'pt',
    name: { pl: 'Portugalia', en: 'Portugal', de: 'Portugal', fr: 'Portugal', it: 'Portogallo' },
    palette: { c1: '#da291c', c2: '#006600', c3: '#ffff00' },
    body: () => bands([[0, 48, 'var(--c2)'], [48, 72, 'var(--c1)']]) + placeEmblem(EMBLEMS.pt, { dx: -4 }),
  },
  {
    iso: 'gb',
    name: { pl: 'Wielka Brytania', en: 'United Kingdom', de: 'Vereinigtes Königreich', fr: 'Royaume-Uni', it: 'Regno Unito' },
    palette: { c1: '#012169', c2: '#ffffff', c3: '#c8102e' },
    body: buildGb,
  },
  {
    iso: 'ie',
    name: { pl: 'Irlandia', en: 'Ireland', de: 'Irland', fr: 'Irlande', it: 'Irlanda' },
    palette: { c1: '#ffffff', c2: '#ff883e', c3: '#169b62' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'nl',
    name: { pl: 'Holandia', en: 'Netherlands', de: 'Niederlande', fr: 'Pays-Bas', it: 'Paesi Bassi' },
    palette: { c1: '#ffffff', c2: '#ae1c28', c3: '#21468b' },
    body: () => bands([[0, 40, 'var(--c2)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c3)']]),
  },
  {
    iso: 'be',
    name: { pl: 'Belgia', en: 'Belgium', de: 'Belgien', fr: 'Belgique', it: 'Belgio' },
    palette: { c1: '#ffd90c', c2: '#f31830', c3: '#000000' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'lu',
    name: { pl: 'Luksemburg', en: 'Luxembourg', de: 'Luxemburg', fr: 'Luxembourg', it: 'Lussemburgo' },
    palette: { c1: '#ffffff', c2: '#ed2939', c3: '#00a1de' },
    body: () => bands([[0, 40, 'var(--c2)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c3)']]),
  },
  {
    iso: 'dk',
    name: { pl: 'Dania', en: 'Denmark', de: 'Dänemark', fr: 'Danemark', it: 'Danimarca' },
    palette: { c1: '#c8102e', c2: '#ffffff', c3: '#ffffff' },
    // Official ratio 28:37, cross bar 4 -> 4/28 * 120 = 17.1
    body: () => nordic(17.1, 0, 450),
  },
  {
    iso: 'no',
    name: { pl: 'Norwegia', en: 'Norway', de: 'Norwegen', fr: 'Norvège', it: 'Norvegia' },
    palette: { c1: '#ba0c2f', c2: '#ffffff', c3: '#00205b' },
    // Official ratio 16:22, outer white 4, inner blue 2 -> 30 / 15
    body: () => nordic(30, 15, 450),
  },
  {
    iso: 'se',
    name: { pl: 'Szwecja', en: 'Sweden', de: 'Schweden', fr: 'Suède', it: 'Svezia' },
    palette: { c1: '#005293', c2: '#fecb00', c3: '#fecb00' },
    // Official ratio 10:16, cross bar 2 -> 2/10 * 120 = 24
    body: () => nordic(24, 0, 450),
  },
  {
    iso: 'fi',
    name: { pl: 'Finlandia', en: 'Finland', de: 'Finnland', fr: 'Finlande', it: 'Finlandia' },
    palette: { c1: '#ffffff', c2: '#002f6c', c3: '#002f6c' },
    // Official ratio 11:18, cross bar 3 -> 3/11 * 120 = 32.7
    body: () => nordic(32.7, 0, 450),
  },
  {
    iso: 'is',
    name: { pl: 'Islandia', en: 'Iceland', de: 'Island', fr: 'Islande', it: 'Islanda' },
    palette: { c1: '#003897', c2: '#ffffff', c3: '#d72828' },
    // Official ratio 18:25, outer white 4, inner red 2 -> 26.7 / 13.3
    body: () => nordic(26.7, 13.3, 450),
  },
  {
    iso: 'cz',
    name: { pl: 'Czechy', en: 'Czechia', de: 'Tschechien', fr: 'Tchéquie', it: 'Cechia' },
    palette: { c1: '#ffffff', c2: '#d7141a', c3: '#11457e' },
    body: buildCz,
  },
  {
    iso: 'sk',
    name: { pl: 'Słowacja', en: 'Slovakia', de: 'Slowakei', fr: 'Slovaquie', it: 'Slovacchia' },
    palette: { c1: '#0b4ea2', c2: '#ee1c25', c3: '#ffffff' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]) + EMBLEMS.sk,
  },
  {
    iso: 'hu',
    name: { pl: 'Węgry', en: 'Hungary', de: 'Ungarn', fr: 'Hongrie', it: 'Ungheria' },
    palette: { c1: '#ffffff', c2: '#ce2939', c3: '#477050' },
    body: () => bands([[0, 40, 'var(--c2)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c3)']]),
  },
  {
    iso: 'si',
    name: { pl: 'Słowenia', en: 'Slovenia', de: 'Slowenien', fr: 'Slovénie', it: 'Slovenia' },
    palette: { c1: '#0000bf', c2: '#d50000', c3: '#ffffff' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]) + EMBLEMS.si,
  },
  {
    iso: 'hr',
    name: { pl: 'Chorwacja', en: 'Croatia', de: 'Kroatien', fr: 'Croatie', it: 'Croazia' },
    palette: { c1: '#ffffff', c2: '#d62612', c3: '#171796' },
    body: () => bands([[0, 40, 'var(--c2)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c3)']]) + EMBLEMS.hr,
  },
  {
    iso: 'ba',
    name: { pl: 'Bośnia i Hercegowina', en: 'Bosnia and Herzegovina', de: 'Bosnien und Herzegowina', fr: 'Bosnie-Herzégovine', it: 'Bosnia ed Erzegovina' },
    palette: { c1: '#002395', c2: '#fecb00', c3: '#ffffff' },
    body: buildBa,
  },
  {
    iso: 'rs',
    name: { pl: 'Serbia', en: 'Serbia', de: 'Serbien', fr: 'Serbie', it: 'Serbia' },
    palette: { c1: '#0c4076', c2: '#c6363c', c3: '#ffffff' },
    body: () => bands([[0, 40, 'var(--c2)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c3)']]) + EMBLEMS.rs,
  },
  {
    iso: 'me',
    name: { pl: 'Czarnogóra', en: 'Montenegro', de: 'Montenegro', fr: 'Monténégro', it: 'Montenegro' },
    palette: { c1: '#c40308', c2: '#d4af3a', c3: '#1d5e91' },
    body: buildMe,
  },
  {
    iso: 'mk',
    name: { pl: 'Macedonia Północna', en: 'North Macedonia', de: 'Nordmazedonien', fr: 'Macédoine du Nord', it: 'Macedonia del Nord' },
    palette: { c1: '#d20000', c2: '#ffe600', c3: '#ffe600' },
    body: buildMk,
  },
  {
    iso: 'al',
    name: { pl: 'Albania', en: 'Albania', de: 'Albanien', fr: 'Albanie', it: 'Albania' },
    palette: { c1: '#e41e20', c2: '#000000', c3: '#000000' },
    body: () => `<rect width="${W}" height="${H}" fill="var(--c1)"/>` + EMBLEMS.al,
  },
  {
    iso: 'xk',
    name: { pl: 'Kosowo', en: 'Kosovo', de: 'Kosovo', fr: 'Kosovo', it: 'Kosovo' },
    palette: { c1: '#244aa5', c2: '#d0a650', c3: '#ffffff' },
    body: () => `<rect width="${W}" height="${H}" fill="var(--c1)"/>` + placeEmblem(EMBLEMS.xk, { scale: 1.18 }),
  },
  {
    iso: 'gr',
    name: { pl: 'Grecja', en: 'Greece', de: 'Griechenland', fr: 'Grèce', it: 'Grecia' },
    palette: { c1: '#0d5eaf', c2: '#ffffff', c3: '#0d5eaf' },
    body: buildGr,
  },
  {
    iso: 'bg',
    name: { pl: 'Bułgaria', en: 'Bulgaria', de: 'Bulgarien', fr: 'Bulgarie', it: 'Bulgaria' },
    palette: { c1: '#00966e', c2: '#d62612', c3: '#ffffff' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'ro',
    name: { pl: 'Rumunia', en: 'Romania', de: 'Rumänien', fr: 'Roumanie', it: 'Romania' },
    palette: { c1: '#fcd116', c2: '#ce1126', c3: '#002b7f' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'md',
    name: { pl: 'Mołdawia', en: 'Moldova', de: 'Moldau', fr: 'Moldavie', it: 'Moldavia' },
    palette: { c1: '#ffd200', c2: '#cc092f', c3: '#0046ae' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]) + EMBLEMS.md,
  },
  {
    iso: 'ua',
    name: { pl: 'Ukraina', en: 'Ukraine', de: 'Ukraine', fr: 'Ukraine', it: 'Ucraina' },
    palette: { c1: '#0057b7', c2: '#ffd700', c3: '#ffd700' },
    body: () => bands([[0, 60, 'var(--c1)'], [60, 60, 'var(--c2)']]),
  },
  {
    iso: 'by',
    name: { pl: 'Białoruś', en: 'Belarus', de: 'Belarus', fr: 'Biélorussie', it: 'Bielorussia' },
    palette: { c1: '#ce1720', c2: '#007c30', c3: '#ffffff' },
    body: buildBy,
  },
  {
    iso: 'ru',
    name: { pl: 'Rosja', en: 'Russia', de: 'Russland', fr: 'Russie', it: 'Russia' },
    palette: { c1: '#0039a6', c2: '#d52b1e', c3: '#ffffff' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'ee',
    name: { pl: 'Estonia', en: 'Estonia', de: 'Estland', fr: 'Estonie', it: 'Estonia' },
    palette: { c1: '#000000', c2: '#0072ce', c3: '#ffffff' },
    body: () => bands([[0, 40, 'var(--c2)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c3)']]),
  },
  {
    iso: 'lv',
    name: { pl: 'Łotwa', en: 'Latvia', de: 'Lettland', fr: 'Lettonie', it: 'Lettonia' },
    palette: { c1: '#ffffff', c2: '#981e32', c3: '#981e32' },
    body: () => bands([[0, 48, 'var(--c2)'], [48, 24, 'var(--c1)'], [72, 48, 'var(--c2)']]),
  },
  {
    iso: 'lt',
    name: { pl: 'Litwa', en: 'Lithuania', de: 'Litauen', fr: 'Lituanie', it: 'Lituania' },
    palette: { c1: '#006a44', c2: '#c1272d', c3: '#fdb913' },
    body: () => bands([[0, 40, 'var(--c3)'], [40, 40, 'var(--c1)'], [80, 40, 'var(--c2)']]),
  },
  {
    iso: 'cy',
    name: { pl: 'Cypr', en: 'Cyprus', de: 'Zypern', fr: 'Chypre', it: 'Cipro' },
    palette: { c1: '#ffffff', c2: '#d47600', c3: '#435125' },
    body: () => `<rect width="${W}" height="${H}" fill="var(--c1)"/>` + placeEmblem(EMBLEMS.cy, { scale: 1.08 }),
  },
  {
    iso: 'mt',
    name: { pl: 'Malta', en: 'Malta', de: 'Malta', fr: 'Malte', it: 'Malta' },
    palette: { c1: '#ffffff', c2: '#cf142b', c3: '#cf142b' },
    body: () => bands([[0, 60, 'var(--c1)'], [60, 60, 'var(--c2)']]) + placeEmblem(EMBLEMS.mt, { dx: -6 }),
  },
  {
    iso: 'ad',
    name: { pl: 'Andora', en: 'Andorra', de: 'Andorra', fr: 'Andorre', it: 'Andorra' },
    palette: { c1: '#fedf00', c2: '#d0103a', c3: '#0018a8' },
    body: () => bands([[0, 38.4, 'var(--c3)'], [38.4, 43.2, 'var(--c1)'], [81.6, 38.4, 'var(--c2)']]) + EMBLEMS.ad,
  },
  {
    iso: 'mc',
    name: { pl: 'Monako', en: 'Monaco', de: 'Monaco', fr: 'Monaco', it: 'Monaco' },
    palette: { c1: '#ffffff', c2: '#ce1126', c3: '#ce1126' },
    body: () => bands([[0, 60, 'var(--c2)'], [60, 60, 'var(--c1)']]),
  },
  {
    iso: 'li',
    name: { pl: 'Liechtenstein', en: 'Liechtenstein', de: 'Liechtenstein', fr: 'Liechtenstein', it: 'Liechtenstein' },
    palette: { c1: '#002b7f', c2: '#ce1126', c3: '#ffd83d' },
    body: () => bands([[0, 60, 'var(--c1)'], [60, 60, 'var(--c2)']]) + placeEmblem(EMBLEMS.li, { dx: -6 }),
  },
  {
    iso: 'sm',
    name: { pl: 'San Marino', en: 'San Marino', de: 'San Marino', fr: 'Saint-Marin', it: 'San Marino' },
    palette: { c1: '#ffffff', c2: '#19b6ef', c3: '#d4af3a' },
    body: () => bands([[0, 60, 'var(--c1)'], [60, 60, 'var(--c2)']]) + EMBLEMS.sm,
  },
  {
    iso: 'va',
    name: { pl: 'Watykan', en: 'Vatican City', de: 'Vatikanstadt', fr: 'Vatican', it: 'Città del Vaticano' },
    palette: { c1: '#ffffff', c2: '#ffe000', c3: '#a88d37' },
    body: () => bands([[0, 60, 'var(--c2)'], [60, 60, 'var(--c1)']]) + placeEmblem(EMBLEMS.va, { dx: 5 }),
  },
  {
    iso: 'tr',
    name: { pl: 'Turcja', en: 'Turkey', de: 'Türkei', fr: 'Turquie', it: 'Turchia' },
    palette: { c1: '#e30a17', c2: '#ffffff', c3: '#ffffff' },
    body: () => `<rect width="${W}" height="${H}" fill="var(--c1)"/>` + EMBLEMS.tr,
  },
];

// Write SVG files
let maxKb = 0;
for (const f of FLAGS) {
  const id = `flaga-${f.iso}`;
  const file = `${id}.svg`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="--c1:${f.palette.c1};--c2:${f.palette.c2};--c3:${f.palette.c3}">${f.body()}</svg>\n`;
  if (svg.length > 60 * 1024) {
    throw new Error(`${file} exceeds 60 KB (${(svg.length / 1024).toFixed(1)} KB)`);
  }
  maxKb = Math.max(maxKb, svg.length / 1024);
  fs.writeFileSync(path.join(DESIGNS_DIR, file), svg, 'utf8');
}

// Update designs.json (preserving existing non-flag designs in order, adding/updating flag entries after them)
const existing = JSON.parse(fs.readFileSync(DESIGNS_JSON, 'utf8'));
const nonFlags = existing.filter((d) => d.theme !== 'flags' && !d.id.startsWith('flaga-'));
const flagEntries = FLAGS.map((f) => ({
  id: `flaga-${f.iso}`,
  file: `flaga-${f.iso}.svg`,
  name: f.name,
  theme: 'flags',
  tags: ['flag', 'europe'],
  palette: f.palette,
  tile: { w: W, h: H, fit: true },
  suits: ['ski', 'snowboard'],
}));

const nextDesigns = [...nonFlags, ...flagEntries];
fs.writeFileSync(DESIGNS_JSON, JSON.stringify(nextDesigns, null, 2) + '\n', 'utf8');
console.log(`ok: wrote ${FLAGS.length} flag SVGs (max ${maxKb.toFixed(1)} KB), updated designs.json (${nextDesigns.length} total designs)`);
