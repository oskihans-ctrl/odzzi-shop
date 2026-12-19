// Ödzzi ski / snowboard configurator for Shopify Dawn: live SVG preview (portrait zoom-on-hover on desktop,
// compact horizontal strip on mobile), shape cards, colour presets and Dawn variant integration.
// The pure block below is identical to prototype/ski-config.js (indented 2 spaces): verified by scripts/check-pure.js.

(() => {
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

  // Top half of the outline, open path from tip centre to tail centre (y grows down).
  function halfOutline(type, x0, cy, len, hTip, hWaist, hTail) {
    const t = x0 + len * type.tp, w = x0 + len * type.wp, a = x0 + len * type.ap, E = x0 + len, d = E - a;
    const f = (n) => n.toFixed(1);
    const notchDepth = Math.max(len * .022, 4); // skin-clip notch depth for touring skis
    const tips = {
      round: `M${f(x0)} ${f(cy)} C${f(x0)} ${f(cy - hTip * .85)} ${f(x0 + (t - x0) * .35)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
      twin: `M${f(x0)} ${f(cy)} C${f(x0)} ${f(cy - hTip * .97)} ${f(x0 + (t - x0) * .5)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
      tapered: `M${f(x0)} ${f(cy)} C${f(x0)} ${f(cy - hTip * .42)} ${f(x0 + (t - x0) * .42)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
      blunt: `M${f(x0)} ${f(cy)} L${f(x0)} ${f(cy - hTip * .6)} C${f(x0)} ${f(cy - hTip * .92)} ${f(x0 + (t - x0) * .3)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
      notched: `M${f(x0 + notchDepth)} ${f(cy)} L${f(x0)} ${f(cy - hTip * .24)} L${f(x0)} ${f(cy - hTip * .58)} C${f(x0)} ${f(cy - hTip * .95)} ${f(x0 + (t - x0) * .32)} ${f(cy - hTip)} ${f(t)} ${f(cy - hTip)}`,
    };
    const side = `C${f(t + (w - t) * .4)} ${f(cy - hTip)} ${f(t + (w - t) * .6)} ${f(cy - hWaist)} ${f(w)} ${f(cy - hWaist)} ` +
                 `C${f(w + (a - w) * .4)} ${f(cy - hWaist)} ${f(w + (a - w) * .6)} ${f(cy - hTail)} ${f(a)} ${f(cy - hTail)}`;
    const tails = {
      round: `C${f(a + d * .65)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .85)} ${f(E)} ${f(cy)}`,
      twin: `C${f(a + d * .5)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .97)} ${f(E)} ${f(cy)}`,
      tapered: `C${f(a + d * .58)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .42)} ${f(E)} ${f(cy)}`,
      flat: `C${f(a + d * .7)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .7)} L${f(E)} ${f(cy)}`,
      blunt: `C${f(a + d * .85)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .8)} L${f(E)} ${f(cy)}`,
      pin: `C${f(a + d * .45)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .25)} ${f(E)} ${f(cy)}`,
      notched: `C${f(a + d * .68)} ${f(cy - hTail)} ${f(E)} ${f(cy - hTail * .95)} ${f(E)} ${f(cy - hTail * .58)} L${f(E)} ${f(cy - hTail * .24)} L${f(E - notchDepth)} ${f(cy)}`,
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
    const matte = /^mat/i.test(f);
    const chrome = /chrome/i.test(m);
    const metal = /holo/i.test(m) ? 'holo' : /gold/i.test(m) ? 'gold' : chrome ? 'silver' : 'none';
    const glitter = /glitter/i.test(f) ? (/gold/i.test(f) ? 'gold' : /red/i.test(f) ? 'red' : /cosmic/i.test(f) ? 'cosmic' : 'silver') : 'none';
    return { matte, chrome, metal, glitter, prizm: /prizm/i.test(f) };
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
    const padLen = 14, x0 = padLen, totalLen = len + 2 * padLen;
    const hTip = h(d.tip), hWaist = h(d.waist), hTail = h(d.tail);
    const hMax = Math.max(hTip, hWaist, hTail), pad = 10, skiGap = 14, splitPad = type.split ? PREVIEW_GAP : 0;
    const cys = equipment === 'ski' ? [pad + hMax, pad + 3 * hMax + skiGap] : [pad + hMax + splitPad];
    const span = cys[cys.length - 1] + hMax + splitPad + pad;
    const viewBox = portrait ? `0 0 ${span.toFixed(1)} ${totalLen.toFixed(1)}` : `0 0 ${totalLen.toFixed(1)} ${span.toFixed(1)}`;
    const transform = portrait ? `translate(${span.toFixed(1)} 0) rotate(90)` : '';
    return { scale, len, x0, totalLen, hTip, hWaist, hTail, cys, span, viewBox, transform };
  }

  function previewFinishDefs(uid, spec) {
    const { matte, chrome, metal, glitter, prizm } = spec;
    const camber = matte
      ? `<linearGradient id="${uid}-camber" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".07"/><stop offset=".16" stop-color="#000" stop-opacity="0"/><stop offset=".84" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".09"/></linearGradient>`
      : `<linearGradient id="${uid}-camber" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".10"/><stop offset=".18" stop-color="#fff" stop-opacity="${chrome ? '.18' : '.09'}"/><stop offset=".34" stop-color="#fff" stop-opacity="${chrome ? '.36' : '.22'}"/><stop offset=".52" stop-color="#fff" stop-opacity=".02"/><stop offset=".84" stop-color="#000" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>`;
    const length = matte
      ? `<linearGradient id="${uid}-length" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".70" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".06"/></linearGradient>`
      : `<linearGradient id="${uid}-length" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="${chrome ? '.24' : '.14'}"/><stop offset=".26" stop-color="#fff" stop-opacity=".03"/><stop offset=".60" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".09"/></linearGradient>`;
    const sheen = matte ? '' : `<linearGradient id="${uid}-sheen" x1=".12" y1=".9" x2=".88" y2=".1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".36" stop-color="#fff" stop-opacity="0"/><stop offset=".46" stop-color="#fff" stop-opacity="${chrome ? '.30' : '.16'}"/><stop offset=".54" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
    let metalGrad = '';
    if (metal === 'gold') {
      metalGrad = matte
        ? `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="#e6b848" stop-opacity=".22"/><stop offset=".5" stop-color="#b8861d" stop-opacity=".16"/><stop offset="1" stop-color="#d49b27" stop-opacity=".22"/></linearGradient>`
        : `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#fff4bd" stop-opacity=".44"/><stop offset=".22" stop-color="#f2c14e" stop-opacity=".36"/><stop offset=".45" stop-color="#a6740e" stop-opacity=".20"/><stop offset=".68" stop-color="#ffe896" stop-opacity=".36"/><stop offset=".85" stop-color="#8a5d07" stop-opacity=".16"/><stop offset="1" stop-color="#f2c14e" stop-opacity=".28"/></linearGradient>`;
    } else if (metal === 'holo' || prizm) {
      const o = matte ? '.20' : '.32';
      metalGrad = `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#ff7eb3" stop-opacity="${o}"/><stop offset=".22" stop-color="#7afcff" stop-opacity="${o}"/><stop offset=".44" stop-color="#fef08a" stop-opacity="${o}"/><stop offset=".66" stop-color="#c084fc" stop-opacity="${o}"/><stop offset=".84" stop-color="#38bdf8" stop-opacity="${o}"/><stop offset="1" stop-color="#ff9a76" stop-opacity="${o}"/></linearGradient>`;
    } else if (metal === 'silver') {
      metalGrad = matte
        ? `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="#cfd6de" stop-opacity=".18"/><stop offset=".5" stop-color="#6c7784" stop-opacity=".14"/><stop offset="1" stop-color="#cfd6de" stop-opacity=".18"/></linearGradient>`
        : `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#ffffff" stop-opacity=".40"/><stop offset=".22" stop-color="#c2cbd4" stop-opacity=".24"/><stop offset=".42" stop-color="#182028" stop-opacity=".12"/><stop offset=".64" stop-color="#eef2f7" stop-opacity=".34"/><stop offset=".84" stop-color="#6c7784" stop-opacity=".14"/><stop offset="1" stop-color="#ffffff" stop-opacity=".26"/></linearGradient>`;
    }
    const gc = { gold: ['#fff8d6', '#ffd24c', '#ffffff'], red: ['#ffffff', '#ff8080', '#ffd6d6'], cosmic: ['#ffffff', '#c4b5fd', '#7dd3fc'], silver: ['#ffffff', '#e2e8f0', '#ffffff'] }[glitter];
    const glitterPat = gc
      ? `<pattern id="${uid}-glitter" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r=".7" fill="${gc[0]}" opacity=".85"/><circle cx="14" cy="3" r=".45" fill="${gc[1]}" opacity=".7"/><circle cx="20" cy="9" r=".9" fill="${gc[2]}" opacity=".8"/><circle cx="8" cy="13" r=".55" fill="${gc[1]}" opacity=".75"/><circle cx="17" cy="17" r=".6" fill="${gc[0]}" opacity=".7"/><circle cx="4" cy="20" r=".85" fill="${gc[2]}" opacity=".85"/><circle cx="21" cy="21" r=".45" fill="${gc[1]}" opacity=".65"/><path d="M11 8.6L11.4 9.6L12.4 10L11.4 10.4L11 11.4L10.6 10.4L9.6 10L10.6 9.6Z" fill="${gc[0]}" opacity=".9"/><path d="M18 13.8L18.3 14.5L19 14.8L18.3 15.1L18 15.8L17.7 15.1L17 14.8L17.7 14.5Z" fill="${gc[1]}" opacity=".8"/></pattern>`
      : '';
    return camber + length + sheen + metalGrad + glitterPat;
  }

  function previewBoardSvg(uid, id, type, x0, cy, len, hTip, hWaist, hTail, ink, spec, portrait) {
    const ps = pieces(type, x0, cy, len, hTip, hWaist, hTail, PREVIEW_GAP);
    const hLocal = Math.max(hTip, hWaist, hTail) + (type.split ? PREVIEW_GAP : 0);
    const box = `x="${(x0 - 1).toFixed(1)}" y="${(cy - hLocal - 1).toFixed(1)}" width="${(len + 2).toFixed(1)}" height="${(2 * hLocal + 2).toFixed(1)}"`;
    const wm = wordmarkSpec(type, x0, cy, len, hTail, PREVIEW_GAP, portrait);
    const halo = ink === '#ffffff' ? '#000000' : '#ffffff';
    const bevelOp = spec.matte ? '.08' : spec.chrome ? '.36' : '.26';
    const layers = [
      `<rect ${box} fill="url(#${uid}-design)"/>`,
      spec.metal !== 'none' || spec.prizm ? `<rect ${box} fill="url(#${uid}-metal)"/>` : '',
      `<rect ${box} fill="url(#${uid}-camber)"/>`,
      `<rect ${box} fill="url(#${uid}-length)"/>`,
      spec.matte ? '' : `<rect ${box} fill="url(#${uid}-sheen)"/>`,
      spec.glitter !== 'none' ? `<rect ${box} fill="url(#${uid}-glitter)"/>` : '',
      ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="none" stroke="#ffffff" stroke-opacity="${bevelOp}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join(''),
      `<text transform="${wm.transform}" fill="${ink}" fill-opacity=".92" stroke="${halo}" stroke-opacity=".22" stroke-width="1.4" paint-order="stroke" font-family="'Montserrat', sans-serif" font-weight="800" font-size="${wm.size.toFixed(1)}" letter-spacing=".4" text-anchor="middle" dominant-baseline="central">Ödzzi.</text>`,
    ].join('');
    return `<clipPath id="${id}">${ps.map((p) => `<path d="${p.d}" transform="${p.t}"/>`).join('')}</clipPath>` +
      `<g clip-path="url(#${id})">${layers}</g>` +
      ps.map((p) => `<path d="${p.d}" transform="${p.t}" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  }

  function previewMarkup(uid, equipment, lim, type, d, colours, material, finish, tileSvg, tile, portrait, customImgUrl = '') {
    const layout = previewLayout(equipment, lim, type, d, portrait);
    const spec = finishSpec(material, finish);
    const ink = contrastInk(colours);
    const imgPat = customImgUrl
      ? `<pattern id="${uid}-design" patternUnits="objectBoundingBox" width="1" height="1"><image href="${esc(customImgUrl)}" width="${layout.len.toFixed(1)}" height="${(2 * Math.max(layout.hTip, layout.hWaist, layout.hTail)).toFixed(1)}" preserveAspectRatio="xMidYMid slice"/></pattern>`
      : designPattern(`${uid}-design`, tileSvg, tile, colours);
    const defs = `<defs>${imgPat}${previewFinishDefs(uid, spec)}</defs>`;
    const boards = layout.cys.map((cy, i) =>
      previewBoardSvg(uid, `${uid}-board${i}`, type, layout.x0, cy, layout.len, layout.hTip, layout.hWaist, layout.hTail, ink, spec, portrait),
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
    same(finishSpec('Zwykły nadruk', 'Połysk'), { matte: false, chrome: false, metal: 'none', glitter: 'none', prizm: false }, 'gloss spec');
    same(finishSpec('Zwykły nadruk', 'Mat'), { matte: true, chrome: false, metal: 'none', glitter: 'none', prizm: false }, 'matte spec');
    same(finishSpec('Gold Chrome', 'Matte'), { matte: true, chrome: true, metal: 'gold', glitter: 'none', prizm: false }, 'gold matte spec');
    same(finishSpec('Holo Chrome', 'Cosmic Glitter'), { matte: false, chrome: true, metal: 'holo', glitter: 'cosmic', prizm: false }, 'holo glitter spec');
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

  const FIELDS = ['type', 'year', ...DIMS, 'photo'];
  const COLOUR_PRESETS = ['#ffffff', '#0ea5e9', '#93c5fd', '#0f172a', '#475569', '#be0405', '#f97316', '#facc15', '#15803d', '#9333ea', '#ec4899', '#d6c7a9'];

  class OdzziSkiConfig extends HTMLElement {
    connectedCallback() {
      this.i18n = JSON.parse(this.querySelector('[data-i18n]').textContent);
      this.formId = this.dataset.formId;
      this.uid = this.dataset.uid;
      this.options = JSON.parse(this.dataset.options || '[]');
      this.design = JSON.parse(this.querySelector('[data-design-data]').textContent);
      this.equipment = this.dataset.equipment === 'snowboard' ? 'snowboard' : 'ski';
      this.limits = LIMITS[this.equipment];
      this.types = TYPES[this.equipment];
      this.yearMax = parseInt(this.dataset.yearMax, 10);
      this.touched ||= new Set();
      this.mobileQuery ||= window.matchMedia('(max-width: 899px)');

      this.previewWrap ||= this.$('[data-preview-wrap]');
      this.previewCard = this.previewWrap.querySelector('[data-preview-card]');
      this.previewSvg = this.previewWrap.querySelector('[data-preview]');
      this.previewBadge = this.previewWrap.querySelector('[data-badge]');
      this.previewNote = this.previewWrap.querySelector('[data-note]');
      this.mediaSlot = this.closest('.product')?.querySelector('[data-odzzi-media-slot]') || null;

      this.buildTypes();
      this.buildColourPresets();
      ['z1', 'z2', 'z3'].forEach((z, i) => {
        const hex = this.design.palette[i];
        this.input(z).value = hex;
        const hexIn = this.$(`[data-hex="${z}"]`);
        if (hexIn) hexIn.value = hex;
      });

      this.afterBuy ||= this.$('[data-after-buy]');
      this.summary = this.afterBuy.querySelector('[data-summary]');
      document.getElementById(this.formId)?.closest('product-form')?.parentElement?.after(this.afterBuy);

      this.onExpand = () => {
        const full = this.previewCard.classList.toggle('is-full');
        this.previewWrap.querySelector('[data-expand]')?.setAttribute('aria-pressed', String(full));
        const fb = this.previewWrap.querySelector('[data-fullbtn]');
        const ft = this.previewWrap.querySelector('[data-fullbtn-txt]');
        fb?.setAttribute('aria-pressed', String(full));
        if (ft) ft.textContent = full ? this.i18n.zoomBtn : this.i18n.fullBtn;
      };
      this.previewWrap.querySelector('[data-expand]')?.addEventListener('click', this.onExpand);
      this.previewWrap.querySelector('[data-fullbtn]')?.addEventListener('click', this.onExpand);
      this.previewWrap.querySelector('.odzzi-config__stage')?.addEventListener('click', this.onExpand);

      // 2D / 3D interactive preview wiring
      this.is3D = false;
      this.viewer3D = null;
      this.loading3D = false;
      this.last3DState = null;
      this.onModeClick = (e) => {
        const btn = e.target.closest('[data-mode-btn]');
        if (btn) this.setViewMode(btn.dataset.modeBtn);
        const cam = e.target.closest('[data-cam]');
        if (cam && this.viewer3D) this.viewer3D.setView(cam.dataset.cam);
        if (e.target.closest('[data-bindings]') && this.viewer3D) {
          const on = this.viewer3D.toggleBindings();
          const bb = this.previewWrap.querySelector('[data-bindings]');
          bb?.classList.toggle('is-active', on);
          bb?.setAttribute('aria-pressed', String(on));
        }
        if (e.target.closest('[data-spin]') && this.viewer3D) {
          const on = this.viewer3D.toggleSpin();
          const sb = this.previewWrap.querySelector('[data-spin]');
          sb?.classList.toggle('is-spinning', on);
          sb?.setAttribute('aria-pressed', String(on));
        }
      };
      this.previewWrap.addEventListener('click', this.onModeClick);

      this.onMediaChange = () => { this.placePreview(); this.render(); };
      this.mobileQuery.addEventListener('change', this.onMediaChange);
      this.placePreview();

      this.onInput = () => this.render();
      this.onChange = (e) => {
        if (e.target.dataset.field) this.touched.add(e.target.dataset.field);
        this.render();
      };
      this.addEventListener('input', this.onInput);
      this.addEventListener('change', this.onChange);
      this.onSubmit = this.onSubmit.bind(this);
      document.addEventListener('submit', this.onSubmit, true);

      const info = this.closest('product-info');
      if (typeof subscribe === 'function' && typeof PUB_SUB_EVENTS !== 'undefined') {
        this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
          if (!data?.variant?.options) return;
          if (data.sectionId && info && data.sectionId !== info.sectionId) return;
          this.options = data.variant.options;
          this.render();
        });
      }
      this.render();
    }

    disconnectedCallback() {
      this.removeEventListener('input', this.onInput);
      this.removeEventListener('change', this.onChange);
      this.previewWrap?.querySelector('[data-expand]')?.removeEventListener('click', this.onExpand);
      this.previewWrap?.removeEventListener('click', this.onModeClick);
      this.viewer3D?.dispose();
      this.mobileQuery?.removeEventListener('change', this.onMediaChange);
      document.removeEventListener('submit', this.onSubmit, true);
      this.unsubscribe?.();
    }

    setViewMode(mode) {
      this.is3D = mode === '3d';
      this.previewCard.classList.toggle('is-3d', this.is3D);
      const box3d = this.previewWrap.querySelector('[data-preview-3d]');
      if (box3d) box3d.hidden = !this.is3D;
      this.previewWrap.querySelectorAll('[data-mode-btn]').forEach((b) => {
        const active = b.dataset.modeBtn === mode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (this.viewer3D) this.viewer3D.setActive(this.is3D);
      if (this.is3D) this.sync3D();
    }

    async sync3D() {
      if (!this.is3D || !this.last3DState) return;
      const loadingEl = this.previewWrap.querySelector('[data-preview-3d-loading]');
      const canvasBox = this.previewWrap.querySelector('[data-preview-3d-canvas]');
      if (!this.viewer3D && !this.loading3D) {
        this.loading3D = true;
        if (loadingEl) loadingEl.hidden = false;
        try {
          const mod = await import(this.dataset.script3d);
          this.viewer3D = await mod.createSki3DViewer(canvasBox);
          canvasBox.addEventListener('odzzi3d:spin', (e) => {
            const sb = this.previewWrap.querySelector('[data-spin]');
            sb?.classList.toggle('is-spinning', !!e.detail?.spinning);
            sb?.setAttribute('aria-pressed', String(!!e.detail?.spinning));
          });
        } catch (err) {
          console.error('3D preview error:', err);
          if (loadingEl) loadingEl.textContent = 'WebGL unavailable';
          this.loading3D = false;
          return;
        }
        this.loading3D = false;
      }
      if (this.viewer3D) {
        await this.viewer3D.update(this.last3DState);
        if (loadingEl) loadingEl.hidden = true;
      }
    }

    placePreview() {
      if (!this.mediaSlot || !this.previewWrap) return;
      if (!this.mobileQuery.matches) {
        if (this.previewWrap.parentElement !== this.mediaSlot) this.mediaSlot.prepend(this.previewWrap);
      } else if (this.previewWrap.parentElement !== this) {
        this.prepend(this.previewWrap);
      }
    }

    $(selector) { return this.querySelector(selector); }
    input(name) { return this.$(`[data-i="${name}"]`); }
    errEl(field) { return this.$(`[data-e="${field}"]`); }
    num(id) { return parseNum(this.input(id).value); }
    dims() { return Object.fromEntries(DIMS.map((id) => [id, this.num(id)])); }
    get later() { return this.input('later').checked; }
    get type() { return typeById(this.equipment, this.$('input[data-shape]:checked')?.dataset.shape); }
    get custom() { return this.$('[data-mode="custom"]').checked; }
    option(index) { return this.options[this.dataset[index]] || ''; }

    buildColourPresets() {
      ['z1', 'z2', 'z3'].forEach((z) => {
        const box = this.$(`[data-presets="${z}"]`);
        if (!box || box.children.length) return;
        box.innerHTML = COLOUR_PRESETS.map((hex) =>
          `<button type="button" class="odzzi-zone__dot" data-target="${z}" data-hex="${hex}" style="background:${hex}" aria-label="${hex}"></button>`).join('');
        box.querySelectorAll('.odzzi-zone__dot').forEach((btn) => {
          btn.addEventListener('click', () => {
            this.input(z).value = btn.dataset.hex;
            const hexIn = this.$(`[data-hex="${z}"]`);
            if (hexIn) hexIn.value = btn.dataset.hex;
            this.render();
          });
        });
        const picker = this.input(z), hexIn = this.$(`[data-hex="${z}"]`);
        picker.addEventListener('input', () => { if (hexIn) hexIn.value = picker.value; });
        hexIn?.addEventListener('input', () => {
          const v = hexIn.value.trim();
          const full = v.startsWith('#') ? v : '#' + v;
          if (HEX.test(full)) { picker.value = full.toLowerCase(); this.render(); }
        });
      });
    }

    buildTypes() {
      const box = this.$('[data-shapes]');
      if (box.children.length) return;
      box.innerHTML = this.types.map((t) => {
        const l = this.i18n.types[t.id], id = `${this.uid}-type-${t.id}`;
        return `<input type="radio" id="${id}" name="${esc(this.dataset.typeName)}" form="${esc(this.formId)}" value="${esc(t.pl)}" data-shape="${t.id}" data-field="type">
          <label for="${id}" class="${t.photo ? 'odzzi-shape--unknown' : ''}">${iconSvg(this.equipment, t)}<span class="odzzi-type__text"><span class="odzzi-type__name">${esc(l.name)}</span><span class="odzzi-type__desc">${esc(l.desc)}</span></span></label>`;
      }).join('');
    }

    get photoLater() { return this.input('photo-later').checked && !this.type?.photo; }
    get soft() { return !!this.type?.soft; }

    errors() {
      const e = {};
      if (!this.type) e.type = 'type';
      const year = validateYear(this.input('year').value, this.yearMax);
      if (year) e.year = year;
      if (!this.later) Object.assign(e, validateDims(this.dims(), this.limits, this.soft));
      const photo = photoError(this.type, this.input('photo').files[0] || null, this.input('photo-later').checked);
      if (photo) e.photo = photo;
      return e;
    }

    control(field) { return field === 'type' ? this.$('[data-shapes]') : this.input(field); }
    focusTarget(field) { return field === 'type' ? this.$('[data-shapes] input') : this.control(field); }

    paint(errs) {
      let shown = 0;
      for (const f of FIELDS) {
        const msg = this.touched.has(f) && errs[f] ? this.i18n.errors[errs[f]] || errs[f] : '';
        const el = this.errEl(f);
        if (el.textContent !== msg) el.textContent = msg;
        const invalid = String(!!msg);
        if (this.control(f).getAttribute('aria-invalid') !== invalid) this.control(f).setAttribute('aria-invalid', invalid);
        shown += msg ? 1 : 0;
      }
      if (!shown) this.summary.textContent = '';
    }

    render() {
      const later = this.later, type = this.type;
      const errs = this.errors();
      this.paint(errs);
      for (const id of DIMS) this.input(id).disabled = later;
      if (type?.photo) this.input('photo-later').checked = false;
      this.$('[data-photo-later]').hidden = !!type?.photo;
      this.$('[data-photo-req]').hidden = !type?.photo;
      this.input('photo').disabled = this.photoLater;
      this.$('[data-zones]').hidden = !this.custom;
      this.querySelectorAll('[data-zones] input[type="color"]').forEach((i) => { i.disabled = !this.custom; });
      ['z1', 'z2', 'z3'].forEach((z) => {
        const val = this.input(z).value.toLowerCase();
        this.querySelectorAll(`[data-presets="${z}"] .odzzi-zone__dot`).forEach((b) => {
          b.classList.toggle('is-active', b.dataset.hex.toLowerCase() === val);
        });
      });

      const sample = later || DIMS.some((f) => errs[f]);
      const shape = type || this.types[0];
      const d = sample ? dimsOf(shape) : this.dims();
      const warn = sample ? {} : warnDims(d, this.limits, this.soft);
      const warnText = (warn.tip && this.touched.has('tip')) || (warn.tail && this.touched.has('tail')) ? this.i18n.warn : '';
      if (this.$('[data-warn]').textContent !== warnText) this.$('[data-warn]').textContent = warnText;

      // Update step headers & completion checkmarks
      const setStep = (name, val, done) => {
        const vEl = this.$(`[data-val="${name}"]`), sEl = this.$(`[data-step="${name}"]`);
        if (vEl && vEl.textContent !== val) vEl.textContent = val;
        if (sEl) sEl.classList.toggle('is-done', !!done);
      };
      const checkedCol = this.$('.odzzi-pills input:checked');
      setStep('colours', checkedCol?.value || '', true);
      setStep('shape', type ? this.i18n.types[type.id].name : this.i18n.notChosen, !!type);
      const gearText = [this.input('brand')?.value.trim(), this.input('model')?.value.trim(), this.input('year')?.value.trim()].filter(Boolean).join(' ');
      setStep('gear', gearText || this.i18n.optionalShort, !!gearText && !errs.year);
      const fmt = (n) => String(n).replace('.', document.documentElement.lang.startsWith('en') ? '.' : ',');
      setStep('dims', later ? this.i18n.laterVal : (!sample ? `${fmt(d.length)} cm` : this.i18n.notChosen), later || !sample);
      const photoFile = this.input('photo').files[0];
      setStep('photo', this.photoLater ? this.i18n.photoLaterVal : (photoFile && !errs.photo ? photoFile.name : this.i18n.notChosen), !errs.photo);

      const colours = this.custom ? ['z1', 'z2', 'z3'].map((s) => this.input(s).value) : this.design.palette;
      const material = this.option('materialIndex'), finish = this.option('finishIndex');
      const svg = previewMarkup(this.uid, this.equipment, this.limits, shape, d, colours, material, finish, this.design.svg, this.design.tile, true);

      this.previewSvg.setAttribute('viewBox', svg.viewBox);
      this.previewSvg.innerHTML = svg.html;
      this.last3DState = { equipment: this.equipment, type: shape, dims: d, colours, material, finish, designId: this.design.id, tileSvg: this.design.svg, tile: this.design.tile };
      if (this.is3D) this.sync3D();
      this.previewBadge.hidden = !sample;
      const note = sample
        ? (later ? this.i18n.later : this.i18n.example)
        : [`${fmt(d.length)} cm`, `${fmt(d.tip)}-${fmt(d.waist)}-${fmt(d.tail)} mm`, type && this.i18n.types[type.id].name].filter(Boolean).join(' · ');
      this.previewNote.textContent = note;
      this.previewSvg.setAttribute('aria-label', `${this.i18n.previewLabel}: ${note}`);
    }

    onSubmit(e) {
      if (e.target.id !== this.formId) return;
      const errs = this.errors();
      const first = FIELDS.find((f) => errs[f]);

      if (first) {
        e.preventDefault();
        e.stopPropagation();
        FIELDS.forEach((f) => this.touched.add(f));
        this.paint(errs);
        this.summary.textContent = this.i18n.summary;
        const target = this.focusTarget(first);
        const det = target.closest('details.odzzi-step');
        if (det) det.open = true;
        target.closest('.odzzi-input, .odzzi-field').scrollIntoView({ block: 'center' });
        target.focus({ preventScroll: true });
        return;
      }
      const file = this.input('photo');
      if (!file.disabled && file.files.length) {
        e.stopPropagation();
        e.target.enctype = 'multipart/form-data';
      }
    }
  }

  if (!customElements.get('odzzi-ski-config')) customElements.define('odzzi-ski-config', OdzziSkiConfig);
})();
