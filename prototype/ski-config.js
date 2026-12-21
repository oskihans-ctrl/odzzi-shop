// Ödzzi configurator (skis + snowboards): shape picker, validation and live SVG preview.
// Field names use Shopify's properties[...] convention so this ports to the theme as-is.
// The pure block (its first line starts with <pure> in a comment) is identical in theme/assets/odzzi-ski-config.js: keep both in sync.

// <pure> No DOM access: `node` extracts this block and runs the asserts at its end.
const DIMS = ['length', 'tip', 'waist', 'tail'];
const LIMITS = {
  ski: { length: [70, 200], width: [60, 160] }, // cm, mm; 70 cm = smallest junior ski
  snowboard: { length: [90, 190], width: [180, 350] }, // 350 mm = widest powder boards
};
const YEAR_MIN = 1980;
const MAX_PHOTO = 10 * 1024 * 1024;

// Customer-facing shapes (geometry-first, matching Downhill Designs 6-shape picker + unknown photo fallback).
// pl = line item property value: never translated, production reads it.
// tip/tail = outline kinds for halfOutline; tp/wp/ap = widest tip, waist, widest tail as a share of the length.
// dims = [length cm, tip, waist, tail mm] of a typical model: drawn in the preview until the customer types their own.
// soft = tip/tail > waist is only a warning; photo = a photo is mandatory; split = two halves with a centre gap.
const TYPES = {
  ski: [
    { id: 'ski_classic', pl: 'Classic', tip: 'round', tail: 'flat', tp: .10, wp: .53, ap: .95, dims: [170, 122, 76, 106] },
    { id: 'ski_round_twin', pl: 'Round twin', tip: 'twin', tail: 'twin', tp: .12, wp: .51, ap: .88, dims: [176, 124, 92, 118] },
    { id: 'ski_tapered', pl: 'Tapered', tip: 'tapered', tail: 'flat', tp: .16, wp: .54, ap: .94, dims: [178, 134, 98, 118] },
    { id: 'ski_freeride_twin', pl: 'Freeride twin', tip: 'tapered', tail: 'tapered', tp: .16, wp: .53, ap: .86, dims: [180, 138, 108, 128] },
    { id: 'ski_pin_tail', pl: 'Pin tail', tip: 'tapered', tail: 'pin', tp: .18, wp: .56, ap: .85, dims: [182, 146, 120, 116], soft: true },
    { id: 'ski_touring', pl: 'Touring', tip: 'notched', tail: 'notched', tp: .13, wp: .53, ap: .91, dims: [172, 122, 87, 110] },
    { id: 'ski_unknown', pl: 'Nie wiem', tip: 'round', tail: 'round', tp: .13, wp: .52, ap: .92, dims: [170, 126, 88, 110], soft: true, photo: true },
  ],
  snowboard: [
    { id: 'sb_twin', pl: 'Twin', tip: 'twin', tail: 'twin', tp: .12, wp: .50, ap: .88, dims: [154, 295, 250, 295] },
    { id: 'sb_directional_twin', pl: 'Directional twin', tip: 'blunt', tail: 'blunt', tp: .13, wp: .51, ap: .87, dims: [156, 294, 252, 294] },
    { id: 'sb_directional', pl: 'Directional', tip: 'round', tail: 'flat', tp: .18, wp: .55, ap: .89, dims: [158, 300, 252, 285] },
    { id: 'sb_swallowtail', pl: 'Swallowtail', tip: 'round', tail: 'swallow', tp: .21, wp: .58, ap: .91, dims: [152, 320, 275, 300] },
    { id: 'sb_splitboard', pl: 'Splitboard', tip: 'round', tail: 'flat', tp: .18, wp: .55, ap: .89, dims: [158, 300, 252, 288], split: true },
    { id: 'sb_unknown', pl: 'Nie wiem', tip: 'round', tail: 'round', tp: .13, wp: .51, ap: .87, dims: [156, 296, 252, 290], soft: true, photo: true },
  ],
};
const typeById = (equipment, id) => TYPES[equipment].find((t) => t.id === id);
const dimsOf = (type) => Object.fromEntries(DIMS.map((f, i) => [f, type.dims[i]]));

// tip/tail not wider than the waist (only judged when those fields are otherwise valid)
function narrow(d, e) {
  const r = {};
  if (!e.tip && !e.waist && d.tip <= d.waist) r.tip = 'tip';
  if (!e.tail && !e.waist && d.tail <= d.waist) r.tail = 'tail';
  return r;
}
// Returns { field: errorKey } for every offending field; {} = valid. soft: the waist rule is skipped (see warnDims).
function validateDims(d, lim, soft = false) {
  const e = {};
  const inRange = (v, [min, max]) => v >= min && v <= max; // NaN is never in range
  for (const f of DIMS) if (Number.isNaN(d[f])) e[f] = 'required';
  if (!e.length && !inRange(d.length, lim.length)) e.length = 'length';
  for (const f of ['tip', 'waist', 'tail']) if (!e[f] && !inRange(d[f], lim.width)) e[f] = 'width';
  return soft ? e : { ...e, ...narrow(d, e) };
}
// Soft types (pin tail, "unknown"): the same waist rule, but only a warning.
function warnDims(d, lim, soft) {
  return soft ? narrow(d, validateDims(d, lim, true)) : {};
}

// Optional field: '' is fine, otherwise exactly 4 digits from YEAR_MIN to max (next year).
function validateYear(value, max) {
  const v = String(value).trim();
  return v === '' || (/^\d{4}$/.test(v) && +v >= YEAR_MIN && +v <= max) ? '' : 'year';
}

// Dimension text → number. Comma or dot as the decimal separator ("12,5" = 12.5); empty or anything else → NaN.
function parseNum(text) {
  const s = String(text).trim();
  return /^\d+[.,]?\d*$/.test(s) ? parseFloat(s.replace(',', '.')) : NaN;
}

// '' | 'photo' (missing) | 'photo_req' (missing, emailing it later not allowed) | 'photo_bad' (not an image / too big).
// file = { type, size } or null; later = "I'll email the photo" ticked. The "unknown" types always need a photo.
function photoError(type, file, later) {
  if (later && !type?.photo) return '';
  if (!file) return type?.photo ? 'photo_req' : 'photo';
  return file.type.startsWith('image/') && file.size <= MAX_PHOTO ? '' : 'photo_bad';
}

// Design tiles (content/designs): seamless SVG that paints with var(--c1) base, var(--c2) accent, var(--c3) pattern.
// The three colour zones replace those variables; the tile becomes a <pattern> that fills the ski or board.
const HEX = /^#[0-9a-f]{6}$/i;
const TILE_SCALE = .58; // preview units per tile unit
function designTile(svg, colours) { // inner markup of the tile with the zone colours filled in (anything but #rrggbb → black)
  const c = colours.map((x) => (HEX.test(x) ? x : '#000000'));
  return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/var\(--c([123])\)/g, (m, n) => c[n - 1]);
}
function designPattern(id, svg, tile, colours) { // tile = { w, h } from designs.json
  return `<pattern id="${id}" width="${tile.w * TILE_SCALE}" height="${tile.h * TILE_SCALE}" viewBox="0 0 ${tile.w} ${tile.h}" patternUnits="userSpaceOnUse">${designTile(svg, colours)}</pattern>`;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Blend a #rrggbb hex toward white (t > 0) or black (t < 0) for realistic CNC-anodized binding accent gradients.
function shadeHex(hex, t) {
  if (!HEX.test(hex)) return '#be0405';
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const out = ch.map((v) => Math.max(0, Math.min(255, Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)))));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// Pick the pro-edition anodized binding accent colour matching the active wrap palette (updates live with custom colours!).
function bindingAccent(colours) {
  const lum = (h) => {
    if (!HEX.test(h)) return 0;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const valid = (colours || []).filter((c) => HEX.test(c));
  const c2 = valid[1];
  if (c2 && lum(c2) > 0.07 && lum(c2) < 0.93) return c2;
  const pick = valid.find((c) => lum(c) > 0.09 && lum(c) < 0.90);
  return pick || c2 || '#be0405';
}

// Top half of the outline, open path from tip centre to tail centre (y grows down).
function halfOutline(type, x0, cy, len, hTip, hWaist, hTail) {
  const t = x0 + len * type.tp, w = x0 + len * type.wp, a = x0 + len * type.ap, E = x0 + len, d = E - a;
  const f = (n) => n.toFixed(1);
  const notchDepth = Math.max(len * .022, 4); // skin-clip notch depth for touring skis
  const tips = {
    round: `M${f(x0)} ${f(cy)} C${f(x0)} ${f(cy - hTip * .82)} ${f(x0 + (t - x0) * .38)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
    twin: `M${f(x0)} ${f(cy)} C${f(x0)} ${f(cy - hTip * .86)} ${f(x0 + (t - x0) * .42)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
    tapered: `M${f(x0)} ${f(cy)} C${f(x0)} ${f(cy - hTip * .42)} ${f(x0 + (t - x0) * .42)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
    blunt: `M${f(x0)} ${f(cy)} L${f(x0)} ${f(cy - hTip * .46)} C${f(x0)} ${f(cy - hTip * .86)} ${f(x0 + (t - x0) * .36)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
    notched: `M${f(x0 + notchDepth)} ${f(cy)} L${f(x0)} ${f(cy - hTip * .24)} L${f(x0)} ${f(cy - hTip * .58)} C${f(x0)} ${f(cy - hTip * .92)} ${f(x0 + (t - x0) * .36)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
  };
  const side = `C${f(t + (w - t) * .36)} ${f(cy - (hTip * .68 + hWaist * .32))} ${f(t + (w - t) * .68)} ${f(cy - hWaist)} ${f(w)} ${f(cy - hWaist)} ` +
               `C${f(w + (a - w) * .32)} ${f(cy - hWaist)} ${f(w + (a - w) * .64)} ${f(cy - (hTail * .68 + hWaist * .32))} ${f(a)} ${f(cy - hTail)}`;
  const tails = {
    round: `C${f(a + d * .62)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .82)} ${f(E)} ${f(cy)}`,
    twin: `C${f(a + d * .58)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .86)} ${f(E)} ${f(cy)}`,
    tapered: `C${f(a + d * .58)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .42)} ${f(E)} ${f(cy)}`,
    flat: `C${f(a + d * .7)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .7)} L${f(E)} ${f(cy)}`,
    blunt: `C${f(a + d * .64)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .86)} ${f(E)} ${f(cy - hTail * .46)} L${f(E)} ${f(cy)}`,
    pin: `C${f(a + d * .45)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .25)} ${f(E)} ${f(cy)}`,
    notched: `C${f(a + d * .64)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .92)} ${f(E)} ${f(cy - hTail * .58)} L${f(E)} ${f(cy - hTail * .24)} L${f(E - notchDepth)} ${f(cy)}`,
    swallow: `C${f(a + d * .5)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .9)} ${f(E)} ${f(cy - hTail * .5)} L${f(E - d * .8)} ${f(cy)}`,
  };
  return `${tips[type.tip]} ${side} ${tails[type.tail]}`;
}

// The paths of one ski or board: top half plus its mirror; a splitboard is two closed halves with a gap between them.
function pieces(type, x0, cy, len, hTip, hWaist, hTail, gap) {
  const half = halfOutline(type, x0, cy, len, hTip, hWaist, hTail);
  return type.split
    ? [{ d: half + ' Z', t: `translate(0 ${-gap})` }, { d: half + ' Z', t: `translate(0 ${2 * cy + gap}) scale(1 -1)` }]
    : [{ d: half, t: 'translate(0 0)' }, { d: half, t: `translate(0 ${2 * cy}) scale(1 -1)` }];
}

// Vertical solid silhouette icon for the shape picker cards (exaggerated slightly so tip/tail geometry reads immediately).
function iconSvg(equipment, type) {
  const isBoard = equipment === 'snowboard';
  const W = isBoard ? 30 : 22, H = 64, len = 56, x0 = 4;
  const [, tip, waist, tail] = type.dims;
  const maxW = isBoard ? 330 : 155;
  const halfMax = (W - 6) / 2;
  const scaleW = (mm) => Math.max(2.6, (mm / maxW) * halfMax);
  const ps = pieces(type, x0, W / 2, len, scaleW(tip), scaleW(waist), scaleW(tail), 1.4);
  const fill = type.photo ? 'none' : '#0f172a';
  const stroke = type.photo ? 'stroke="#64748b" stroke-width="1.4" stroke-dasharray="2.5 2"' : 'stroke="#0f172a" stroke-width=".6" stroke-linejoin="round"';
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><g transform="translate(${W} 0) rotate(90)">` +
    ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="${fill}" ${stroke}/>`).join('') + '</g></svg>';
}

// Preview mock-up helpers (pure: shared between prototype and Shopify theme).
const PREVIEW_GAP = 5; // centre gap of a splitboard, in preview units

// WCAG relative luminance (0..1) of #rrggbb; picks dark or white ink by contrast against the base zone.
function hexLum(hex) {
  if (!HEX.test(hex)) return 0;
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
}
const contrastInk = (colours) => (hexLum(colours[0]) > .216 ? '#1e293b' : '#ffffff');

// Normalised material/finish flags matched by keyword so translated variant values behave identically.
function finishSpec(material, finish) {
  const m = String(material || ''), f = String(finish || '');
  const matte = /^(mat|opac)/i.test(f);
  const chrome = /chrome/i.test(m);
  const metal = /holo/i.test(m) ? 'holo' : /gold/i.test(m) ? 'gold' : chrome ? 'silver' : 'none';
  const glitter = /glitter/i.test(f) ? (/gold/i.test(f) ? 'gold' : /red/i.test(f) ? 'red' : /cosmic/i.test(f) ? 'cosmic' : 'silver') : 'none';
  return { matte, chrome, metal, glitter, prizm: /prizm/i.test(f), rigid: /rigid/i.test(f), bloom: /bloom/i.test(f) };
}

// Tail wordmark placement in local ski coordinates (x = tip → tail, y = across width).
function wordmarkSpec(type, x0, cy, len, hTail, gap, portrait) {
  const xFrac = type.tail === 'swallow' ? type.ap - .035 : type.tail === 'notched' ? Math.min(type.ap - .03, .88) : Math.min(type.ap - .015, .90);
  const x = x0 + len * xFrac;
  const y = type.split ? cy - gap - hTail * .48 : cy;
  const size = Math.min(13.5, Math.max(8.5, hTail * .44));
  const rot = portrait ? ' rotate(180)' : '';
  return { x, y, size, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})${rot}` };
}

// Portrait or horizontal preview layout geometry for skis (pair) or snowboard/splitboard (single).
function previewLayout(equipment, lim, type, d, portrait) {
  const scale = 960 / (lim.length[1] * 10);
  const len = d.length * 10 * scale, h = (mm) => (mm * scale) / 2;
  const padLen = 18, x0 = padLen, totalLen = len + 2 * padLen;
  const hTip = h(d.tip), hWaist = h(d.waist), hTail = h(d.tail);
  const hMax = Math.max(hTip, hWaist, hTail), pad = 18, skiGap = 20, splitPad = type.split ? PREVIEW_GAP : 0;
  const cys = equipment === 'ski' ? [pad + hMax, pad + 3 * hMax + skiGap] : [pad + hMax + splitPad];
  const span = cys[cys.length - 1] + hMax + splitPad + pad;
  const viewBox = portrait ? `0 0 ${span.toFixed(1)} ${totalLen.toFixed(1)}` : `0 0 ${totalLen.toFixed(1)} ${span.toFixed(1)}`;
  const transform = portrait ? `translate(${span.toFixed(1)} 0) rotate(90)` : '';
  return { scale, len, x0, totalLen, hTip, hWaist, hTail, cys, span, viewBox, transform };
}

