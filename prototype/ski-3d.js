// Ödzzi Interactive 3D Ski & Snowboard Viewer (Three.js ESM, lazy-loaded when user switches to 3D).
// Builds real sculpted 3D geometry (exact sidecut, rocker/camber profile, woodcore thickness taper,
// crowned topsheet, angled ABS sidewall, steel edges, sintered graphite base) with live PBR wrap textures.

const THREE_CDNS = [
  [
    'https://esm.sh/three@0.170.0',
    'https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js',
  ],
  [
    'https://cdn.jsdelivr.net/npm/three@0.170.0/+esm',
    'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js/+esm',
  ],
];

function importWithTimeout(url, ms = 9000) {
  let tid;
  return Promise.race([
    import(url),
    new Promise((_, rej) => { tid = setTimeout(() => rej(new Error(`CDN timeout: ${url}`)), ms); }),
  ]).finally(() => clearTimeout(tid));
}

let libsPromise = null;
function loadThree() {
  if (!libsPromise) {
    libsPromise = (async () => {
      let lastErr;
      for (const [threeUrl, orbitUrl] of THREE_CDNS) {
        try {
          const [THREE, { OrbitControls }] = await Promise.all([
            importWithTimeout(threeUrl, 9000),
            importWithTimeout(orbitUrl, 9000),
          ]);
          return { THREE, OrbitControls };
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error('Failed to load Three.js');
    })().catch((err) => {
      libsPromise = null;
      throw err;
    });
  }
  return libsPromise;
}

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function hexLum(hex) {
  if (!HEX.test(hex)) return 0;
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function finishSpec(material, finish) {
  const m = String(material || ''), f = String(finish || '');
  const matte = /^(mat|opac)/i.test(f);
  const chrome = /chrome/i.test(m);
  const metal = /holo/i.test(m) ? 'holo' : /gold/i.test(m) ? 'gold' : chrome ? 'silver' : 'none';
  const glitter = /glitter/i.test(f)
    ? (/gold/i.test(f) ? 'gold' : /red/i.test(f) ? 'red' : /cosmic/i.test(f) ? 'cosmic' : 'silver')
    : 'none';
  return { matte, chrome, metal, glitter, prizm: /prizm/i.test(f), rigid: /rigid/i.test(f), bloom: /bloom/i.test(f) };
}

// Smooth half-width (in meters) at normalised length u in [0..1] (0 = tip, 1 = tail).
function evalHalfWidth(type, dims, u) {
  const hTip = (dims.tip / 1000) / 2;
  const hWaist = (dims.waist / 1000) / 2;
  const hTail = (dims.tail / 1000) / 2;
  const { tp, wp, ap } = type;

  if (u <= tp) {
    const t = clamp(u / tp, 0, 1);
    if (type.tip === 'tapered') return hTip * Math.pow(Math.sin(t * Math.PI * 0.5), 0.62);
    if (type.tip === 'blunt') return hTip * (0.64 + 0.36 * Math.sin(t * Math.PI * 0.5));
    if (type.tip === 'twin') return hTip * Math.pow(Math.sin(t * Math.PI * 0.5), 0.34);
    if (type.tip === 'notched') return hTip * Math.pow(Math.sin(Math.max(0.1, t) * Math.PI * 0.5), 0.38);
    return hTip * Math.pow(Math.sin(t * Math.PI * 0.5), 0.36); // round
  }
  if (u <= wp) {
    const t = smoothstep(tp, wp, u);
    return hTip + (hWaist - hTip) * t;
  }
  if (u <= ap) {
    const t = smoothstep(wp, ap, u);
    return hWaist + (hTail - hWaist) * t;
  }
  const t = clamp((1 - u) / (1 - ap), 0, 1);
  if (type.tail === 'flat') return hTail * (0.72 + 0.28 * Math.pow(Math.sin(t * Math.PI * 0.5), 0.45));
  if (type.tail === 'blunt') return hTail * (0.78 + 0.22 * Math.pow(Math.sin(t * Math.PI * 0.5), 0.45));
  if (type.tail === 'pin') return hTail * Math.pow(t, 0.78);
  if (type.tail === 'tapered') return hTail * Math.pow(Math.sin(t * Math.PI * 0.5), 0.72);
  if (type.tail === 'twin') return hTail * Math.pow(Math.sin(t * Math.PI * 0.5), 0.42);
  if (type.tail === 'notched') return hTail * (0.55 + 0.45 * Math.pow(Math.sin(t * Math.PI * 0.5), 0.50));
  if (type.tail === 'swallow') return hTail * (0.72 + 0.28 * Math.pow(Math.sin(t * Math.PI * 0.5), 0.55));
  return hTail * Math.pow(Math.sin(t * Math.PI * 0.5), 0.52); // round
}

// Longitudinal Y recess for tip/tail cutouts (touring notch, swallowtail V).
function evalEndRecess(type, len, u, absS) {
  let dy = 0;
  if (type.tip === 'notched' && u < 0.04) {
    const w = 1 - u / 0.04;
    const center = clamp(1 - absS / 0.34, 0, 1);
    dy -= w * center * len * 0.022;
  }
  if (type.tail === 'notched' && u > 0.96) {
    const w = (u - 0.96) / 0.04;
    const center = clamp(1 - absS / 0.34, 0, 1);
    dy += w * center * len * 0.024;
  } else if (type.tail === 'swallow' && u > 0.88) {
    const w = (u - 0.88) / 0.12;
    const center = clamp(1 - absS / 0.62, 0, 1);
    dy += w * center * len * 0.085;
  }
  return dy;
}

// 3D rocker / camber Z-offset (meters, +Z = towards topsheet / front).
function evalProfileZ(equipment, type, u) {
  const isBoard = equipment === 'snowboard';
  const tipLift = isBoard ? 0.042 : (type.tip === 'tapered' || type.tip === 'twin' ? 0.056 : 0.046);
  const tipZone = isBoard ? 0.16 : 0.15;
  let z = 0;

  // Shovel / nose rocker
  if (u < tipZone) {
    const k = 1 - u / tipZone;
    z += tipLift * k * k * (0.55 + 0.45 * k);
  }
  // Lively authentic underfoot camber arch (visibly sculpted in 3D Profil view!)
  if (u > 0.16 && u < 0.86) {
    const c = Math.sin(((u - 0.16) / 0.70) * Math.PI);
    z += (isBoard ? 0.011 : 0.015) * c;
  }
  // Tail kick
  const twinTail = type.tail === 'twin' || type.tail === 'tapered' || type.tail === 'blunt';
  const tailLift = isBoard
    ? (type.tail === 'swallow' || type.tail === 'flat' ? 0.022 : 0.040)
    : (twinTail ? 0.038 : type.tail === 'pin' ? 0.020 : 0.011);
  const tailZone = twinTail || isBoard ? 0.14 : 0.08;
  if (u > 1 - tailZone) {
    const k = (u - (1 - tailZone)) / tailZone;
    z += tailLift * k * k * (0.6 + 0.4 * k);
  }
  return z;
}

// Realistic alpine woodcore thickness taper (thicker underfoot, thin flexible tips).
function evalThickness(equipment, u) {
  const peak = equipment === 'snowboard' ? 0.0095 : 0.0135;
  const tip = equipment === 'snowboard' ? 0.0034 : 0.0038;
  const bell = Math.exp(-Math.pow((u - 0.52) / 0.28, 2));
  return tip + (peak - tip) * bell;
}

// Builds a watertight 3D sculpted ski or half-board BufferGeometry with 4 material groups:
// 0 = Topsheet (wrap), 1 = Sidewall, 2 = Steel Edge, 3 = Base (ślizg).
function buildBoardGeometry(THREE, equipment, type, dims, splitHalf = 0) {
  // splitHalf: 0 = full board, -1 = left split half, +1 = right split half
  const len = dims.length / 100; // cm -> meters
  const maxHalfW = Math.max(dims.tip, dims.waist, dims.tail) / 2000;
  const N = 112; // lengthwise stations
  const TOP_SEGS = 10; // across topsheet width

  const pos = [];
  const uv = [];
  const groups = [[], [], [], []]; // indices per material: top, sidewall, edge, base

  const addVert = (x, y, z, uTex, vTex) => {
    const idx = pos.length / 3;
    pos.push(x, y, z);
    uv.push(uTex, vTex);
    return idx;
  };
  const pushQuad = (g, a, b, c, d) => {
    g.push(a, b, c, a, c, d);
  };

  // Sample lengthwise stations (denser at tips & tails for crisp silhouette curves)
  const us = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // Slight cosine clustering near tips and tails
    const u = 0.5 * (1 - Math.cos(t * Math.PI)) * 0.45 + t * 0.55;
    us.push(i === 0 ? 0 : i === N ? 1 : u);
  }

  // Build ring arrays per station
  const topRings = [];
  const baseRings = [];
  const sideL = [];
  const sideR = [];
  const edgeL = [];
  const edgeR = [];

  for (let i = 0; i <= N; i++) {
    const u = us[i];
    const yBase = (0.5 - u) * len;
    const hw = Math.max(0.0018, evalHalfWidth(type, dims, u));
    const zBase = evalProfileZ(equipment, type, u);
    const thick = evalThickness(equipment, u);
    const edgeH = Math.min(thick * 0.30, 0.0032);

    const gapHalf = splitHalf !== 0 ? Math.min(0.0025, hw * 0.45) : 0;
    const xMin = splitHalf === 1 ? gapHalf : -hw;
    const xMax = splitHalf === -1 ? -gapHalf : hw;
    const spanX = Math.max(0.001, xMax - xMin);

    const tRow = [];
    const bRow = [];
    for (let j = 0; j <= TOP_SEGS; j++) {
      const f = j / TOP_SEGS;
      const x = xMin + f * spanX;
      const sNorm = clamp(x / hw, -1, 1);
      const absS = Math.abs(sNorm);
      const y = yBase + evalEndRecess(type, len, u, absS);

      // Subtle 3D crowned bevel on the topsheet so front-3/4 studio lights catch a clean diagonal lacquer sweep
      const capFactor = 1 - 0.18 * Math.pow(absS, 2.4);
      const zTop = zBase + thick * capFactor;

      // Planar wrap UV: 1:1 undistorted mapping across max width & full length
      const uTex = 0.5 + x / (2 * maxHalfW);
      const vTex = 1 - u;

      tRow.push(addVert(x, y, zTop, uTex, vTex));
      bRow.push(addVert(x, y, zBase, 1 - uTex, vTex));
    }
    topRings.push(tRow);
    baseRings.push(bRow);

    // Sidewall & Steel Edge strips on outer perimeter (and inner split edge if splitboard)
    const yL = yBase + evalEndRecess(type, len, u, Math.abs(clamp(xMin / hw, -1, 1)));
    const yR = yBase + evalEndRecess(type, len, u, Math.abs(clamp(xMax / hw, -1, 1)));
    const zTopL = zBase + thick * (1 - 0.18 * Math.pow(Math.abs(clamp(xMin / hw, -1, 1)), 2.4));
    const zTopR = zBase + thick * (1 - 0.18 * Math.pow(Math.abs(clamp(xMax / hw, -1, 1)), 2.4));

    // Left perimeter (facing -X): distinct beveled ABS sidewall + brushed stainless steel edge flange
    sideL.push([
      addVert(xMin, yL, zTopL, 0, 1 - u),
      addVert(xMin - (splitHalf === 1 ? 0 : 0.0020), yL, zBase + edgeH, 1, 1 - u),
    ]);
    edgeL.push([
      addVert(xMin - (splitHalf === 1 ? 0 : 0.0020), yL, zBase + edgeH, 0, 1 - u),
      addVert(xMin - (splitHalf === 1 ? 0 : 0.0024), yL, zBase, 1, 1 - u),
    ]);

    // Right perimeter (facing +X)
    sideR.push([
      addVert(xMax, yR, zTopR, 0, 1 - u),
      addVert(xMax + (splitHalf === -1 ? 0 : 0.0020), yR, zBase + edgeH, 1, 1 - u),
    ]);
    edgeR.push([
      addVert(xMax + (splitHalf === -1 ? 0 : 0.0020), yR, zBase + edgeH, 0, 1 - u),
      addVert(xMax + (splitHalf === -1 ? 0 : 0.0024), yR, zBase, 1, 1 - u),
    ]);
  }

  for (let i = 0; i < N; i++) {
    // Topsheet (+Z normal)
    for (let j = 0; j < TOP_SEGS; j++) {
      pushQuad(groups[0], topRings[i][j], topRings[i + 1][j], topRings[i + 1][j + 1], topRings[i][j + 1]);
    }
    // Base (-Z normal, reversed winding)
    for (let j = 0; j < TOP_SEGS; j++) {
      pushQuad(groups[3], baseRings[i][j + 1], baseRings[i + 1][j + 1], baseRings[i + 1][j], baseRings[i][j]);
    }
    // Left sidewall & steel edge (facing -X)
    pushQuad(groups[1], sideL[i][1], sideL[i + 1][1], sideL[i + 1][0], sideL[i][0]);
    pushQuad(groups[2], edgeL[i][1], edgeL[i + 1][1], edgeL[i + 1][0], edgeL[i][0]);

    // Right sidewall & steel edge (facing +X)
    pushQuad(groups[1], sideR[i][0], sideR[i + 1][0], sideR[i + 1][1], sideR[i][1]);
    pushQuad(groups[2], edgeR[i][0], edgeR[i + 1][0], edgeR[i + 1][1], edgeR[i][1]);
  }

  // Close tip & tail end caps with sidewall material
  for (let j = 0; j < TOP_SEGS; j++) {
    pushQuad(groups[1], topRings[0][j + 1], baseRings[0][j + 1], baseRings[0][j], topRings[0][j]);
    pushQuad(groups[1], topRings[N][j], baseRings[N][j], baseRings[N][j + 1], topRings[N][j + 1]);
  }

  const allIdx = [];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  let offset = 0;
  for (let m = 0; m < groups.length; m++) {
    const g = groups[m];
    geo.addGroup(offset, g.length, m);
    for (let k = 0; k < g.length; k++) allIdx.push(g[k]);
    offset += g.length;
  }
  geo.setIndex(allIdx);
  geo.computeVertexNormals();
  return geo;
}

// Procedural high-contrast alpine studio softbox environment map (vertical strip softboxes placed inside the 3/4 camera reflection cone for liquid-gloss lacquer sweeps!).
function buildStudioEnv(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#141c2b');

  const panel = (color, w, h, x, y, z, rx = 0, ry = 0, intensity = 1) => {
    const c = new THREE.Color(color);
    if (intensity !== 1) c.multiplyScalar(intensity);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    envScene.add(m);
  };
  // Balanced HDR studio softboxes + front-3/4 diagonal key strip so Połysk catches a crisp lacquer sweep without clipping
  panel('#ffffff', 9.0, 9.0, 0, 5.2, 2.2, Math.PI / 2, 0, 0.95);
  panel('#ffffff', 0.72, 11.5, -1.05, 1.3, 4.9, 0.08, 0.20, 1.25);
  panel('#ffffff', 0.78, 8.2, 0.15, 2.3, 4.5, 0.24, -0.06, 1.18);
  panel('#f8fafc', 1.10, 10.5, 1.95, 2.1, 4.4, 0.10, -0.34, 1.15);
  panel('#ffffff', 2.0, 11.0, -4.0, 0.6, 3.0, 0, Math.PI / 3.1, 1.05);
  panel('#e0f2fe', 1.8, 11.0, 4.3, 0.4, 2.8, 0, -Math.PI / 3.0, 1.00);
  // Dark negative-fill flags flanking the strips so gloss contrast reads like studio photography
  panel('#020617', 1.3, 10.0, 1.05, 0.2, 4.6, 0, -0.14);
  panel('#020617', 2.0, 10.0, -2.5, 0.2, 4.0, 0, Math.PI / 5.5);
  panel('#64748b', 6.5, 4.5, 0, -4.4, 1.5, -Math.PI / 2, 0);
  panel('#ffffff', 2.2, 9.0, 3.5, 1.4, -3.6, 0, -Math.PI * 0.72);
  panel('#e0f2fe', 2.4, 9.0, -3.5, 1.0, -3.6, 0, Math.PI * 0.72);

  const rt = pmrem.fromScene(envScene, 0.012);
  pmrem.dispose();
  return rt;
}

// Dark sintered graphite base texture + matching stone-grind roughness map so grazing rim light catches real base structure.
function createBaseTextures(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e1219';
  ctx.fillRect(0, 0, c.width, c.height);

  const rc = document.createElement('canvas');
  rc.width = 256;
  rc.height = 1024;
  const rctx = rc.getContext('2d');
  rctx.fillStyle = '#5a5a5a';
  rctx.fillRect(0, 0, rc.width, rc.height);

  // Subtle vertical sintered stone-grind micro-texture (both albedo & roughness)
  ctx.lineWidth = 1;
  rctx.lineWidth = 1;
  for (let x = 2; x < c.width; x += 3) {
    const a = (x % 9 === 0) ? 0.045 : 0.022;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();

    rctx.strokeStyle = (x % 6 === 0) ? '#3c3c3c' : '#767676';
    rctx.beginPath();
    rctx.moveTo(x, 0);
    rctx.lineTo(x, rc.height);
    rctx.stroke();
  }

  // Crisp subtle brand wordmark on the underside
  ctx.save();
  ctx.translate(c.width / 2, c.height * 0.52);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '800 54px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillText('Ödzzi.', 0, 0);
  ctx.restore();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.anisotropy = 4;
  return { map, roughnessMap };
}

// Tight dark ambient-occlusion contact seam directly under the standing ski/board tail edges
function createShadowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 3, 128, 128, 120);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.62)');
  g.addColorStop(0.22, 'rgba(15, 23, 42, 0.34)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.10)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// Soft dark baked ambient-occlusion footprint decal placed directly under 3D bindings on the topsheet
function createBindingAoTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  g.addColorStop(0, 'rgba(2, 6, 23, 0.68)');
  g.addColorStop(0.58, 'rgba(2, 6, 23, 0.36)');
  g.addColorStop(0.84, 'rgba(2, 6, 23, 0.10)');
  g.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Builds a sculpted, flat-mounted two-piece 3D Marker Griffon 13 alpine ski binding aligned to local camber slope
// (beveled ExtrudeGeometry shells, baked topsheet AO footprint, recessed stainless screws, stepped spring collar, titanium jaws, stainless AFD, tubular chrome brakes & sloped heel turret).
function pickBindingAccent(colours) {
  const valid = (colours || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const c2 = valid[1];
  if (c2 && hexLum(c2) > 0.07 && hexLum(c2) < 0.93) return c2;
  const pick = valid.find((c) => hexLum(c) > 0.09 && hexLum(c) < 0.90);
  return pick || c2 || '#be0405';
}

function buildSkiBinding(THREE, equipment, type, dims, aoTex, accentMat) {
  const len = dims.length / 100;
  const group = new THREE.Group();
  const nylonMat = new THREE.MeshPhysicalMaterial({ color: 0x3b4658, roughness: 0.30, metalness: 0.18, clearcoat: 0.42, clearcoatRoughness: 0.28 });
  const anodizedMat = new THREE.MeshStandardMaterial({ color: 0x3b4759, roughness: 0.26, metalness: 0.78 });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf3, roughness: 0.18, metalness: 0.94 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x141922, roughness: 0.84, metalness: 0.04 });
  const dinRedMat = accentMat || new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.26, metalness: 0.58 });
  const aoMat = aoTex ? new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }) : null;

  const mountU = type.wp;
  const surfaceZ = (u) => evalProfileZ(equipment, type, u) + evalThickness(equipment, u);
  const yAt = (u) => (0.5 - u) * len;
  // Positive dx (+0.01 * len) along +Y so atan2 stays near 0 rad (never wraps to ±π!)
  const slopeAt = (u) => Math.atan2(surfaceZ(u - 0.005) - surfaceZ(u + 0.005), 0.01 * len);

  const addScrew = (parent, x, y, z) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.0018, 12), rubberMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y, z);
    parent.add(ring);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.0024, 12), titaniumMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(x, y, z + 0.0005);
    parent.add(head);
  };

  // Adult boot-sole span (~315 mm) with clean bare customer wrap visible underfoot
  const toeU = clamp(mountU - 0.158 / len, 0.16, 0.78);
  const heelU = clamp(mountU + 0.162 / len, 0.22, 0.85);
  const toeY = yAt(toeU), toeZ = surfaceZ(toeU);
  const heelY = yAt(heelU), heelZ = surfaceZ(heelU);

  // ---- A. MARKER GRIFFON TRIPLE-PIVOT T-BAR TOE PIECE ----
  const aoMaxW = Math.min(0.080, Math.max(0.056, (dims.waist || 88) / 1000 - 0.006));
  const toeGrp = new THREE.Group();
  toeGrp.position.set(0, toeY, toeZ);
  toeGrp.rotation.x = slopeAt(toeU);
  if (aoMat) {
    const toeAo = new THREE.Mesh(new THREE.PlaneGeometry(aoMaxW, 0.120), aoMat);
    toeAo.position.set(-0.002, -0.002, 0.0008);
    toeAo.userData.noShadow = true;
    toeGrp.add(toeAo);
  }

  // Tapered beveled composite base chassis
  const toeShape = new THREE.Shape();
  toeShape.moveTo(-0.024, 0.046);
  toeShape.lineTo(0.024, 0.046);
  toeShape.lineTo(0.032, 0.018);
  toeShape.lineTo(0.029, -0.044);
  toeShape.lineTo(-0.029, -0.044);
  toeShape.lineTo(-0.032, 0.018);
  toeShape.closePath();
  const toeBaseGeo = new THREE.ExtrudeGeometry(toeShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0022, bevelSegments: 3 });
  const toeBase = new THREE.Mesh(toeBaseGeo, nylonMat);
  toeBase.position.z = 0.001;
  toeGrp.add(toeBase);

  // 4 recessed stainless mounting screws on the toe chassis
  for (const [sx, sy] of [[-0.017, 0.036], [0.017, 0.036], [-0.021, -0.016], [0.021, -0.016]]) {
    addScrew(toeGrp, sx, sy, 0.0155);
  }

  // Iconic transverse horizontal spring barrel + stepped anodized center housing collar + titanium end-caps
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.070, 22), anodizedMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0, 0.018, 0.022);
  toeGrp.add(barrel);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0152, 0.0152, 0.036, 20), nylonMat);
  collar.rotation.z = Math.PI / 2;
  collar.position.set(0, 0.018, 0.022);
  toeGrp.add(collar);
  for (const s of [-1, 1]) {
    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0116, 0.0116, 0.0062, 16), dinRedMat);
    endCap.rotation.z = Math.PI / 2;
    endCap.position.set(s * 0.0368, 0.018, 0.022);
    toeGrp.add(endCap);
  }

  // Sculpted beveled ExtrudeGeometry nose bridge + recessed DIN window + subtle crimson hairline
  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-0.013, 0.044);
  bridgeShape.lineTo(0.013, 0.044);
  bridgeShape.lineTo(0.017, 0.004);
  bridgeShape.lineTo(0.013, -0.016);
  bridgeShape.lineTo(-0.013, -0.016);
  bridgeShape.lineTo(-0.017, 0.004);
  bridgeShape.closePath();
  const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, { depth: 0.013, bevelEnabled: true, bevelThickness: 0.0024, bevelSize: 0.002, bevelSegments: 2 });
  const bridge = new THREE.Mesh(bridgeGeo, nylonMat);
  bridge.position.set(0, 0, 0.019);
  toeGrp.add(bridge);

  const dinWin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.0028), rubberMat);
  dinWin.position.set(0, 0.014, 0.0338);
  toeGrp.add(dinWin);
  const dinNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.0024, 0.011, 0.002), dinRedMat);
  dinNeedle.position.set(0, 0.014, 0.0348);
  toeGrp.add(dinNeedle);

  // Authentic dark satin glass-filled nylon Triple Pivot Elite toe wings + machined stainless steel boot-glide roller tips
  for (const s of [-1, 1]) {
    const jawShape = new THREE.Shape();
    jawShape.moveTo(0, 0.012);
    jawShape.quadraticCurveTo(s * 0.016, 0.004, s * 0.014, -0.028);
    jawShape.lineTo(s * 0.003, -0.026);
    jawShape.quadraticCurveTo(s * 0.005, -0.004, -s * 0.002, 0.006);
    jawShape.closePath();
    const jawGeo = new THREE.ExtrudeGeometry(jawShape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0015, bevelSegments: 2 });
    const jaw = new THREE.Mesh(jawGeo, nylonMat);
    jaw.position.set(s * 0.021, 0.004, 0.012);
    toeGrp.add(jaw);
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.013, 10), titaniumMat);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(s * 0.027, -0.021, 0.020);
    toeGrp.add(roller);
  }

  // Iconic Marker Griffon machined front nose DIN adjustment bolt collar
  const dinBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.008, 12), titaniumMat);
  dinBolt.position.set(0, 0.046, 0.017);
  toeGrp.add(dinBolt);

  // Authentic 2-material Marker Griffon AFD gliding plate: brushed stainless steel carrier + recessed dark low-friction PTFE center glider bar
  const afdShape = new THREE.Shape();
  afdShape.moveTo(-0.028, 0.012);
  afdShape.lineTo(0.028, 0.012);
  afdShape.lineTo(0.026, -0.013);
  afdShape.lineTo(-0.026, -0.013);
  afdShape.closePath();
  const afd = new THREE.Mesh(
    new THREE.ExtrudeGeometry(afdShape, { depth: 0.0045, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2 }),
    titaniumMat,
  );
  afd.position.set(0, -0.032, 0.0125);
  toeGrp.add(afd);
  const afdPtfe = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.0022), rubberMat);
  afdPtfe.position.set(0, -0.032, 0.018);
  toeGrp.add(afdPtfe);
  for (const dy of [-0.004, 0.004]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.0016, 0.0014), anodizedMat);
    rib.position.set(0, -0.032 + dy, 0.0195);
    toeGrp.add(rib);
  }
  group.add(toeGrp);

  // ---- B. INTER-PIVOT HEEL TURRET + SPRUNG TUBULAR BRAKE ARMS ----
  const heelGrp = new THREE.Group();
  heelGrp.position.set(0, heelY, heelZ);
  heelGrp.rotation.x = slopeAt(heelU);
  if (aoMat) {
    const heelAo = new THREE.Mesh(new THREE.PlaneGeometry(aoMaxW, 0.155), aoMat);
    heelAo.position.set(-0.002, -0.012, 0.0008);
    heelAo.userData.noShadow = true;
    heelGrp.add(heelAo);
  }

  // Anodized slide track base + twin brushed-steel rails + recessed rear mounting screws
  const hBaseShape = new THREE.Shape();
  hBaseShape.moveTo(-0.027, 0.048);
  hBaseShape.lineTo(0.027, 0.048);
  hBaseShape.lineTo(0.024, -0.068);
  hBaseShape.quadraticCurveTo(0, -0.076, -0.024, -0.068);
  hBaseShape.closePath();
  const hBaseGeo = new THREE.ExtrudeGeometry(hBaseShape, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0018, bevelSegments: 2 });
  const hBase = new THREE.Mesh(hBaseGeo, nylonMat);
  hBase.position.z = 0.001;
  heelGrp.add(hBase);

  for (const [sx, sy] of [[-0.017, 0.040], [0.017, 0.040], [-0.014, -0.062], [0.014, -0.062]]) {
    addScrew(heelGrp, sx, sy, 0.014);
  }

  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.098, 0.004), titaniumMat);
    rail.position.set(s * 0.021, -0.012, 0.0135);
    heelGrp.add(rail);
  }

  // Textured rubber brake stomp pedal in front of heel turret
  const stomp = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.034, 0.0085), rubberMat);
  stomp.position.set(0, 0.038, 0.0145);
  heelGrp.add(stomp);
  for (const dy of [-0.010, -0.003, 0.004, 0.011]) {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.0024, 0.002), anodizedMat);
    grip.position.set(0, 0.038 + dy, 0.0195);
    heelGrp.add(grip);
  }

  // Sculpted sloped multi-faceted heel tower (extruded in X, rising cleanly along +Z above the topsheet!)
  const prof = new THREE.Shape();
  prof.moveTo(0.024, 0.012);
  prof.lineTo(-0.056, 0.012);
  prof.lineTo(-0.064, 0.034);
  prof.lineTo(-0.036, 0.054);
  prof.lineTo(0.014, 0.050);
  prof.lineTo(0.026, 0.030);
  prof.closePath();
  const towerGeo = new THREE.ExtrudeGeometry(prof, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 3 });
  towerGeo.translate(0, 0, -0.022);
  // Map shape (x -> ski Y, y -> ski +Z up, extrude z -> ski X width)
  towerGeo.rotateX(Math.PI / 2);
  towerGeo.rotateZ(Math.PI / 2);
  const tower = new THREE.Mesh(towerGeo, nylonMat);
  heelGrp.add(tower);
  for (const s of [-1, 1]) {
    const hTrim = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.044, 0.0055), dinRedMat);
    hTrim.position.set(s * 0.023, -0.016, 0.036);
    heelGrp.add(hTrim);
  }

  // Sculpted beveled brushed-titanium front heel hold-down jaw
  const hJawShape = new THREE.Shape();
  hJawShape.moveTo(-0.020, 0.008);
  hJawShape.lineTo(0.020, 0.008);
  hJawShape.lineTo(0.018, -0.007);
  hJawShape.lineTo(-0.018, -0.007);
  hJawShape.closePath();
  const hJaw = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hJawShape, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0016, bevelSegments: 2 }),
    titaniumMat,
  );
  hJaw.position.set(0, 0.020, 0.033);
  hJaw.rotation.x = -0.18;
  heelGrp.add(hJaw);

  // Flared beveled brushed-aluminum rear step-in / pole-release lever + subtle DIN indicator
  const leverShape = new THREE.Shape();
  leverShape.moveTo(-0.018, 0.020);
  leverShape.lineTo(0.018, 0.020);
  leverShape.lineTo(0.014, -0.020);
  leverShape.quadraticCurveTo(0, -0.025, -0.014, -0.020);
  leverShape.closePath();
  const lever = new THREE.Mesh(
    new THREE.ExtrudeGeometry(leverShape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0015, bevelSegments: 2 }),
    titaniumMat,
  );
  lever.position.set(0, -0.046, 0.042);
  lever.rotation.x = 0.42;
  heelGrp.add(lever);
  const polePocket = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.020, 0.0035), rubberMat);
  polePocket.position.set(0, -0.048, 0.0485);
  polePocket.rotation.x = 0.42;
  heelGrp.add(polePocket);
  const hDin = new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.014, 0.002), dinRedMat);
  hDin.position.set(0, -0.010, 0.056);
  heelGrp.add(hDin);

  // Tightly tucked retracted stainless steel brake arms hugging the actual ski waist edge (flush even on 76 mm Classic skis!)
  const waistHalf = Math.max(0.032, dims.waist / 2000);
  const brakeX = waistHalf - 0.0008;
  for (const s of [-1, 1]) {
    const pivot = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.014, 0.010), anodizedMat);
    pivot.position.set(s * 0.024, 0.032, 0.017);
    heelGrp.add(pivot);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.020, 0.034, 0.017),
      new THREE.Vector3(s * brakeX, 0.020, 0.022),
      new THREE.Vector3(s * brakeX, -0.024, 0.031),
      new THREE.Vector3(s * (brakeX - 0.0055), -0.054, 0.040),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0033, 8, false), titaniumMat);
    heelGrp.add(arm);

    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.028, 0.0070), rubberMat);
    spoon.position.set(s * (brakeX - 0.0065), -0.058, 0.041);
    spoon.rotation.z = s * -0.14;
    spoon.rotation.x = 0.22;
    heelGrp.add(spoon);
  }

  group.add(heelGrp);
  return group;
}

