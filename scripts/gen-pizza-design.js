// Generates content/designs/pizza.svg: a seamless, top-down baked pepperoni pizza (flat vector layers only, no gradients).
// Colours: c1 cheese, c2 pepperoni, c3 basil. Shading is translucent layers on top, so custom colours keep the depth.
// Re-runnable (seeded): node scripts/gen-pizza-design.js
const fs = require('fs');
const path = require('path');

const W = 200, H = 340;
let seed = 11;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + rnd() * (b - a);
const f = (n) => String(Math.round(n * 10) / 10);

// Closed smooth curve through points (Catmull-Rom), written as compact relative Béziers
function smooth(p) {
  const n = p.length, q = p.map((v) => v.map((c) => Math.round(c * 10) / 10));
  let d = `M${f(q[0][0])} ${f(q[0][1])}c`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [q[(i + n - 1) % n], q[i], q[(i + 1) % n], q[(i + 2) % n]];
    const seg = [(c[0] - a[0]) / 6, (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6 - b[0], c[1] - (e[1] - b[1]) / 6 - b[1], c[0] - b[0], c[1] - b[1]];
    d += (i ? ' ' : '') + seg.map(f).join(' ').replace(/ -/g, '-');
  }
  return `${d}Z`;
}
// Irregular outline as unit radii; at() places it so the same blob can be stacked at several sizes
function blob(n, rough, stretch = 1) {
  const rot = R(0, Math.PI);
  const rad = Array.from({ length: n }, () => 1 + R(-rough, rough));
  return (x, y, r) => smooth(rad.map((k, i) => {
    const a = (i / n) * Math.PI * 2, px = Math.cos(a) * k * r * stretch, py = (Math.sin(a) * k * r) / stretch;
    return [x + px * Math.cos(rot) - py * Math.sin(rot), y + px * Math.sin(rot) + py * Math.cos(rot)];
  }));
}
const P = (d, fill, op) => `<path d="${d}" fill="${fill}"${op ? ` opacity="${op}"` : ''}/>`;
const L = (d, stroke, w, op) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
// Soft-edged spot: faint ellipses stacked from large to small (fill-opacity, so browser and PDF export blend alike)
const soft = (r, fill, op, stretch = 1, steps = 5) => `<g transform="rotate(${Math.round(R(0, 180))})" fill="${fill}" fill-opacity="${op}">${Array.from({ length: steps }, (_, i) => {
  const k = 1 - i / (steps + 1);
  return `<ellipse rx="${f(r * k * stretch)}" ry="${f((r * k) / stretch)}"/>`;
}).join('')}</g>`;

const out = [];
// Draw at the origin once, repeat across the tile edges so the pattern is seamless
function put(x, y, reach, svg) {
  for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
    const X = x + dx, Y = y + dy;
    if (X + reach > 0 && X - reach < W && Y + reach > 0 && Y - reach < H) out.push(`<g transform="translate(${f(X)} ${f(Y)})">${svg}</g>`);
  }
}
const wrapDist = (a, b) => Math.hypot(Math.min(Math.abs(a.x - b.x), W - Math.abs(a.x - b.x)), Math.min(Math.abs(a.y - b.y), H - Math.abs(a.y - b.y)));
const placed = [];
function scatter(count, r, gap, kind) {
  for (let i = 0, tries = 0; i < count && tries < 6000; tries++) {
    const s = { x: R(0, W), y: R(0, H), r: r(), kind };
    if (placed.every((q) => wrapDist(s, q) > s.r + q.r + gap)) { placed.push(s); i++; }
  }
}

// --- melted cheese ---
const spots = (n, r0, r1, fill, op, steps) => {
  for (let i = 0; i < n; i++) { const r = R(r0, r1), k = R(1, 1.4); put(R(0, W), R(0, H), r * k, soft(r, fill, op, k, steps)); }
};
spots(26, 12, 30, '#cf4a10', 0.075); // sauce showing through
spots(55, 7, 20, '#fff3cf', 0.115); // mozzarella pools
spots(26, 8, 20, '#d98a26', 0.095); // golden baked areas
spots(60, 3, 9, '#a34a12', 0.12, 4); // browned spots
for (let i = 0; i < 34; i++) { // toasted blisters with a lit top edge
  const r = R(1.8, 5);
  put(R(0, W), R(0, H), r * 2, soft(r, '#7d350c', 0.2, R(1, 1.2), 4) + L(`M${f(-r)} ${f(-r * 0.3)}C${f(-r * 0.8)} ${f(-r)} ${f(-r * 0.1)} ${f(-r * 1.2)} ${f(r * 0.5)} ${f(-r)}`, '#fff6dc', 0.7, 0.5));
}
// fine bubbling over the whole surface: dark pit + light lip, merged into two paths
let pits = '', lips = '';
for (let i = 0; i < 80; i++) {
  const x = R(3, W - 3), y = R(3, H - 3), r = R(0.6, 1.9), b = blob(4, 0.25, R(1, 1.4));
  pits += b(x + 0.4, y + 0.5, r); lips += b(x - 0.3, y - 0.4, r * 0.8);
}
out.push(P(pits, '#9a4a10', 0.3), P(lips, '#ffedc0', 0.6));