// Studio-lit photorealistic surface shaders — ONE coherent screen top-left (10 o'clock) studio key light.
// Note: in portrait mode rotate(90) maps local +x -> screen DOWN, local +y -> screen LEFT, local -y -> screen RIGHT.
function previewFinishDefs(uid, spec, portrait, accent = '#be0405') {
  const { matte, chrome, metal, glitter, prizm, rigid, bloom } = spec;
  const specExp = matte ? '16' : chrome ? '48' : '36';
  const specConst = matte ? '0.14' : chrome ? '0.68' : '0.44';
  // Screen right-and-down shadow offsets (in rotated portrait local coords: +x = down, -y = right)
  const sdx1 = portrait ? '2.3' : '1.9', sdy1 = portrait ? '-2.2' : '2.2';
  const sdx2 = portrait ? '10.4' : '6.8', sdy2 = portrait ? '-11.6' : '11.4';
  const bdx1 = portrait ? '1.1' : '0.9', bdy1 = portrait ? '-1.1' : '1.3';
  const bdx2 = portrait ? '2.8' : '2.2', bdy2 = portrait ? '-3.0' : '3.2';
  // Key light coming from screen top-left: in local portrait coords = (-x, +y) => azimuth 135 deg
  const lightAz = portrait ? '135' : '225';

  const filters =
    // 1. Tight contact-zone floor shadow (clears sideExtrudeTx cleanly at forebody & aftbody contact points; masked off at lifted rocker/camber)
    `<filter id="${uid}-shadow-contact" x="-25%" y="-10%" width="150%" height="120%">` +
      `<feDropShadow dx="${sdx1}" dy="${sdy1}" stdDeviation="1.3" flood-color="#020617" flood-opacity=".36"/>` +
    '</filter>' +
    // 2. Wide soft ambient floor shadow (visibly pulls away under upturned tip/tail rocker and arched camber so bright studio floor peeks through!)
    `<filter id="${uid}-shadow-far" x="-35%" y="-14%" width="170%" height="128%">` +
      `<feDropShadow dx="${sdx2}" dy="${sdy2}" stdDeviation="6.8" flood-color="#0f172a" flood-opacity=".13"/>` +
    '</filter>' +
    // 3. Unclipped snowboard binding overhang floor cast (overhanging Union Force heelcup/toe floating ~25 mm above white cyclorama)
    `<filter id="${uid}-sbfloor" x="-50%" y="-50%" width="200%" height="200%">` +
      '<feGaussianBlur stdDeviation="5.2"/>' +
    '</filter>' +
    // 4. Crisp, tight directional binding hardware shadow (no hazy airbrushed glow)
    `<filter id="${uid}-bshadow" x="-35%" y="-35%" width="170%" height="170%">` +
      `<feDropShadow dx="${bdx1}" dy="${bdy1}" stdDeviation="0.85" flood-color="#020617" flood-opacity=".62"/>` +
      `<feDropShadow dx="${bdx2}" dy="${bdy2}" stdDeviation="2.1" flood-color="#020617" flood-opacity=".30"/>` +
    '</filter>' +
    // 5. Subtle 3D perimeter cap bevel lighting (catches only the curved rim, never washes out dark graphic tones!)
    `<filter id="${uid}-bevel3d" x="-5%" y="-5%" width="110%" height="110%">` +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="1.35" result="blur"/>' +
      `<feSpecularLighting in="blur" surfaceScale="3.8" specularConstant="${specConst}" specularExponent="${specExp}" lighting-color="#ffffff" result="spec">` +
        `<feDistantLight azimuth="${lightAz}" elevation="48"/>` +
      '</feSpecularLighting>' +
      '<feComposite in="spec" in2="SourceAlpha" operator="in"/>' +
    '</filter>' +
    // 6. Fine monochrome micro-polycarbonate topsheet grain (ALL finishes — kills vector flatness cleanly!)
    `<filter id="${uid}-grain" x="0%" y="0%" width="100%" height="100%">` +
      '<feTurbulence type="fractalNoise" baseFrequency="0.96" numOctaves="3" stitchTiles="stitch" result="n"/>' +
      '<feColorMatrix type="saturate" values="0" in="n" result="g"/>' +
      `<feComponentTransfer in="g"><feFuncA type="linear" slope="${matte ? '0.062' : '0.032'}"/></feComponentTransfer>` +
    '</filter>';

  // Progressive longitudinal camber/rocker contact shadow envelope:
  // upturned tip rocker (0..13%) = noticeably lifted & soft, forebody contact (19..33%) = crisp dark,
  // mid-camber arch (46..56%) = subtly lifted, aftbody contact (69..82%) = crisp dark, tail rocker (90..100%) = lifted & soft.
  const contactGrad =
    `<linearGradient id="${uid}-contact-grad" x1="0" y1="0" x2="1" y2="0">` +
      '<stop offset="0" stop-color="#ffffff" stop-opacity=".04"/>' +
      '<stop offset=".11" stop-color="#ffffff" stop-opacity=".16"/>' +
      '<stop offset=".20" stop-color="#ffffff" stop-opacity="1"/>' +
      '<stop offset=".33" stop-color="#ffffff" stop-opacity=".95"/>' +
      '<stop offset=".51" stop-color="#ffffff" stop-opacity=".36"/>' +
      '<stop offset=".69" stop-color="#ffffff" stop-opacity=".95"/>' +
      '<stop offset=".82" stop-color="#ffffff" stop-opacity="1"/>' +
      '<stop offset=".91" stop-color="#ffffff" stop-opacity=".16"/>' +
      '<stop offset="1" stop-color="#ffffff" stop-opacity=".04"/>' +
    '</linearGradient>';

  // Angle-modulated brushed hardened stainless steel edge (bright sunlit top-left key edge y=1, crisp gunmetal shadow bevel leeward edge y=0!)
  const steel =
    `<linearGradient id="${uid}-steel" x1="0" y1="1" x2="0.16" y2="0">` +
      '<stop offset="0" stop-color="#ffffff"/><stop offset=".16" stop-color="#f1f5f9"/>' +
      '<stop offset=".42" stop-color="#94a3b8"/><stop offset=".78" stop-color="#334155"/>' +
      '<stop offset="1" stop-color="#64748b"/>' +
    '</linearGradient>';

  // Coherent top-left studio lighting on anodized binding metals & matte nylon-carbon housings (y=1 is screen-left!)
  const bMetal =
    `<linearGradient id="${uid}-bmetal" x1="0" y1="1" x2="0" y2="0">` +
      '<stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#e2e8f0"/><stop offset=".48" stop-color="#64748b"/><stop offset=".82" stop-color="#1e293b"/><stop offset="1" stop-color="#94a3b8"/>' +
    '</linearGradient>' +
    `<linearGradient id="${uid}-bmetal-h" x1="0" y1="0" x2="1" y2="0">` +
      '<stop offset="0" stop-color="#e2e8f0"/><stop offset=".28" stop-color="#ffffff"/><stop offset=".62" stop-color="#64748b"/><stop offset="1" stop-color="#1e293b"/>' +
    '</linearGradient>' +
    `<linearGradient id="${uid}-bbody" x1="0" y1="1" x2="0" y2="0">` +
      '<stop offset="0" stop-color="#444e5e"/><stop offset=".16" stop-color="#232a35"/><stop offset=".60" stop-color="#12161e"/><stop offset="1" stop-color="#070a0f"/>' +
    '</linearGradient>' +
    `<linearGradient id="${uid}-bcap" x1="0" y1="1" x2="1" y2="0">` +
      '<stop offset="0" stop-color="#556173"/><stop offset=".22" stop-color="#29313e"/><stop offset=".66" stop-color="#11151d"/><stop offset="1" stop-color="#07090e"/>' +
    '</linearGradient>' +
    `<linearGradient id="${uid}-brubber" x1="0" y1="1" x2="0" y2="0">` +
      '<stop offset="0" stop-color="#2f353f"/><stop offset=".5" stop-color="#15181f"/><stop offset="1" stop-color="#090b0f"/>' +
    '</linearGradient>' +
    // CNC-anodized binding accent matched live to the wrap's active colour palette!
    `<linearGradient id="${uid}-baccent" x1="0" y1="1" x2="0" y2="0">` +
      `<stop offset="0" stop-color="${shadeHex(accent, .46)}"/><stop offset=".24" stop-color="${accent}"/><stop offset=".68" stop-color="${shadeHex(accent, -.28)}"/><stop offset="1" stop-color="${shadeHex(accent, -.52)}"/>` +
    '</linearGradient>' +
    `<linearGradient id="${uid}-baccent-h" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="${shadeHex(accent, .34)}"/><stop offset=".32" stop-color="${shadeHex(accent, .54)}"/><stop offset=".68" stop-color="${accent}"/><stop offset="1" stop-color="${shadeHex(accent, -.42)}"/>` +
    '</linearGradient>';

  // True FLAT-SANDWICH laminate press: topsheet stays dead-flat across ~97% of ski width (zero 2D pillow-bevel vignette!),
  // breaking abruptly ONLY at the outermost ~2.5% machined chamfer edges.
  // In portrait rotate(90): y=1 is screen-LEFT (key-lit), y=0 is screen-RIGHT (leeward rim bevel).
  const camber = matte
    ? `<linearGradient id="${uid}-camber" x1="0" y1="0" x2="0" y2="1">` +
        '<stop offset="0" stop-color="#020617" stop-opacity=".24"/><stop offset=".024" stop-color="#020617" stop-opacity=".02"/>' +
        '<stop offset=".50" stop-color="#020617" stop-opacity="0"/><stop offset=".974" stop-color="#ffffff" stop-opacity=".02"/>' +
        '<stop offset="1" stop-color="#020617" stop-opacity=".09"/>' +
      '</linearGradient>'
    : `<linearGradient id="${uid}-camber" x1="0" y1="0" x2="0" y2="1">` +
        '<stop offset="0" stop-color="#020617" stop-opacity=".26"/><stop offset=".024" stop-color="#020617" stop-opacity=".02"/>' +
        '<stop offset=".45" stop-color="#020617" stop-opacity="0"/><stop offset=".972" stop-color="#ffffff" stop-opacity=".04"/>' +
        '<stop offset="1" stop-color="#020617" stop-opacity=".09"/>' +
      '</linearGradient>';

  // Subtle longitudinal overhead studio tonal falloff (tip slightly brighter under key light, tail slightly deeper)
  const length =
    `<linearGradient id="${uid}-length" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="#ffffff" stop-opacity="${matte ? '.02' : chrome ? '.10' : '.04'}"/>` +
      '<stop offset=".08" stop-color="#ffffff" stop-opacity="0"/>' +
      '<stop offset=".76" stop-color="#000000" stop-opacity="0"/>' +
      `<stop offset="1" stop-color="#020617" stop-opacity="${matte ? '.12' : '.14'}"/>` +
    '</linearGradient>';

  // Crisp studio strip-softbox reflections ONLY where the ski physically curves in 3D:
  // 1) Tight curved shovel-rocker catchlight band (~9..15% from tip) where upturned shovel meets overhead softbox
  // 2) Narrow crisp longitudinal flank strip (~10% width) shifting slightly across the camber crest + tail rocker kink
  const tipBend = matte
    ? ''
    : `<linearGradient id="${uid}-tipbend" x1="0.08" y1="0.94" x2="0.165" y2="0.06">` +
        '<stop offset="0" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".26" stop-color="#ffffff" stop-opacity="${chrome ? '.20' : '.10'}"/>` +
        `<stop offset=".48" stop-color="#ffffff" stop-opacity="${chrome ? '.74' : '.52'}"/>` +
        `<stop offset=".66" stop-color="#ffffff" stop-opacity="${chrome ? '.18' : '.08'}"/>` +
        '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
      '</linearGradient>';

  const sheen = matte
    ? ''
    : `<linearGradient id="${uid}-sheen" x1="0.22" y1="1" x2="0.84" y2="0">` +
        '<stop offset="0" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset=".30" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".36" stop-color="#ffffff" stop-opacity="${chrome ? '.46' : '.30'}"/>` +
        `<stop offset=".41" stop-color="#ffffff" stop-opacity="${chrome ? '.18' : '.08'}"/>` +
        '<stop offset=".46" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset=".80" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".86" stop-color="#ffffff" stop-opacity="${chrome ? '.44' : '.28'}"/>` +
        '<stop offset=".91" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
      '</linearGradient>' +
      `<linearGradient id="${uid}-sheen2" x1="0.28" y1="1" x2="0.90" y2="0">` +
        '<stop offset="0" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset=".34" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".40" stop-color="#ffffff" stop-opacity="${chrome ? '.36' : '.22'}"/>` +
        `<stop offset=".45" stop-color="#ffffff" stop-opacity="${chrome ? '.14' : '.06'}"/>` +
        '<stop offset=".50" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset=".82" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".88" stop-color="#ffffff" stop-opacity="${chrome ? '.34' : '.20'}"/>` +
        '<stop offset=".93" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
      '</linearGradient>';

  let metalGrad = '';
  if (metal === 'gold') {
    metalGrad = matte
      ? `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="#e6b848" stop-opacity=".36"/><stop offset=".5" stop-color="#5c3a04" stop-opacity=".36"/><stop offset="1" stop-color="#d49b27" stop-opacity=".36"/></linearGradient>`
      : `<linearGradient id="${uid}-metal" x1="0" y1="1" x2="0.52" y2="0"><stop offset="0" stop-color="#fffbe0" stop-opacity=".86"/><stop offset=".15" stop-color="#ca8a04" stop-opacity=".58"/><stop offset=".32" stop-color="#1a0e00" stop-opacity=".64"/><stop offset=".48" stop-color="#fff9d6" stop-opacity=".92"/><stop offset=".66" stop-color="#1c1000" stop-opacity=".62"/><stop offset=".84" stop-color="#facc15" stop-opacity=".68"/><stop offset="1" stop-color="#fef08a" stop-opacity=".60"/></linearGradient>`;
  } else if (metal === 'holo' || prizm) {
    // True mirror-foil holographic shader: saturated diffraction spectrum UNDER extreme studio dark-trough / clipped-white reflection bands!
    const o = matte ? '.44' : '.82';
    metalGrad =
      `<linearGradient id="${uid}-metal" x1="0" y1="1" x2="0.62" y2="0">` +
        `<stop offset="0" stop-color="#ff0080" stop-opacity="${o}"/>` +
        `<stop offset=".16" stop-color="#00d4ff" stop-opacity="${o}"/>` +
        `<stop offset=".33" stop-color="#ffd900" stop-opacity="${o}"/>` +
        `<stop offset=".50" stop-color="#7c3aed" stop-opacity="${o}"/>` +
        `<stop offset=".67" stop-color="#00f5a0" stop-opacity="${o}"/>` +
        `<stop offset=".84" stop-color="#ff1f8e" stop-opacity="${o}"/>` +
        `<stop offset="1" stop-color="#0284c7" stop-opacity="${o}"/>` +
      '</linearGradient>' +
      `<linearGradient id="${uid}-foil-contrast" x1="0" y1="1" x2="0.42" y2="0">` +
        `<stop offset="0" stop-color="#ffffff" stop-opacity="${matte ? '.24' : '.92'}"/>` +
        `<stop offset=".11" stop-color="#020617" stop-opacity="${matte ? '.32' : '.72'}"/>` +
        `<stop offset=".22" stop-color="#ffffff" stop-opacity="${matte ? '.22' : '.96'}"/>` +
        `<stop offset=".36" stop-color="#020617" stop-opacity="${matte ? '.36' : '.76'}"/>` +
        `<stop offset=".50" stop-color="#ffffff" stop-opacity="${matte ? '.24' : '.96'}"/>` +
        `<stop offset=".64" stop-color="#020617" stop-opacity="${matte ? '.34' : '.74'}"/>` +
        `<stop offset=".78" stop-color="#ffffff" stop-opacity="${matte ? '.22' : '.92'}"/>` +
        `<stop offset=".90" stop-color="#020617" stop-opacity="${matte ? '.28' : '.62'}"/>` +
        `<stop offset="1" stop-color="#ffffff" stop-opacity="${matte ? '.18' : '.78'}"/>` +
      '</linearGradient>' +
      `<linearGradient id="${uid}-foil-streak" x1="0" y1="1" x2="0.38" y2="0">` +
        '<stop offset="0" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".20" stop-color="#ffffff" stop-opacity="${matte ? '.08' : '.52'}"/>` +
        '<stop offset=".25" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset=".47" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".50" stop-color="#ffffff" stop-opacity="${matte ? '.10' : '.62'}"/>` +
        '<stop offset=".54" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset=".76" stop-color="#ffffff" stop-opacity="0"/>' +
        `<stop offset=".79" stop-color="#ffffff" stop-opacity="${matte ? '.08' : '.48'}"/>` +
        '<stop offset=".83" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
      '</linearGradient>';
  } else if (metal === 'silver') {
    metalGrad = matte
      ? `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="#e2e8f0" stop-opacity=".34"/><stop offset=".5" stop-color="#1e293b" stop-opacity=".36"/><stop offset="1" stop-color="#e2e8f0" stop-opacity=".34"/></linearGradient>`
      : `<linearGradient id="${uid}-metal" x1="0" y1="1" x2="0.48" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity=".90"/><stop offset=".15" stop-color="#94a3b8" stop-opacity=".48"/><stop offset=".32" stop-color="#020617" stop-opacity=".66"/><stop offset=".50" stop-color="#ffffff" stop-opacity=".94"/><stop offset=".68" stop-color="#090d16" stop-opacity=".64"/><stop offset=".85" stop-color="#e2e8f0" stop-opacity=".70"/><stop offset="1" stop-color="#ffffff" stop-opacity=".62"/></linearGradient>`;
  } else if (bloom) {
    metalGrad = `<radialGradient id="${uid}-metal" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff" stop-opacity=".36"/><stop offset=".45" stop-color="#bae6fd" stop-opacity=".22"/><stop offset=".8" stop-color="#fbcfe8" stop-opacity=".20"/><stop offset="1" stop-color="#e0e7ff" stop-opacity=".12"/></radialGradient>`;
  }

  // Sparse, sharp anisotropic star-flake glitter pinpoints (clustered naturally — zero noisy uniform confetti!)
  const gc = { gold: ['#ffffff', '#fde047', '#f59e0b'], red: ['#ffffff', '#f87171', '#fecaca'], cosmic: ['#ffffff', '#38bdf8', '#f0abfc'], silver: ['#ffffff', '#f8fafc', '#cbd5e1'] }[glitter];
  const glitterPat = gc
    ? `<pattern id="${uid}-glitter" width="46" height="46" patternUnits="userSpaceOnUse">` +
        `<circle cx="7.4" cy="8.2" r=".72" fill="${gc[0]}" opacity=".92"/><circle cx="29.0" cy="6.4" r=".62" fill="${gc[1]}" opacity=".86"/>` +
        `<circle cx="18.6" cy="21.4" r=".95" fill="${gc[0]}" opacity="1"/><circle cx="38.2" cy="19.0" r=".68" fill="${gc[2]}" opacity=".90"/>` +
        `<circle cx="9.8" cy="36.4" r=".78" fill="${gc[2]}" opacity=".88"/><circle cx="31.4" cy="34.8" r=".82" fill="${gc[0]}" opacity=".95"/>` +
        `<circle cx="42.0" cy="40.2" r=".58" fill="${gc[1]}" opacity=".82"/>` +
        `<path d="M18.6 16.4L19.25 20.75L23.6 21.4L19.25 22.05L18.6 26.4L17.95 22.05L13.6 21.4L17.95 20.75Z" fill="${gc[0]}" opacity="1"/>` +
        `<path d="M31.4 31.2L31.85 34.35L35.0 34.8L31.85 35.25L31.4 38.4L30.95 35.25L27.8 34.8L30.95 34.35Z" fill="${gc[1]}" opacity=".96"/>` +
        `<path d="M7.4 5.4L7.75 7.85L10.2 8.2L7.75 8.55L7.4 11.0L7.05 8.55L4.6 8.2L7.05 7.85Z" fill="${gc[2]}" opacity=".92"/>` +
      '</pattern>'
    : '';

  // Subtle subsurface PBT/fiberglass micro-weave across ALL wraps so flat vector colors sit inside a real laminated ski topsheet!
  const pbtOp = matte ? '.046' : '.032';
  const pbtPat =
    `<pattern id="${uid}-pbt" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
      `<rect width="4.5" height="2.25" fill="#ffffff" fill-opacity="${pbtOp}"/>` +
      `<rect y="2.25" width="4.5" height="2.25" fill="#020617" fill-opacity="${pbtOp}"/>` +
    '</pattern>';

  const rigidPat = rigid
    ? `<pattern id="${uid}-rigid" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
        '<rect width="7" height="3.5" fill="#ffffff" fill-opacity=".06"/><rect y="3.5" width="7" height="3.5" fill="#000000" fill-opacity=".08"/>' +
        '<line x1="0" y1="3.5" x2="7" y2="3.5" stroke="#ffffff" stroke-opacity=".12" stroke-width=".45"/>' +
      '</pattern>'
    : '';

  return filters + contactGrad + steel + bMetal + camber + length + tipBend + sheen + metalGrad + glitterPat + pbtPat + rigidPat;
}

