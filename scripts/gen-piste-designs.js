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

// ---- Full-length artworks (tile.fit = true): one 120 x 1700 drawing per ski, tip at the top, stretched to the outline ----
const FW = 120, FH = 1700;
function rotatedText(text, x, y, fontSize, fill, deg) { // text centred at (0,0), then moved/rotated as a group
  return `<g transform="translate(${x} ${y}) rotate(${deg})">${renderCenteredText(text, 0, 0, fontSize, fill)}</g>`;
}

// WYCIĄG — ink drawing of a chairlift: pylon head with sheave trains, ladder tower, cables, two chairs, lower station.
{
  const ink = 'var(--c3)', S = `fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round"`;
  const rnd = rng(77);
  let b = `<rect width="${FW}" height="${FH}" fill="var(--c1)"/>`;
  // cables run down to the station
  b += `<path d="M28 0L34 600M54 0L60 600" ${S} stroke-width="2"/>`;
  // pylon head: cross arm, sheave trains, tower
  b += `<rect x="4" y="66" width="112" height="12" fill="${ink}"/><rect x="18" y="58" width="6" height="8" fill="${ink}"/><rect x="98" y="58" width="6" height="8" fill="${ink}"/>`;
  for (const x of [20, 46]) {
    b += `<rect x="${x}" y="78" width="22" height="8" fill="${ink}"/>`;
    for (const k of [0, 1, 2]) b += `<circle cx="${x + 4 + k * 7}" cy="92" r="3.4" fill="var(--c1)" stroke="${ink}" stroke-width="1.8"/>`;
  }
  b += `<path d="M84 78V1180M100 78V1180" ${S} stroke-width="3.2"/>`;
  for (let y = 92; y < 1180; y += 14) b += `<path d="M84 ${y}H100" ${S} stroke-width="1.6"/>`;
  for (let y = 150; y < 1150; y += 140) b += `<path d="M84 ${y}L100 ${y + 70}M100 ${y}L84 ${y + 70}" ${S} stroke-width="1"/>`;
  b += `<path d="M74 150H108M74 150V160M108 150V160" ${S} stroke-width="2.4"/><path d="M76 1180H108M72 1192H112" ${S} stroke-width="3"/>`;
  // chairs hanging from the left cable
  const chair = (x, y, s) => {
    const p = (dx, dy) => `${(x + dx * s).toFixed(1)} ${(y + dy * s).toFixed(1)}`;
    return `<rect x="${(x - 4 * s).toFixed(1)}" y="${(y - 6 * s).toFixed(1)}" width="${(8 * s).toFixed(1)}" height="${(10 * s).toFixed(1)}" fill="${ink}"/>` +
      `<path d="M${p(0, 4)}L${p(0, 70)}M${p(0, 70)}L${p(14, 70)}M${p(14, 40)}L${p(14, 96)}M${p(-30, 96)}L${p(16, 96)}M${p(-30, 96)}L${p(-30, 84)}M${p(-34, 128)}L${p(10, 128)}M${p(-28, 96)}L${p(-24, 128)}" ${S} stroke-width="${(3 * s).toFixed(1)}"/>` +
      `<rect x="${(x - 30 * s).toFixed(1)}" y="${(y + 92 * s).toFixed(1)}" width="${(46 * s).toFixed(1)}" height="${(7 * s).toFixed(1)}" fill="var(--c2)"/>` +
      `<path d="M${p(-32, 70)}Q${p(-34, 54)} ${p(-16, 54)}L${p(12, 54)}" ${S} stroke-width="${(2 * s).toFixed(1)}"/>`;
  };
  b += chair(30, 200, 1.3) + chair(34, 440, 1.05);
  // lower station: bull wheel, beams, building, trees, ink hatching
  b += `<ellipse cx="44" cy="620" rx="38" ry="11" fill="none" stroke="${ink}" stroke-width="3"/><ellipse cx="44" cy="620" rx="26" ry="7" fill="none" stroke="${ink}" stroke-width="1.4"/>`;
  b += `<path d="M2 646H80M2 662H80M10 646V780M44 646V700M74 646V780M4 700L44 646L80 700" ${S} stroke-width="2.4"/>`;
  b += `<rect x="12" y="700" width="60" height="78" fill="none" stroke="${ink}" stroke-width="2.4"/>`;
  for (const [x, y] of [[18, 710], [36, 710], [54, 710], [18, 740], [36, 740], [54, 740]]) b += `<rect x="${x}" y="${y}" width="12" height="20" fill="${ink}"/>`;
  b += `<path d="M2 778H118M0 790H120" ${S} stroke-width="2"/>`;
  for (const [x, y, h] of [[16, 800, 80], [40, 820, 70], [62, 790, 96], [110, 760, 120]]) {
    b += `<path d="M${x} ${y}L${x - h * .24} ${y + h}H${x + h * .24}Z" fill="none" stroke="${ink}" stroke-width="1.8"/><path d="M${x} ${y + h}V${y + h + 14}" ${S} stroke-width="2.4"/>`;
    for (let k = 1; k < 6; k++) b += `<path d="M${(x - h * .2 * k / 6).toFixed(1)} ${(y + h * k / 6).toFixed(1)}H${(x + h * .2 * k / 6).toFixed(1)}" ${S} stroke-width="1"/>`;
  }
  let hatch = '';
  for (let i = 0; i < 70; i++) {
    const x = 4 + rnd() * 112, y = 560 + rnd() * 380, l = 4 + rnd() * 9;
    hatch += `M${x.toFixed(1)} ${y.toFixed(1)}l${l.toFixed(1)} ${(-l * .7).toFixed(1)}`;
  }
  b += `<path d="${hatch}" ${S} stroke-width="1" opacity=".75"/>`;
  writeSvg('wyciag.svg', FW, FH, { c1: '#ffffff', c2: '#111318', c3: '#111318' }, b.replace(/stroke-width="([0-9.]+)"/g, (m, v) => `stroke-width="${(v * 1.7).toFixed(1)}"`)); // bold ink so it reads at ski scale
}