// Builds full adult-scale sculpted 3D Union Force snowboard strap bindings aligned to local camber slope
// (edge-to-edge baseplate, baked topsheet AO footprint, sandblasted gunmetal aluminum heelcup tucked flush beneath highback,
// SOLID 6.5mm thick beveled crescent highback with EVA top lip, 3D curved padded ankle & toe straps with toothed ladder tongues + gleaming aluminum ratchets, 4-screw mini-disc).
function buildSnowboardBindings(THREE, equipment, type, dims, aoTex, accentMat) {
  const len = dims.length / 100;
  const group = new THREE.Group();
  const nylonMat = new THREE.MeshPhysicalMaterial({ color: 0x28313f, roughness: 0.36, metalness: 0.14, clearcoat: 0.28, clearcoatRoughness: 0.34 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x7b8798, roughness: 0.32, metalness: 0.86 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x151a23, roughness: 0.84, metalness: 0.04 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.14, metalness: 0.95 });
  const redAccent = accentMat || new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.26, metalness: 0.58 });
  const aoMat = aoTex ? new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }) : null;

  const surfaceZ = (u) => evalProfileZ(equipment, type, u) + evalThickness(equipment, u);
  // Positive dx (+0.01 * len) along +Y so atan2 stays near 0 rad (never flips 180°!)
  const slopeAt = (u) => Math.atan2(surfaceZ(u - 0.005) - surfaceZ(u + 0.005), 0.01 * len);

  const stanceHalf = Math.min(0.28, len * 0.175);
  const centerU = type.wp;
  const stances = [
    { u: clamp(centerU - stanceHalf / len, 0.22, 0.45), angle: 0.26, side: 1 },  // front foot (+15 deg, outer nose-side ratchets)
    { u: clamp(centerU + stanceHalf / len, 0.55, 0.78), angle: -0.21, side: -1 }, // back foot (-12 deg, outer tail-side ratchets)
  ];

  // Shared solid 6 mm thick curved crescent highback shell geometry (extruded upward along +Z, beveled edges!)
  const makeCrescent = (rOut, rIn, aStart, aEnd, segs = 18) => {
    const sh = new THREE.Shape();
    for (let i = 0; i <= segs; i++) {
      const a = aStart + (aEnd - aStart) * (i / segs);
      const x = Math.cos(a) * rOut, y = Math.sin(a) * rOut;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const a = aStart + (aEnd - aStart) * (i / segs);
      sh.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    }
    sh.closePath();
    return sh;
  };
  const hbShape = makeCrescent(0.065, 0.0585, Math.PI - 1.06, Math.PI + 1.06, 20);
  const hbLipShape = makeCrescent(0.066, 0.0575, Math.PI - 1.02, Math.PI + 1.02, 20);
  const ratchetShape = new THREE.Shape();
  ratchetShape.moveTo(-0.015, -0.009);
  ratchetShape.lineTo(0.015, -0.008);
  ratchetShape.lineTo(0.017, 0.008);
  ratchetShape.lineTo(-0.013, 0.009);
  ratchetShape.closePath();

  for (const st of stances) {
    const fg = new THREE.Group();
    const y = (0.5 - st.u) * len;
    const z = surfaceZ(st.u);
    fg.position.set(0, y, z + 0.001);
    fg.rotation.x = slopeAt(st.u);
    fg.rotation.z = st.angle;

    if (aoMat) {
      const sbAo = new THREE.Mesh(new THREE.PlaneGeometry(0.285, 0.168), aoMat);
      sbAo.position.set(-0.008, -0.004, 0.0007);
      sbAo.userData.noShadow = true;
      fg.add(sbAo);
    }

    // Sculpted adult baseplate (~250 mm heel-to-toe x 145 mm wide, reaching board edges)
    const bp = new THREE.Shape();
    bp.moveTo(-0.118, -0.056);
    bp.quadraticCurveTo(-0.132, 0, -0.118, 0.056);
    bp.lineTo(0.106, 0.064);
    bp.quadraticCurveTo(0.128, 0, 0.106, -0.064);
    bp.closePath();
    const baseGeo = new THREE.ExtrudeGeometry(bp, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0022, bevelSegments: 3 });
    fg.add(new THREE.Mesh(baseGeo, nylonMat));

    // Cushioned EVA footbed + center mini-disc with 4 stainless screws
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.104, 0.005), rubberMat);
    bed.position.set(0.004, 0, 0.013);
    fg.add(bed);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.006, 24), nylonMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 0, 0.0145);
    fg.add(disc);
    for (const [sx, sy] of [[-0.016, -0.016], [0.016, -0.016], [-0.016, 0.016], [0.016, 0.016]]) {
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 12), metalMat);
      sc.rotation.x = Math.PI / 2;
      sc.position.set(sx, sy, 0.0168);
      fg.add(sc);
    }

    // Sandblasted gunmetal aluminum low-profile heelcup hoop tucked flush beneath the highback (zero protruding drawer-handle chrome!)
    const hoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.042, -0.062, 0.016),
      new THREE.Vector3(-0.102, -0.058, 0.032),
      new THREE.Vector3(-0.126, 0, 0.042),
      new THREE.Vector3(-0.102, 0.058, 0.032),
      new THREE.Vector3(-0.042, 0.062, 0.016),
    ]);
    fg.add(new THREE.Mesh(new THREE.TubeGeometry(hoopCurve, 24, 0.0056, 10, false), gunmetalMat));

    // SOLID 6.5mm thick beveled cupped asymmetric highback + soft EVA top calf pad seated inside the heelcup hoop!
    const hbGrp = new THREE.Group();
    hbGrp.position.set(-0.064, 0, 0.024);
    hbGrp.rotation.y = 0.14; // ergonomic forward lean into boot calf
    const hbGeo = new THREE.ExtrudeGeometry(hbShape, { depth: 0.160, bevelEnabled: true, bevelThickness: 0.0022, bevelSize: 0.0018, bevelSegments: 2 });
    hbGrp.add(new THREE.Mesh(hbGeo, nylonMat));
    const hbLipGeo = new THREE.ExtrudeGeometry(hbLipShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0016, bevelSegments: 2 });
    const hbLip = new THREE.Mesh(hbLipGeo, rubberMat);
    hbLip.position.z = 0.156;
    hbGrp.add(hbLip);
    // Molded external spine rib + color-matched anodized forward-lean adjuster block & heelcup anchor bolts
    const hbRib = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.014, 0.124), gunmetalMat);
    hbRib.position.set(-0.064, 0, 0.078);
    hbGrp.add(hbRib);
    const flad = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.032, 0.024), redAccent);
    flad.position.set(-0.066, 0, 0.098);
    hbGrp.add(flad);
    for (const s of [-1, 1]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 12), redAccent);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(-0.042, s * 0.064, 0.018);
      fg.add(bolt);
    }
    fg.add(hbGrp);

    // Swept flat-contoured webbing ribbon helper (replaces round rubber tubes with real Union Exoframe flat padded straps!)
    const buildStrapRibbon = (curve, widthX, thickZ, steps = 24) => {
      const profile = [
        [-0.5, -0.35], [-0.42, -0.5], [0.42, -0.5], [0.5, -0.35],
        [0.5, 0.35], [0.42, 0.5], [-0.42, 0.5], [-0.5, 0.35],
      ];
      const P = profile.length;
      const pos = [];
      const idx = [];
      const xAxis = new THREE.Vector3(1, 0, 0);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = curve.getPointAt(t);
        const tan = curve.getTangentAt(t).normalize();
        const nrm = new THREE.Vector3().crossVectors(xAxis, tan).normalize();
        if (nrm.z < 0) nrm.negate();
        const wScale = 0.68 + 0.32 * Math.sin(t * Math.PI);
        const w = widthX * wScale;
        for (let j = 0; j < P; j++) {
          const px = profile[j][0] * w;
          const pz = profile[j][1] * thickZ;
          pos.push(pt.x + px, pt.y + nrm.y * pz, pt.z + nrm.z * pz);
        }
      }
      for (let i = 0; i < steps; i++) {
        for (let j = 0; j < P; j++) {
          const jn = (j + 1) % P;
          const a = i * P + j, b = i * P + jn, c = (i + 1) * P + jn, d = (i + 1) * P + j;
          idx.push(a, b, c, a, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };

    // 3D curved ergonomic flat-padded Exoframe ankle strap + ladder tongue + flush forged aluminum ratchet buckle
    const ankleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.022, -0.068, 0.015),
      new THREE.Vector3(-0.008, -0.048, 0.041),
      new THREE.Vector3(0.008, 0, 0.052),
      new THREE.Vector3(-0.008, 0.048, 0.041),
      new THREE.Vector3(-0.022, 0.068, 0.015),
    ]);
    const ankleStrap = new THREE.Mesh(buildStrapRibbon(ankleCurve, 0.036, 0.0085, 24), nylonMat);
    fg.add(ankleStrap);

    const aMountT = st.side > 0 ? 0.72 : 0.28;
    const aMountPt = ankleCurve.getPointAt(aMountT);
    const aLadderCurve = new THREE.CatmullRomCurve3([
      ankleCurve.getPointAt(st.side > 0 ? 0.66 : 0.34).clone().add(new THREE.Vector3(0.004, 0, 0.004)),
      aMountPt.clone().add(new THREE.Vector3(0.003, st.side * 0.008, -0.004)),
      new THREE.Vector3(-0.016, st.side * 0.068, 0.016),
    ]);
    fg.add(new THREE.Mesh(buildStrapRibbon(aLadderCurve, 0.016, 0.0035, 12), rubberMat));

    const aRatchet = new THREE.Mesh(
      new THREE.ExtrudeGeometry(ratchetShape, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0014, bevelSegments: 2 }),
      metalMat,
    );
    aRatchet.position.set(aMountPt.x - 0.002, aMountPt.y, aMountPt.z + 0.003);
    aRatchet.rotation.x = st.side * 0.62;
    fg.add(aRatchet);
    const aLever = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.007, 0.0045), redAccent);
    aLever.position.set(aMountPt.x + 0.001, aMountPt.y + st.side * 0.004, aMountPt.z + 0.011);
    aLever.rotation.x = st.side * 0.62;
    fg.add(aLever);

    // 3D curved flat cap toe strap + matching toe ladder tongue + flush forged aluminum toe ratchet
    const toeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.076, -0.064, 0.015),
      new THREE.Vector3(0.094, -0.036, 0.034),
      new THREE.Vector3(0.104, 0, 0.039),
      new THREE.Vector3(0.094, 0.036, 0.034),
      new THREE.Vector3(0.076, 0.064, 0.015),
    ]);
    const toeStrap = new THREE.Mesh(buildStrapRibbon(toeCurve, 0.024, 0.0055, 22), rubberMat);
    fg.add(toeStrap);

    const tMountT = st.side > 0 ? 0.74 : 0.26;
    const tMountPt = toeCurve.getPointAt(tMountT);
    const tLadderCurve = new THREE.CatmullRomCurve3([
      toeCurve.getPointAt(st.side > 0 ? 0.68 : 0.32).clone().add(new THREE.Vector3(0.002, 0, 0.003)),
      tMountPt.clone().add(new THREE.Vector3(0.001, st.side * 0.007, -0.003)),
      new THREE.Vector3(0.076, st.side * 0.064, 0.016),
    ]);
    fg.add(new THREE.Mesh(buildStrapRibbon(tLadderCurve, 0.013, 0.003, 10), rubberMat));

    const tRatchet = new THREE.Mesh(
      new THREE.ExtrudeGeometry(ratchetShape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0012, bevelSegments: 2 }),
      metalMat,
    );
    tRatchet.scale.set(0.75, 0.78, 1);
    tRatchet.position.set(tMountPt.x - 0.002, tMountPt.y, tMountPt.z + 0.002);
    tRatchet.rotation.x = st.side * 0.56;
    fg.add(tRatchet);
    const tLever = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0055, 0.0038), redAccent);
    tLever.position.set(tMountPt.x, tMountPt.y + st.side * 0.0035, tMountPt.z + 0.0085);
    tLever.rotation.x = st.side * 0.56;
    fg.add(tLever);

    group.add(fg);
  }
  return group;
}