// True-scale photorealistic top-down bindings:
// - Skis: flat-mounted two-piece Marker Griffon 13 (Triple Pivot T-bar toe + bare topsheet underfoot + adult 315 mm boot span + wide anodized brake arms clearing edges + sculpted step-in heel turret)
// - Snowboards: full adult-scale Union Force strap bindings (~150x260mm edge-to-edge) with cupped asymmetric highbacks, TPU exoframe ribbed straps & overhang floor shadow, or subtle 4x2 stainless insert packs when bare!
function previewBindingsSvg(uid, equipment, x0, cy, len, hWaist, showBindings, portrait, boardIdx = 0, accent = '#be0405') {
  const f = (n) => n.toFixed(1);
  if (equipment === 'snowboard') {
    if (!showBindings) {
      // Bare deck: authentic recessed 4x2 stainless mounting inserts so the board reads as real laminated hardware
      const insertPack = (cx) => {
        const rows = [-14, -4.6, 4.6, 14];
        return rows.map((dx) =>
          `<circle cx="${f(cx + dx)}" cy="${f(cy - 10)}" r="1.4" fill="#0f172a" fill-opacity=".42" stroke="#e2e8f0" stroke-opacity=".55" stroke-width=".45"/>` +
          `<circle cx="${f(cx + dx)}" cy="${f(cy + 10)}" r="1.4" fill="#0f172a" fill-opacity=".42" stroke="#e2e8f0" stroke-opacity=".55" stroke-width=".45"/>`
        ).join('');
      };
      return `<g opacity=".72">${insertPack(x0 + len * .33)}${insertPack(x0 + len * .67)}</g>`;
    }
    const bw = Math.min(hWaist * 1.24, 74), bh = bw * 1.72;
    // Countersunk stainless mounting bolt seated inside an oblong flanged Union disc washer
    const screw = (sx, sy) =>
      `<rect x="${f(sx - 3.0)}" y="${f(sy - 4.4)}" width="6.0" height="8.8" rx="2.6" fill="#070a0f" stroke="#475569" stroke-width=".42"/>` +
      `<circle cx="${f(sx)}" cy="${f(sy)}" r="2.35" fill="url(#${uid}-bmetal)" stroke="#1e293b" stroke-width=".35"/>` +
      `<path d="M${f(sx - 1.1)} ${f(sy)} L${f(sx + 1.1)} ${f(sy)} M${f(sx)} ${f(sy - 1.1)} L${f(sx)} ${f(sy + 1.1)}" stroke="#0f172a" stroke-width=".52" stroke-linecap="round"/>`;
    const floorShift = portrait ? 'translate(7.5 -8.5)' : 'translate(6.5 8)';
    // Unclipped crisp directional studio floor shadow cast by overhanging highback + heelcup onto white cyclorama
    const drawSbFloorCast = (cx, ang) =>
      `<g transform="translate(${f(cx)} ${f(cy)}) ${floorShift} rotate(${ang})" filter="url(#${uid}-sbfloor)" opacity=".15">` +
        `<path d="M${f(-bw * .50)} ${f(-bh * .26)} C${f(-bw * .58)} ${f(-bh * .58)} ${f(-bw * .24)} ${f(-bh * .68)} ${f(bw * .04)} ${f(-bh * .66)} C${f(bw * .36)} ${f(-bh * .64)} ${f(bw * .56)} ${f(-bh * .50)} ${f(bw * .48)} ${f(-bh * .24)} L${f(bw * .45)} ${f(bh * .40)} C${f(bw * .43)} ${f(bh * .52)} ${f(-bw * .43)} ${f(bh * .52)} ${f(-bw * .45)} ${f(bh * .40)} Z" fill="#0f172a"/>` +
      '</g>';
    const drawSbBinding = (cx, ang, side = 1) =>
      `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${ang})" filter="url(#${uid}-bshadow)">` +
        // Tight 1.5px dark ambient-occlusion contact crease where baseplate meets snowboard topsheet
        `<path d="M${f(-bw * .485)} ${f(-bh * .22)} C${f(-bw * .515)} ${f(-bh * .445)} ${f(bw * .515)} ${f(-bh * .445)} ${f(bw * .485)} ${f(-bh * .22)} L${f(bw * .465)} ${f(bh * .415)} C${f(bw * .445)} ${f(bh * .535)} ${f(-bw * .445)} ${f(bh * .535)} ${f(-bw * .465)} ${f(bh * .415)} Z" fill="#020617" fill-opacity=".72"/>` +
        // Full molded Stage-9 Duraflex carbon baseplate + textured EVA footbed & adjustable gas-pedal toe ramp
        `<path d="M${f(-bw * .47)} ${f(-bh * .22)} C${f(-bw * .50)} ${f(-bh * .42)} ${f(bw * .50)} ${f(-bh * .42)} ${f(bw * .47)} ${f(-bh * .22)} L${f(bw * .45)} ${f(bh * .40)} C${f(bw * .43)} ${f(bh * .52)} ${f(-bw * .43)} ${f(bh * .52)} ${f(-bw * .45)} ${f(bh * .40)} Z" fill="url(#${uid}-bbody)" stroke="#64748b" stroke-width=".6"/>` +
        `<path d="M${f(-bw * .40)} ${f(-bh * .19)} C${f(-bw * .42)} ${f(-bh * .35)} ${f(bw * .42)} ${f(-bh * .35)} ${f(bw * .40)} ${f(-bh * .19)} L${f(bw * .39)} ${f(bh * .37)} C${f(bw * .37)} ${f(bh * .47)} ${f(-bw * .37)} ${f(bh * .47)} ${f(-bw * .39)} ${f(bh * .37)} Z" fill="#232a36" stroke="#475569" stroke-width=".55"/>` +
        // Segmented thermoformed EVA footbed pads + micro-traction tread grooves & raised gas-pedal seam
        `<path d="M${f(-bw * .34)} ${f(-bh * .06)} L${f(bw * .34)} ${f(-bh * .06)} M${f(-bw * .32)} ${f(bh * .23)} L${f(bw * .32)} ${f(bh * .23)}" stroke="#0f172a" stroke-opacity=".82" stroke-width="1.25" stroke-linecap="round"/>` +
        `<line x1="${f(-bw * .29)}" y1="${f(bh * .255)}" x2="${f(bw * .29)}" y2="${f(bh * .255)}" stroke="#64748b" stroke-opacity=".68" stroke-width=".75" stroke-linecap="round"/>` +
        `<line x1="${f(-bw * .27)}" y1="${f(bh * .32)}" x2="${f(bw * .27)}" y2="${f(bh * .32)}" stroke="#475569" stroke-opacity=".55" stroke-width=".75" stroke-dasharray="3.2 2.4"/>` +
        `<line x1="${f(-bw * .26)}" y1="${f(bh * .42)}" x2="${f(bw * .26)}" y2="${f(bh * .42)}" stroke="#64748b" stroke-opacity=".75" stroke-width=".9" stroke-linecap="round"/>` +
        // CORRECT Z-ORDER: Extruded brushed-aluminum Union Force outer heelcup collar drawn UNDER/OUTSIDE the highback!
        `<path d="M${f(-bw * .475)} ${f(-bh * .19)} C${f(-bw * .54)} ${f(-bh * .49)} ${f(bw * .54)} ${f(-bh * .49)} ${f(bw * .475)} ${f(-bh * .19)}" fill="none" stroke="url(#${uid}-bmetal)" stroke-width="5.2" stroke-linecap="round"/>` +
        `<path d="M${f(-bw * .46)} ${f(-bh * .21)} C${f(-bw * .51)} ${f(-bh * .46)} ${f(bw * .51)} ${f(-bh * .46)} ${f(bw * .46)} ${f(-bh * .21)}" fill="none" stroke="#ffffff" stroke-opacity=".82" stroke-width="1.15" stroke-linecap="round"/>` +
        `<circle cx="${f(-bw * .465)}" cy="${f(-bh * .19)}" r="2.35" fill="url(#${uid}-baccent)" stroke="#1e293b" stroke-width=".42"/>` +
        `<circle cx="${f(bw * .465)}" cy="${f(-bh * .19)}" r="2.35" fill="url(#${uid}-baccent)" stroke="#1e293b" stroke-width=".42"/>` +
        // Tall cupped asymmetric highback rising cleanly INSIDE & ABOVE the aluminum heelcup collar + inner-well shadow + EVA top lip!
        `<path d="M${f(-bw * .43)} ${f(-bh * .30)} C${f(-bw * .47)} ${f(-bh * .45)} ${f(bw * .47)} ${f(-bh * .45)} ${f(bw * .43)} ${f(-bh * .30)} Q0 ${f(-bh * .36)} ${f(-bw * .43)} ${f(-bh * .30)} Z" fill="#020617" fill-opacity=".48"/>` +
        `<path d="M${f(-bw * .45)} ${f(-bh * .31)} C${f(-bw * .53)} ${f(-bh * .57)} ${f(-bw * .24)} ${f(-bh * .67)} ${f(bw * .04)} ${f(-bh * .65)} C${f(bw * .33)} ${f(-bh * .63)} ${f(bw * .52)} ${f(-bh * .52)} ${f(bw * .45)} ${f(-bh * .31)} Q0 ${f(-bh * .45)} ${f(-bw * .45)} ${f(-bh * .31)} Z" fill="url(#${uid}-bcap)" stroke="#64748b" stroke-width=".6"/>` +
        `<path d="M${f(-bw * .37)} ${f(-bh * .34)} C${f(-bw * .41)} ${f(-bh * .51)} ${f(bw * .41)} ${f(-bh * .51)} ${f(bw * .37)} ${f(-bh * .34)} Q0 ${f(-bh * .42)} ${f(-bw * .37)} ${f(-bh * .34)} Z" fill="#020617" fill-opacity=".46"/>` +
        `<rect x="${f(-bw * .24)}" y="${f(-bh * .55)}" width="${f(bw * .155)}" height="${f(bh * .058)}" rx="1.5" fill="#020617" stroke="#64748b" stroke-width=".42"/>` +
        `<rect x="${f(bw * .085)}" y="${f(-bh * .55)}" width="${f(bw * .155)}" height="${f(bh * .058)}" rx="1.5" fill="#020617" stroke="#64748b" stroke-width=".42"/>` +
        `<line x1="0" y1="${f(-bh * .60)}" x2="0" y2="${f(-bh * .41)}" stroke="${accent}" stroke-opacity=".90" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M${f(-bw * .38)} ${f(-bh * .47)} C${f(-bw * .19)} ${f(-bh * .63)} ${f(bw * .21)} ${f(-bh * .62)} ${f(bw * .38)} ${f(-bh * .45)}" fill="none" stroke="#ffffff" stroke-opacity=".58" stroke-width="1.25" stroke-linecap="round"/>` +
        // Color-matched anodized forward-lean adjuster (FLAD) block at highback crest
        `<rect x="${f(-bw * .11)}" y="${f(-bh * .64)}" width="${f(bw * .22)}" height="${f(bh * .06)}" rx="1.6" fill="url(#${uid}-baccent-h)" stroke="#334155" stroke-width=".45"/>` +
        `<line x1="${f(-bw * .065)}" y1="${f(-bh * .622)}" x2="${f(bw * .065)}" y2="${f(-bh * .622)}" stroke="#ffffff" stroke-opacity=".72" stroke-width=".75"/>` +
        // Proportionate recessed center 4x2 mini-disc cavity (r = bw * .22 — zero oversized bullseye!) + 4 flanged washers & stainless bolts
        `<circle cx="0" cy="${f(bh * .085)}" r="${f(bw * .225)}" fill="#070a0f" stroke="${accent}" stroke-opacity=".78" stroke-width="1.05"/>` +
        `<circle cx="0" cy="${f(bh * .085)}" r="${f(bw * .19)}" fill="#2a3342" stroke="#94a3b8" stroke-width=".55"/>` +
        `<circle cx="0" cy="${f(bh * .085)}" r="${f(bw * .14)}" fill="#121722" stroke="#475569" stroke-width=".4"/>` +
        screw(-bw * .078, bh * .085 - bw * .074) + screw(bw * .078, bh * .085 - bw * .074) +
        screw(-bw * .078, bh * .085 + bw * .074) + screw(bw * .078, bh * .085 + bw * .074) +
        // Strong directional cast shadows beneath BOTH distinctly separated straps onto the EVA footbed
        `<path d="M${f(-bw * .44)} ${f(-bh * .16)} Q0 ${f(-bh * .22)} ${f(bw * .44)} ${f(-bh * .16)} L${f(bw * .44)} ${f(-bh * .06)} Q0 ${f(-bh * .11)} ${f(-bw * .44)} ${f(-bh * .06)} Z" fill="#020617" fill-opacity=".68"/>` +
        `<path d="M${f(-bw * .42)} ${f(bh * .39)} Q0 ${f(bh * .35)} ${f(bw * .42)} ${f(bh * .39)} L${f(bw * .40)} ${f(bh * .47)} Q0 ${f(bh * .50)} ${f(-bw * .40)} ${f(bh * .47)} Z" fill="#020617" fill-opacity=".56"/>` +
        // LATERALLY MIRRORED STRAP + RATCHET SUBGROUP (side=-1 front foot puts buckles on outer nose side; side=+1 back foot on outer tail side!)
        `<g transform="scale(${side} 1)">` +
          // Tapered contoured Exoframe 6.0 ankle strap anchored flush at ±bw * .48, arched rearward in 3D perspective + honeycomb ribs & forged ratchet
          `<path d="M${f(-bw * .48)} ${f(-bh * .20)} Q${f(-bw * .18)} ${f(-bh * .31)} 0 ${f(-bh * .295)} Q${f(bw * .18)} ${f(-bh * .31)} ${f(bw * .48)} ${f(-bh * .19)} L${f(bw * .48)} ${f(-bh * .095)} Q${f(bw * .18)} ${f(-bh * .115)} 0 ${f(-bh * .125)} Q${f(-bw * .18)} ${f(-bh * .115)} ${f(-bw * .48)} ${f(-bh * .095)} Z" fill="url(#${uid}-bcap)" stroke="#94a3b8" stroke-width=".7"/>` +
          `<rect x="${f(-bw * .24)}" y="${f(-bh * .245)}" width="${f(bw * .32)}" height="${f(bh * .072)}" rx="2.4" fill="#18202c" stroke="${accent}" stroke-opacity=".86" stroke-width=".95"/>` +
          `<line x1="${f(-bw * .14)}" y1="${f(-bh * .245)}" x2="${f(-bw * .14)}" y2="${f(-bh * .173)}" stroke="#475569" stroke-width="1.0"/>` +
          `<line x1="${f(-bw * .02)}" y1="${f(-bh * .245)}" x2="${f(-bw * .02)}" y2="${f(-bh * .173)}" stroke="#475569" stroke-width="1.0"/>` +
          `<path d="M${f(-bw * .38)} ${f(-bh * .24)} Q0 ${f(-bh * .29)} ${f(bw * .22)} ${f(-bh * .235)}" fill="none" stroke="#ffffff" stroke-opacity=".62" stroke-width="1.2" stroke-linecap="round"/>` +
          `<line x1="${f(bw * .10)}" y1="${f(-bh * .165)}" x2="${f(bw * .47)}" y2="${f(-bh * .155)}" stroke="#020617" stroke-width="3.6" stroke-dasharray="1.8 1.3"/>` +
          `<line x1="${f(bw * .10)}" y1="${f(-bh * .165)}" x2="${f(bw * .47)}" y2="${f(-bh * .155)}" stroke="#94a3b8" stroke-opacity=".45" stroke-width="1.15" stroke-dasharray="1.8 1.3"/>` +
          `<rect x="${f(bw * .17)}" y="${f(-bh * .235)}" width="${f(bw * .30)}" height="${f(bh * .11)}" rx="2.4" fill="url(#${uid}-bmetal-h)" stroke="#475569" stroke-width=".58"/>` +
          `<line x1="${f(bw * .21)}" y1="${f(-bh * .212)}" x2="${f(bw * .43)}" y2="${f(-bh * .212)}" stroke="#ffffff" stroke-opacity=".92" stroke-width="1.0" stroke-linecap="round"/>` +
          `<rect x="${f(bw * .23)}" y="${f(-bh * .184)}" width="${f(bw * .16)}" height="${f(bh * .034)}" rx=".8" fill="url(#${uid}-baccent-h)"/>` +
          // Contoured cupped TS 5.0 toe-cap strap hugging the curved front gas-pedal contour (+bh*.36..+.47) + flush outer toe ratchet
          `<path d="M${f(-bw * .44)} ${f(bh * .36)} Q0 ${f(bh * .315)} ${f(bw * .44)} ${f(bh * .36)} L${f(bw * .41)} ${f(bh * .45)} Q0 ${f(bh * .485)} ${f(-bw * .41)} ${f(bh * .45)} Z" fill="url(#${uid}-bcap)" stroke="#94a3b8" stroke-width=".65"/>` +
          `<rect x="${f(-bw * .20)}" y="${f(bh * .378)}" width="${f(bw * .24)}" height="${f(bh * .045)}" rx="1.6" fill="#18202c" stroke="#64748b" stroke-width=".52"/>` +
          `<path d="M${f(-bw * .30)} ${f(bh * .378)} Q0 ${f(bh * .352)} ${f(bw * .16)} ${f(bh * .378)}" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.05" stroke-linecap="round"/>` +
          `<line x1="${f(bw * .08)}" y1="${f(bh * .405)}" x2="${f(bw * .42)}" y2="${f(bh * .405)}" stroke="#020617" stroke-width="2.8" stroke-dasharray="1.5 1.2"/>` +
          `<rect x="${f(bw * .17)}" y="${f(bh * .362)}" width="${f(bw * .245)}" height="${f(bh * .082)}" rx="2.0" fill="url(#${uid}-bmetal-h)" stroke="#475569" stroke-width=".5"/>` +
          `<line x1="${f(bw * .20)}" y1="${f(bh * .381)}" x2="${f(bw * .385)}" y2="${f(bh * .381)}" stroke="#ffffff" stroke-opacity=".88" stroke-width=".85" stroke-linecap="round"/>` +
          `<rect x="${f(bw * .22)}" y="${f(bh * .406)}" width="${f(bw * .125)}" height="${f(bh * .025)}" rx=".6" fill="url(#${uid}-baccent-h)"/>` +
        '</g>' +
      '</g>';
    // Authentic natural duck stance (+15° front with outer nose-side ratchets, -12° back with outer tail-side ratchets)!
    return drawSbFloorCast(x0 + len * .33, 15) + drawSbFloorCast(x0 + len * .67, -12) +
           drawSbBinding(x0 + len * .33, 15, -1) + drawSbBinding(x0 + len * .67, -12, 1);
  }

  if (!showBindings) return '';

  // TRUE-SCALE FLAT-MOUNTED TWO-PIECE MARKER GRIFFON 13 (NO rental demo track — bare customer wrap shines cleanly underfoot!)
  // Wide Triple Pivot Elite toe (~74 mm) vs narrower, longer Inter-Pivot heel turret + tightly tucked retracted brake arms!
  const w = Math.min(hWaist * .88, 20.5);
  const xToe = x0 + len * .435;
  const xHeel = x0 + len * .622;
  // Tightly tucked retracted ski brakes hugging the waist steel edges (just 2.6u clearance — zero wide handlebar flare!)
  const brakeY = Math.max(w * 1.08, hWaist + 2.6);
  // Subtle recessed dark-anodized mounting screw sockets (real Marker 4-bolt baseplate pattern, never bright cartoon rivets!)
  const boltSocket = (bx, by) =>
    `<circle cx="${f(bx)}" cy="${f(by)}" r="1.45" fill="#05080d" stroke="#334155" stroke-width=".35"/>` +
    `<circle cx="${f(bx)}" cy="${f(by)}" r=".55" fill="#64748b" fill-opacity=".55"/>`;
  // Subtle left/right key-light variation so the ski pair's bindings never look pixel-cloned
  const hiOp = boardIdx === 1 ? '.52' : '.74';
  const rimOp = boardIdx === 1 ? '.38' : '.56';

  return `<g filter="url(#${uid}-bshadow)">` +
    // ---- A. MARKER GRIFFON 13 TRIPLE-PIVOT ELITE TOE PIECE (wide T-bar barrel + explicit cast shadow + high-contrast ivory PTFE AFD!) ----
    // Offset directional studio cast shadow thrown by the tall Triple-Pivot T-bar & wings across the topsheet (separates black bindings on dark carbon!)
    `<path d="M${f(xToe - 14.5)} ${f(cy - w * 1.18)} L${f(xToe + 18.0)} ${f(cy - w * .98)} L${f(xToe + 27.5)} ${f(cy - w * .52)} L${f(xToe + 26.5)} ${f(cy + w * .38)} L${f(xToe - 14.0)} ${f(cy + w * .88)} Z" fill="#020617" fill-opacity=".40"/>` +
    // Tight dark ambient-occlusion contact gasket where toe chassis bolts flush onto the topsheet
    `<path d="M${f(xToe - 20.2)} ${f(cy - w * .56)} L${f(xToe - 11.4)} ${f(cy - w * 1.04)} L${f(xToe + 12.6)} ${f(cy - w * .94)} L${f(xToe + 23.0)} ${f(cy - w * .68)} L${f(xToe + 24.6)} ${f(cy - w * .48)} L${f(xToe + 24.6)} ${f(cy + w * .48)} L${f(xToe + 23.0)} ${f(cy + w * .68)} L${f(xToe + 12.6)} ${f(cy + w * .94)} L${f(xToe - 11.4)} ${f(cy + w * 1.04)} L${f(xToe - 20.2)} ${f(cy + w * .56)} Z" fill="#020617" fill-opacity=".56"/>` +
    // Tapered composite base chassis + 4 recessed baseplate mounting bolt wells
    `<path d="M${f(xToe - 19)} ${f(cy - w * .52)} L${f(xToe - 11)} ${f(cy - w * .96)} L${f(xToe + 12)} ${f(cy - w * .86)} L${f(xToe + 22)} ${f(cy - w * .62)} L${f(xToe + 23.5)} ${f(cy - w * .44)} L${f(xToe + 23.5)} ${f(cy + w * .44)} L${f(xToe + 22)} ${f(cy + w * .62)} L${f(xToe + 12)} ${f(cy + w * .86)} L${f(xToe - 11)} ${f(cy + w * .96)} L${f(xToe - 19)} ${f(cy + w * .52)} Z" fill="url(#${uid}-bbody)" stroke="#475569" stroke-width=".5"/>` +
    boltSocket(xToe - 15.6, cy - w * .42) + boltSocket(xToe - 15.6, cy + w * .42) +
    boltSocket(xToe + 19.6, cy - w * .50) + boltSocket(xToe + 19.6, cy + w * .50) +
    // Machined front nose DIN adjustment screw collar (iconic Marker Griffon front bolt!)
    `<rect x="${f(xToe - 21.8)}" y="${f(cy - 2.4)}" width="3.4" height="4.8" rx=".9" fill="url(#${uid}-bmetal)" stroke="#1e293b" stroke-width=".35"/>` +
    `<line x1="${f(xToe - 20.8)}" y1="${f(cy)}" x2="${f(xToe - 19.1)}" y2="${f(cy)}" stroke="#0f172a" stroke-width=".58"/>` +
    // Wide transverse horizontal Triple-Pivot spring barrel across the front (unmistakable wide T-bar silhouette: w * 2.24!)
    `<rect x="${f(xToe - 15.4)}" y="${f(cy - w * 1.12)}" width="15.8" height="${f(w * 2.24)}" rx="3.2" fill="url(#${uid}-bcap)" stroke="#94a3b8" stroke-opacity=".75" stroke-width=".55"/>` +
    `<line x1="${f(xToe - 12.6)}" y1="${f(cy - w * .96)}" x2="${f(xToe - 12.6)}" y2="${f(cy + w * .96)}" stroke="#ffffff" stroke-opacity="${rimOp}" stroke-width="1.05" stroke-linecap="round"/>` +
    `<line x1="${f(xToe - 5.5)}" y1="${f(cy - w * .98)}" x2="${f(xToe - 5.5)}" y2="${f(cy + w * .98)}" stroke="#020617" stroke-opacity=".48" stroke-width=".8"/>` +
    `<line x1="${f(xToe - 1.2)}" y1="${f(cy - w * .96)}" x2="${f(xToe - 1.2)}" y2="${f(cy + w * .96)}" stroke="#020617" stroke-opacity=".68" stroke-width=".85"/>` +
    // Side anodized color-matched cylindrical spring end-caps with crisp chamfer glint
    `<rect x="${f(xToe - 13.0)}" y="${f(cy - w * 1.20)}" width="10.8" height="3.3" rx=".9" fill="url(#${uid}-baccent-h)" stroke="#334155" stroke-width=".35"/>` +
    `<rect x="${f(xToe - 13.0)}" y="${f(cy + w * 1.20 - 3.3)}" width="10.8" height="3.3" rx=".9" fill="url(#${uid}-baccent-h)" stroke="#334155" stroke-width=".35"/>` +
    // Authentic dark satin glass-filled nylon dual toe wings + crisp key-lit bevels & anodized outer chamfer inlay
    `<path d="M${f(xToe - 0.8)} ${f(cy - w * 1.06)} L${f(xToe + 9.2)} ${f(cy - w * .95)} L${f(xToe + 18.0)} ${f(cy - w * .56)} L${f(xToe + 14.0)} ${f(cy - w * .34)} L${f(xToe + 8.0)} ${f(cy - w * .60)} L${f(xToe - 1.8)} ${f(cy - w * .64)} Z" fill="url(#${uid}-bcap)" stroke="#64748b" stroke-width=".52"/>` +
    `<path d="M${f(xToe - 0.8)} ${f(cy + w * 1.06)} L${f(xToe + 9.2)} ${f(cy + w * .95)} L${f(xToe + 18.0)} ${f(cy + w * .56)} L${f(xToe + 14.0)} ${f(cy + w * .34)} L${f(xToe + 8.0)} ${f(cy + w * .60)} L${f(xToe - 1.8)} ${f(cy + w * .64)} Z" fill="url(#${uid}-bcap)" stroke="#64748b" stroke-width=".52"/>` +
    `<path d="M${f(xToe + 1.2)} ${f(cy - w * .92)} L${f(xToe + 8.8)} ${f(cy - w * .83)} L${f(xToe + 14.0)} ${f(cy - w * .59)}" fill="none" stroke="${accent}" stroke-opacity=".88" stroke-width="1.25" stroke-linecap="round"/>` +
    `<path d="M${f(xToe + 1.2)} ${f(cy + w * .92)} L${f(xToe + 8.8)} ${f(cy + w * .83)} L${f(xToe + 14.0)} ${f(cy + w * .59)}" fill="none" stroke="${accent}" stroke-opacity=".88" stroke-width="1.25" stroke-linecap="round"/>` +
    // Subtle machined steel inner boot-toe contact roller tips + wing pivot hex pins
    `<line x1="${f(xToe + 14.6)}" y1="${f(cy - w * .40)}" x2="${f(xToe + 17.6)}" y2="${f(cy - w * .55)}" stroke="#e2e8f0" stroke-opacity="${hiOp}" stroke-width="1.25" stroke-linecap="round"/>` +
    `<line x1="${f(xToe + 14.6)}" y1="${f(cy + w * .40)}" x2="${f(xToe + 17.6)}" y2="${f(cy + w * .55)}" stroke="#e2e8f0" stroke-opacity="${hiOp}" stroke-width="1.25" stroke-linecap="round"/>` +
    `<circle cx="${f(xToe + 4.4)}" cy="${f(cy - w * .80)}" r="1.25" fill="#05080d" stroke="#64748b" stroke-width=".35"/>` +
    `<circle cx="${f(xToe + 4.4)}" cy="${f(cy + w * .80)}" r="1.25" fill="#05080d" stroke="#64748b" stroke-width=".35"/>` +
    `<path d="M${f(xToe + 0.5)} ${f(cy + w * .98)} L${f(xToe + 9.0)} ${f(cy + w * .88)} L${f(xToe + 16.8)} ${f(cy + w * .55)}" fill="none" stroke="#ffffff" stroke-opacity="${rimOp}" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>` +
    // Central contoured nose bridge with lifted top chamfer plane + color-matched accent bar + crisp recessed DIN scale window
    `<path d="M${f(xToe - 19.6)} ${f(cy - w * .38)} L${f(xToe + 8.4)} ${f(cy - w * .46)} L${f(xToe + 11.4)} ${f(cy - w * .30)} L${f(xToe + 11.4)} ${f(cy + w * .30)} L${f(xToe + 8.4)} ${f(cy + w * .46)} L${f(xToe - 19.6)} ${f(cy + w * .38)} Z" fill="url(#${uid}-bcap)" stroke="#64748b" stroke-width=".5"/>` +
    `<rect x="${f(xToe - 18.4)}" y="${f(cy - w * .28)}" width="3.8" height="${f(w * .56)}" rx=".9" fill="url(#${uid}-baccent)"/>` +
    `<line x1="${f(xToe - 16.8)}" y1="${f(cy + w * .34)}" x2="${f(xToe + 7.2)}" y2="${f(cy + w * .40)}" stroke="#ffffff" stroke-opacity="${rimOp}" stroke-width=".9" stroke-linecap="round"/>` +
    `<rect x="${f(xToe - 11.8)}" y="${f(cy - w * .23)}" width="14.0" height="${f(w * .46)}" rx="1.1" fill="#05080d" stroke="#94a3b8" stroke-opacity=".62" stroke-width=".45"/>` +
    `<line x1="${f(xToe - 9.4)}" y1="${f(cy - w * .16)}" x2="${f(xToe - 9.4)}" y2="${f(cy + w * .16)}" stroke="#cbd5e1" stroke-opacity=".80" stroke-width=".45" stroke-dasharray="1.0 0.9"/>` +
    `<line x1="${f(xToe - 4.4)}" y1="${f(cy - w * .16)}" x2="${f(xToe - 4.4)}" y2="${f(cy + w * .16)}" stroke="#94a3b8" stroke-opacity=".55" stroke-width=".38" stroke-dasharray="1.0 0.9"/>` +
    `<rect x="${f(xToe - 7.6)}" y="${f(cy - .55)}" width="6.2" height="1.1" rx=".35" fill="${accent}"/>` +
    // Undercut shadow gap separating AFD from wings + unmistakable high-contrast satin-ivory PTFE AFD gliding plate + brushed stainless leading lip!
    `<line x1="${f(xToe + 12.6)}" y1="${f(cy - w * .68)}" x2="${f(xToe + 12.6)}" y2="${f(cy + w * .68)}" stroke="#020617" stroke-width="1.3"/>` +
    `<rect x="${f(xToe + 13.5)}" y="${f(cy - w * .66)}" width="10.2" height="${f(w * 1.32)}" rx="1.1" fill="#2b3340" stroke="#64748b" stroke-width=".45"/>` +
    `<rect x="${f(xToe + 13.8)}" y="${f(cy - w * .61)}" width="2.4" height="${f(w * 1.22)}" rx=".45" fill="url(#${uid}-bmetal)"/>` +
    `<rect x="${f(xToe + 16.5)}" y="${f(cy - w * .56)}" width="6.6" height="${f(w * 1.12)}" rx=".55" fill="#e2e8f0" fill-opacity=".82" stroke="#94a3b8" stroke-width=".35"/>` +
    `<line x1="${f(xToe + 14.7)}" y1="${f(cy - w * .54)}" x2="${f(xToe + 14.7)}" y2="${f(cy + w * .54)}" stroke="#ffffff" stroke-opacity="${hiOp}" stroke-width=".72"/>` +
    `<line x1="${f(xToe + 18.6)}" y1="${f(cy - w * .48)}" x2="${f(xToe + 18.6)}" y2="${f(cy + w * .48)}" stroke="#64748b" stroke-opacity=".55" stroke-width=".48"/>` +
    `<line x1="${f(xToe + 21.0)}" y1="${f(cy - w * .48)}" x2="${f(xToe + 21.0)}" y2="${f(cy + w * .48)}" stroke="#64748b" stroke-opacity=".55" stroke-width=".48"/>` +

    // ---- B. TIGHTLY TUCKED RETRACTED MARKER BRAKES (HUGGING WAIST STEEL EDGES) + RIBBED RUBBER STOMP PEDAL ----
    // Pinned barrel hinge blocks bolted cleanly to the front edge of the stomp pedal carriage
    `<rect x="${f(xHeel - 19.2)}" y="${f(cy - w * .82)}" width="8.4" height="3.8" rx="1.0" fill="url(#${uid}-bcap)" stroke="#64748b" stroke-width=".42"/>` +
    `<rect x="${f(xHeel - 19.2)}" y="${f(cy + w * .82 - 3.8)}" width="8.4" height="3.8" rx="1.0" fill="url(#${uid}-bcap)" stroke="#64748b" stroke-width=".42"/>` +
    // Dual retracted steel brake arms hugging tightly alongside the heel track (no wide flaring past the tail!) + tight contact shadow beneath rods
    `<path d="M${f(xHeel - 15.2)} ${f(cy - w * .68)} L${f(xHeel - 10.5)} ${f(cy - brakeY)} L${f(xHeel + 13.5)} ${f(cy - brakeY)} L${f(xHeel + 22.0)} ${f(cy - brakeY * .91)}" fill="none" stroke="#020617" stroke-opacity=".82" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M${f(xHeel - 15.2)} ${f(cy + w * .68)} L${f(xHeel - 10.5)} ${f(cy + brakeY)} L${f(xHeel + 13.5)} ${f(cy + brakeY)} L${f(xHeel + 22.0)} ${f(cy + brakeY * .91)}" fill="none" stroke="#020617" stroke-opacity=".82" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M${f(xHeel - 15.2)} ${f(cy - w * .68)} L${f(xHeel - 10.5)} ${f(cy - brakeY)} L${f(xHeel + 13.5)} ${f(cy - brakeY)} L${f(xHeel + 22.0)} ${f(cy - brakeY * .91)}" fill="none" stroke="url(#${uid}-bmetal)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M${f(xHeel - 15.2)} ${f(cy + w * .68)} L${f(xHeel - 10.5)} ${f(cy + brakeY)} L${f(xHeel + 13.5)} ${f(cy + brakeY)} L${f(xHeel + 22.0)} ${f(cy + brakeY * .91)}" fill="none" stroke="url(#${uid}-bmetal)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${f(xHeel - 14.8)}" cy="${f(cy - w * .69)}" r="1.4" fill="url(#${uid}-bmetal)" stroke="#1e293b" stroke-width=".35"/>` +
    `<circle cx="${f(xHeel - 14.8)}" cy="${f(cy + w * .69)}" r="1.4" fill="url(#${uid}-bmetal)" stroke="#1e293b" stroke-width=".35"/>` +
    // Sleek inward-tucked matte-rubber brake spade tips right beside the heel track (angled inward ∓7°)
    `<rect x="${f(xHeel + 13.0)}" y="${f(cy - brakeY * .95 - 2.0)}" width="12.5" height="4.0" rx="1.2" transform="rotate(7 ${f(xHeel + 19)} ${f(cy - brakeY * .94)})" fill="url(#${uid}-brubber)" stroke="#64748b" stroke-width=".48"/>` +
    `<rect x="${f(xHeel + 13.0)}" y="${f(cy + brakeY * .95 - 2.0)}" width="12.5" height="4.0" rx="1.2" transform="rotate(-7 ${f(xHeel + 19)} ${f(cy + brakeY * .94)})" fill="url(#${uid}-brubber)" stroke="#64748b" stroke-width=".48"/>` +
    // Prominent ribbed rubber stomp/brake pedal sitting cleanly forward of the Inter-Pivot heel tower
    `<rect x="${f(xHeel - 20.5)}" y="${f(cy - w * .66)}" width="17.5" height="${f(w * 1.32)}" rx="2.2" fill="url(#${uid}-brubber)" stroke="#475569" stroke-width=".48"/>` +
    `<line x1="${f(xHeel - 16.8)}" y1="${f(cy - w * .48)}" x2="${f(xHeel - 16.8)}" y2="${f(cy + w * .48)}" stroke="#64748b" stroke-width=".85" stroke-linecap="round"/>` +
    `<line x1="${f(xHeel - 13.0)}" y1="${f(cy - w * .52)}" x2="${f(xHeel - 13.0)}" y2="${f(cy + w * .52)}" stroke="#64748b" stroke-width=".85" stroke-linecap="round"/>` +
    `<line x1="${f(xHeel - 9.2)}" y1="${f(cy - w * .48)}" x2="${f(xHeel - 9.2)}" y2="${f(cy + w * .48)}" stroke="#64748b" stroke-width=".85" stroke-linecap="round"/>` +

    // ---- C. NARROWER, LONGER INTER-PIVOT STEP-IN HEEL TURRET + ELONGATED ~70MM TOWER CAST SHADOW ----
    // Offset directional studio cast shadow thrown by the tall narrow heel tower + rear step-in lever (sells real Z-height!)
    `<path d="M${f(xHeel + 3.0)} ${f(cy - w * .80)} L${f(xHeel + 62.0)} ${f(cy - w * .66)} Q${f(xHeel + 66.5)} ${f(cy - w * .08)} ${f(xHeel + 60.0)} ${f(cy + w * .50)} L${f(xHeel + 2.0)} ${f(cy + w * .62)} Z" fill="#020617" fill-opacity=".38"/>` +
    // Tight dark ambient-occlusion contact gasket where heel track bolts flush onto the topsheet
    `<path d="M${f(xHeel - 5.2)} ${f(cy - w * .72)} L${f(xHeel + 55.0)} ${f(cy - w * .64)} Q${f(xHeel + 61.5)} ${f(cy)} ${f(xHeel + 55.0)} ${f(cy + w * .64)} L${f(xHeel - 5.2)} ${f(cy + w * .72)} Z" fill="#020617" fill-opacity=".56"/>` +
    // Longer exposed serrated slide track base + twin brushed-stainless rails + rear mounting bolt sockets
    `<path d="M${f(xHeel - 4)} ${f(cy - w * .66)} L${f(xHeel + 54)} ${f(cy - w * .58)} Q${f(xHeel + 60)} ${f(cy)} ${f(xHeel + 54)} ${f(cy + w * .58)} L${f(xHeel - 4)} ${f(cy + w * .66)} Z" fill="url(#${uid}-bbody)" stroke="#475569" stroke-width=".48"/>` +
    `<rect x="${f(xHeel + 1)}" y="${f(cy - w * .56)}" width="50" height="1.9" rx=".75" fill="url(#${uid}-bmetal-h)"/>` +
    `<rect x="${f(xHeel + 1)}" y="${f(cy + w * .56 - 1.9)}" width="50" height="1.9" rx=".75" fill="url(#${uid}-bmetal-h)"/>` +
    boltSocket(xHeel + 52.8, cy - w * .38) + boltSocket(xHeel + 52.8, cy + w * .38) +
    // Narrower sculpted carbon-nylon heel tower shell (w * .52 vs wide toe T-bar w * 2.24!) + color-matched side trim & lifted key-edge bevel
    `<path d="M${f(xHeel)} ${f(cy - w * .52)} L${f(xHeel + 33)} ${f(cy - w * .48)} L${f(xHeel + 40)} ${f(cy - w * .34)} L${f(xHeel + 40)} ${f(cy + w * .34)} L${f(xHeel + 33)} ${f(cy + w * .48)} L${f(xHeel)} ${f(cy + w * .52)} Z" fill="url(#${uid}-bcap)" stroke="#94a3b8" stroke-opacity=".70" stroke-width=".5"/>` +
    `<rect x="${f(xHeel + 9.0)}" y="${f(cy - w * .44)}" width="19" height="2.0" rx=".75" fill="url(#${uid}-baccent-h)"/>` +
    `<rect x="${f(xHeel + 9.0)}" y="${f(cy + w * .44 - 2.0)}" width="19" height="2.0" rx=".75" fill="url(#${uid}-baccent-h)"/>` +
    `<line x1="${f(xHeel + 2.5)}" y1="${f(cy + w * .44)}" x2="${f(xHeel + 32.5)}" y2="${f(cy + w * .40)}" stroke="#ffffff" stroke-opacity="${rimOp}" stroke-width=".95" stroke-linecap="round"/>` +
    // Protruding brushed-titanium front boot-heel hold-down jaw overlapping rear of ribbed stomp pedal
    `<path d="M${f(xHeel - 5.2)} ${f(cy - w * .46)} L${f(xHeel + 6.5)} ${f(cy - w * .52)} L${f(xHeel + 6.5)} ${f(cy + w * .52)} L${f(xHeel - 5.2)} ${f(cy + w * .46)} Z" fill="url(#${uid}-bmetal)" stroke="#334155" stroke-width=".45"/>` +
    `<line x1="${f(xHeel - 1.2)}" y1="${f(cy - w * .40)}" x2="${f(xHeel - 1.2)}" y2="${f(cy + w * .40)}" stroke="#ffffff" stroke-opacity="${hiOp}" stroke-width=".8"/>` +
    // Crisp recessed center DIN spine + color-matched DIN indicator bar
    `<rect x="${f(xHeel + 10.0)}" y="${f(cy - w * .20)}" width="16.5" height="${f(w * .40)}" rx="1.1" fill="#05080d" stroke="#94a3b8" stroke-opacity=".58" stroke-width=".42"/>` +
    `<rect x="${f(xHeel + 13.0)}" y="${f(cy - .55)}" width="8.5" height="1.1" rx=".35" fill="${accent}"/>` +
    // Elongated flared sculpted rear step-in / pole-release lever (extending cleanly out to xHeel + 58!)
    `<path d="M${f(xHeel + 28)} ${f(cy - w * .38)} L${f(xHeel + 53)} ${f(cy - w * .29)} Q${f(xHeel + 58.5)} ${f(cy)} ${f(xHeel + 53)} ${f(cy + w * .29)} L${f(xHeel + 28)} ${f(cy + w * .38)} Z" fill="url(#${uid}-bmetal)" stroke="#334155" stroke-width=".45"/>` +
    `<rect x="${f(xHeel + 35)}" y="${f(cy - w * .21)}" width="15.0" height="${f(w * .42)}" rx="1.2" fill="#0f141d" stroke="#64748b" stroke-width=".38"/>` +
    `<line x1="${f(xHeel + 38.8)}" y1="${f(cy - w * .15)}" x2="${f(xHeel + 38.8)}" y2="${f(cy + w * .15)}" stroke="#cbd5e1" stroke-width=".65"/>` +
    `<line x1="${f(xHeel + 42.4)}" y1="${f(cy - w * .15)}" x2="${f(xHeel + 42.4)}" y2="${f(cy + w * .15)}" stroke="#cbd5e1" stroke-width=".65"/>` +
    `<line x1="${f(xHeel + 46.0)}" y1="${f(cy - w * .15)}" x2="${f(xHeel + 46.0)}" y2="${f(cy + w * .15)}" stroke="#cbd5e1" stroke-width=".65"/>` +
  '</g>';
}

