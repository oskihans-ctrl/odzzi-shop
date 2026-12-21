// Generates 100% pure-vector Alpine Piste Marker SVG tiles (curved Montserrat ExtraBold
// trail names + bold numerals converted to vector Bézier <path> outlines via fontkit so they
// render identically in 2D, 3D WebGL, Shopify, AND 1:1 mm CMYK vector PDF!).
const fs = require('fs');
const fk = require('../odzzi-studio/node_modules/@pdf-lib/fontkit');

const font = fk.create(fs.readFileSync('odzzi-studio/fonts/Montserrat-ExtraBold.ttf'));
const upem = font.unitsPerEm;

const fmtN = (n) => {
  const s = (Math.round(n * 2) / 2).toFixed(1);
  return s.endsWith('.0') ? s.slice(0, -2) : s;
};

function glyphToSvgPath(glyph, s, tx, ty, rotRad = 0) {
  const cos = Math.cos(rotRad), sin = Math.sin(rotRad);
  const pt = (gx, gy) => {
    const lx = gx * s, ly = -gy * s;
    const rx = lx * cos - ly * sin + tx;
    const ry = lx * sin + ly * cos + ty;
    return `${fmtN(rx)} ${fmtN(ry)}`;
  };
  let out = '';
  for (const cmd of glyph.path.commands) {
    const a = cmd.args;
    if (cmd.command === 'moveTo') out += `M${pt(a[0], a[1])}`;
    else if (cmd.command === 'lineTo') out += `L${pt(a[0], a[1])}`;
    else if (cmd.command === 'quadraticCurveTo') out += `Q${pt(a[0], a[1])} ${pt(a[2], a[3])}`;
    else if (cmd.command === 'bezierCurveTo') out += `C${pt(a[0], a[1])} ${pt(a[2], a[3])} ${pt(a[4], a[5])}`;
    else if (cmd.command === 'closePath') out += 'Z';
  }
  return out;
}

function renderCenteredText(text, cx, cy, fontSize, fill = '#ffffff') {
  const run = font.layout(text);
  const s = fontSize / upem;
  const track = text.length > 1 ? -35 : 0;
  let totalAdv = run.positions.reduce((acc, p) => acc + p.xAdvance, 0) + track * (text.length - 1);
  let xCursor = -totalAdv / 2;
  const capH = 700;
  let d = '';
  for (let i = 0; i < run.glyphs.length; i++) {
    const g = run.glyphs[i], p = run.positions[i];
    const gx = cx + (xCursor + (p.xOffset || 0)) * s;
    const gy = cy + (capH * 0.5) * s;
    d += glyphToSvgPath(g, s, gx, gy, 0);
    xCursor += p.xAdvance + track;
  }
  return d ? `<path d="${d}" fill="${fill}"/>` : '';
}

function renderArchedText(text, cx, cy, radius, fontSize, fill = '#ffffff') {
  const run = font.layout(text);
  const s = fontSize / upem;
  const track = 24;
  const advs = run.positions.map((p) => p.xAdvance + track);
  const totalPx = advs.reduce((a, b) => a + b, 0) * s - track * s;
  const totalAngle = totalPx / radius;
  let angle = -Math.PI / 2 - totalAngle / 2;
  let d = '';
  for (let i = 0; i < run.glyphs.length; i++) {
    const g = run.glyphs[i];
    const advPx = run.positions[i].xAdvance * s;
    const midA = angle + (advPx / 2) / radius;
    const tangRot = midA + Math.PI / 2;
    const bx = cx + Math.cos(midA) * radius - Math.cos(tangRot) * (advPx / 2);
    const by = cy + Math.sin(midA) * radius - Math.sin(tangRot) * (advPx / 2);
    d += glyphToSvgPath(g, s, bx, by, tangRot);
    angle += (advs[i] * s) / radius;
  }
  return d ? `<path d="${d}" fill="${fill}"/>` : '';
}