// --- toppings ---
scatter(8, () => R(22, 26), 1, 'pepperoni');
scatter(5, () => 13, -1, 'basil');
scatter(8, () => R(7, 8.5), 0, 'olive');

function pepperoni(r) {
  const b = blob(6, 0.03);
  let s = P(b(0, 0, r * 1.12), '#d9540f', 0.3) + P(b(1.8, 2.4, r * 1.03), '#3a1002', 0.3) + P(b(1, 1.3, r * 1.01), '#2a0a02', 0.4); // oil + shadow
  s += P(b(0, 0, r), 'var(--c2)') + P(b(0, 0, r), '#2b0602', 0.5); // baked rim
  s += P(b(0.3, 0.4, r * 0.93), 'var(--c2)') + P(b(0.3, 0.4, r * 0.93), '#4a0d04', 0.22);
  s += P(b(0.6, 0.8, r * 0.86), 'var(--c2)');
  for (const k of [0.74, 0.62, 0.5, 0.36]) s += `<circle cx="${f(r * 0.08)}" cy="${f(r * 0.1)}" r="${f(r * k)}" fill="#f0703a" opacity="0.1"/>`;
  let fat = '', meat = '', char = '';
  for (let i = 0; i < 20; i++) { // fat marbling
    const a = R(0, 6.28), d = Math.sqrt(rnd()) * r * 0.8, q = R(0.6, 2);
    fat += blob(4, 0.3, R(1, 1.5))(Math.cos(a) * d, Math.sin(a) * d, q);
  }
  for (let i = 0; i < 9; i++) { // peppercorn and darker meat
    const a = R(0, 6.28), d = Math.sqrt(rnd()) * r * 0.78;
    meat += blob(4, 0.3)(Math.cos(a) * d, Math.sin(a) * d, R(0.6, 1.7));
  }
  for (let i = 0; i < 4; i++) { // charred edge
    const a = R(0, 6.28);
    char += blob(5, 0.3, 1.3)(Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93, R(1.6, 3.2));
  }
  s += P(fat, '#f7c3a0', 0.6) + P(meat, '#4d0c05', 0.5) + P(char, '#160402', 0.45);
  const arc = (k, a0, a1) => { const m = (a0 + a1) / 2, h = 1 / Math.cos((a1 - a0) / 2), q = r * k; const [x0, y0, x1, y1, x2, y2] = [Math.cos(a0) * q, Math.sin(a0) * q, Math.cos(m) * q * h, Math.sin(m) * q * h, Math.cos(a1) * q, Math.sin(a1) * q]; return `M${f(x0)},${f(y0)}C${f(x0 + (x1 - x0) * 0.66)},${f(y0 + (y1 - y0) * 0.66)} ${f(x2 + (x1 - x2) * 0.66)},${f(y2 + (y1 - y2) * 0.66)} ${f(x2)},${f(y2)}`; };
  s += L(arc(0.95, 3.5, 5.1), '#ffc09a', 1.1, 0.55); // lit rim (light from top left)
  s += L(arc(0.68, 0.5, 1.5), '#ffd9bd', 2.4, 0.22) + L(arc(0.69, 0.75, 1.25), '#fff', 1.1, 0.5); // grease shine
  return s;
}