// Curated pro ski/snowboard typography presets (all support full PL/DE/FR/IT diacritics via Google Fonts)
const STUDIO_FONTS = [
  { id: 'Montserrat', label: 'Montserrat', family: "'Montserrat', sans-serif", weight: 800, style: 'Modern' },
  { id: 'Anton', label: 'Anton', family: "'Anton', sans-serif", weight: 400, style: 'Race' },
  { id: 'Oswald', label: 'Oswald', family: "'Oswald', sans-serif", weight: 700, style: 'Freeride' },
  { id: 'Bebas Neue', label: 'Bebas Neue', family: "'Bebas Neue', sans-serif", weight: 400, style: 'Park' },
  { id: 'Syncopate', label: 'Syncopate', family: "'Syncopate', sans-serif", weight: 700, style: 'Cyber' },
  { id: 'Playfair Display', label: 'Playfair', family: "'Playfair Display', serif", weight: 800, style: 'Alpine' },
  { id: 'Caveat Brush', label: 'Brush', family: "'Caveat Brush', cursive", weight: 400, style: 'Street' },
  { id: 'JetBrains Mono', label: 'JetBrains', family: "'JetBrains Mono', monospace", weight: 700, style: 'Tech' },
];
const STUDIO_FONT_MAP = Object.fromEntries(STUDIO_FONTS.map((f) => [f.id, f]));

function normalizeStudio(customImgUrl, studio) {
  const s = studio && typeof studio === 'object' ? studio : {};
  const url = String(s.imageUrl || customImgUrl || '').trim();
  const num = (v, def, lo, hi) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
  };
  return {
    imageUrl: url,
    imgW: num(s.imgW, 1200, 1, 20000),
    imgH: num(s.imgH, 1200, 1, 20000),
    bgMode: s.bgMode === 'solid' ? 'solid' : 'pattern',
    bgColor: HEX.test(s.bgColor || '') ? s.bgColor : '#0f172a',
    pairMode: s.pairMode === 'mirror' || s.pairMode === 'panorama' ? s.pairMode : 'identical',
    fit: s.fit === 'contain' ? 'contain' : 'cover',
    scale: num(s.scale, 1, 0.25, 3.0),
    panX: num(s.panX, 0, -100, 100),
    panY: num(s.panY, 0, -100, 100),
    rotate: num(s.rotate, 0, -180, 180),
    opacity: num(s.opacity, 1, 0.15, 1),
    tone: ['alpine', 'bw', 'vintage'].includes(s.tone) ? s.tone : 'none',
    brightness: num(s.brightness, 0, -35, 35),
    saturation: num(s.saturation, 0, -100, 60),
    accentHex: HEX.test(s.accentHex || '') ? s.accentHex : '',
    text: String(s.text || '').slice(0, 32),
    font: STUDIO_FONT_MAP[s.font] ? s.font : (s.font === 'Permanent Marker' ? 'Caveat Brush' : 'Anton'),
    textDir: ['vertical', 'stacked', 'horizontal'].includes(s.textDir) ? s.textDir : 'vertical',
    textTarget: ['both', 'left', 'right'].includes(s.textTarget) ? s.textTarget : 'both',
    textSize: num(s.textSize, 26, 10, 68),
    textPosY: num(s.textPosY, 26, 8, 92),
    textColor: HEX.test(s.textColor || '') ? s.textColor : '#ffffff',
    textStroke: ['none', 'dark', 'light'].includes(s.textStroke) ? s.textStroke : 'dark',
    textSpacing: num(s.textSpacing, 2, 0, 14),
    showSafeZone: !!s.showSafeZone,
    imgLum: typeof s.imgLum === 'number' && Number.isFinite(s.imgLum) ? Math.max(0, Math.min(1, s.imgLum)) : null,
  };
}

function studioToneFilterDef(uid, st) {
  if (!st.imageUrl) return '';
  const hasAdj = st.tone !== 'none' || st.brightness !== 0 || st.saturation !== 0;
  if (!hasAdj) return '';
  let sat = 1 + st.saturation / 100;
  let slope = 1 + st.brightness / 100;
  let intercept = 0;
  let tint = '';
  if (st.tone === 'alpine') {
    sat *= 1.16;
    slope *= 1.14;
    intercept = -0.06;
  } else if (st.tone === 'bw') {
    sat = 0;
    slope *= 1.18;
    intercept = -0.07;
  } else if (st.tone === 'vintage') {
    // Contrast-preserving warm film stock (no black-level lift / no muddy brown tails!)
    sat *= 0.84;
    slope *= 1.07;
    intercept = -0.025;
    tint = '<feColorMatrix type="matrix" values="1.05 0.03 0 0 0  0.01 1.01 0.01 0 0  0 0.01 0.90 0 0  0 0 0 1 0"/>';
  }
  sat = Math.max(0, sat).toFixed(2);
  const sl = Math.max(0.4, slope).toFixed(2);
  const ic = intercept.toFixed(3);
  return (
    `<filter id="${uid}-arttone" x="-10%" y="-10%" width="120%" height="120%">` +
      `<feColorMatrix type="saturate" values="${sat}"/>` +
      `<feComponentTransfer><feFuncR type="linear" slope="${sl}" intercept="${ic}"/><feFuncG type="linear" slope="${sl}" intercept="${ic}"/><feFuncB type="linear" slope="${sl}" intercept="${ic}"/></feComponentTransfer>` +
      tint +
    '</filter>'
  );
}

// Renders uploaded customer photo/logo cleanly in TRUE SCREEN-UPRIGHT coordinates (never rotated sideways, never stretched!),
// supporting Identical / Mirror / Panorama pair spanning + smooth Scale, Pan X/Y, Rotate, Opacity & Print Tone!
function studioArtworkLayer(uid, st, boardIdx, equipment, x0, cy, len, hLocal, portrait) {
  if (!st.imageUrl) return '';
  const f = (n) => n.toFixed(2);
  const cx = x0 + len / 2;
  const boardW = 2 * hLocal;
  const boardH = len;
  const gap = 20; // exact match to skiGap = 20 in previewLayout so Panorama horizon aligns pixel-perfectly!
  const isPano = equipment === 'ski' && st.pairMode === 'panorama';
  const targetW = isPano ? (boardW * 2 + gap) : boardW;
  const targetH = boardH;
  const aspect = st.imgW / st.imgH;

  let drawW, drawH;
  if (st.fit === 'contain') {
    const padW = targetW * 0.86, padH = targetH * 0.86;
    if (aspect > padW / padH) { drawW = padW; drawH = padW / aspect; }
    else { drawH = padH; drawW = padH * aspect; }
  } else {
    if (aspect > targetW / targetH) { drawH = targetH; drawW = targetH * aspect; }
    else { drawW = targetW; drawH = targetW / aspect; }
  }
  drawW *= st.scale;
  drawH *= st.scale;

  // In portrait rotate(90), boardIdx=1 (larger cy) is SCREEN-LEFT ski, boardIdx=0 (smaller cy) is SCREEN-RIGHT ski.
  const isLeftSki = portrait ? boardIdx === 1 : boardIdx === 0;
  let tx = (st.panX / 100) * (boardW * 0.85);
  const ty = (st.panY / 100) * (boardH * 0.45);
  if (isPano) {
    tx += isLeftSki ? (boardW + gap) / 2 : -(boardW + gap) / 2;
  }
  const mirrorTx = equipment === 'ski' && st.pairMode === 'mirror' && !isLeftSki ? ' scale(-1 1)' : '';
  const uprightTx = portrait ? `translate(${f(cx)} ${f(cy)}) rotate(-90)` : `translate(${f(cx)} ${f(cy)})`;
  const hasTone = st.tone !== 'none' || st.brightness !== 0 || st.saturation !== 0;
  const filterAttr = hasTone ? ` filter="url(#${uid}-arttone)"` : '';
  const opAttr = st.opacity < 0.99 ? ` opacity="${st.opacity.toFixed(2)}"` : '';

  return (
    `<g transform="${uprightTx}"${opAttr}>` +
      `<g transform="translate(${f(tx)} ${f(ty)})${mirrorTx} rotate(${f(st.rotate)})"${filterAttr}>` +
        `<image href="${esc(st.imageUrl)}" x="${f(-drawW / 2)}" y="${f(-drawH / 2)}" width="${f(drawW)}" height="${f(drawH)}" preserveAspectRatio="none"/>` +
      '</g>' +
    '</g>'
  );
}

// Renders custom ski/snowboard typography INSIDE the topsheet clip (under PBT weave, grain, clearcoat sheen & bindings!)
let _txtMeasureCtx = null;
function measureStudioTextWidth(str, fontDef, fs, spacing) {
  const chars = [...str];
  const tracking = Math.max(0, chars.length - 1) * (spacing * 0.55);
  if (typeof document !== 'undefined') {
    if (!_txtMeasureCtx) {
      const c = document.createElement('canvas');
      _txtMeasureCtx = c.getContext && c.getContext('2d');
    }
    if (_txtMeasureCtx) {
      _txtMeasureCtx.font = `${fontDef.weight} ${fs}px ${fontDef.family}`;
      const w = _txtMeasureCtx.measureText(str).width;
      if (w > 0) return w + tracking;
    }
  }
  return chars.length * fs * 0.62 + tracking;
}

function studioTextLayer(st, boardIdx, equipment, x0, cy, len, hLocal, portrait) {
  const txt = st.text.trim();
  if (!txt) return '';
  const isLeftSki = portrait ? boardIdx === 1 : boardIdx === 0;
  if (equipment === 'ski') {
    if (st.textTarget === 'left' && !isLeftSki) return '';
    if (st.textTarget === 'right' && isLeftSki) return '';
  }
  const f = (n) => n.toFixed(1);
  const fontDef = STUDIO_FONT_MAP[st.font] || STUDIO_FONTS[0];
  const cx = x0 + len / 2;
  const uprightTx = portrait ? `translate(${f(cx)} ${f(cy)}) rotate(-90)` : `translate(${f(cx)} ${f(cy)})`;
  // Scale font size naturally between skis (~68u wide) and snowboards (~150u wide)
  const sizeScale = equipment === 'snowboard' ? 1.55 : 0.92;
  const fs = st.textSize * sizeScale;
  const posV = ((st.textPosY / 100) - 0.5) * len;
  const strokeCol = st.textStroke === 'dark' ? '#090d16' : st.textStroke === 'light' ? '#ffffff' : 'none';
  const strokeW = st.textStroke === 'none' ? 0 : Math.max(1.8, fs * 0.14);
  const strokeAttrs = st.textStroke === 'none'
    ? ''
    : ` stroke="${strokeCol}" stroke-width="${f(strokeW)}" stroke-linejoin="round" paint-order="stroke fill"`;
  const baseAttrs = `fill="${st.textColor}" font-family="${fontDef.family}" font-weight="${fontDef.weight}" font-size="${f(fs)}" letter-spacing="${f(st.textSpacing * 0.55)}" text-anchor="middle" dominant-baseline="central"${strokeAttrs}`;

  if (st.textDir === 'stacked') {
    const chars = [...txt];
    const step = fs * 0.92;
    const startY = posV - ((chars.length - 1) * step) / 2;
    const lines = chars.map((ch, idx) =>
      `<text x="0" y="${f(startY + idx * step)}" ${baseAttrs}>${esc(ch)}</text>`,
    ).join('');
    return `<g transform="${uprightTx}">${lines}</g>`;
  }
  if (st.textDir === 'vertical') {
    const maxLen = len * 0.86;
    const estLen = measureStudioTextWidth(txt, fontDef, fs, st.textSpacing);
    const vFs = estLen > maxLen ? Math.max(7.5, fs * (maxLen / estLen)) : fs;
    const vStrokeW = st.textStroke === 'none' ? 0 : Math.max(1.4, vFs * 0.14);
    const vStrokeAttrs = st.textStroke === 'none'
      ? ''
      : ` stroke="${strokeCol}" stroke-width="${f(vStrokeW)}" stroke-linejoin="round" paint-order="stroke fill"`;
    const vAttrs = `fill="${st.textColor}" font-family="${fontDef.family}" font-weight="${fontDef.weight}" font-size="${f(vFs)}" letter-spacing="${f(st.textSpacing * 0.55 * (vFs / fs))}" text-anchor="middle" dominant-baseline="central"${vStrokeAttrs}`;
    return (
      `<g transform="${uprightTx}">` +
        `<g transform="translate(0 ${f(posV)}) rotate(90)">` +
          `<text x="0" y="0" ${vAttrs}>${esc(txt)}</text>` +
        '</g>' +
      '</g>'
    );
  }
  // Horizontal across tip/waist/tail: scale font-size proportionally (never stretch/squish glyphs with lengthAdjust!)
  const maxW = 2 * hLocal * 0.84;
  const estW = measureStudioTextWidth(txt, fontDef, fs, st.textSpacing);
  const fitFs = estW > maxW ? Math.max(7.5, fs * (maxW / estW)) : fs;
  const fitStrokeW = st.textStroke === 'none' ? 0 : Math.max(1.4, fitFs * 0.14);
  const fitStrokeAttrs = st.textStroke === 'none'
    ? ''
    : ` stroke="${strokeCol}" stroke-width="${f(fitStrokeW)}" stroke-linejoin="round" paint-order="stroke fill"`;
  const fitAttrs = `fill="${st.textColor}" font-family="${fontDef.family}" font-weight="${fontDef.weight}" font-size="${f(fitFs)}" letter-spacing="${f(st.textSpacing * 0.55 * (fitFs / fs))}" text-anchor="middle" dominant-baseline="central"${fitStrokeAttrs}`;
  return (
    `<g transform="${uprightTx}">` +
      `<text x="0" y="${f(posV)}" ${fitAttrs}>${esc(txt)}</text>` +
    '</g>'
  );
}