// REKIN — bomber nose art: riveted bare-metal skin, shark mouth from the tip with a white rim and white teeth.
{
  const dark = '#18181b';
  let b = `<rect width="${FW}" height="${FH}" fill="var(--c1)"/>`;
  b += `<rect x="8" y="1290" width="104" height="170" fill="#b9bfc4" stroke="#7b8288" stroke-width="1.4"/><rect x="8" y="980" width="104" height="70" fill="#9aa1a7"/>`;
  b += `<path d="M0 520H120M0 980H120M0 1050H120M0 1290H120M0 1460H120" stroke="#757c83" stroke-width="1.6"/>`;
  let riv = '';
  const rivet = (x, y) => { riv += `<circle cx="${x}" cy="${y}" r="1.8" fill="#c7ccd0" stroke="#6b7279" stroke-width=".7"/>`; };
  for (let y = 10; y < FH; y += 15) { rivet(6, y); rivet(114, y); }
  for (const y of [514, 526, 974, 986, 1044, 1056, 1284, 1296, 1454, 1466]) for (let x = 16; x < 110; x += 11) rivet(x, y);
  for (let y = 1305; y < 1450; y += 18) { rivet(16, y); rivet(104, y); }
  b += riv;
  // mouth: wide at the tip, closing to a point at y = 860
  const mouth = 'M14 0H108C106 220 104 420 98 560C90 700 80 790 66 860C50 780 30 640 24 480C20 330 16 170 14 0Z';
  b += `<path d="${mouth}" fill="var(--c2)" stroke="var(--c3)" stroke-width="10" stroke-linejoin="round"/><path d="${mouth}" fill="none" stroke="${dark}" stroke-width="3.2" stroke-linejoin="round"/>`;
  // teeth: from the left jaw pointing right, from the right jaw pointing left, shrinking toward the corner of the mouth
  const leftX = (y) => (y < 480 ? 14 + (10 * y) / 480 : 24 + (42 * (y - 480)) / 380);
  const rightX = (y) => (y < 560 ? 108 - (10 * y) / 560 : 98 - (32 * (y - 560)) / 300);
  let teeth = '';
  for (let y = 6, k = 0; y < 800; k++) {
    const s = Math.max(.45, 1 - y / 1100), h = 58 * s, d = 36 * s;
    teeth += `<path d="M${leftX(y).toFixed(1)} ${y.toFixed(1)}L${(leftX(y + h / 2) + d).toFixed(1)} ${(y + h * .62).toFixed(1)}L${leftX(y + h).toFixed(1)} ${(y + h).toFixed(1)}Z" fill="var(--c3)" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/>`;
    const y2 = y + h / 2;
    if (y2 < 760) teeth += `<path d="M${rightX(y2).toFixed(1)} ${y2.toFixed(1)}L${(rightX(y2 + h / 2) - d).toFixed(1)} ${(y2 + h * .62).toFixed(1)}L${rightX(y2 + h).toFixed(1)} ${(y2 + h).toFixed(1)}Z" fill="var(--c3)" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/>`;
    y += h;
  }
  b += teeth + `<path d="M30 1120l18 6M78 1160l-14 22M46 1520l22 4M90 620l6 30" stroke="#80878e" stroke-width="1" opacity=".8"/>`;
  writeSvg('rekin.svg', FW, FH, { c1: '#a7adb3', c2: '#c8161d', c3: '#f6f3ec' }, b);
}

// NUMER 99 — retro endurance-racing livery: pale blue, orange tip panels, white stripes, a number roundel (one "9" per ski = "99" on the pair).
{
  let b = `<rect width="${FW}" height="${FH}" fill="var(--c1)"/>`;
  b += `<path d="M0 0H38V300L0 470Z" fill="var(--c2)"/><path d="M120 0H82V300L120 470Z" fill="var(--c2)"/>`;
  b += `<rect x="42" width="9" height="${FH}" fill="var(--c3)"/><rect x="69" width="9" height="${FH}" fill="var(--c3)"/>`;
  b += `<circle cx="60" cy="330" r="46" fill="var(--c3)" stroke="#111318" stroke-width="5"/>` + renderCenteredText('9', 60, 334, 80, '#111318');
  b += rotatedText('66 GT', 22, 1330, 30, 'var(--c2)', -90);
  writeSvg('numer-99.svg', FW, FH, { c1: '#9fcbe6', c2: '#f26a1f', c3: '#ffffff' }, b);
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
