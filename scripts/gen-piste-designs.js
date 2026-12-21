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

function buildMarker({ cx, cy, r, poleLen, poleFill, discFill, label, num, ink = '#ffffff', tilt = 0 }) {
  const pw = Math.max(4.5, r * 0.21);
  const pole = poleLen > 0
    ? `<rect x="${(cx - pw / 2).toFixed(1)}" y="${(cy + r * 0.70).toFixed(1)}" width="${pw.toFixed(1)}" height="${poleLen.toFixed(1)}" rx="1.2" fill="${poleFill}"/>`
    : '';
  const disc = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${discFill}"/>`;
  const numFs = num.length > 1 ? r * 0.78 : r * 0.94;
  const numY = cy + r * 0.14;
  const archR = r * 0.65;
  const archFs = Math.min(r * 0.25, (r * 2.50) / Math.max(6, label.length * 0.56));
  const inner = pole + disc + renderArchedText(label, cx, cy, archR, archFs, ink) + renderCenteredText(num, cx, numY, numFs, ink);
  return tilt ? `<g transform="rotate(${tilt} ${cx.toFixed(1)} ${cy.toFixed(1)})">${inner}</g>` : inner;
}

function emitTile(filename, W, H, palette, items) {
  let body = `<rect width="${W}" height="${H}" fill="var(--c1)"/>`;
  for (const it of items) {
    body += buildMarker(it);
    if (it.cx + it.r > W) body += buildMarker({ ...it, cx: it.cx - W });
    if (it.cx - it.r < 0) body += buildMarker({ ...it, cx: it.cx + W });
    if (it.cy + it.r > H) {
      body += buildMarker({ ...it, cy: it.cy - H });
    } else if (it.poleLen > 0 && it.cy + it.r * 0.70 + it.poleLen > H) {
      // Only wrap the pole stub that crosses bottom edge (zero redundant glyph duplication!)
      const pw = Math.max(4.5, it.r * 0.21);
      const wrapH = (it.cy + it.r * 0.70 + it.poleLen) - H;
      const stub = `<rect x="${(it.cx - pw / 2).toFixed(1)}" y="0" width="${pw.toFixed(1)}" height="${wrapH.toFixed(1)}" rx="1.2" fill="${it.poleFill}"/>`;
      body += it.tilt ? `<g transform="rotate(${it.tilt} ${it.cx.toFixed(1)} ${(it.cy - H).toFixed(1)})">${stub}</g>` : stub;
    }
    if (it.cy - it.r < 0) body += buildMarker({ ...it, cy: it.cy + H });
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="--c1:${palette.c1};--c2:${palette.c2};--c3:${palette.c3}">${body}</svg>\n`;
  fs.writeFileSync(`content/designs/${filename}`, svg);
  console.log(`wrote content/designs/${filename} (${(svg.length / 1024).toFixed(1)} KB)`);
}

// 1. ALPEJSKIE TRASY — exact 4 iconic Alpine piste markers (Black 8, Blue 12, Red 3, Green 1) centered down the ski!
emitTile('alpejskie-trasy.svg', 120, 360, { c1: '#f6f7f9', c2: '#d9191f', c3: '#1344b8' }, [
  { cx: 52, cy: 48, r: 34, poleLen: 50, poleFill: '#d2d7df', discFill: '#111318', label: 'Le mur infernal', num: '8', tilt: -3 },
  { cx: 68, cy: 138, r: 34, poleLen: 50, poleFill: '#d2d7df', discFill: 'var(--c3)', label: 'La marmotte', num: '12', tilt: 2 },
  { cx: 52, cy: 228, r: 34, poleLen: 50, poleFill: '#d2d7df', discFill: 'var(--c2)', label: 'Olympique homme', num: '3', tilt: -2 },
  { cx: 68, cy: 316, r: 33, poleLen: 48, poleFill: '#d2d7df', discFill: '#1f8a36', label: "L'escargot", num: '1', tilt: 3 },
]);

// 2. CZARNA TRASA — bold Black-Run editorial edition on crisp snow-white (customizable disc & accent!)
emitTile('czarna-trasa.svg', 120, 360, { c1: '#f5f6f8', c2: '#111318', c3: '#be0405' }, [
  { cx: 52, cy: 48, r: 34, poleLen: 50, poleFill: '#cfd5de', discFill: 'var(--c2)', label: 'Le mur infernal', num: '8', tilt: -2 },
  { cx: 68, cy: 138, r: 33, poleLen: 48, poleFill: '#cfd5de', discFill: 'var(--c2)', label: 'Grand couloir', num: '13', tilt: 3 },
  { cx: 52, cy: 228, r: 33, poleLen: 48, poleFill: '#cfd5de', discFill: 'var(--c2)', label: 'La face noire', num: '1', tilt: -2 },
  { cx: 68, cy: 316, r: 34, poleLen: 48, poleFill: '#cfd5de', discFill: 'var(--c3)', label: 'Glacier express', num: '24', tilt: 2 },
]);

// 3. TRASA CZERWONA — midnight dark alpine skis with Red & Alpine Blue piste signs!
emitTile('trasa-czerwona.svg', 120, 360, { c1: '#0f172a', c2: '#d9191f', c3: '#1d4ed8' }, [
  { cx: 52, cy: 48, r: 34, poleLen: 50, poleFill: '#334155', discFill: 'var(--c2)', label: 'Olympique homme', num: '3', tilt: -2 },
  { cx: 68, cy: 138, r: 33, poleLen: 48, poleFill: '#334155', discFill: 'var(--c3)', label: 'La marmotte', num: '12', tilt: 3 },
  { cx: 52, cy: 228, r: 33, poleLen: 48, poleFill: '#334155', discFill: 'var(--c3)', label: 'Vallée blanche', num: '15', tilt: -2 },
  { cx: 68, cy: 316, r: 34, poleLen: 48, poleFill: '#334155', discFill: 'var(--c2)', label: 'Chamois', num: '7', tilt: 2 },
]);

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