function buildMarker({ cx, cy, r, poleLen, poleFill, discFill, label, num, ink = '#ffffff', tilt = 0, outline = '' }) {
  const pw = Math.max(4.5, r * 0.21);
  const pole = poleLen > 0
    ? `<rect x="${(cx - pw / 2).toFixed(1)}" y="${(cy + r * 0.70).toFixed(1)}" width="${pw.toFixed(1)}" height="${poleLen.toFixed(1)}" rx="1.2" fill="${poleFill}"/>`
    : '';
  const disc = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${discFill}"${outline ? ` stroke="${outline}" stroke-width="2.2"` : ''}/>`;
  const numFs = num.length > 1 ? r * 0.78 : r * 0.94;
  const numY = cy + r * 0.14;
  const archR = r * 0.65;
  const archFs = Math.min(r * 0.25, (r * 2.50) / Math.max(6, label.length * 0.56));
  const inner = pole + disc + renderArchedText(label, cx, cy, archR, archFs, ink) + renderCenteredText(num, cx, numY, numFs, ink);
  return tilt ? `<g transform="rotate(${tilt} ${cx.toFixed(1)} ${cy.toFixed(1)})">${inner}</g>` : inner;
}

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Writes one seamless tile; every item is drawn in all 9 wrapped positions that touch the tile.
function emitTile(filename, W, H, palette, items, extra = '') {
  let body = `<rect width="${W}" height="${H}" fill="var(--c1)"/>${extra}`;
  for (const it of items) {
    for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
      const x = it.cx + dx, y = it.cy + dy;
      if (x + it.r < 0 || x - it.r > W || y + it.r < 0 || y - it.r > H) continue;
      body += buildMarker({ ...it, cx: x, cy: y });
    }
  }
  writeSvg(filename, W, H, palette, body);
}
function writeSvg(filename, W, H, palette, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="--c1:${palette.c1};--c2:${palette.c2};--c3:${palette.c3}">${body}</svg>\n`;
  fs.writeFileSync(`content/designs/${filename}`, svg);
  console.log(`wrote content/designs/${filename} (${(svg.length / 1024).toFixed(1)} KB)`);
}

// Sticker bomb: a jittered 3x8 grid of die-cut piste discs, overlapping, tilted, no poles.
const RUNS = ['Le mur infernal', 'La marmotte', 'Grand couloir', 'Vallée blanche', 'Olympique homme', 'Glacier express'];
function bomb(seed, discs) {
  const rnd = rng(seed), items = [], cw = 40, ch = 45;
  let n = 0;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 3; i++, n++) {
    const big = n % 9 === 4;
    const d = discs[Math.floor(rnd() * discs.length)];
    items.push({
      cx: (i + 0.5) * cw + (rnd() - 0.5) * 18, cy: (j + 0.5) * ch + (rnd() - 0.5) * 18,
      r: big ? 33 : 19 + rnd() * 9, poleLen: 0, discFill: d.fill, ink: d.ink || '#ffffff', outline: '#ffffff',
      label: big ? RUNS[n % RUNS.length] : '', num: String(1 + Math.floor(rnd() * 24)), tilt: Math.round((rnd() - 0.5) * 80),
    });
  }
  return items.map((v) => [rnd(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]); // random stacking order
}
emitTile('alpejskie-trasy.svg', 120, 360, { c1: '#f6f7f9', c2: '#d9191f', c3: '#1344b8' },
  bomb(11, [{ fill: '#111318' }, { fill: 'var(--c3)' }, { fill: 'var(--c2)' }, { fill: '#1f8a36' }]));
emitTile('czarna-trasa.svg', 120, 360, { c1: '#f5f6f8', c2: '#111318', c3: '#be0405' },
  bomb(23, [{ fill: 'var(--c2)' }, { fill: 'var(--c2)' }, { fill: 'var(--c3)' }, { fill: '#6b7280' }]));
emitTile('trasa-czerwona.svg', 120, 360, { c1: '#0f172a', c2: '#d9191f', c3: '#1d4ed8' },
  bomb(37, [{ fill: 'var(--c2)' }, { fill: 'var(--c3)' }, { fill: '#f1f5f9', ink: '#0f172a' }, { fill: '#f2b705', ink: '#111318' }]));

// WYCIĄG — chairlift line art, phase-free: a full-width truss arm with sheaves, three cables, hanging chairs.
{
  const ink = 'var(--c3)', acc = 'var(--c2)', S = `fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round"`;
  let b = `<path d="M20 0V360M60 0V360M100 0V360" ${S} stroke-width="1.4"/>`;
  for (const y of [40, 220]) {
    b += `<path d="M0 ${y}H120M0 ${y + 8}H120" ${S} stroke-width="2.6"/>`;
    for (let x = 0; x < 120; x += 10) b += `<path d="M${x} ${y}L${x + 10} ${y + 8}" ${S} stroke-width="1"/>`;
    for (const x of [20, 60, 100]) b += `<circle cx="${x}" cy="${y + 4}" r="5.2" fill="var(--c1)" stroke="${ink}" stroke-width="2"/>`;
  }
  for (const [x, y] of [[20, 120], [60, 300], [100, 170], [60, 100], [20, 330]]) {
    b += `<path d="M${x} ${y}V${y + 20}" ${S} stroke-width="2"/><path d="M${x - 10} ${y + 22}H${x + 8}M${x - 10} ${y + 22}V${y + 8}" ${S} stroke-width="2.4"/><rect x="${x - 10}" y="${y + 22}" width="18" height="5.5" fill="${acc}"/>`;
  }
  b += `<path d="M6 80l8-10M12 84l8-10M104 270l8-10M110 274l8-10M6 190l7-9M12 194l7-9" ${S} stroke-width="1.1" opacity=".55"/>`;
  writeSvg('wyciag.svg', 120, 360, { c1: '#ffffff', c2: '#be0405', c3: '#111318' }, `<rect width="120" height="360" fill="var(--c1)"/>${b}`);
}