function previewBoardSvg(uid, id, boardIdx, equipment, type, x0, cy, len, hTip, hWaist, hTail, ink, spec, portrait, showBindings, dims, accent, st) {
  const ps = pieces(type, x0, cy, len, hTip, hWaist, hTail, PREVIEW_GAP);
  const hLocal = Math.max(hTip, hWaist, hTail) + (type.split ? PREVIEW_GAP : 0);
  const box = `x="${(x0 - 1).toFixed(1)}" y="${(cy - hLocal - 1).toFixed(1)}" width="${(len + 2).toFixed(1)}" height="${(2 * hLocal + 2).toFixed(1)}"`;
  const maskBox = `x="${(x0 - 18).toFixed(1)}" y="${(cy - hLocal - 18).toFixed(1)}" width="${(len + 36).toFixed(1)}" height="${(2 * hLocal + 36).toFixed(1)}"`;
  const wm = wordmarkSpec(type, x0, cy, len, hTail, PREVIEW_GAP, portrait);
  const pathsHtml = ps.map((p) => `<path d="${p.d}" transform="${p.t}"/>`).join('');

  // Break the "cloned twin vector" look on patterns — disable vertical stagger in Panorama mode so split horizons align pixel-perfectly!
  const patShift = boardIdx === 1 ? ` transform="translate(64 ${(2 * cy).toFixed(1)}) scale(1 -1)"` : '';
  const isPanoMode = equipment === 'ski' && st && st.imageUrl && st.pairMode === 'panorama';
  const stagger = portrait && equipment === 'ski' && boardIdx === 1 && !isPanoMode ? ' transform="translate(4 0)"' : '';
  const sheenId = !spec.matte && boardIdx % 2 === 1 ? `${uid}-sheen2` : `${uid}-sheen`;
  // Coherent screen top-left directional bevel shifts (local +x = down, local -y = right)
  const rimLightTx = portrait ? 'translate(-0.6 0.6)' : 'translate(-0.6 -0.6)';
  const rimDarkTx = portrait ? 'translate(0.7 -0.7)' : 'translate(0.7 0.7)';
  const sideExtrudeTx = portrait ? 'translate(1.0 -0.9)' : 'translate(0.9 1.0)';
  // Snowboard tail wordmark upright across the tail (when not swallowtail); skis keep classic tail orientation
  const wmTx = equipment === 'snowboard' && portrait && type.tail !== 'swallow'
    ? `translate(${wm.x.toFixed(1)} ${wm.y.toFixed(1)}) rotate(-90)`
    : wm.transform;
  // Detect if customer typography reaches the tail zone so factory spec/wordmark never collides with user text!
  const hasUserTxt = !!(st && st.text && st.text.trim());
  const txtIsOnThisSki = hasUserTxt && !(equipment === 'ski' && ((st.textTarget === 'left' && (portrait ? boardIdx !== 1 : boardIdx !== 0)) || (st.textTarget === 'right' && (portrait ? boardIdx === 1 : boardIdx === 0))));
  const txtFontDef = txtIsOnThisSki ? (STUDIO_FONT_MAP[st.font] || STUDIO_FONTS[0]) : null;
  const txtFs = txtIsOnThisSki ? st.textSize * (equipment === 'snowboard' ? 1.55 : 0.92) : 0;
  const estTxtHalfLenFrac = txtIsOnThisSki
    ? (st.textDir === 'vertical'
        ? Math.min(len * 0.86, measureStudioTextWidth(st.text.trim(), txtFontDef, txtFs, st.textSpacing)) / (2 * len)
        : st.textDir === 'stacked'
          ? ([...st.text.trim()].length * txtFs * 0.92) / (2 * len)
          : (txtFs * 0.7) / len)
    : 0;
  const txtBottomFrac = txtIsOnThisSki ? (st.textPosY / 100) + estTxtHalfLenFrac : 0;
  const hideTailSpec = txtBottomFrac > 0.69;
  const hideTailBadge = txtBottomFrac > 0.80;

  // High-contrast studio backing pill for Ödzzi. mark (stays UNDER clearcoat & reflections so it never reads as a flat UI watermark!)
  const badgeBg = ink === '#ffffff' ? '#0b0f17' : '#ffffff';
  const badgeW = (wm.size * 3.85).toFixed(1);
  const badgeH = (wm.size * 1.48).toFixed(1);
  const badgePill = hideTailBadge
    ? ''
    : `<g transform="${wmTx}">` +
        `<rect x="${(-wm.size * 1.925).toFixed(1)}" y="${(-wm.size * 0.74).toFixed(1)}" width="${badgeW}" height="${badgeH}" rx="${(wm.size * 0.34).toFixed(1)}" fill="${badgeBg}" fill-opacity=".68"/>` +
        `<text fill="${ink}" fill-opacity=".95" font-family="'Montserrat', sans-serif" font-weight="800" font-size="${wm.size.toFixed(1)}" letter-spacing=".4" text-anchor="middle" dominant-baseline="central">Ödzzi.</text>` +
      '</g>';
  // Authentic Black Crows / Faction-style under-clearcoat factory sidecut spec micro-typography in a crisp translucent knockout band!
  const specLabel = dims ? `${Math.round(dims.length)} CM · ${Math.round(dims.tip)}/${Math.round(dims.waist)}/${Math.round(dims.tail)}` : '';
  const specSize = equipment === 'snowboard' ? 7.0 : 4.8;
  const specX = equipment === 'snowboard' ? (x0 + len * .805) : (x0 + len * .765);
  const specY = equipment === 'snowboard' ? cy : (cy + (boardIdx === 0 ? hWaist * .46 : -hWaist * .46));
  const specTx = equipment === 'snowboard' && portrait
    ? `translate(${specX.toFixed(1)} ${cy.toFixed(1)}) rotate(-90)`
    : `translate(${specX.toFixed(1)} ${specY.toFixed(1)})`;
  const specW = (specLabel.length * specSize * 0.62 + 8).toFixed(1);
  const specH = (specSize * 1.65).toFixed(1);
  const specMark = specLabel && !type.split && !hideTailSpec
    ? `<g transform="${specTx}">` +
        `<rect x="${(-Number(specW) / 2).toFixed(1)}" y="${(-Number(specH) / 2).toFixed(1)}" width="${specW}" height="${specH}" rx="2" fill="${badgeBg}" fill-opacity=".56"/>` +
        `<text fill="${ink}" fill-opacity=".86" font-family="'Montserrat', sans-serif" font-weight="700" font-size="${specSize.toFixed(1)}" letter-spacing=".55" text-anchor="middle" dominant-baseline="central">${specLabel}</text>` +
      '</g>'
    : '';

  // Authentic Black Crows / Faction factory boot-center mounting tick marks along ski waist edges (53% length)
  const midX = (x0 + len * .53).toFixed(1);
  const centerTicks = equipment === 'ski'
    ? `<g opacity=".88" stroke="${ink}" stroke-width="1.05" stroke-linecap="round">` +
        `<line x1="${midX}" y1="${(cy - hWaist + 1.8).toFixed(1)}" x2="${midX}" y2="${(cy - hWaist + 7.2).toFixed(1)}"/>` +
        `<line x1="${midX}" y1="${(cy + hWaist - 1.8).toFixed(1)}" x2="${midX}" y2="${(cy + hWaist - 7.2).toFixed(1)}"/>` +
      '</g>'
    : '';

  // Base layer: solid studio color OR selected Ödzzi design pattern, THEN natural upright customer photo, THEN custom typography — ALL laminated UNDER PBT weave, grain, clearcoat & bindings!
  const baseLayer = st && st.bgMode === 'solid'
    ? `<rect ${box} fill="${st.bgColor}"/>`
    : `<g${patShift}><rect x="${(x0 - 80).toFixed(1)}" y="${(cy - hLocal - 40).toFixed(1)}" width="${(len + 160).toFixed(1)}" height="${(2 * hLocal + 80).toFixed(1)}" fill="url(#${uid}-design)"/></g>`;
  const artLayer = st ? studioArtworkLayer(uid, st, boardIdx, equipment, x0, cy, len, hLocal, portrait) : '';
  const textLayer = st ? studioTextLayer(st, boardIdx, equipment, x0, cy, len, hLocal, portrait) : '';

  // Dual-contrast dashed binding-zone safe guide when Wrap Studio is open and bindings are hidden (visible on BOTH white snow & dark photos!)
  const safeShapes = equipment === 'ski'
    ? `<rect x="${(x0 + len * .405).toFixed(1)}" y="${(cy - hWaist * .84).toFixed(1)}" width="${(len * .078).toFixed(1)}" height="${(hWaist * 1.68).toFixed(1)}" rx="3"/>` +
      `<rect x="${(x0 + len * .592).toFixed(1)}" y="${(cy - hWaist * .84).toFixed(1)}" width="${(len * .118).toFixed(1)}" height="${(hWaist * 1.68).toFixed(1)}" rx="3"/>`
    : `<circle cx="${(x0 + len * .33).toFixed(1)}" cy="${cy.toFixed(1)}" r="${(hWaist * .54).toFixed(1)}"/>` +
      `<circle cx="${(x0 + len * .67).toFixed(1)}" cy="${cy.toFixed(1)}" r="${(hWaist * .54).toFixed(1)}"/>`;
  const safeGuide = st && st.showSafeZone && !showBindings
    ? `<g fill="none" stroke-dasharray="3.5 3">` +
        `<g stroke="#090d16" stroke-opacity=".55" stroke-width="2.1">${safeShapes}</g>` +
        `<g stroke="#ffffff" stroke-opacity=".86" stroke-width="1.05">${safeShapes}</g>` +
      '</g>'
    : '';

  const layers = [
    baseLayer,
    artLayer,
    textLayer,
    safeGuide,
    centerTicks,
    specMark,
    badgePill,
    // Subsurface PBT/fiberglass micro-weave across ALL wraps so flat ink sits inside a real laminated ski topsheet!
    `<rect ${box} fill="url(#${uid}-pbt)" style="mix-blend-mode:overlay"/>`,
    // Holographic & metallic mirror foil: prismatic diffraction FIRST, THEN deep dark studio troughs + clipped-white mirror streaks ON TOP!
    spec.metal === 'holo' || spec.prizm ? `<rect ${box} fill="url(#${uid}-metal)" opacity=".55" style="mix-blend-mode:multiply"/>` : '',
    spec.metal !== 'none' || spec.prizm || spec.bloom ? `<rect ${box} fill="url(#${uid}-metal)" style="mix-blend-mode:${spec.bloom ? 'screen' : spec.metal === 'holo' || spec.prizm ? 'overlay' : 'hard-light'}"/>` : '',
    spec.metal === 'holo' || spec.prizm ? `<rect ${box} fill="url(#${uid}-foil-contrast)" style="mix-blend-mode:hard-light"/>` : '',
    spec.metal === 'holo' || spec.prizm ? `<rect ${box} fill="url(#${uid}-foil-streak)" style="mix-blend-mode:screen"/>` : '',
    spec.rigid ? `<rect ${box} fill="url(#${uid}-rigid)"/>` : '',
    // Fine monochrome micro-polycarbonate texture across ALL finishes (kills flat vector plastic feel without muddying inks!)
    `<rect ${box} filter="url(#${uid}-grain)" style="mix-blend-mode:soft-light"/>`,
    // Subtle 3D perimeter cap specular lighting (aligned to screen top-left key light)
    `<g filter="url(#${uid}-bevel3d)" style="mix-blend-mode:screen">${ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="#ffffff"/>`).join('')}</g>`,
    `<rect ${box} fill="url(#${uid}-camber)"/>`,
    `<rect ${box} fill="url(#${uid}-length)"/>`,
    // Curved early-rise shovel rocker specular flare + narrow crisp studio strip-softbox ribbon (gloss)
    !spec.matte ? `<rect ${box} fill="url(#${uid}-tipbend)" style="mix-blend-mode:screen"/>` : '',
    !spec.matte ? `<rect ${box} fill="url(#${sheenId})" style="mix-blend-mode:screen"/>` : '',
    // Sparse anisotropic glitter star pinpricks sit on top of camber/sheen so bright specular sparkles pop without confetti noise!
    spec.glitter !== 'none' ? `<rect ${box} fill="url(#${uid}-glitter)"/>` : '',
    // Crisp ultra-clean inner chamfer bevels (no thick dark cartoon outline around light skis!)
    `<g transform="${rimDarkTx}">${ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="none" stroke="#020617" stroke-opacity="${spec.matte ? '.18' : '.22'}" stroke-width=".75" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</g>`,
    `<g transform="${rimLightTx}">${ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="none" stroke="#ffffff" stroke-opacity="${spec.matte ? '.16' : spec.chrome ? '.72' : '.54'}" stroke-width="1.0" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</g>`,
  ].join('');

  return `<g${stagger}>` +
    `<clipPath id="${id}">${pathsHtml}</clipPath>` +
    `<mask id="${id}-cmask"><rect ${maskBox} fill="url(#${uid}-contact-grad)"/></mask>` +
    // Pass 1: Wide soft ambient floor shadow (visibly separates upturned rocker tip/tail from white cyclorama)
    `<g filter="url(#${uid}-shadow-far)">` +
      ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="#0f172a"/>`).join('') +
    '</g>' +
    // Pass 2: Tight dark contact shadow masked longitudinally to forebody/aftbody contact zones (true camber/rocker physics!)
    `<g mask="url(#${id}-cmask)" filter="url(#${uid}-shadow-contact)">` +
      ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="#0f172a"/>`).join('') +
    '</g>' +
    // Coherent screen bottom-right ABS sidewall thickness extrusion (crisp slim physical stack)
    `<g transform="${sideExtrudeTx}" opacity=".82">` +
      ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="#141a24"/>`).join('') +
    '</g>' +
    `<g clip-path="url(#${id})">${layers}</g>` +
    // Razor-fine brushed stainless steel perimeter edge (0.95px — never muddy on pure-white skis!)
    ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="none" stroke="url(#${uid}-steel)" stroke-width=".95" stroke-linejoin="round" stroke-linecap="round"/>`).join('') +
    // Whisper-thin outer hairline contour separating pure-white topsheets cleanly from bright studio backdrop
    ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="none" stroke="#0f172a" stroke-opacity=".14" stroke-width=".55" stroke-linejoin="round" stroke-linecap="round"/>`).join('') +
    previewBindingsSvg(uid, equipment, x0, cy, len, hWaist, showBindings, portrait, boardIdx, accent) +
  '</g>';
}

function previewMarkup(uid, equipment, lim, type, d, colours, material, finish, tileSvg, tile, portrait, customImgUrl = '', showBindings = true, studio = null) {
  const layout = previewLayout(equipment, lim, type, d, portrait);
  const spec = finishSpec(material, finish);
  const st = normalizeStudio(customImgUrl, studio);
  const ink = st.imageUrl && st.imgLum != null && st.fit === 'cover' && st.opacity >= 0.7
    ? (st.imgLum > 0.46 ? '#0f172a' : '#ffffff')
    : (st.bgMode === 'solid' ? contrastInk([st.bgColor]) : contrastInk(colours));
  const accent = st.accentHex || bindingAccent(colours);
  const patDef = designPattern(`${uid}-design`, tileSvg, tile, colours);
  const toneDef = studioToneFilterDef(uid, st);
  const defs = `<defs>${patDef}${toneDef}${previewFinishDefs(uid, spec, portrait, accent)}</defs>`;
  const boards = layout.cys.map((cy, i) =>
    previewBoardSvg(uid, `${uid}-board${i}`, i, equipment, type, layout.x0, cy, layout.len, layout.hTip, layout.hWaist, layout.hTail, ink, spec, portrait, showBindings, d, accent, st),
  ).join('');
  const body = layout.transform ? `<g transform="${layout.transform}">${boards}</g>` : boards;
  return { viewBox: layout.viewBox, html: defs + body };
}