// Rasterises the recoloured SVG design tile + Wrap Studio custom photo, tone filters & curated Google Fonts into a high-res topsheet CanvasTexture.
const STUDIO_FONT_WEIGHTS = {
  Montserrat: 800, Anton: 400, Oswald: 700, 'Bebas Neue': 400,
  Syncopate: 700, 'Playfair Display': 800, 'Caveat Brush': 400, 'Permanent Marker': 400, 'JetBrains Mono': 700,
};

function loadImg(url) {
  return new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
}

async function renderTopsheetCanvas(state, skiSide = 'both') {
  const { tileSvg, tile, colours, equipment, dims, spec, customImageUrl, studio } = state;
  const st = studio || {};
  const W = equipment === 'snowboard' ? 640 : 384;
  const H = 1536;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const safeCols = colours.map((x) => (HEX.test(x) ? x : '#000000'));
  const inner = tileSvg
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/var\(--c([123])\)/g, (m, n) => safeCols[n - 1]);
  const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile.w}" height="${tile.h}" viewBox="0 0 ${tile.w} ${tile.h}">${inner}</svg>`;

  // Physical millimeter-to-canvas densities (compensates for anamorphic canvas UV stretch on 3D mesh!)
  const maxWmm = Math.max(dims.tip, dims.waist, dims.tail);
  const lenMm = dims.length * 10;
  const pxPerMmX = W / maxWmm;
  const pxPerMmY = H / lenMm;
  const squashY = pxPerMmY / pxPerMmX;

  // 1. Base layer: solid studio color OR tiled Ödzzi pattern
  if (st.bgMode === 'solid' && HEX.test(st.bgColor || '')) {
    ctx.fillStyle = st.bgColor;
    ctx.fillRect(0, 0, W, H);
  } else {
    const patUrl = URL.createObjectURL(new Blob([fullSvg], { type: 'image/svg+xml;charset=utf-8' }));
    const patImg = await loadImg(patUrl);
    URL.revokeObjectURL(patUrl);
    ctx.fillStyle = safeCols[0];
    ctx.fillRect(0, 0, W, H);
    if (patImg) {
      const tileScale = 0.58;
      const previewScale = 960 / (equipment === 'snowboard' ? 1900 : 2000);
      const tileMmW = (tile.w * tileScale) / previewScale;
      const tileMmH = (tile.h * tileScale) / previewScale;
      const drawW = Math.max(24, tileMmW * pxPerMmX);
      const drawH = Math.max(24, tileMmH * pxPerMmY);
      for (let y = 0; y < H + drawH; y += drawH) {
        for (let x = 0; x < W + drawW; x += drawW) ctx.drawImage(patImg, x, y, drawW, drawH);
      }
    }
  }

  // 2. Uploaded custom photo/logo in true isotropic mm-space (zero vertical stretch, shear-free rotation, exact 41.7mm Panorama gap!)
  const artUrl = st.imageUrl || customImageUrl || '';
  if (artUrl) {
    const artImg = await loadImg(artUrl);
    if (artImg) {
      const isPano = equipment === 'ski' && st.pairMode === 'panorama' && (skiSide === 'left' || skiSide === 'right');
      const isMir = equipment === 'ski' && st.pairMode === 'mirror' && skiSide === 'right';
      const aspect = (artImg.naturalWidth || artImg.width || 1) / (artImg.naturalHeight || artImg.height || 1);
      const fit = st.fit === 'contain' ? 'contain' : 'cover';
      const gapPx = Math.round((20 * (2000 / 960)) * pxPerMmX); // exact 41.67 mm panorama gap matching 2D & 1:1 CMYK PDF
      const targetW = isPano ? (W * 2 + gapPx) : W;
      const targetH = lenMm * pxPerMmX; // physical board height expressed in isotropic pxPerMmX units
      let dw, dh;
      if (fit === 'contain') {
        const pw = targetW * 0.86, ph = targetH * 0.86;
        if (aspect > pw / ph) { dw = pw; dh = pw / aspect; } else { dh = ph; dw = ph * aspect; }
      } else {
        if (aspect > targetW / targetH) { dh = targetH; dw = targetH * aspect; } else { dw = targetW; dh = targetW / aspect; }
      }
      const sc = Number(st.scale) || 1;
      dw *= sc;
      dh *= sc;
      let tx = ((Number(st.panX) || 0) / 100) * (W * 0.85);
      if (isPano) tx += skiSide === 'left' ? (W + gapPx) / 2 : -(W + gapPx) / 2;
      const ty = ((Number(st.panY) || 0) / 100) * (H * 0.45);
      const rotRad = ((Number(st.rotate) || 0) * Math.PI) / 180;

      ctx.save();
      ctx.globalAlpha = Number.isFinite(st.opacity) ? st.opacity : 1;
      const fParts = [];
      let bri = 100 + (Number(st.brightness) || 0);
      let sat = 100 + (Number(st.saturation) || 0);
      let con = 100;
      if (st.tone === 'alpine') { con = 114; sat = Math.round(sat * 1.16); }
      else if (st.tone === 'bw') { sat = 0; con = 118; }
      else if (st.tone === 'vintage') { con = 107; sat = Math.round(sat * 0.84); fParts.push('sepia(14%)'); }
      if (bri !== 100) fParts.push(`brightness(${Math.max(40, bri)}%)`);
      if (con !== 100) fParts.push(`contrast(${con}%)`);
      if (sat !== 100) fParts.push(`saturate(${Math.max(0, sat)}%)`);
      if (fParts.length && 'filter' in ctx) ctx.filter = fParts.join(' ');
      ctx.translate(W / 2 + tx, H / 2 + ty);
      ctx.scale(1, squashY); // restore true 1:1 physical aspect ratio before mirror/rotate/draw!
      if (isMir) ctx.scale(-1, 1);
      ctx.rotate(rotRad);
      ctx.drawImage(artImg, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }
  }

  // 3. Custom Wrap Studio typography in isotropic physical mm-space (1:1 aspect & sizing parity with 2D SVG & CMYK PDF!)
  const userTxt = String(st.text || '').trim().slice(0, 32);
  const showTxt = userTxt && !(equipment === 'ski' && ((st.textTarget === 'left' && skiSide === 'right') || (st.textTarget === 'right' && skiSide === 'left')));
  let estTxtHalfH = 0;
  if (showTxt) {
    const fontName = STUDIO_FONT_WEIGHTS[st.font] ? st.font : 'Anton';
    const fontW = STUDIO_FONT_WEIGHTS[fontName] || 700;
    const mmPerU = (equipment === 'snowboard' ? 1900 : 2000) / 960;
    const sizeScale = equipment === 'snowboard' ? 1.55 : 0.92;
    const fs = Math.round((Number(st.textSize) || 26) * sizeScale * mmPerU * pxPerMmX);
    const fontSpec = `${fontW} ${fs}px "${fontName}", sans-serif`;
    if (typeof document !== 'undefined' && document.fonts?.load) {
      try { await Promise.race([document.fonts.load(fontSpec, userTxt), new Promise((r) => setTimeout(r, 600))]); } catch { /* ignore */ }
    }
    const posY = ((Number(st.textPosY) || 26) / 100) * H;
    const dir = st.textDir || 'vertical';
    const col = HEX.test(st.textColor || '') ? st.textColor : '#ffffff';
    const stMode = st.textStroke || 'dark';
    const stCol = stMode === 'dark' ? '#090d16' : stMode === 'light' ? '#ffffff' : null;
    const tracking = Math.max(0, Number(st.textSpacing) || 0) * 0.55 * mmPerU * pxPerMmX;
    ctx.save();
    ctx.font = fontSpec;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = col;
    if (stCol) { ctx.strokeStyle = stCol; ctx.lineWidth = Math.max(4, fs * 0.14); }
    const drawWord = (s, x, y, maxW) => {
      if (tracking > 0.5 && s.length > 1) {
        const chars = [...s];
        const widths = chars.map((ch) => ctx.measureText(ch).width);
        const total = widths.reduce((a, b) => a + b, 0) + tracking * (chars.length - 1);
        const shrink = maxW && total > maxW ? maxW / total : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(shrink, shrink);
        let cur = -total / 2;
        chars.forEach((ch, idx) => {
          const cx = cur + widths[idx] / 2;
          if (stCol) ctx.strokeText(ch, cx, 0);
          ctx.fillText(ch, cx, 0);
          cur += widths[idx] + tracking;
        });
        ctx.restore();
      } else {
        const rawW = ctx.measureText(s).width;
        const shrink = maxW && rawW > maxW ? maxW / rawW : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(shrink, shrink);
        if (stCol) ctx.strokeText(s, 0, 0);
        ctx.fillText(s, 0, 0);
        ctx.restore();
      }
    };
    ctx.translate(W / 2, posY);
    ctx.scale(1, squashY);
    if (dir === 'stacked') {
      const chars = [...userTxt];
      const step = fs * 0.94;
      const startY = -((chars.length - 1) * step) / 2;
      chars.forEach((ch, idx) => drawWord(ch, 0, startY + idx * step, W * 0.84));
      estTxtHalfH = (chars.length * step) / (2 * lenMm * pxPerMmX);
    } else if (dir === 'vertical') {
      ctx.rotate(Math.PI / 2);
      const maxLenPx = lenMm * pxPerMmX * 0.86;
      const chars = [...userTxt];
      const rawLenPx = tracking > 0.5 && chars.length > 1
        ? chars.reduce((a, ch) => a + ctx.measureText(ch).width, 0) + tracking * (chars.length - 1)
        : ctx.measureText(userTxt).width;
      estTxtHalfH = Math.min(maxLenPx, rawLenPx) / (2 * lenMm * pxPerMmX);
      drawWord(userTxt, 0, 0, maxLenPx);
    } else {
      drawWord(userTxt, 0, 0, W * 0.84);
      estTxtHalfH = (fs * 0.7) / (lenMm * pxPerMmX);
    }
    ctx.restore();
  }

  // Subtle diagonal rigid weave micro-texture
      if (spec.rigid) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.07)';
        ctx.lineWidth = 2;
        for (let i = -H; i < W + H; i += 10) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + H, H);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Glitter micro-flecks
      if (spec.glitter !== 'none') {
        const palettes = {
          gold: ['#fffbeb', '#fde047', '#f59e0b', '#ffffff'],
          red: ['#ffffff', '#fca5a5', '#ef4444', '#fee2e2'],
          cosmic: ['#ffffff', '#c4b5fd', '#7dd3fc', '#f0abfc'],
          silver: ['#ffffff', '#e2e8f0', '#cbd5e1', '#ffffff'],
        };
        const pal = palettes[spec.glitter] || palettes.silver;
        // Deterministic pseudo-random sparkles so updates don't flicker
        let seed = 4219;
        const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        const count = equipment === 'snowboard' ? 2400 : 1400;
        for (let i = 0; i < count; i++) {
          const x = rand() * W, y = rand() * H, r = 0.7 + rand() * 1.6;
          ctx.fillStyle = pal[i % pal.length];
          ctx.globalAlpha = 0.55 + rand() * 0.45;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Subtle subsurface PBT/fiberglass diagonal laminate micro-weave so flat vector colors read as real laminated ski topsheets!
      ctx.save();
      ctx.globalAlpha = spec.matte ? 0.05 : 0.032;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let d = -H; d < W + H; d += 10) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d - H, H);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp "Ödzzi." studio badge lozenge + live factory sidecut spec typography near tail (sampled from local pixel luminance; auto-hides when custom text occupies tail!)
      const txtBottomFrac3D = showTxt ? ((Number(st.textPosY) || 26) / 100) + estTxtHalfH : 0;
      const hideSpec3D = txtBottomFrac3D > 0.69;
      const hideBadge3D = txtBottomFrac3D > 0.80;

      const isSplit = !!state.type?.split;
      const wmX = isSplit ? W * 0.27 : W / 2;
      const wmY = H * (state.type?.tail === 'swallow' ? 0.825 : 0.895);
      let localLum = hexLum(safeCols[0]);
      try {
        const sw = Math.max(8, Math.round(W * (isSplit ? 0.30 : 0.45))), sh = Math.max(8, Math.round(W * 0.14));
        const px = ctx.getImageData(Math.max(0, Math.round(wmX - sw / 2)), Math.max(0, Math.round(wmY - sh / 2)), sw, sh).data;
        let sum = 0, n = 0;
        for (let i = 0; i < px.length; i += 16) {
          sum += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
          n++;
        }
        if (n > 0) localLum = sum / n;
      } catch {}
      const ink = localLum > 0.46 ? '#0f172a' : '#ffffff';
      const pillBg = ink === '#ffffff' ? 'rgba(11, 15, 23, 0.72)' : 'rgba(255, 255, 255, 0.74)';
      // Apply isotropic squashY compensation so 3D tail badge & sidecut spec NEVER stretch vertically (matching 2D SVG 1:1!)
      const fontSize = Math.round(W * (isSplit ? 0.095 : 0.135));
      const pw = fontSize * 3.8, ph = fontSize * 1.48, pr = fontSize * 0.34;
      if (!hideBadge3D) {
        ctx.save();
        ctx.translate(wmX, wmY);
        ctx.scale(1, squashY);
        ctx.font = `800 ${fontSize}px Montserrat, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pillBg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-pw / 2, -ph / 2, pw, ph, pr);
        else ctx.rect(-pw / 2, -ph / 2, pw, ph);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.96;
        ctx.fillText('Ödzzi.', 0, 0);
        ctx.restore();
      }
      // Factory sidecut spec micro-typography in matching knockout pill above tail badge (hidden on Splitboard so center seam never slices it!)
      if (state.dims && !hideSpec3D && !isSplit) {
        const specTxt = `${Math.round(state.dims.length)} CM · ${Math.round(state.dims.tip)}/${Math.round(state.dims.waist)}/${Math.round(state.dims.tail)}`;
        const specSize = Math.max(16, Math.round(W * 0.068));
        ctx.save();
        const sySpec = wmY - ph * squashY * 1.28;
        ctx.translate(W / 2, sySpec);
        ctx.scale(1, squashY);
        ctx.font = `700 ${specSize}px Montserrat, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const swSpec = ctx.measureText(specTxt).width + specSize * 1.1;
        const shSpec = specSize * 1.65;
        ctx.fillStyle = ink === '#ffffff' ? 'rgba(11, 15, 23, 0.58)' : 'rgba(255, 255, 255, 0.64)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-swSpec / 2, -shSpec / 2, swSpec, shSpec, specSize * 0.32);
        else ctx.rect(-swSpec / 2, -shSpec / 2, swSpec, shSpec);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.88;
        ctx.fillText(specTxt, 0, 0);
        ctx.restore();
      }

      return c;
}