function basil(r) {
  const deg = Math.round(R(0, 360)), l = r * 1.15, w = r * R(0.58, 0.7), bend = R(-2.5, 2.5);
  const edge = `M${f(-l)},0C${f(-l * 0.6)},${f(-w * 1.15)} ${f(l * 0.3)},${f(-w * 1.25 + bend)} ${f(l)},${f(bend)}C${f(l * 0.35)},${f(w * 1.2 + bend)} ${f(-l * 0.6)},${f(w * 1.1)} ${f(-l)},0Z`;
  const half = `M${f(-l)},0C${f(-l * 0.3)},${f(bend * 0.2)} ${f(l * 0.4)},${f(bend * 0.5)} ${f(l)},${f(bend)}C${f(l * 0.35)},${f(w * 1.2 + bend)} ${f(-l * 0.6)},${f(w * 1.1)} ${f(-l)},0Z`;
  let s = `<g transform="translate(1.6 2.4) rotate(${deg})">${P(edge, '#2a1002', 0.42)}</g><g transform="rotate(${deg})">${P(edge, 'var(--c3)')}${P(half, '#04200a', 0.28)}`;
  s += P(blob(8, 0.12, 1.5)(-l * 0.05, -w * 0.42, w * 0.34), '#b9e08a', 0.2) + P(blob(8, 0.12, 1.6)(l * 0.05, -w * 0.46, w * 0.19), '#e6ffc8', 0.28);
  s += L(`M${f(-l * 1.12)},0C${f(-l * 0.3)},${f(bend * 0.2)} ${f(l * 0.4)},${f(bend * 0.5)} ${f(l * 0.92)},${f(bend * 0.95)}`, '#cfe8a0', 0.9, 0.7);
  for (const k of [-0.55, -0.2, 0.15, 0.45]) for (const side of [-1, 1]) {
    const reach = w * (0.72 - Math.abs(k + 0.05) * 0.55);
    s += L(`M${f(l * k)},${f(bend * 0.3)}C${f(l * k + 2)},${f(side * reach * 0.5)} ${f(l * k + 3.5)},${f(side * reach * 0.8)} ${f(l * k + 5)},${f(side * reach)}`, '#cfe8a0', 0.45, 0.5);
  }
  return `${s}</g>`;
}

function olive(r) {
  const q = r * 0.68, deg = Math.round(R(0, 180)), rx = f(q), ry = f(q * R(0.82, 1)), sw = r * 0.62;
  const ring = (w, c, op) => `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="none" stroke="${c}" stroke-width="${f(w)}" opacity="${op}"/>`;
  return `<g transform="translate(1.1 1.6) rotate(${deg})">${ring(sw, '#2a1002', 0.4)}</g><g transform="rotate(${deg})">${ring(sw, '#1b1719', 1)}${ring(sw * 0.6, '#4b3b40', 0.6)}${ring(sw * 0.25, '#7a6263', 0.45)}</g>`
    + L(`M${f(-r * 0.75)},${f(-r * 0.25)}C${f(-r * 0.6)},${f(-r * 0.7)} ${f(-r * 0.2)},${f(-r * 0.85)} ${f(r * 0.15)},${f(-r * 0.8)}`, '#fff', 0.8, 0.65);
}

const draw = { pepperoni, basil, olive };
for (const t of placed) put(t.x, t.y, t.r * 1.35, draw[t.kind](t.r));

// --- on top: cheese melted over some pepperoni edges, oregano, oil glints ---
for (const t of placed.filter((q) => q.kind === 'pepperoni')) {
  if (rnd() < 0.45) continue;
  const a = R(0, 6.28), r = R(4.5, 7.5), b = blob(9, 0.25, 1.35);
  put(t.x + Math.cos(a) * t.r, t.y + Math.sin(a) * t.r, r * 1.8, P(b(0.8, 1.2, r * 1.04), '#3a1002', 0.3) + P(b(0, 0, r), 'var(--c1)') + P(b(-0.4, -0.5, r * 0.72), '#fff4d2', 0.45) + P(b(-0.7, -0.9, r * 0.4), '#fff', 0.35));
}
const flecks = (n, r0, r1) => Array.from({ length: n }, () => blob(4, 0.25, R(1.2, 1.9))(R(2, W - 2), R(2, H - 2), R(r0, r1))).join('');
out.push(P(flecks(45, 0.6, 1.4), '#3c4a16', 0.8), P(flecks(18, 0.6, 1.3), '#6b2408', 0.8), P(flecks(22, 0.6, 1.5), '#fff', 0.55));

// Shorter output: ".5" instead of "0.5", and one <g> per soft spot instead of two
const body = out.join('')
  .replace(/([ \-"c])0\.(\d)/g, '$1.$2')
  .replace(/<g transform="(translate\([^)]*\))"><g transform="(rotate\(\d+\))"( fill="[^"]+" fill-opacity="[^"]+")>((?:<ellipse[^>]*>)+)<\/g><\/g>/g, '<g transform="$1 $2"$3>$4</g>');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="--c1:#eebb55;--c2:#b5301b;--c3:#3c7a2a"><rect x="-2" y="-2" width="${W + 4}" height="${H + 4}" fill="var(--c1)"/>${body}</svg>\n`;
fs.writeFileSync(path.join(__dirname, '../content/designs/pizza.svg'), svg);
console.log(`ok: pizza.svg ${(svg.length / 1024).toFixed(0)} KB, ${placed.map((q) => q.kind[0]).join('')}`);