// REKIN — riveted bare-metal skin with a shark mouth band; phase-free: teeth run across the full width.
{
  const dark = '#1b1b1f';
  let b = `<rect width="120" height="240" fill="var(--c1)"/>`;
  b += `<rect x="-2" y="70" width="124" height="100" fill="var(--c2)" stroke="${dark}" stroke-width="2.4"/>`;
  for (let x = 0; x < 120; x += 20) {
    b += `<path d="M${x} 70L${x + 10} 100L${x + 20} 70Z" fill="var(--c3)" stroke="${dark}" stroke-width="1.8" stroke-linejoin="round"/>`;
    b += `<path d="M${x + 10} 170L${x + 20} 142L${x + 30} 170Z" fill="var(--c3)" stroke="${dark}" stroke-width="1.8" stroke-linejoin="round"/>`;
  }
  b += `<path d="M-1 142L9 170H0Z" fill="var(--c3)" stroke="${dark}" stroke-width="1.8" stroke-linejoin="round"/>`;
  b += `<path d="M0 0H120M0 240H120" stroke="#6f767e" stroke-width="2"/>`;
  for (const y of [5, 12, 228, 235]) for (let x = 4; x < 120; x += 9) b += `<circle cx="${x}" cy="${y}" r="1.7" fill="#8d949b" stroke="#5f666d" stroke-width=".6"/>`;
  for (const y of [190, 205]) for (let x = 6; x < 120; x += 14) b += `<circle cx="${x}" cy="${y}" r="1.5" fill="#8d949b" stroke="#5f666d" stroke-width=".6"/>`;
  b += `<path d="M20 30l14 4M80 40l-10 18M60 215l16 6" stroke="#7a8189" stroke-width="1" opacity=".7"/>`;
  writeSvg('rekin.svg', 120, 240, { c1: '#aeb4ba', c2: '#c4161c', c3: '#f4f1ea' }, b);
}

// NUMER 77 — racing green with cream bands, red pinlines and number roundels; phase-free (rows across the width).
{
  let b = `<rect width="120" height="240" fill="var(--c1)"/>`;
  b += `<rect y="92" width="120" height="44" fill="var(--c2)"/><rect y="84" width="120" height="3.5" fill="var(--c3)"/><rect y="141" width="120" height="3.5" fill="var(--c3)"/>`;
  b += `<rect y="0" width="120" height="3.5" fill="var(--c2)"/><rect y="236.5" width="120" height="3.5" fill="var(--c2)"/>`;
  for (const [x, n] of [[30, '77'], [90, '12']]) {
    b += `<circle cx="${x}" cy="114" r="25" fill="var(--c2)" stroke="var(--c3)" stroke-width="3.5"/>` + renderCenteredText(n, x, 115, 28, '#111318');
    if (x + 25 > 120) b += `<circle cx="${x - 120}" cy="114" r="25" fill="var(--c2)" stroke="var(--c3)" stroke-width="3.5"/>` + renderCenteredText(n, x - 120, 115, 34, '#111318');
  }
  writeSvg('numer-77.svg', 120, 240, { c1: '#14533f', c2: '#f3ead3', c3: '#c8372d' }, b);
}

// Also emit live 2D ski preview HTML into gitignored odzzi-studio/output/piste-preview.html
if (process.argv.includes('--preview')) {
  const path = require('path');
  const src = fs.readFileSync('prototype/ski-config.js', 'utf8').replace(/\r\n/g, '\n');
  const pure = src.match(/\/\/ <pure>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/pure>/)[1];
  const { previewMarkup, LIMITS, typeById, dimsOf } = new Function(pure + '\nreturn { previewMarkup, LIMITS, typeById, dimsOf };')();
  const designs = JSON.parse(fs.readFileSync('content/designs/designs.json', 'utf8'));
  const ids = ['alpejskie-trasy', 'czarna-trasa', 'trasa-czerwona'];
  const skiType = typeById('ski', 'ski_freeride_twin');
  const dims = dimsOf(skiType);
  const cards = ids.map((id, i) => {
    const d = designs.find((x) => x.id === id);
    const svg = fs.readFileSync(path.join('content/designs', d.file), 'utf8');
    const mk = previewMarkup('p' + i, 'ski', LIMITS.ski, skiType, dims, Object.values(d.palette), 'Zwykły nadruk', 'Połysk', svg, d.tile, true, '', false, null);
    return `<div class="card"><div class="stage"><svg viewBox="${mk.viewBox}">${mk.html}</svg></div><div class="lbl"><strong>${d.name.pl}</strong><span>${d.name.en}</span></div></div>`;
  }).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font-family:var(--font-sans,system-ui,sans-serif)}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.card{background:#f7f8fa;border:1px solid #e2e8f0;border-radius:12px;padding:14px 8px 12px;text-align:center}.stage{height:410px;display:flex;align-items:center;justify-content:center}.stage svg{height:100%;width:auto;display:block}.lbl{margin-top:8px;color:#0f172a;font-size:12px}.lbl strong{display:block;text-transform:uppercase;letter-spacing:.05em}.lbl span{color:#64748b;font-size:11px}</style></head><body><div class="grid">${cards}</div></body></html>`;
  fs.mkdirSync('odzzi-studio/output', { recursive: true });
  fs.writeFileSync('odzzi-studio/output/piste-preview.html', html);
  console.log('wrote odzzi-studio/output/piste-preview.html');
}