// ---- self-checks ----
const same = (a, b, msg) => console.assert(JSON.stringify(a) === JSON.stringify(b), msg);
{
  const SKI = LIMITS.ski, SB = LIMITS.snowboard;
  const ok = { length: 170, tip: 128, waist: 88, tail: 114 };
  same(validateDims(ok, SKI), {}, 'valid ski rejected');
  same(validateDims({ ...ok, length: 90 }, SKI), {}, 'junior ski 90 cm rejected');
  same(validateDims({ ...ok, length: 70, tip: 84, waist: 63, tail: 69.5 }, SKI), {}, 'smallest junior ski (70 cm) rejected');
  same(validateDims({ ...ok, length: 69 }, SKI), { length: 'length' }, 'ski 69 cm accepted');
  same(validateDims({ ...ok, length: 201 }, SKI), { length: 'length' }, 'ski 201 cm accepted');
  same(validateDims({ ...ok, tip: 80 }, SKI), { tip: 'tip' }, 'tip<waist accepted');
  same(validateDims({ ...ok, tail: 88 }, SKI), { tail: 'tail' }, 'tail=waist accepted');
  same(validateDims({ ...ok, waist: 40 }, SKI), { waist: 'width' }, 'narrow waist: only waist is wrong');
  same(validateDims({ length: NaN, tip: NaN, waist: NaN, tail: NaN }, SKI),
    { length: 'required', tip: 'required', waist: 'required', tail: 'required' }, 'empty fields accepted');
  same(validateDims({ ...ok, tip: NaN }, SKI), { tip: 'required' }, 'one empty field: only that one');
  // soft types (pin tail, unknown): narrow tail / reverse sidecut are warnings, range errors stay errors
  const pon2oon = { length: 179, tip: 157, waist: 132, tail: 112 }, arg = { length: 187, tip: 125, waist: 135, tail: 120 };
  same(validateDims(pon2oon, SKI, false), { tail: 'tail' }, 'pintail must fail the hard rule');
  same(validateDims(pon2oon, SKI, true), {}, 'pintail blocked despite soft rule');
  same(warnDims(pon2oon, SKI, true), { tail: 'tail' }, 'pintail: no warning');
  same(validateDims(arg, SKI, true), {}, 'reverse sidecut blocked');
  same(warnDims(arg, SKI, true), { tip: 'tip', tail: 'tail' }, 'reverse sidecut: no warnings');
  same(warnDims(pon2oon, SKI, false), {}, 'hard types must not warn');
  same(warnDims({ ...pon2oon, tail: 3000 }, SKI, true), {}, 'out-of-range width must not also warn');
  same(validateDims({ ...pon2oon, tail: 3000 }, SKI, true), { tail: 'width' }, 'soft types must still range-check widths');
  same(warnDims({ ...ok, tip: NaN }, SKI, true), {}, 'empty field must not warn');
  // snowboard: length 90-190 cm, widths 180-350 mm
  same(validateDims(dimsOf(typeById('snowboard', 'sb_twin')), SB), {}, 'twin sample rejected');
  same(validateDims({ length: 90, tip: 180.5, waist: 180, tail: 320 }, SB), {}, 'snowboard lower/upper bounds rejected');
  same(validateDims({ length: 157, tip: 333, waist: 287, tail: 311 }, SB), {}, 'wide powder board (333 mm) rejected');
  same(validateDims({ length: 157, tip: 350, waist: 287, tail: 311 }, SB), {}, 'snowboard 350 mm rejected');
  same(validateDims({ length: 157, tip: 351, waist: 287, tail: 311 }, SB), { tip: 'width' }, 'snowboard 351 mm accepted');
  same(validateDims({ length: 190, tip: 320, waist: 250, tail: 300 }, SB), {}, 'snowboard 190 cm rejected');
  same(validateDims({ length: 89, tip: 300, waist: 250, tail: 295 }, SB), { length: 'length' }, 'snowboard 89 cm accepted');
  same(validateDims({ length: 191, tip: 300, waist: 250, tail: 295 }, SB), { length: 'length' }, 'snowboard 191 cm accepted');
  same(validateDims({ length: 156, tip: 300, waist: 179, tail: 295 }, SB), { waist: 'width' }, 'snowboard waist 179 accepted');
  same(validateDims({ length: 156, tip: 240, waist: 250, tail: 295 }, SB), { tip: 'tip' }, 'snowboard tip<waist accepted');
  same(validateDims({ length: 156, tip: 300, waist: 250, tail: 250 }, SB), { tail: 'tail' }, 'snowboard tail=waist accepted');
  same(validateDims({ length: 156, tip: 240, waist: 250, tail: 295 }, SB, true), {}, 'soft board type: waist rule must not block');
  same(validateDims(ok, SB), { tip: 'width', waist: 'width', tail: 'width' }, 'ski dimensions accepted for a snowboard');
  same(validateDims({ length: 156, tip: 300, waist: 250, tail: 295 }, SKI), { tip: 'width', waist: 'width', tail: 'width' }, 'snowboard dimensions accepted for skis');
  // year: optional, 4 digits, YEAR_MIN..max
  for (const y of ['', '   ', '1980', '2005', '2027']) console.assert(validateYear(y, 2027) === '', `year "${y}" rejected`);
  for (const y of ['1979', '2028', 'abcd', '20a6', '-999', '199', '20245', '2o25', '19 80', '1e3', '0000'])
    console.assert(validateYear(y, 2027) === 'year', `year "${y}" accepted`);
  // decimal comma: "12,5" is 12.5, never 125
  for (const [text, n] of [['12,5', 12.5], ['12.5', 12.5], [' 170 ', 170], ['88,5', 88.5], ['0', 0], ['170,', 170]]) console.assert(parseNum(text) === n, `parseNum("${text}") !== ${n}`);
  for (const text of ['', '  ', 'abc', '1,2,3', '1.2.3', '12 5', '-5', ',5', '1e3', '12mm']) console.assert(Number.isNaN(parseNum(text)), `parseNum("${text}") accepted`);
  same(validateDims({ ...ok, length: parseNum('12,5') }, SKI), { length: 'length' }, '12,5 cm must be a length error, not 125 cm');
  same(validateDims({ ...ok, tip: parseNum('127,5'), waist: parseNum('88,5') }, SKI), {}, 'decimal widths rejected');
  // photo: required unless emailed later; "unknown" types must always send it
  const img = { type: 'image/jpeg', size: 1e6 }, known = typeById('ski', 'ski_classic'), unknown = typeById('ski', 'ski_unknown');
  console.assert(photoError(known, img, false) === '', 'valid photo rejected');
  console.assert(photoError(known, null, false) === 'photo', 'missing photo accepted');
  console.assert(photoError(known, null, true) === '', 'emailing the photo later rejected');
  console.assert(photoError(undefined, null, true) === '', 'emailing the photo later rejected without a type');
  console.assert(photoError(unknown, null, true) === 'photo_req', 'unknown type may skip the photo');
  console.assert(photoError(unknown, null, false) === 'photo_req', 'unknown type without photo accepted');
  console.assert(photoError(typeById('snowboard', 'sb_unknown'), null, true) === 'photo_req', 'unknown board may skip the photo');
  console.assert(photoError(unknown, img, true) === '', 'unknown type with photo rejected');
  console.assert(photoError(known, { type: 'application/pdf', size: 1e5 }, false) === 'photo_bad', 'PDF accepted as photo');
  console.assert(photoError(known, { type: 'image/png', size: MAX_PHOTO + 1 }, false) === 'photo_bad', 'huge photo accepted');
  // types: unique ids, plausible data, only pin tail & unknown are soft
  for (const [eq, list] of Object.entries(TYPES)) {
    console.assert(new Set(list.map((t) => t.id)).size === list.length, `${eq}: duplicate type ids`);
    console.assert(list.at(-1).id.endsWith('_unknown') && list.at(-1).photo, `${eq}: last type must be the photo-required "unknown"`);
    for (const t of list) {
      const d = dimsOf(t), tag = `${eq}/${t.id}`;
      console.assert(t.tp < t.wp && t.wp < t.ap, `${tag}: tp < wp < ap`);
      console.assert(t.pl && !!t.photo === t.id.endsWith('_unknown'), `${tag}: name / photo flag`);
      console.assert(t.soft === undefined || t.id.endsWith('_unknown') || t.id === 'ski_pin_tail', `${tag}: unexpected soft type`);
      console.assert(Object.keys(validateDims(d, LIMITS[eq], t.soft)).length === 0, `${tag}: own sample invalid`);
      const half = halfOutline(t, 20, 100, 800, 20, 15, 18);
      console.assert(!/undefined|NaN/.test(half) && half.startsWith('M'), `${tag}: broken outline`);
      console.assert(/ L[\d.]+ [\d.]+$/.test(half) === (t.tail === 'notched' || t.tail === 'swallow' || t.tail === 'flat' || t.tail === 'blunt'), `${tag}: tail path`);
      console.assert(iconSvg(eq, t).split('<path').length - 1 === 2, `${tag}: icon needs two paths`);
    }
  }
  const sbIds = TYPES.snowboard.map((t) => t.id).join();
  console.assert(sbIds === 'sb_twin,sb_directional_twin,sb_directional,sb_swallowtail,sb_splitboard,sb_unknown', 'snowboard type list changed');
  console.assert(TYPES.ski.map((t) => t.id).join() === 'ski_classic,ski_round_twin,ski_tapered,ski_freeride_twin,ski_pin_tail,ski_touring,ski_unknown', 'ski type list changed');
  console.assert(TYPES.ski.filter((t) => t.tail === 'notched' && t.tip === 'notched').map((t) => t.id).join() === 'ski_touring', 'touring must have notched tip and tail');
  // splitboard = two closed halves with a visible centre gap; others = one open outline mirrored
  const sp = pieces(typeById('snowboard', 'sb_splitboard'), 0, 50, 500, 40, 30, 36, 4), one = pieces(typeById('snowboard', 'sb_twin'), 0, 50, 500, 40, 30, 36, 4);
  console.assert(sp.length === 2 && sp.every((p) => p.d.endsWith(' Z')) && sp[0].t !== sp[1].t && sp[0].t === 'translate(0 -4)', 'split board pieces');
  console.assert(one.length === 2 && one.every((p) => !p.d.includes('Z')) && one[1].t === 'translate(0 100) scale(1 -1)', 'normal board pieces');
  // boards are visibly wider than skis, pin tail is wider than classic
  const wid = (eq, id) => typeById(eq, id).dims[2];
  console.assert(wid('snowboard', 'sb_twin') > 2 * wid('ski', 'ski_classic') && wid('ski', 'ski_pin_tail') > wid('ski', 'ski_classic'), 'type proportions');
  console.assert(esc('a"b<c>&\'') === 'a&quot;b&lt;c&gt;&amp;&#39;', 'esc');
  // design tiles: zones replace the variables, the outer <svg> is dropped, a bad colour can't break out of the attribute
  const tile = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" style="--c1:#111111"><rect fill="var(--c1)"/><path stroke="var(--c3)" fill="var(--c2)"/><circle fill="var(--c1)"/></svg>\n';
  same(designTile(tile, ['#aaaaaa', '#bbbbbb', '#cccccc']), '<rect fill="#aaaaaa"/><path stroke="#cccccc" fill="#bbbbbb"/><circle fill="#aaaaaa"/>', 'designTile recolour');
  console.assert(!/var\(|<svg|style=/.test(designTile(tile, ['#aaaaaa', '#bbbbbb', '#cccccc'])), 'designTile leaves a variable or the outer svg');
  console.assert(!designTile(tile, ['"/><script>', '#bbb', 'red']).includes('<script'), 'designTile accepts a non-hex colour');
  const pat = designPattern('p', tile, { w: 120, h: 80 }, ['#aaaaaa', '#bbbbbb', '#cccccc']);
  console.assert(pat.startsWith(`<pattern id="p" width="${120 * TILE_SCALE}" height="${80 * TILE_SCALE}" viewBox="0 0 120 80" patternUnits="userSpaceOnUse">`) && pat.endsWith('</pattern>'), 'designPattern');
  // contrast ink picks dark on light bases and white on dark bases
  console.assert(contrastInk(['#f6f5f5', '#be0405', '#252525']) === '#1e293b', 'contrastInk light');
  console.assert(contrastInk(['#1f4e79', '#f2b134', '#f6f5f5']) === '#ffffff', 'contrastInk dark blue');
  console.assert(contrastInk(['#c68b59', '#8c5530', '#4a2c18']) === '#1e293b', 'contrastInk cedar');
  console.assert(contrastInk(['#0e1b2c', '#38bdf8', '#f8fafc']) === '#ffffff', 'contrastInk deep navy');
  console.assert(contrastInk(['bad', '#fff', '#fff']) === '#ffffff', 'contrastInk invalid hex');
  // finishSpec normalises keywords across Polish and English option values
  same(finishSpec('Zwykły nadruk', 'Połysk'), { matte: false, chrome: false, metal: 'none', glitter: 'none', prizm: false, rigid: false, bloom: false }, 'gloss spec');
  same(finishSpec('Zwykły nadruk', 'Mat'), { matte: true, chrome: false, metal: 'none', glitter: 'none', prizm: false, rigid: false, bloom: false }, 'matte spec');
  same(finishSpec('Gold Chrome', 'Matte'), { matte: true, chrome: true, metal: 'gold', glitter: 'none', prizm: false, rigid: false, bloom: false }, 'gold matte spec');
  same(finishSpec('Holo Chrome', 'Cosmic Glitter'), { matte: false, chrome: true, metal: 'holo', glitter: 'cosmic', prizm: false, rigid: false, bloom: false }, 'holo glitter spec');
  same(finishSpec('Zwykły nadruk', 'Rigid'), { matte: false, chrome: false, metal: 'none', glitter: 'none', prizm: false, rigid: true, bloom: false }, 'rigid spec');
  same(finishSpec('Zwykły nadruk', 'Bloom'), { matte: false, chrome: false, metal: 'none', glitter: 'none', prizm: false, rigid: false, bloom: true }, 'bloom spec');
  // portrait vs horizontal layout & wordmark placement (swallowtail clears cutout, splitboard avoids centre gap)
  const skiType = typeById('ski', 'ski_classic'), sbSwallow = typeById('snowboard', 'sb_swallowtail'), sbSplit = typeById('snowboard', 'sb_splitboard');
  const pSki = previewLayout('ski', LIMITS.ski, skiType, dimsOf(skiType), true);
  const hSki = previewLayout('ski', LIMITS.ski, skiType, dimsOf(skiType), false);
  console.assert(pSki.cys.length === 2 && pSki.viewBox.endsWith(` ${pSki.totalLen.toFixed(1)}`) && pSki.transform.includes('rotate(90)'), 'portrait ski layout');
  console.assert(hSki.cys.length === 2 && hSki.viewBox.startsWith(`0 0 ${hSki.totalLen.toFixed(1)} `) && hSki.transform === '', 'horizontal ski layout');
  const pSb = previewLayout('snowboard', LIMITS.snowboard, sbSplit, dimsOf(sbSplit), true);
  console.assert(pSb.cys.length === 1 && pSb.viewBox.endsWith(` ${pSb.totalLen.toFixed(1)}`), 'portrait splitboard layout');
  const wmSw = wordmarkSpec(sbSwallow, pSb.x0, pSb.cys[0], pSb.len, pSb.hTail, PREVIEW_GAP, true);
  const swallowCutX = pSb.x0 + pSb.len * (1 - (1 - sbSwallow.ap) * .8);
  console.assert(wmSw.x < swallowCutX && wmSw.transform.includes('rotate(180)'), 'swallowtail wordmark clears cutout');
  const wmSp = wordmarkSpec(sbSplit, pSb.x0, pSb.cys[0], pSb.len, pSb.hTail, PREVIEW_GAP, true);
  console.assert(Math.abs(wmSp.y - pSb.cys[0]) > PREVIEW_GAP, 'splitboard wordmark sits off centre gap');
  // previewMarkup: matte has no sheen gradient, glitter adds glitter pattern, wordmark present, no NaN
  const mkMat = previewMarkup('t', 'ski', LIMITS.ski, skiType, dimsOf(skiType), ['#f6f5f5', '#be0405', '#252525'], 'Zwykły nadruk', 'Mat', tile, { w: 120, h: 80 }, true);
  console.assert(!mkMat.html.includes('t-sheen') && mkMat.html.includes('Ödzzi.') && !/NaN|undefined/.test(mkMat.html), 'matte preview');
  const mkGlit = previewMarkup('t', 'snowboard', LIMITS.snowboard, sbSplit, dimsOf(sbSplit), ['#0e1b2c', '#38bdf8', '#f8fafc'], 'Gold Chrome', 'Cosmic Glitter', tile, { w: 120, h: 80 }, true);
  console.assert(mkGlit.html.includes('t-glitter') && mkGlit.html.includes('t-metal') && mkGlit.html.includes('t-sheen') && mkGlit.html.includes('#ffffff'), 'gold cosmic preview');
}
// </pure>

// ---- prototype page (all copy comes from i18n/*.json through layout.js: t(), the theme uses its locales the same way) ----
// Material / finish values are the canonical (Polish) option names, like product option values in the shop; labels are translated where they are words.
const DEFAULT_MATERIAL = 'Zwykły nadruk';
const FINISHES = ['Połysk', 'Mat'];
const OPT = { 'Zwykły nadruk': 'plain', 'Połysk': 'gloss', 'Mat': 'matte' };
const STANDARD_VALS = new Set(['Zwykły nadruk', 'Połysk', 'Mat']);
const COLOUR_PRESETS = ['#ffffff', '#0ea5e9', '#93c5fd', '#0f172a', '#475569', '#be0405', '#f97316', '#facc15', '#15803d', '#9333ea', '#ec4899', '#d6c7a9'];

const EQUIP = {
  ski: {
    pair: true, example: { length: 170, tip: 128, waist: 88, tail: 114 },
    k: { type: 'config.type.legend', gear: 'config.ski.legend', hint: 'config.dims.hint', preview: 'config.preview_label', hover: 'config.preview_hover', fullBtn: 'config.preview_full_btn', photo: 'config.photo.legend', length: 'config.errors.length', width: 'config.errors.width', nav: 'skis' },
  },
  snowboard: {
    pair: false, example: { length: 156, tip: 292, waist: 250, tail: 292 },
    k: { type: 'config.sb.type_legend', gear: 'config.sb.legend', hint: 'config.sb.dims_hint', preview: 'config.sb.preview_label', hover: 'config.sb.preview_hover', fullBtn: 'config.sb.preview_full_btn', photo: 'config.sb.photo_legend', length: 'config.sb.errors.length', width: 'config.sb.errors.width', nav: 'snowboard' },
  },
};
const TYPE = new URLSearchParams(location.search).get('typ') === 'snowboard' ? 'snowboard' : 'ski';
const EQ = EQUIP[TYPE], LIM = LIMITS[TYPE], KINDS = TYPES[TYPE];
const YEAR_MAX = new Date().getFullYear() + 1;
const PHOTO_KEY = { photo: 'config.errors.photo', photo_req: 'config.errors.photo_req', photo_bad: 'config.errors.photo_bad' };

// ---- wiring (after the strings are loaded) ----
const $ = (s) => document.querySelector(s);
const mobileQuery = window.matchMedia('(max-width: 900px)');
const tileCache = new Map(); // design id → Promise<svg text>
const loadTile = (d) => {
  if (!tileCache.has(d.id)) tileCache.set(d.id, fetch(`content/designs/${d.file}`).then((r) => { if (!r.ok) throw new Error(`${d.file}: ${r.status}`); return r.text(); }));
  return tileCache.get(d.id);
};

i18nReady.then(async () => {
  const form = $('#config');
  let design, tileSvg, wanted; // the design on show, its tile markup
  const prop = (key) => `properties[${t(key)}]`; // property names follow the page language, like in the theme
  const optLabel = (v) => (OPT[v] ? t('site.opt.' + OPT[v]) : v);
  const catName = t('site.nav.' + EQ.k.nav);

  $('#crumb-cat').textContent = catName;
  $('#crumb-cat').href = TYPE === 'ski' ? 'produkt.html' : 'produkt.html?typ=snowboard';
  $(TYPE === 'ski' ? '#sw-ski' : '#sw-board').setAttribute('aria-current', 'page');
  $('#kit-b').textContent = t('site.product.specs.kitb_' + TYPE);
  $('#shape-legend').textContent = t(EQ.k.type);
  $('#gear-legend').textContent = t(EQ.k.gear);
  $('#dims-hint').textContent = t(EQ.k.hint);
  $('#photo-legend').textContent = $('#photo-label').textContent = t(EQ.k.photo);
  $('#preview-expand').setAttribute('aria-label', t('config.preview_expand'));
  $('#preview-expand').title = t('config.preview_expand');
  const syncFullBtn = () => {
    const full = $('#preview-card').classList.contains('is-full');
    $('#preview-expand').setAttribute('aria-pressed', String(full));
    $('#preview-fullbtn').setAttribute('aria-pressed', String(full));
    $('#preview-fullbtn-txt').textContent = full ? t('config.preview_zoom_btn') : t(EQ.k.fullBtn);
  };
  syncFullBtn();
  $('#trust-time').innerHTML = t('config.trust.time', { time: `<mark>${t('site.product.tbd')}</mark>` });
  $('#brand').placeholder = t('config.dims.placeholder', { value: t('site.product.brand_eg.' + TYPE) });
  $('#model').placeholder = t('config.dims.placeholder', { value: t('site.product.model_eg.' + TYPE) });
  $('#year').placeholder = t('config.dims.placeholder', { value: t('site.product.year_eg') });
  $('#brand').name = prop('config.ski.brand');
  $('#model').name = prop('config.ski.model');
  $('#year').name = prop('config.ski.year');
  DIMS.forEach((id) => {
    $('#' + id).name = prop('config.dims.' + id);
    $('#' + id).placeholder = t('config.dims.placeholder', { value: EQ.example[id] });
  });
  Object.assign($('#later'), { name: prop('config.props.dims'), value: t('config.dims.later_value') });
  Object.assign($('#photo'), { name: prop('config.props.photo') });
  $('#design-prop').name = prop('config.props.design');
  Object.assign($('#photo-later'), { name: prop('config.props.photo'), value: t('config.photo.later_value') });
  [1, 2, 3].forEach((n) => {
    $('#z' + n).name = prop('config.props.zone_' + n);
    $('#z' + n + '-hex').placeholder = t('config.colours.hex_placeholder');
  });
  $('#preview-card').classList.toggle('is-snowboard', TYPE === 'snowboard');
  $('#preview').setAttribute('aria-label', t(EQ.k.preview));

  // Expand / lock full-ski view toggle + Direct drag-to-reposition when Wrap Studio is open!
  let studioDragged = false;
  const toggleFullView = () => {
    if (studioDragged) { studioDragged = false; return; }
    $('#preview-card').classList.toggle('is-full');
    syncFullBtn();
  };
  $('#preview-expand').addEventListener('click', toggleFullView);
  $('#preview-fullbtn').addEventListener('click', toggleFullView);
  $('.preview__stage').addEventListener('click', toggleFullView);

  // Smooth rAF-throttled render for silky 60fps slider & drag interaction on mobile
  let rafPending = false;
  const scheduleRender = () => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => { rafPending = false; render(); });
  };

  // Pointer drag on preview stage when Wrap Studio is open: moves uploaded photo (panX/panY) or text (textPosY) based on active tab!
  let dragState = null;
  const stageEl = $('.preview__stage');
  stageEl.addEventListener('pointerdown', (e) => {
    if (!document.body.classList.contains('is-studio-open') || is3D) return;
    const canPhoto = !!studio.imageUrl;
    const canText = !!studio.text.trim();
    if (!canPhoto && !canText) return;
    const activeTab = document.querySelector('.wstudio__tab.is-active')?.dataset.stab || 'art';
    const mode = (activeTab === 'text' && canText) || !canPhoto ? 'text' : 'photo';
    dragState = { id: e.pointerId, mode, x0: e.clientX, y0: e.clientY, panX0: studio.panX, panY0: studio.panY, tpos0: studio.textPosY, moved: false };
    stageEl.setPointerCapture?.(e.pointerId);
    stageEl.classList.add('is-dragging');
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (!dragState || e.pointerId !== dragState.id) return;
    const dx = e.clientX - dragState.x0, dy = e.clientY - dragState.y0;
    if (!dragState.moved && Math.hypot(dx, dy) < 5) return;
    dragState.moved = true;
    studioDragged = true;
    const rect = stageEl.getBoundingClientRect();
    const h = Math.max(120, rect.height);
    if (dragState.mode === 'text') {
      studio.textPosY = Math.max(10, Math.min(90, Math.round(dragState.tpos0 + (dy / h) * 100)));
    } else {
      studio.panX = Math.max(-100, Math.min(100, Math.round(dragState.panX0 + (dx / Math.max(80, rect.width * 0.42)) * 100)));
      studio.panY = Math.max(-100, Math.min(100, Math.round(dragState.panY0 + (dy / (h * 0.6)) * 100)));
    }
    syncStudioUi();
    scheduleRender();
  });
  const endDrag = (e) => {
    if (!dragState || e.pointerId !== dragState.id) return;
    const wasMoved = dragState.moved;
    stageEl.releasePointerCapture?.(e.pointerId);
    stageEl.classList.remove('is-dragging');
    dragState = null;
    if (wasMoved) setTimeout(() => { studioDragged = false; }, 0);
  };
  stageEl.addEventListener('pointerup', endDrag);
  stageEl.addEventListener('pointercancel', endDrag);
  stageEl.addEventListener('lostpointercapture', endDrag);

  // 2D hardware bindings toggle (ON by default for photorealistic studio look; hides cleanly to inspect full bare wrap)
  let showBindings2D = true;
  $('#btn-bindings-2d').addEventListener('click', () => {
    showBindings2D = !showBindings2D;
    $('#btn-bindings-2d').classList.toggle('is-active', showBindings2D);
    $('#btn-bindings-2d').setAttribute('aria-pressed', String(showBindings2D));
    render();
  });

  // ---- Minimalist Ödzzi Wrap Studio Engine (Custom Photo + 2048px Proxy + Alpha Detection + 8 Pro Fonts + Presets + i18n) ----
  const MAX_ART_BYTES = 20 * 1024 * 1024;
  let customArtUrl = '';
  const studio = {
    imageUrl: '', imgW: 1200, imgH: 1200, fileName: '',
    bgMode: 'pattern', bgColor: '#0f172a',
    pairMode: 'identical', fit: 'cover',
    scale: 1, panX: 0, panY: 0, rotate: 0, opacity: 1,
    tone: 'none', brightness: 0, saturation: 0, accentHex: '',
    text: '', font: 'Anton', textDir: 'vertical', textTarget: 'both',
    textSize: 26, textPosY: 26, textColor: '#ffffff', textStroke: 'dark', textSpacing: 2,
    showSafeZone: false, imgLum: null,
  };
  const STUDIO_DOTS = ['#ffffff', '#0f172a', '#be0405', '#f97316', '#facc15', '#15803d', '#0284c7', '#9333ea', '#ec4899'];

  // Analyze uploaded image: detect true PNG transparency (for smart contain-fit), extract vibrant binding accent & average luminance,
  // and generate an in-memory <= 2048px preview proxy so 12MP-48MP phone photos never lag mobile Safari/Chrome!
  function analyzeAndProxyImage(img, fileType, fallbackUrl) {
    let hasAlpha = false, accentHex = '', imgLum = null;
    try {
      const sc = document.createElement('canvas');
      sc.width = 32; sc.height = 32;
      const sctx = sc.getContext('2d');
      sctx.drawImage(img, 0, 0, 32, 32);
      const data = sctx.getImageData(0, 0, 32, 32).data;
      let bestScore = -1, transparentPx = 0, lumSum = 0, opaquePx = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 235) { transparentPx++; continue; }
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const sat = mx - mn;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        lumSum += lum / 255;
        opaquePx++;
        const score = sat * 1.4 - Math.abs(lum - 135) * 0.45;
        if (score > bestScore && sat > 24 && lum > 35 && lum < 230) {
          bestScore = score;
          accentHex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
        }
      }
      hasAlpha = transparentPx > 12;
      if (opaquePx > 0) imgLum = +(lumSum / opaquePx).toFixed(3);
    } catch { /* ignore */ }

    const natW = img.naturalWidth || 1200, natH = img.naturalHeight || 1200;
    const maxDim = Math.max(natW, natH);
    if (maxDim <= 2048) return Promise.resolve({ proxyUrl: fallbackUrl, hasAlpha, accentHex, imgLum });
    return new Promise((resolve) => {
      try {
        const ratio = 2048 / maxDim;
        const pc = document.createElement('canvas');
        pc.width = Math.round(natW * ratio);
        pc.height = Math.round(natH * ratio);
        pc.getContext('2d').drawImage(img, 0, 0, pc.width, pc.height);
        const outMime = hasAlpha || fileType === 'image/png' ? 'image/png' : 'image/webp';
        pc.toBlob((blob) => {
          if (blob) {
            const pUrl = URL.createObjectURL(blob);
            URL.revokeObjectURL(fallbackUrl);
            resolve({ proxyUrl: pUrl, hasAlpha, accentHex, imgLum });
          } else {
            resolve({ proxyUrl: fallbackUrl, hasAlpha, accentHex, imgLum });
          }
        }, outMime, 0.90);
      } catch {
        resolve({ proxyUrl: fallbackUrl, hasAlpha, accentHex, imgLum });
      }
    });
  }

  function syncStudioUi() {
    const hasImg = !!studio.imageUrl;
    $('#st-art-controls').hidden = !hasImg;
    $('#st-filemeta').hidden = !hasImg;
    $('#st-tone-controls').hidden = !hasImg;
    $('#st-tone-empty').hidden = hasImg;
    $('#st-bg-color-row').hidden = studio.bgMode !== 'solid';
    $('#st-pair-row').hidden = TYPE === 'snowboard';
    $('#st-target-row').hidden = TYPE === 'snowboard';
    $('#st-clear-text').hidden = !studio.text.trim();
    $('#custom-art-clear').hidden = !hasImg;
    const opaqueHint = $('#st-opaque-hint');
    if (opaqueHint) opaqueHint.hidden = !(hasImg && studio.fit === 'cover' && studio.opacity >= 0.95 && studio.bgMode === 'pattern');
    const bindWarn = $('#st-bind-warn');
    if (bindWarn) {
      const txtVal = studio.text.trim();
      const lenCm = Number($('#length')?.value) || (TYPE === 'snowboard' ? 158 : 170);
      const refLen = Math.max(400, (lenCm * 10 / (TYPE === 'snowboard' ? 1900 : 2000)) * 960);
      const fontDef = STUDIO_FONT_MAP[studio.font] || STUDIO_FONTS[0];
      const fs = studio.textSize * (TYPE === 'snowboard' ? 1.55 : 0.92);
      const halfFrac = txtVal
        ? (studio.textDir === 'vertical'
            ? Math.min(refLen * 0.86, measureStudioTextWidth(txtVal, fontDef, fs, studio.textSpacing)) / (2 * refLen)
            : studio.textDir === 'stacked'
              ? ([...txtVal].length * fs * 0.92) / (2 * refLen)
              : (fs * 0.7) / refLen)
        : 0;
      const topF = studio.textPosY / 100 - halfFrac;
      const botF = studio.textPosY / 100 + halfFrac;
      const hitsBind = !!txtVal && (TYPE === 'ski'
        ? (botF > 0.405 && topF < 0.71)
        : ((botF > 0.24 && topF < 0.42) || (botF > 0.58 && topF < 0.76)));
      bindWarn.hidden = !hitsBind;
      if (txtVal && document.fonts && typeof document.fonts.load === 'function') {
        const spec = `${fontDef.weight} 26px ${fontDef.family}`;
        if (!document.fonts.check(spec, txtVal)) {
          document.fonts.load(spec, txtVal).then(() => { if (design) render(); }).catch(() => {});
        }
      }
    }
    const stageEl = document.querySelector('.preview__stage');
    if (stageEl) stageEl.classList.toggle('has-draggable', hasImg || !!studio.text.trim());
    $('#st-v-scale').textContent = `${Math.round(studio.scale * 100)}%`;
    $('#st-v-pany').textContent = `${studio.panY > 0 ? '+' : ''}${studio.panY}%`;
    $('#st-v-panx').textContent = `${studio.panX > 0 ? '+' : ''}${studio.panX}%`;
    $('#st-v-rot').textContent = `${studio.rotate}°`;
    $('#st-v-op').textContent = `${Math.round(studio.opacity * 100)}%`;
    $('#st-v-tsize').textContent = String(studio.textSize);
    $('#st-v-tpos').textContent = `${studio.textPosY}%`;
    $('#st-v-tspace').textContent = String(studio.textSpacing);
    $('#st-scale').value = String(Math.round(studio.scale * 100));
    $('#st-pany').value = String(studio.panY);
    $('#st-panx').value = String(studio.panX);
    $('#st-rot').value = String(studio.rotate);
    $('#st-op').value = String(Math.round(studio.opacity * 100));
    $('#st-tsize').value = String(studio.textSize);
    $('#st-tpos').value = String(studio.textPosY);
    $('#st-tspace').value = String(studio.textSpacing);
    $('#st-bri').value = String(studio.brightness);
    $('#st-sat').value = String(studio.saturation);
    $('#st-v-bri').textContent = `${studio.brightness > 0 ? '+' : ''}${studio.brightness}%`;
    $('#st-v-sat').textContent = `${studio.saturation > 0 ? '+' : ''}${studio.saturation}%`;
    $('#st-bg-color').value = studio.bgColor;
    $('#st-txt-color').value = studio.textColor;
    document.querySelectorAll('[data-sgroup]').forEach((grp) => {
      const k = grp.dataset.sgroup;
      grp.querySelectorAll('[data-sval]').forEach((b) => b.classList.toggle('is-active', b.dataset.sval === studio[k]));
    });
    document.querySelectorAll('[data-sfit]').forEach((b) => b.classList.toggle('is-active', b.dataset.sfit === studio.fit));
    document.querySelectorAll('.wstudio__font').forEach((b) => b.classList.toggle('is-active', b.dataset.sfont === studio.font));
    $('#st-bg-dots').querySelectorAll('.wstudio__dot').forEach((b) => b.classList.toggle('is-active', b.dataset.hex === studio.bgColor.toLowerCase()));
    $('#st-txt-dots').querySelectorAll('.wstudio__dot').forEach((b) => b.classList.toggle('is-active', b.dataset.hex === studio.textColor.toLowerCase()));
    const parts = [];
    if (hasImg) parts.push(`Grafika: ${studio.fileName} (${studio.pairMode}, ${studio.fit}, ${Math.round(studio.scale * 100)}%, ${studio.rotate}°)`);
    if (studio.bgMode === 'solid') parts.push(`Tło: ${studio.bgColor}`);
    if (studio.text.trim()) parts.push(`Napis: "${studio.text.trim()}" (${studio.font}, ${studio.textDir}, ${studio.textColor})`);
    if (hasImg && studio.tone !== 'none') parts.push(`Ton: ${studio.tone}`);
    $('#studio-prop').value = parts.join(' | ');
    const jsonEl = $('#studio-json-prop');
    if (jsonEl) {
      const hasCustom = hasImg || studio.bgMode === 'solid' || !!studio.text.trim();
      jsonEl.value = hasCustom ? JSON.stringify({
        bgMode: studio.bgMode, bgColor: studio.bgColor, pairMode: studio.pairMode, fit: studio.fit,
        scale: +studio.scale.toFixed(2), panX: studio.panX, panY: studio.panY, rotate: studio.rotate, opacity: +studio.opacity.toFixed(2),
        tone: studio.tone, brightness: studio.brightness, saturation: studio.saturation,
        text: studio.text.trim(), font: studio.font, textDir: studio.textDir, textTarget: studio.textTarget,
        textSize: studio.textSize, textPosY: studio.textPosY, textColor: studio.textColor, textStroke: studio.textStroke, textSpacing: studio.textSpacing,
      }) : '';
    }
  }

  function setStudioOpen(open, tab = null) {
    const box = $('#wrap-studio');
    box.hidden = !open;
    studio.showSafeZone = open;
    document.body.classList.toggle('is-studio-open', open);
    $('#btn-open-studio').classList.toggle('is-open', open);
    $('#btn-open-studio').setAttribute('aria-expanded', String(open));
    if (open && tab) {
      document.querySelectorAll('.wstudio__tab').forEach((b) => {
        const on = b.dataset.stab === tab;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      });
      document.querySelectorAll('.wstudio__pane').forEach((p) => { p.hidden = p.dataset.spane !== tab; });
    }
    syncStudioUi();
    if (open) {
      const actFont = document.querySelector('.wstudio__font.is-active');
      if (actFont && typeof actFont.scrollIntoView === 'function') {
        requestAnimationFrame(() => actFont.scrollIntoView({ inline: 'nearest', block: 'nearest' }));
      }
    }
    if (design) render();
  }
  const openStudio = (tab = null) => setStudioOpen(true, tab);

  $('#btn-open-studio').addEventListener('click', () => setStudioOpen($('#wrap-studio').hidden));
  $('#btn-close-studio').addEventListener('click', () => setStudioOpen(false));
  document.querySelectorAll('.wstudio__tab').forEach((btn) => {
    btn.addEventListener('click', () => openStudio(btn.dataset.stab));
  });

  // One-tap Minimalist Layout Presets (turns 10 manual slider adjustments into 1 tap!)
  document.querySelectorAll('[data-spreset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.spreset;
      if (p === 'full') {
        Object.assign(studio, { fit: 'cover', scale: 1, panX: 0, panY: 0, rotate: 0, opacity: 1, pairMode: TYPE === 'ski' ? 'panorama' : 'identical' });
        openStudio('art');
      } else if (p === 'logo') {
        Object.assign(studio, { fit: 'contain', scale: 0.85, panX: 0, panY: -66, rotate: 0, opacity: 1, pairMode: 'identical' });
        openStudio('art');
      } else if (p === 'race') {
        Object.assign(studio, { textDir: 'vertical', textSize: 26, textPosY: 19, textSpacing: 3, textStroke: 'dark', textTarget: 'both' });
        if (!studio.text.trim()) { studio.text = 'ÖDZZI 26'; $('#st-text').value = studio.text; }
        openStudio('text');
      }
      syncStudioUi();
      render();
    });
  });

  // Render curated Google Font chips (each chip previews its own real typeface!)
  $('#st-fonts').innerHTML = STUDIO_FONTS.map((ft) =>
    `<button type="button" class="wstudio__font${ft.id === studio.font ? ' is-active' : ''}" data-sfont="${esc(ft.id)}"><strong style="font-family:${ft.family};font-weight:${ft.weight}">${esc(ft.label)}</strong><small>${esc(ft.style)}</small></button>`,
  ).join('');
  $('#st-fonts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sfont]');
    if (!b) return;
    studio.font = b.dataset.sfont;
    syncStudioUi();
    if (design) render();
  });

  // Render background & text quick color dots
  const fillDots = (sel, key) => {
    $(sel).innerHTML = STUDIO_DOTS.map((hex) =>
      `<button type="button" class="wstudio__dot" data-hex="${hex}" style="background:${hex}" aria-label="${hex}"></button>`,
    ).join('');
    $(sel).addEventListener('click', (e) => {
      const d = e.target.closest('.wstudio__dot');
      if (!d) return;
      studio[key] = d.dataset.hex;
      syncStudioUi();
      render();
    });
  };
  fillDots('#st-bg-dots', 'bgColor');
  fillDots('#st-txt-dots', 'textColor');
  $('#st-bg-color').addEventListener('input', (e) => { studio.bgColor = e.target.value; syncStudioUi(); render(); });
  $('#st-txt-color').addEventListener('input', (e) => { studio.textColor = e.target.value; syncStudioUi(); render(); });

  // Segmented controls & quick chips
  document.querySelectorAll('[data-sgroup]').forEach((grp) => {
    grp.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sval]');
      if (!b) return;
      studio[grp.dataset.sgroup] = b.dataset.sval;
      syncStudioUi();
      render();
    });
  });
  document.querySelectorAll('[data-sfit]').forEach((b) => {
    b.addEventListener('click', () => {
      studio.fit = b.dataset.sfit;
      studio.scale = 1;
      studio.panX = 0;
      studio.panY = 0;
      syncStudioUi();
      render();
    });
  });
  $('#st-rot90').addEventListener('click', () => {
    studio.rotate = ((studio.rotate + 90 + 180) % 360) - 180;
    syncStudioUi();
    if (design) render();
  });
  $('#st-reset-art').addEventListener('click', () => {
    Object.assign(studio, { scale: 1, panX: 0, panY: 0, rotate: 0, opacity: 1, fit: 'cover', tone: 'none', brightness: 0, saturation: 0 });
    syncStudioUi();
    if (design) render();
  });

  // Smooth rAF-throttled real-time sliders
  const bindSlider = (id, key, mult = 1) => {
    $(id).addEventListener('input', (e) => {
      studio[key] = Number(e.target.value) * mult;
      syncStudioUi();
      scheduleRender();
    });
  };
  bindSlider('#st-scale', 'scale', 0.01);
  bindSlider('#st-pany', 'panY', 1);
  bindSlider('#st-panx', 'panX', 1);
  bindSlider('#st-rot', 'rotate', 1);
  bindSlider('#st-op', 'opacity', 0.01);
  bindSlider('#st-tsize', 'textSize', 1);
  bindSlider('#st-tpos', 'textPosY', 1);
  bindSlider('#st-tspace', 'textSpacing', 1);
  bindSlider('#st-bri', 'brightness', 1);
  bindSlider('#st-sat', 'saturation', 1);

  $('#st-text').addEventListener('input', (e) => {
    studio.text = e.target.value;
    syncStudioUi();
    if (design) render();
  });
  $('#st-clear-text').addEventListener('click', () => {
    studio.text = '';
    $('#st-text').value = '';
    syncStudioUi();
    if (design) render();
  });

  // Natural image loader: validates size/format, builds <=2048px preview proxy, detects real PNG alpha & samples binding accent!
  let lastValidArtFile = null;
  function restoreOrClearArtInput() {
    const fi = $('#custom-art-file');
    if (fi && lastValidArtFile && typeof DataTransfer !== 'undefined') {
      try {
        const dt = new DataTransfer();
        dt.items.add(lastValidArtFile);
        fi.files = dt.files;
        return;
      } catch { /* fall through */ }
    }
    if (fi) fi.value = '';
    if (customArtUrl) clearCustomArt();
  }
  function loadUploadedFile(f) {
    const errEl = $('#st-file-err');
    errEl.hidden = true;
    if (!f) return;
    const isImgType = (f.type && f.type.startsWith('image/')) || (!f.type && /\.(png|jpe?g|webp)$/i.test(f.name || ''));
    if (!isImgType || f.size > MAX_ART_BYTES) {
      restoreOrClearArtInput();
      errEl.textContent = t('site.studio.err_file');
      errEl.hidden = false;
      openStudio('art');
      return;
    }
    const rawUrl = URL.createObjectURL(f);
    const probe = new Image();
    probe.onerror = () => {
      URL.revokeObjectURL(rawUrl);
      restoreOrClearArtInput();
      errEl.textContent = t('site.studio.err_file');
      errEl.hidden = false;
      openStudio('art');
    };
    probe.onload = async () => {
      const natW = probe.naturalWidth || 1200, natH = probe.naturalHeight || 1200;
      const { proxyUrl, hasAlpha, accentHex, imgLum } = await analyzeAndProxyImage(probe, f.type, rawUrl);
      if (customArtUrl && customArtUrl !== proxyUrl) URL.revokeObjectURL(customArtUrl);
      lastValidArtFile = f;
      customArtUrl = proxyUrl;
      studio.imageUrl = proxyUrl;
      studio.imgW = natW;
      studio.imgH = natH;
      studio.imgLum = imgLum;
      studio.fileName = f.name;
      studio.scale = 1;
      studio.panX = 0;
      studio.panY = 0;
      studio.rotate = 0;
      // ANY PNG/WebP with real transparency (even wide 4:1 wordmark logos!) auto-fits cleanly with contain!
      studio.fit = hasAlpha ? 'contain' : 'cover';
      studio.accentHex = accentHex;

      // Localized print-quality indicator for ~170 cm ski wrap
      const longSide = Math.max(natW, natH);
      const dpiEl = $('#st-dpi');
      const dpiKey = longSide >= 1600 ? 'site.studio.dpi_great' : longSide >= 900 ? 'site.studio.dpi_good' : 'site.studio.dpi_low';
      dpiEl.textContent = t(dpiKey, { w: natW, h: natH });
      dpiEl.classList.toggle('is-warn', longSide < 900);
      $('#st-upload-lbl').textContent = f.name;
      $('#st-opaque-hint').hidden = true;
      $('#title').textContent = $('#crumb-design').textContent = t('config.custom_art_name');
      $('#design-prop').value = `wlasny-projekt · ${f.name}`;
      openStudio('art');
      render();
    };
    probe.src = rawUrl;
  }

  function clearCustomArt() {
    if (customArtUrl) { URL.revokeObjectURL(customArtUrl); customArtUrl = ''; }
    lastValidArtFile = null;
    studio.imageUrl = '';
    studio.imgLum = null;
    studio.fileName = '';
    studio.accentHex = '';
    studio.bgMode = 'pattern';
    $('#custom-art-file').value = '';
    $('#st-file-err').hidden = true;
    $('#st-opaque-hint').hidden = true;
    $('#st-upload-lbl').textContent = t('site.studio.upload');
    if (design) {
      const name = designName(design);
      $('#title').textContent = $('#crumb-design').textContent = name;
      $('#design-prop').value = `${design.id} · ${design.name.pl}`;
    }
    syncStudioUi();
    if (design) render();
  }

  $('#custom-art-file').addEventListener('change', (e) => loadUploadedFile(e.target.files?.[0]));
  $('#custom-art-clear').addEventListener('click', clearCustomArt);
  $('#st-remove-art').addEventListener('click', clearCustomArt);

  // Drag & drop right onto the upload box (also syncs File into <input type="file"> via DataTransfer for form submission!)
  const dropZone = $('#st-dropzone');
  ['dragenter', 'dragover'].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add('is-drag'); }));
  ['dragleave', 'drop'].forEach((ev) => dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove('is-drag'); }));
  dropZone.addEventListener('drop', (e) => {
    const f = e.dataTransfer?.files?.[0];
    const fi = $('#custom-art-file');
    if (f && fi && typeof DataTransfer !== 'undefined') {
      try {
        const dt = new DataTransfer();
        dt.items.add(f);
        fi.files = dt.files;
      } catch { /* ignore */ }
    }
    loadUploadedFile(f);
  });
  syncStudioUi();

  // Escape closes Wrap Studio cleanly on desktop keyboards
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('is-studio-open')) setStudioOpen(false);
  });

  // Cache & inline Google Fonts woff2 data URIs into standalone SVG-in-Image so exported PNG mockups preserve exact typography!
  const fontCssCache = new Map();
  async function inlineFontCss(families) {
    const key = families.slice().sort().join('|');
    if (fontCssCache.has(key)) return fontCssCache.get(key);
    const q = families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;700;800`).join('&');
    const resp = await fetch(`https://fonts.googleapis.com/css2?${q}&display=swap`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    let css = await resp.text();
    // Keep only latin & latin-ext blocks (covers PL/EN/DE/FR/IT diacritics, cuts mobile download ~60%)
    const blocks = css.match(/(?:\/\*[^*]*\*\/\s*)?@font-face\s*\{[^}]*\}/g);
    if (blocks && blocks.length) {
      const kept = blocks.filter((b) => !/^\/\*\s*(cyrillic|vietnamese|greek)/i.test(b.trim()));
      if (kept.length) css = kept.join('\n');
    }
    const urls = [...new Set([...css.matchAll(/url\((https:[^)]+\.woff2)\)/g)].map((m) => m[1]))];
    const pairs = await Promise.all(urls.map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = await r.blob();
      const b64 = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(fr.result);
        fr.onerror = rej;
        fr.readAsDataURL(b);
      });
      return [u, b64];
    }));
    for (const [u, b64] of pairs) css = css.replaceAll(u, b64);
    fontCssCache.set(key, css);
    return css;
  }

  // One-click PNG studio mockup export (exports live 3D WebGL view or rasterizes 2D SVG with embedded Google Fonts to PNG)
  const triggerPngDownload = (dataUrl) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `odzzi-${design?.id || 'wrap'}-${TYPE}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  $('#btn-download-png')?.addEventListener('click', async () => {
    if (is3D && viewer3D?.capturePng) {
      try { triggerPngDownload(viewer3D.capturePng()); return; } catch { /* fallback to 2D */ }
    }
    const svgEl = $('#preview');
    const vb = (svgEl.getAttribute('viewBox') || '0 0 360 960').split(/\s+/).map(Number);
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(Math.round((vb[2] || 360) * 4)));
    clone.setAttribute('height', String(Math.round((vb[3] || 960) * 4)));
    // Inline active Google Fonts (Montserrat + active Wrap Studio font) so SVG-in-Image never falls back to system sans-serif
    try {
      const activeFamily = STUDIO_FONT_MAP[studio.font]?.family?.split(',')[0]?.replace(/['"]/g, '').trim() || '';
      const fams = [...new Set(['Montserrat', activeFamily].filter(Boolean))];
      const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      styleEl.textContent = await inlineFontCss(fams);
      (clone.querySelector('defs') || clone).prepend(styleEl);
    } catch { /* offline fallback */ }
    // Inline blob: image URLs as data URLs so standalone SVG-in-Image renders user artwork without tainting
    const blobImgs = [...clone.querySelectorAll('image')].filter((im) => (im.getAttribute('href') || '').startsWith('blob:'));
    for (const im of blobImgs) {
      try {
        const res = await fetch(im.getAttribute('href'));
        const blob = await res.blob();
        const dataUri = await new Promise((resolve) => {
          const fr = new FileReader();
          fr.onload = () => resolve(fr.result);
          fr.readAsDataURL(blob);
        });
        im.setAttribute('href', dataUri);
      } catch { /* ignore */ }
    }
    const xml = new XMLSerializer().serializeToString(clone);
    const svgUrl = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 1200; c.height = 1600;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(600, 720, 40, 600, 800, 960);
      g.addColorStop(0, '#f8fafc');
      g.addColorStop(1, '#e8eef5');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
      const sw = vb[2] || 360, sh = vb[3] || 960;
      const scale = Math.min((c.width - 140) / sw, (c.height - 120) / sh);
      const dw = sw * scale, dh = sh * scale;
      ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      URL.revokeObjectURL(svgUrl);
      try { triggerPngDownload(c.toDataURL('image/png')); } catch { /* ignore */ }
    };
    img.onerror = () => URL.revokeObjectURL(svgUrl);
    img.src = svgUrl;
  });

  const writeStudioTransformParams = (u) => {
    const sp = u.searchParams;
    const setOrDel = (k, v, def) => (v !== undefined && v !== def ? sp.set(k, String(v)) : sp.delete(k));
    setOrDel('fit', studio.fit, 'cover');
    setOrDel('sc', +Number(studio.scale || 1).toFixed(2), 1);
    setOrDel('px', Math.round(studio.panX || 0), 0);
    setOrDel('py', Math.round(studio.panY || 0), 0);
    setOrDel('rot', Math.round(studio.rotate || 0), 0);
    setOrDel('op', +Number(studio.opacity ?? 1).toFixed(2), 1);
    setOrDel('tone', studio.tone, 'none');
    setOrDel('bri', Math.round(studio.brightness || 0), 0);
    setOrDel('sat', Math.round(studio.saturation || 0), 0);
  };

  // Share / Save configuration link (encodes complete build + full Wrap Studio typography, transforms, grading, pair mode & background in URL!)
  $('#btn-share').addEventListener('click', async () => {
    const u = new URL(location.href);
    if (design) u.searchParams.set('wzor', design.id);
    if (TYPE === 'snowboard') u.searchParams.set('typ', 'snowboard');
    const finIdx = FINISHES.indexOf(checkedValue('finish'));
    u.searchParams.delete('mat');
    if (finIdx > 0) u.searchParams.set('fin', String(finIdx)); else u.searchParams.delete('fin');
    const st = selectedType();
    if (st) u.searchParams.set('ksztalt', st.id); else u.searchParams.delete('ksztalt');
    if ($('#colours-1').checked) u.searchParams.set('c', ['#z1', '#z2', '#z3'].map((s) => $(s).value.slice(1)).join(','));
    else u.searchParams.delete('c');
    if (studio.bgMode === 'solid') { u.searchParams.set('bg', 'solid'); u.searchParams.set('bgc', studio.bgColor.slice(1)); }
    else { u.searchParams.delete('bg'); u.searchParams.delete('bgc'); }
    if (studio.pairMode && studio.pairMode !== 'identical') u.searchParams.set('pair', studio.pairMode);
    else u.searchParams.delete('pair');
    writeStudioTransformParams(u);
    if (studio.text.trim()) {
      u.searchParams.set('txt', studio.text.trim());
      u.searchParams.set('font', studio.font);
      u.searchParams.set('tdir', studio.textDir);
      u.searchParams.set('tsize', String(studio.textSize));
      u.searchParams.set('tpos', String(studio.textPosY));
      u.searchParams.set('tstroke', studio.textStroke);
      u.searchParams.set('tspace', String(studio.textSpacing));
      u.searchParams.set('ttgt', studio.textTarget);
      u.searchParams.set('tc', studio.textColor.slice(1));
    } else {
      ['txt', 'font', 'tdir', 'tsize', 'tpos', 'tstroke', 'tspace', 'ttgt', 'tc'].forEach((k) => u.searchParams.delete(k));
    }
    history.replaceState(null, '', u);
    const txt = $('#btn-share-txt');
    let copied = false;
    try { await navigator.clipboard.writeText(u.toString()); copied = true; } catch { /* clipboard unavailable */ }
    txt.textContent = copied ? t('config.share_copied') : u.pathname + u.search.slice(0, 24) + '…';
    setTimeout(() => { txt.textContent = t('config.share_design'); }, 2400);
  });

  // Mobile sticky bottom CTA submits the main configurator form
  $('#mcta-btn').addEventListener('click', () => form.requestSubmit());

  // 2D / 3D interactive preview switcher (lazy-loads Three.js module only when user activates 3D)
  let is3D = false, viewer3D = null, loading3D = false, last3DState = null;
  async function sync3D() {
    if (!is3D || !last3DState) return;
    if (!viewer3D && !loading3D) {
      loading3D = true;
      const loadEl = $('#preview-3d-loading');
      if (loadEl) {
        if (!loadEl.dataset.defaultTxt) loadEl.dataset.defaultTxt = loadEl.textContent;
        loadEl.textContent = loadEl.dataset.defaultTxt;
        loadEl.hidden = false;
      }
      try {
        const mod = await import('./ski-3d.js');
        viewer3D = await mod.createSki3DViewer($('#preview-3d-canvas'));
        $('#preview-3d-canvas').addEventListener('odzzi3d:spin', (e) => {
          $('#btn-spin').classList.toggle('is-spinning', !!e.detail?.spinning);
          $('#btn-spin').setAttribute('aria-pressed', String(!!e.detail?.spinning));
        });
      } catch (err) {
        console.error('3D preview error:', err);
        if (loadEl) {
          const lc = (document.documentElement.lang || 'pl').slice(0, 2).toLowerCase();
          const msg3d = {
            pl: 'Podgląd 3D chwilowo niedostępny — kliknij 3D, aby spróbować ponownie',
            en: '3D preview temporarily unavailable — click 3D to retry',
            de: '3D-Vorschau vorübergehend nicht verfügbar — erneut versuchen',
            fr: 'Aperçu 3D temporairement indisponible — réessayez',
            it: 'Anteprima 3D temporaneamente non disponibile — riprova',
          };
          loadEl.textContent = msg3d[lc] || msg3d.en;
        }
        loading3D = false;
        return;
      }
      loading3D = false;
    }
    if (viewer3D) {
      viewer3D.setActive(is3D);
      if (!is3D) return;
      await viewer3D.update(last3DState);
      $('#preview-3d-loading').hidden = true;
    }
  }
  function setMode(mode) {
    is3D = mode === '3d';
    $('#preview-card').classList.toggle('is-3d', is3D);
    $('#preview-3d').hidden = !is3D;
    $('#mode-2d').classList.toggle('is-active', !is3D);
    $('#mode-2d').setAttribute('aria-pressed', String(!is3D));
    $('#mode-3d').classList.toggle('is-active', is3D);
    $('#mode-3d').setAttribute('aria-pressed', String(is3D));
    if (viewer3D) viewer3D.setActive(is3D);
    if (is3D) sync3D();
  }
  $('#mode-2d').addEventListener('click', () => setMode('2d'));
  $('#mode-3d').addEventListener('click', () => setMode('3d'));
  $('#preview-3d-bar').addEventListener('click', (e) => {
    const cam = e.target.closest('[data-cam]');
    if (cam && viewer3D) viewer3D.setView(cam.dataset.cam);
  });
  $('#btn-bindings').addEventListener('click', () => {
    if (!viewer3D) return;
    const on = viewer3D.toggleBindings();
    $('#btn-bindings').classList.toggle('is-active', on);
    $('#btn-bindings').setAttribute('aria-pressed', String(on));
  });
  $('#btn-spin').addEventListener('click', () => {
    if (!viewer3D) return;
    const on = viewer3D.toggleSpin();
    $('#btn-spin').classList.toggle('is-spinning', on);
    $('#btn-spin').setAttribute('aria-pressed', String(on));
  });

  function pills(name, field, values, label = (v) => v, wrapName = false) {
    form.querySelector(`.pills[data-name="${name}"]`).innerHTML = values.map((v, i) => {
      const nameHtml = wrapName ? `<span class="opt-name">${esc(label(v))}</span>` : esc(label(v));
      return `<input type="radio" id="${name}-${i}" name="${esc(field)}" value="${esc(v)}"${i ? '' : ' checked'}><label for="${name}-${i}">${nameHtml}</label>`;
    }).join('');
  }
  pills('finish', prop('site.product.finish'), FINISHES, optLabel, true);
  $('#swatches').innerHTML = DESIGNS.map((d) =>
    `<input type="radio" name="design-sw" id="sw-${d.id}" value="${d.id}"><label for="sw-${d.id}" class="tile-bg" data-design="${d.id}" title="${escHtml(designName(d))}"><span class="sr-only">${escHtml(designName(d))}</span></label>`).join('');
  applyDesigns($('#swatches'));
  pills('colours', prop('config.props.colours'), [t('config.colours.original'), t('config.colours.custom')]);

  // Preset colour circles per zone (Base / Accent / Pattern)
  [1, 2, 3].forEach((n) => {
    const id = `z${n}`;
    const box = form.querySelector(`[data-presets="${id}"]`);
    box.innerHTML = COLOUR_PRESETS.map((hex) =>
      `<button type="button" class="zone__dot" data-target="${id}" data-hex="${hex}" style="background:${hex}" aria-label="${hex}"></button>`).join('');
  });
  form.querySelectorAll('.zone__dot').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = $('#' + btn.dataset.target);
      target.value = btn.dataset.hex;
      $('#' + btn.dataset.target + '-hex').value = btn.dataset.hex;
      render();
    });
  });
  [1, 2, 3].forEach((n) => {
    const picker = $('#z' + n), hexIn = $('#z' + n + '-hex');
    picker.addEventListener('input', () => { hexIn.value = picker.value; });
    hexIn.addEventListener('input', () => {
      const v = hexIn.value.trim();
      const full = v.startsWith('#') ? v : '#' + v;
      if (HEX.test(full)) { picker.value = full.toLowerCase(); render(); }
    });
  });

  // Shape cards: vertical silhouette icon + title + concise geometry description (matching Image 3)
  $('#shapes').innerHTML = KINDS.map((k) =>
    `<input type="radio" id="shape-${k.id}" name="${esc(prop('config.props.type'))}" value="${esc(k.pl)}" data-shape="${k.id}">
    <label for="shape-${k.id}" class="${k.photo ? 'shape--unknown' : ''}">${iconSvg(TYPE, k)}<span class="type__text"><span class="type__name">${esc(t(`config.types.${k.id}.name`))}</span><span class="type__desc">${esc(t(`config.types.${k.id}.desc`))}</span></span></label>`).join('');

  const checkedValue = (name) => form.querySelector(`.pills[data-name="${name}"] input:checked`)?.value;
  const text = (id) => $('#' + id).value;
  const num = (id) => parseNum(text(id));
  const dims = () => ({ length: num('length'), tip: num('tip'), waist: num('waist'), tail: num('tail') });
  const allEmpty = () => DIMS.every((id) => text(id).trim() === '');
  const selectedType = () => typeById(TYPE, form.querySelector('input[data-shape]:checked')?.dataset.shape);

  // one message for the dims block: range errors first (in field order), then tip/tail vs waist
  function dimMessage(errs) {
    const field = DIMS.find((f) => errs[f] && errs[f] !== 'tip' && errs[f] !== 'tail') || DIMS.find((f) => errs[f]);
    if (!field) return null;
    const kind = errs[field] === 'required' && !allEmpty() ? (field === 'length' ? 'length' : 'width') : errs[field];
    const key = kind === 'length' || kind === 'width' ? EQ.k[kind] : `config.errors.${kind}`;
    return { field, msg: t(key) };
  }

  let attempted = false; // after a failed "add to cart" the type / photo errors and the toast follow the user's fixes live

  function render() {
    const later = $('#later').checked;
    const type = selectedType();
    DIMS.forEach((id) => ($('#' + id).disabled = later));
    // "Nie wiem": the photo is the only way to find the outline, so it can't be sent later
    if (type?.photo) $('#photo-later').checked = false;
    $('#photo-later-wrap').hidden = !!type?.photo;
    $('#photo-req').hidden = !type?.photo;
    $('#photo').disabled = $('#photo-later').checked;
    const own = $('#colours-1').checked;
    $('#zones').hidden = !own;
    $('#zones').querySelectorAll('input[type="color"]').forEach((i) => (i.disabled = !own)); // hidden zones must not reach the order
    [1, 2, 3].forEach((n) => {
      const val = $('#z' + n).value.toLowerCase();
      form.querySelectorAll(`[data-presets="z${n}"] .zone__dot`).forEach((b) => {
        b.classList.toggle('is-active', b.dataset.hex.toLowerCase() === val);
      });
    });

    const soft = !!type?.soft;
    const skip = later || (allEmpty() && !attempted);
    const errs = skip ? {} : validateDims(dims(), LIM, soft);
    const dimErr = dimMessage(errs);
    const warn = skip || dimErr ? {} : warnDims(dims(), LIM, soft);
    DIMS.forEach((id) => $('#' + id).setAttribute('aria-invalid', String(dimErr?.field === id)));
    $('#err-dims').textContent = dimErr?.msg || '';
    $('#warn-dims').textContent = !dimErr && (warn.tip || warn.tail) ? t('config.dims.warn') : '';

    const yearErr = validateYear(text('year'), YEAR_MAX);
    $('#year').setAttribute('aria-invalid', String(!!yearErr));
    $('#err-year').textContent = yearErr ? t('config.errors.year', { max: YEAR_MAX }) : '';

    const photoErr = photoError(type, $('#photo').files[0] || null, $('#photo-later').checked);
    const shown = { type: attempted && !type, photo: attempted && !!photoErr };
    $('#err-shape').textContent = shown.type ? t('config.errors.type') : '';
    $('#shapes').setAttribute('aria-invalid', String(shown.type));
    $('#err-photo').textContent = shown.photo ? t(PHOTO_KEY[photoErr]) : '';
    $('#photo').setAttribute('aria-invalid', String(shown.photo));

    const problems = [];
    if (!type) problems.push('#f-shape');
    if (yearErr) problems.push('#year');
    if (dimErr) problems.push('#' + dimErr.field);
    if (photoErr) problems.push('#f-photo');
    if (attempted && !problems.length && $('#toast').classList.contains('toast--error')) { // everything fixed: the warning goes away
      $('#toast').className = 'toast';
      $('#toast').textContent = '';
    }

    // Update step header summaries & checkmarks
    const matVal = DEFAULT_MATERIAL, finVal = checkedValue('finish') || FINISHES[0];
    $('#val-colours').textContent = checkedValue('colours') || '';
    $('#val-finish').textContent = optLabel(finVal);
    $('#val-shape').textContent = type ? t(`config.types.${type.id}.name`) : t('config.not_chosen');
    $('#step-shape').classList.toggle('is-done', !!type);
    const gearText = [text('brand').trim(), text('model').trim(), text('year').trim()].filter(Boolean).join(' ');
    $('#val-gear').textContent = gearText || t('config.optional_short');
    $('#step-gear').classList.toggle('is-done', !!gearText && !yearErr);
    const dimsDone = later || (!allEmpty() && !dimErr);
    const fmt = (n) => String(n).replace('.', LANG === 'en' ? '.' : ','); // 170.5 → "170,5" in pl/de
    const dCur = dims();
    $('#val-dims').textContent = later ? t('config.dims.later_value') : (dimsDone ? `${fmt(dCur.length)} cm` : t('config.not_chosen'));
    $('#step-dims').classList.toggle('is-done', dimsDone);
    const photoFile = $('#photo').files[0];
    $('#val-photo').textContent = $('#photo-later').checked && !type?.photo
      ? t('config.photo.later_value')
      : (photoFile && !photoErr ? photoFile.name : t('config.not_chosen'));
    $('#step-photo').classList.toggle('is-done', !photoErr);

    const example = skip || !!dimErr;
    const shape = type || KINDS[0]; // default to Classic / Twin silhouette until chosen
    const d = example ? dimsOf(shape) : dCur;
    const colours = own ? ['#z1', '#z2', '#z3'].map((s) => $(s).value) : Object.values(design.palette); // palette = c1, c2, c3
    // Portrait vertical skis on BOTH desktop AND mobile (zoomed in from bindings up, smoothly zooms out on hover/button)
    const svg = previewMarkup('p', TYPE, LIM, shape, d, colours, matVal, finVal, tileSvg, design.tile, true, customArtUrl, showBindings2D, studio);

    $('#preview').setAttribute('viewBox', svg.viewBox);
    $('#preview').innerHTML = svg.html;
    last3DState = { equipment: TYPE, type: shape, dims: d, colours, material: matVal, finish: finVal, designId: design.id, tileSvg, tile: design.tile, customImageUrl: customArtUrl, studio: { ...studio } };
    if (is3D) sync3D();
    $('#preview-badge').hidden = !example;
    $('#preview-badge').textContent = t('config.preview_badge');

    // Update configuration progress bar & sticky mobile CTA bar
    const requiredDone = 2 + (type ? 1 : 0) + (dimsDone ? 1 : 0) + (!photoErr ? 1 : 0);
    const totalReq = 5;
    const pct = Math.round((requiredDone / totalReq) * 100);
    $('#progress-bar').style.width = `${pct}%`;
    $('#progress-pct').textContent = `${pct}%`;
    $('#progress-label').textContent = requiredDone === totalReq
      ? t('config.progress_done')
      : t('config.progress_steps', { done: requiredDone, total: totalReq });
    $('#mcta-title').textContent = customArtUrl ? t('config.custom_art_name') : designName(design);
    $('#mcta-sub').textContent = `${optLabel(finVal)} · ${requiredDone}/${totalReq}`;
    const note = example
      ? t(later ? 'config.preview_note_later' : 'config.preview_example')
      : [`${fmt(d.length)} cm`, `${fmt(d.tip)}-${fmt(d.waist)}-${fmt(d.tail)} mm`, type && t(`config.types.${type.id}.name`)].filter(Boolean).join(' · ');
    $('#preview-note').textContent = note;
    $('#preview').setAttribute('aria-label', `${t(EQ.k.preview)}: ${note}`);
    return problems;
  }
  mobileQuery.addEventListener('change', () => { if (tileSvg) render(); });

  // Title, link, property and zone pickers follow the design; the tile is fetched once per design.
  async function setDesign(d) {
    wanted = d;
    const svg = await loadTile(d);
    if (wanted !== d) return; // a later pick won while this tile was loading
    design = d;
    tileSvg = svg;
    const name = designName(d);
    const hasCustomArt = Boolean(studio.imageUrl);
    if (!hasCustomArt) {
      $('#title').textContent = $('#crumb-design').textContent = name;
      document.title = `${name} · ${catName} · Ödzzi`;
      $('#design-prop').value = `${d.id} · ${d.name.pl}`;
    }
    $(`#sw-${d.id}`).checked = true;
    if (!$('#colours-1').checked) {
      ['c1', 'c2', 'c3'].forEach((c, i) => {
        $(`#z${i + 1}`).value = d.palette[c];
        $(`#z${i + 1}-hex`).value = d.palette[c];
      });
    }
    const u = new URL(location.href);
    u.searchParams.set('wzor', d.id);
    history.replaceState(null, '', u);
    render();
  }
  $('#swatches').addEventListener('change', (e) => {
    const coveredByPhoto = !!studio.imageUrl && studio.fit === 'cover' && studio.opacity >= 0.95;
    $('#st-opaque-hint').hidden = !coveredByPhoto;
    if (!coveredByPhoto) studio.bgMode = 'pattern';
    syncStudioUi();
    setDesign(designById(e.target.value));
  });

  // Restore shared configuration state from URL query params (fin, ksztalt, c, bg, bgc, txt, font, tdir, tsize, tpos, tstroke, tspace, ttgt, tc)
  const qFin = parseInt(params.get('fin'), 10);
  if (qFin >= 0 && qFin < FINISHES.length) $(`#finish-${qFin}`).checked = true;
  const qShape = params.get('ksztalt');
  if (qShape && $(`#shape-${qShape}`)) $(`#shape-${qShape}`).checked = true;
  const qCols = (params.get('c') || '').split(',').map((h) => '#' + h.trim()).filter((h) => HEX.test(h));
  if (qCols.length === 3) {
    $('#colours-1').checked = true;
    qCols.forEach((hex, i) => { $(`#z${i + 1}`).value = hex; $(`#z${i + 1}-hex`).value = hex; });
  }
  if (params.get('bg') === 'solid') {
    studio.bgMode = 'solid';
    const qBgc = '#' + (params.get('bgc') || '').trim();
    if (HEX.test(qBgc)) studio.bgColor = qBgc;
  }
  const qPair = params.get('pair');
  if (['identical', 'mirror', 'panorama'].includes(qPair)) studio.pairMode = qPair;
  const clampQ = (k, lo, hi) => {
    const v = Number(params.get(k));
    return params.has(k) && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null;
  };
  if (params.get('fit') === 'contain' || params.get('fit') === 'cover') studio.fit = params.get('fit');
  const qSc = clampQ('sc', 0.25, 3); if (qSc !== null) studio.scale = qSc;
  const qPx = clampQ('px', -100, 100); if (qPx !== null) studio.panX = Math.round(qPx);
  const qPy = clampQ('py', -100, 100); if (qPy !== null) studio.panY = Math.round(qPy);
  const qRot = clampQ('rot', -180, 180); if (qRot !== null) studio.rotate = Math.round(qRot);
  const qOp = clampQ('op', 0.15, 1); if (qOp !== null) studio.opacity = qOp;
  if (['alpine', 'bw', 'vintage'].includes(params.get('tone'))) studio.tone = params.get('tone');
  const qBri = clampQ('bri', -35, 35); if (qBri !== null) studio.brightness = Math.round(qBri);
  const qSat = clampQ('sat', -100, 60); if (qSat !== null) studio.saturation = Math.round(qSat);
  const qTxt = params.get('txt');
  if (qTxt) {
    studio.text = qTxt.slice(0, 32);
    $('#st-text').value = studio.text;
    const qFont = params.get('font');
    if (qFont && STUDIO_FONT_MAP[qFont]) studio.font = qFont;
    const qDir = params.get('tdir');
    if (['vertical', 'stacked', 'horizontal'].includes(qDir)) studio.textDir = qDir;
    const qTsize = parseInt(params.get('tsize'), 10);
    if (qTsize >= 10 && qTsize <= 68) studio.textSize = qTsize;
    const qTpos = parseInt(params.get('tpos') || params.get('ty'), 10);
    if (qTpos >= 8 && qTpos <= 92) studio.textPosY = qTpos;
    const qTstroke = params.get('tstroke');
    if (['none', 'dark', 'light'].includes(qTstroke)) studio.textStroke = qTstroke;
    const qTspace = parseInt(params.get('tspace'), 10);
    if (qTspace >= 0 && qTspace <= 14) studio.textSpacing = qTspace;
    const qTtgt = params.get('ttgt');
    if (['both', 'left', 'right'].includes(qTtgt)) studio.textTarget = qTtgt;
    const qTc = '#' + (params.get('tc') || '').trim();
    if (HEX.test(qTc)) studio.textColor = qTc;
  }
  // Hydrate full cart item state (uploaded artwork thumbnail, dimensions, gear) when clicking "Edytuj projekt" from koszyk.html
  const editCartId = params.get('edit') || '';
  if (editCartId) {
    try {
      const savedCart = JSON.parse(localStorage.getItem('odzzi-cart') || '[]');
      const found = savedCart.find((it) => it && it.id === editCartId);
      if (found) {
        if (found.dimsLater) {
          $('#later').checked = true;
        } else if (found.dimsRaw) {
          $('#later').checked = false;
          DIMS.forEach((id) => { if (found.dimsRaw[id] != null && $('#' + id)) $('#' + id).value = String(found.dimsRaw[id]); });
        }
        if (found.gearRaw) {
          if (found.gearRaw.brand) $('#brand').value = found.gearRaw.brand;
          if (found.gearRaw.model) $('#model').value = found.gearRaw.model;
          if (found.gearRaw.year) $('#year').value = found.gearRaw.year;
        }
        if (found.customArtThumb) {
          customArtUrl = found.customArtThumb;
          studio.imageUrl = found.customArtThumb;
          studio.fileName = found.studio?.fileName || 'wlasna-grafika';
          if (found.studio?.imgW) studio.imgW = found.studio.imgW;
          if (found.studio?.imgH) studio.imgH = found.studio.imgH;
          if (found.studio?.fit) studio.fit = found.studio.fit;
          if (found.studio?.accentHex) studio.accentHex = found.studio.accentHex;
          $('#st-upload-lbl').textContent = studio.fileName;
          $('#design-prop').value = `wlasny-projekt · ${studio.fileName}`;
        }
      }
    } catch { /* ignore */ }
  }
  syncStudioUi();
  if (params.get('studio') === '1' || params.get('custom') === '1') {
    setStudioOpen(true, qTxt ? 'text' : 'art');
  }

  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    attempted = true;
    const problems = render();
    if (problems.length) {
      const first = $(problems[0]);
      const det = first.closest('details.step');
      if (det) det.open = true;
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      first.focus({ preventScroll: true });
      $('#toast').className = 'toast toast--error';
      $('#toast').textContent = t('config.summary');
      return;
    }
    const finVal = checkedValue('finish') || FINISHES[0];
    const st = selectedType();
    const uShare = new URL('produkt.html', location.href);
    if (design) uShare.searchParams.set('wzor', design.id);
    if (TYPE === 'snowboard') uShare.searchParams.set('typ', 'snowboard');
    const finIdx = FINISHES.indexOf(finVal);
    if (finIdx > 0) uShare.searchParams.set('fin', String(finIdx));
    if (st) uShare.searchParams.set('ksztalt', st.id);
    if ($('#colours-1').checked) uShare.searchParams.set('c', ['#z1', '#z2', '#z3'].map((s) => $(s).value.slice(1)).join(','));
    if (studio.bgMode === 'solid') { uShare.searchParams.set('bg', 'solid'); uShare.searchParams.set('bgc', studio.bgColor.slice(1)); }
    if (studio.pairMode && studio.pairMode !== 'identical') uShare.searchParams.set('pair', studio.pairMode);
    writeStudioTransformParams(uShare);
    if (studio.text.trim()) {
      uShare.searchParams.set('txt', studio.text.trim());
      uShare.searchParams.set('font', studio.font);
      uShare.searchParams.set('tdir', studio.textDir);
      uShare.searchParams.set('tsize', String(studio.textSize));
      uShare.searchParams.set('tpos', String(studio.textPosY));
      uShare.searchParams.set('tstroke', studio.textStroke);
      uShare.searchParams.set('tspace', String(studio.textSpacing));
      uShare.searchParams.set('ttgt', studio.textTarget);
      uShare.searchParams.set('tc', studio.textColor.slice(1));
    }
    const hasStudioEdits = Boolean(customArtUrl || studio.text.trim() || studio.bgMode === 'solid');
    if (hasStudioEdits) uShare.searchParams.set('studio', '1');
    if (LANG !== 'pl') uShare.searchParams.set('lang', LANG);
    // Persist a lightweight <=320px data-URI thumbnail for uploaded blob:/data: artwork so custom-photo builds stay visible & editable from koszyk.html!
    const svgClone = $('#preview').cloneNode(true);
    let savedThumbUri = (customArtUrl && customArtUrl.startsWith('data:') && customArtUrl.length < 180000) ? customArtUrl : '';
    const blobImgs = [...svgClone.querySelectorAll('image')].filter((im) => (im.getAttribute('href') || '').startsWith('blob:'));
    if (blobImgs.length) {
      let thumbUri = '';
      try {
        const srcHref = blobImgs[0].getAttribute('href');
        const img = await new Promise((res, rej) => {
          const im = new Image();
          im.onload = () => res(im);
          im.onerror = rej;
          im.src = srcHref;
        });
        const maxSide = 320;
        const sc = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const tc = document.createElement('canvas');
        tc.width = Math.max(1, Math.round((img.naturalWidth || 320) * sc));
        tc.height = Math.max(1, Math.round((img.naturalHeight || 320) * sc));
        tc.getContext('2d').drawImage(img, 0, 0, tc.width, tc.height);
        thumbUri = studio.fit === 'contain' ? tc.toDataURL('image/png') : tc.toDataURL('image/jpeg', 0.78);
      } catch { thumbUri = ''; }
      if (thumbUri && thumbUri.length < 180000) savedThumbUri = thumbUri;
      blobImgs.forEach((im) => {
        if (savedThumbUri) im.setAttribute('href', savedThumbUri);
        else im.remove();
      });
    }
    const itemId = editCartId || `item-${Date.now()}`;
    uShare.searchParams.set('edit', itemId);
    const dObj = $('#later').checked ? null : dims();
    const gearRaw = { brand: $('#brand').value.trim(), model: $('#model').value.trim(), year: $('#year').value.trim() };
    const item = {
      id: itemId,
      equipment: TYPE,
      designId: design.id,
      designName: customArtUrl ? t('config.custom_art_name') : designName(design),
      isCustomArt: Boolean(customArtUrl),
      customArtThumb: savedThumbUri,
      finish: finVal,
      shapeId: st ? st.id : '',
      shape: st ? t(`config.types.${st.id}.name`) : '',
      dimsLater: Boolean($('#later').checked),
      dimsRaw: dObj,
      dims: dObj ? `${dObj.length} cm · ${dObj.tip}-${dObj.waist}-${dObj.tail} mm` : t('config.dims.later_value'),
      gearRaw,
      gear: [gearRaw.brand, gearRaw.model, gearRaw.year].filter(Boolean).join(' '),
      studio: {
        fileName: studio.fileName,
        imgW: studio.imgW,
        imgH: studio.imgH,
        fit: studio.fit,
        accentHex: studio.accentHex,
        bgMode: studio.bgMode,
        bgColor: studio.bgColor,
        pairMode: studio.pairMode,
        text: studio.text.trim(),
        font: studio.font,
        textDir: studio.textDir,
      },
      editHref: 'produkt.html' + uShare.search,
      previewSvg: svgClone.outerHTML,
      qty: 1,
    };
    try {
      const cart = JSON.parse(localStorage.getItem('odzzi-cart') || '[]');
      const idx = editCartId ? cart.findIndex((it) => it && it.id === editCartId) : -1;
      if (idx >= 0) {
        item.qty = cart[idx].qty || 1;
        cart[idx] = item;
      } else {
        cart.unshift(item);
      }
      localStorage.setItem('odzzi-cart', JSON.stringify(cart.slice(0, 12)));
    } catch { /* storage quota fallback */ }
    window.refreshOdzziCartBadge?.();
    const cartHref = LANG === 'pl' ? 'koszyk.html' : `koszyk.html?lang=${LANG}`;
    const cartLbl = t('site.cart').replace(/\s*\(\d+\)/, '');
    $('#toast').className = 'toast toast--ok';
    $('#toast').innerHTML = `${esc(t('site.product.added'))} <a href="${cartHref}" style="color:inherit;text-decoration:underline;font-weight:700;margin-left:6px">${esc(cartLbl)} →</a>`;
  });

  document.querySelectorAll('[data-page]').forEach((el) => {
    el.closest('details').addEventListener('toggle', () => el.childElementCount || loadPage(el.dataset.page, el), { once: true });
  });
  localizeLinks();
  await setDesign(designById(params.get('wzor')));
});