export async function createSki3DViewer(container) {
  const { THREE, OrbitControls } = await loadThree();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  const onCtxLost = (e) => { e.preventDefault(); cancelAnimationFrame(rafId); };
  const onCtxRestored = () => { if (active) { resize(); animate(); } };
  renderer.domElement.addEventListener('webglcontextlost', onCtxLost, false);
  renderer.domElement.addEventListener('webglcontextrestored', onCtxRestored, false);

  const scene = new THREE.Scene();
  const envRT = buildStudioEnv(THREE, renderer);
  scene.environment = envRT.texture;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 25);
  let heroDist = 3.65;
  let initialCamPlaced = false;
  camera.position.set(heroDist * 0.30, 0.22, heroDist * 0.94);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 1.2;
  controls.maxDistance = 6.2;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.15;
  controls.target.set(0, -0.05, 0);

  // Stop auto-rotate & cancel any camera preset lerp the moment the user interacts manually
  let userPaused = false;
  controls.addEventListener('start', () => {
    userPaused = true;
    targetCamPos = null;
    controls.autoRotate = false;
    container.dispatchEvent(new CustomEvent('odzzi3d:spin', { detail: { spinning: false } }));
  });

  // High-contrast studio 3-point lighting with buttery soft-penumbra shadows (no cardboard cutout floor edges!)
  const amb = new THREE.HemisphereLight('#ffffff', '#94a3b8', 0.60);
  scene.add(amb);
  const key = new THREE.DirectionalLight('#ffffff', 1.38);
  key.position.set(1.3, 4.6, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.blurSamples = 16;
  key.shadow.camera.left = -1.35;
  key.shadow.camera.right = 1.35;
  key.shadow.camera.top = 1.65;
  key.shadow.camera.bottom = -1.55;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 11.0;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.018;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#dbeafe', 1.18);
  rim.position.set(-2.6, 1.7, -2.8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight('#ffffff', 0.46);
  fill.position.set(-2.2, -0.6, 2.5);
  scene.add(fill);

  // Subtle soft studio floor shadow + tight dark grounded AO seam directly under tail edges
  const floorShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 4.5),
    new THREE.ShadowMaterial({ opacity: 0.06 }),
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.receiveShadow = true;
  floorShadow.position.y = -0.86;
  scene.add(floorShadow);

  const shadowTex = createShadowTexture(THREE);
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.36),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.859;
  scene.add(shadowPlane);

  const bindingAoTex = createBindingAoTexture(THREE);

  // Shared PBR materials (liquid-gloss clearcoat for Połysk!)
  const topMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    envMapIntensity: 1.45,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({ color: 0x2a3444, roughness: 0.32, metalness: 0.14 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.98 });
  const baseTex = createBaseTextures(THREE);
  const baseMat = new THREE.MeshStandardMaterial({
    map: baseTex.map,
    roughnessMap: baseTex.roughnessMap,
    roughness: 0.55,
    metalness: 0.14,
  });
  const topMatR = topMat.clone();
  const materials = [topMat, sidewallMat, edgeMat, baseMat];
  const materialsR = [topMatR, sidewallMat, edgeMat, baseMat];

  const rootGroup = new THREE.Group();
  // Slight dynamic lean so skis feel sculpted in 3D space immediately
  rootGroup.rotation.x = -0.04;
  scene.add(rootGroup);

  const bindingsGroup = new THREE.Group();
  bindingsGroup.visible = true;
  rootGroup.add(bindingsGroup);

  let geoKey = '';
  let texKey = '';
  let topTex = null;
  let topTexR = null;
  let texSeq = 0;
  let active = true;
  let rafId = 0;
  let targetCamPos = null;
  let showBindings = true;

  function resize() {
    const w = Math.max(10, container.clientWidth);
    const h = Math.max(10, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  function animate() {
    if (!active) return;
    rafId = requestAnimationFrame(animate);
    if (targetCamPos) {
      camera.position.lerp(targetCamPos, 0.20);
      if (camera.position.distanceTo(targetCamPos) < 0.012) targetCamPos = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  function applyMaterialProps(spec) {
    for (const m of [topMat, topMatR]) {
      m.color.set(spec.metal === 'gold' ? 0xffe49c : spec.metal === 'silver' ? 0xf1f5f9 : 0xffffff);
      if (spec.metal === 'silver' || spec.metal === 'gold') {
        m.metalness = spec.matte ? 0.55 : 0.84;
        m.roughness = spec.matte ? 0.44 : 0.14;
        m.clearcoat = spec.matte ? 0.12 : 1.0;
        m.clearcoatRoughness = 0.05;
        m.envMapIntensity = spec.matte ? 1.2 : 1.75;
        m.iridescence = 0;
      } else if (spec.metal === 'holo' || spec.prizm) {
        m.metalness = spec.matte ? 0.35 : 0.64;
        m.roughness = spec.matte ? 0.46 : 0.14;
        m.clearcoat = spec.matte ? 0.15 : 1.0;
        m.clearcoatRoughness = 0.05;
        m.iridescence = 1.0;
        m.iridescenceIOR = 1.42;
        m.iridescenceThicknessRange = [180, 620];
        m.envMapIntensity = 1.55;
      } else if (spec.bloom) {
        m.metalness = 0.14;
        m.roughness = 0.22;
        m.clearcoat = 0.85;
        m.clearcoatRoughness = 0.12;
        m.iridescence = 0.55;
        m.iridescenceIOR = 1.3;
        m.iridescenceThicknessRange = [200, 440];
        m.envMapIntensity = 1.3;
      } else {
        m.metalness = spec.glitter !== 'none' ? 0.18 : 0.04;
        m.roughness = spec.matte ? 0.80 : (spec.rigid ? 0.40 : 0.09);
        m.clearcoat = spec.matte ? 0.0 : 1.0;
        m.clearcoatRoughness = spec.matte ? 0.55 : (spec.glitter !== 'none' ? 0.06 : 0.042);
        m.iridescence = 0;
        m.envMapIntensity = spec.matte ? 0.48 : 1.32;
      }
      m.needsUpdate = true;
    }
  }

  const bindingAccentMat = new THREE.MeshPhysicalMaterial({ color: 0xbe0405, roughness: 0.24, metalness: 0.62, clearcoat: 0.55, clearcoatRoughness: 0.22 });

  function rebuildGeometry(equipment, type, dims) {
    for (let i = rootGroup.children.length - 1; i >= 0; i--) {
      const m = rootGroup.children[i];
      if (m === bindingsGroup) continue;
      rootGroup.remove(m);
      m.geometry?.dispose();
    }
    const disposedMats = new Set([bindingAccentMat]);
    while (bindingsGroup.children.length) {
      const b = bindingsGroup.children.pop();
      b.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (const mt of mats) {
          if (mt && !disposedMats.has(mt)) {
            disposedMats.add(mt);
            mt.dispose();
          }
        }
      });
    }
    const maxHalfW = Math.max(dims.tip, dims.waist, dims.tail) / 2000;
    const len = dims.length / 100;
    const addBoardMesh = (mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      rootGroup.add(mesh);
    };
    if (equipment === 'ski') {
      const geo = buildBoardGeometry(THREE, equipment, type, dims, 0);
      const offset = maxHalfW + (10 * (2000 / 960)) / 1000; // exact 41.67 mm physical pair gap matching 2D & PDF
      const left = new THREE.Mesh(geo, materials);
      left.position.x = -offset;
      const right = new THREE.Mesh(geo.clone(), materialsR);
      right.position.x = offset;
      addBoardMesh(left);
      addBoardMesh(right);

      const bL = buildSkiBinding(THREE, equipment, type, dims, bindingAoTex, bindingAccentMat);
      bL.position.x = -offset;
      const bR = buildSkiBinding(THREE, equipment, type, dims, bindingAoTex, bindingAccentMat);
      bR.position.x = offset;
      bindingsGroup.add(bL, bR);
    } else if (type.split) {
      const gL = buildBoardGeometry(THREE, equipment, type, dims, -1);
      const gR = buildBoardGeometry(THREE, equipment, type, dims, 1);
      addBoardMesh(new THREE.Mesh(gL, materials));
      addBoardMesh(new THREE.Mesh(gR, materials));
      bindingsGroup.add(buildSnowboardBindings(THREE, equipment, type, dims, bindingAoTex, bindingAccentMat));
    } else {
      const geo = buildBoardGeometry(THREE, equipment, type, dims, 0);
      addBoardMesh(new THREE.Mesh(geo, materials));
      bindingsGroup.add(buildSnowboardBindings(THREE, equipment, type, dims, bindingAoTex, bindingAccentMat));
    }
    bindingsGroup.traverse((o) => {
      if (o.isMesh && !o.userData.noShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    // Ground floor & tight contact shadow flush at the ski/board tail tips
    const floorY = -len * 0.5 * Math.cos(rootGroup.rotation.x) - 0.005;
    floorShadow.position.y = floorY;
    shadowPlane.position.y = floorY + 0.001;

    // Dynamic camera distance so tips keep clean headroom & tails clear the bottom 3D pill bar across all lengths
    heroDist = Math.max(2.6, (len * 0.65) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
    if (!initialCamPlaced) {
      initialCamPlaced = true;
      camera.position.set(heroDist * 0.30, 0.22, heroDist * 0.94);
    }
  }

  let lastState = null;

  function checkStudioFontReady(st) {
    const userTxt = String(st?.text || '').trim().slice(0, 32);
    if (!userTxt || typeof document === 'undefined' || !document.fonts?.check) return true;
    const fontName = STUDIO_FONT_WEIGHTS[st.font] ? st.font : 'Anton';
    const fontW = STUDIO_FONT_WEIGHTS[fontName] || 700;
    try { return document.fonts.check(`${fontW} 24px "${fontName}"`, userTxt); } catch { return true; }
  }

  const onFontsLoaded = () => {
    if (active && lastState && String(lastState.studio?.text || '').trim()) {
      update(lastState);
    }
  };
  if (typeof document !== 'undefined' && document.fonts?.addEventListener) {
    document.fonts.addEventListener('loadingdone', onFontsLoaded);
  }

  async function update(state, opts) {
    lastState = state;
    const spec = finishSpec(state.material, state.finish);
    applyMaterialProps(spec);
    bindingAccentMat.color.set(state.studio?.accentHex || pickBindingAccent(state.colours));

    const nextGeoKey = `${state.equipment}|${state.type.id}|${state.dims.length}|${state.dims.tip}|${state.dims.waist}|${state.dims.tail}`;
    if (nextGeoKey !== geoKey) {
      geoKey = nextGeoKey;
      rebuildGeometry(state.equipment, state.type, state.dims);
    }

    const stKey = state.studio ? JSON.stringify(state.studio) : '';
    const baseTexKey = `${state.designId}|${state.customImageUrl || ''}|${stKey}|${state.colours.join(',')}|${spec.matte ? 1 : 0}|${spec.glitter}|${spec.rigid}|${state.equipment}|${state.type.tail}|${state.type.split ? 1 : 0}|${state.dims.length}|${state.dims.tip}|${state.dims.waist}|${state.dims.tail}`;
    const nextTexKey = `${baseTexKey}|fr:${checkStudioFontReady(state.studio) ? 1 : 0}`;
    if (opts?.forceTex || nextTexKey !== texKey) {
      const mySeq = ++texSeq;
      const st = state.studio || {};
      const splitPair = state.equipment === 'ski' && (
        ((st.imageUrl || state.customImageUrl) && (st.pairMode === 'mirror' || st.pairMode === 'panorama')) ||
        (st.text && (st.textTarget === 'left' || st.textTarget === 'right'))
      );
      const makeTex = (cv) => {
        const tx = new THREE.CanvasTexture(cv);
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        tx.needsUpdate = true;
        return tx;
      };
      if (splitPair) {
        const [cL, cR] = await Promise.all([
          renderTopsheetCanvas({ ...state, spec }, 'left'),
          renderTopsheetCanvas({ ...state, spec }, 'right'),
        ]);
        if (mySeq !== texSeq || !active) return;
        texKey = `${baseTexKey}|fr:${checkStudioFontReady(state.studio) ? 1 : 0}`;
        const nL = makeTex(cL), nR = makeTex(cR);
        if (topTexR && topTexR !== topTex) topTexR.dispose();
        if (topTex) topTex.dispose();
        topTex = nL; topTexR = nR;
        topMat.map = topTex; topMat.needsUpdate = true;
        topMatR.map = topTexR; topMatR.needsUpdate = true;
      } else {
        const canvas = await renderTopsheetCanvas({ ...state, spec }, 'both');
        if (mySeq !== texSeq || !active) return;
        texKey = `${baseTexKey}|fr:${checkStudioFontReady(state.studio) ? 1 : 0}`;
        const nextTex = makeTex(canvas);
        if (topTexR && topTexR !== topTex) topTexR.dispose();
        if (topTex) topTex.dispose();
        topTex = nextTex; topTexR = nextTex;
        topMat.map = topTex; topMat.needsUpdate = true;
        topMatR.map = topTexR; topMatR.needsUpdate = true;
      }
    }
  }

  function toggleBindings() {
    showBindings = !showBindings;
    bindingsGroup.visible = showBindings;
    return showBindings;
  }

  function setView(preset) {
    userPaused = true;
    controls.autoRotate = false;
    container.dispatchEvent(new CustomEvent('odzzi3d:spin', { detail: { spinning: false } }));
    if (preset === 'front') targetCamPos = new THREE.Vector3(heroDist * 0.30, 0.22, heroDist * 0.94);
    else if (preset === 'side') targetCamPos = new THREE.Vector3(heroDist * 0.98, 0.08, heroDist * 0.14);
    else if (preset === 'back') targetCamPos = new THREE.Vector3(-heroDist * 0.28, 0.18, -heroDist * 0.94);
  }

  function toggleSpin() {
    userPaused = !controls.autoRotate ? false : true;
    controls.autoRotate = !controls.autoRotate;
    if (controls.autoRotate) targetCamPos = null;
    return controls.autoRotate;
  }

  function setActive(on) {
    if (active === on) return;
    active = on;
    if (on) {
      resize();
      if (!userPaused) controls.autoRotate = true;
      animate();
    } else {
      cancelAnimationFrame(rafId);
    }
  }

  function dispose() {
    active = false;
    cancelAnimationFrame(rafId);
    ro.disconnect();
    if (typeof document !== 'undefined' && document.fonts?.removeEventListener) {
      document.fonts.removeEventListener('loadingdone', onFontsLoaded);
    }
    renderer.domElement.removeEventListener('webglcontextlost', onCtxLost, false);
    renderer.domElement.removeEventListener('webglcontextrestored', onCtxRestored, false);
    controls.dispose();
    const seenMats = new Set();
    scene.traverse((o) => {
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const mt of mats) {
        if (mt && !seenMats.has(mt)) { seenMats.add(mt); mt.dispose(); }
      }
    });
    for (const mt of [topMat, topMatR, sidewallMat, edgeMat, baseMat, bindingAccentMat]) {
      if (mt && !seenMats.has(mt)) { seenMats.add(mt); mt.dispose(); }
    }
    if (topTexR && topTexR !== topTex) topTexR.dispose();
    if (topTex) topTex.dispose();
    baseTex.map.dispose();
    baseTex.roughnessMap.dispose();
    shadowTex.dispose();
    bindingAoTex.dispose();
    envRT.dispose();
    renderer.dispose();
  }

  function capturePng() {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  return { update, setView, toggleSpin, toggleBindings, setActive, resize, capturePng, dispose };
}
