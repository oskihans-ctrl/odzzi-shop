// Ödzzi Interactive 3D Ski & Snowboard Viewer (Three.js ESM, lazy-loaded when user switches to 3D).
// Builds real sculpted 3D geometry (exact sidecut, rocker/camber profile, woodcore thickness taper,
// crowned topsheet, angled ABS sidewall, steel edges, sintered graphite base) with live PBR wrap textures.

const THREE_URL = 'https://esm.sh/three@0.170.0';
const ORBIT_URL = 'https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js';

let libsPromise = null;
function loadThree() {
  if (!libsPromise) {
    libsPromise = Promise.all([import(THREE_URL), import(ORBIT_URL)]).then(([THREE, { OrbitControls }]) => ({
      THREE,
      OrbitControls,
    }));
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
  const matte = /^mat/i.test(f);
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
  // Subtle underfoot camber arch
  if (u > 0.18 && u < 0.86) {
    const c = Math.sin(((u - 0.18) / 0.68) * Math.PI);
    z += (isBoard ? 0.006 : 0.008) * c;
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
    const edgeH = Math.min(thick * 0.24, 0.0024);

    const xMin = splitHalf === 1 ? 0.0025 : -hw;
    const xMax = splitHalf === -1 ? -0.0025 : hw;
    const spanX = Math.max(0.001, xMax - xMin);

    const tRow = [];
    const bRow = [];
    for (let j = 0; j <= TOP_SEGS; j++) {
      const f = j / TOP_SEGS;
      const x = xMin + f * spanX;
      const sNorm = clamp(x / hw, -1, 1);
      const absS = Math.abs(sNorm);
      const y = yBase + evalEndRecess(type, len, u, absS);

      // Subtle 3D crowned bevel on the topsheet edges (catches gorgeous specular rim light)
      const capFactor = 1 - 0.22 * Math.pow(absS, 4);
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
    const zTopL = zBase + thick * (1 - 0.22 * Math.pow(Math.abs(clamp(xMin / hw, -1, 1)), 4));
    const zTopR = zBase + thick * (1 - 0.22 * Math.pow(Math.abs(clamp(xMax / hw, -1, 1)), 4));

    // Left perimeter (facing -X)
    sideL.push([
      addVert(xMin, yL, zTopL, 0, 1 - u),
      addVert(xMin - (splitHalf === 1 ? 0 : 0.0012), yL, zBase + edgeH, 1, 1 - u),
    ]);
    edgeL.push([
      addVert(xMin - (splitHalf === 1 ? 0 : 0.0012), yL, zBase + edgeH, 0, 1 - u),
      addVert(xMin - (splitHalf === 1 ? 0 : 0.0014), yL, zBase, 1, 1 - u),
    ]);

    // Right perimeter (facing +X)
    sideR.push([
      addVert(xMax, yR, zTopR, 0, 1 - u),
      addVert(xMax + (splitHalf === -1 ? 0 : 0.0012), yR, zBase + edgeH, 1, 1 - u),
    ]);
    edgeR.push([
      addVert(xMax + (splitHalf === -1 ? 0 : 0.0012), yR, zBase + edgeH, 0, 1 - u),
      addVert(xMax + (splitHalf === -1 ? 0 : 0.0014), yR, zBase, 1, 1 - u),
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

// Procedural bright alpine studio environment map (zero external HDR network fetches!).
function buildStudioEnv(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#eef2f7');

  const panel = (color, w, h, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    envScene.add(m);
  };
  // Bright softbox strips to create realistic ski lacquer & chrome specular reflections
  panel('#ffffff', 8, 8, 0, 5, 2, Math.PI / 2, 0);
  panel('#ffffff', 2.4, 9, -4.5, 0.5, 3.2, 0, Math.PI / 3);
  panel('#f8fafc', 2.4, 9, 4.8, 0.5, 2.8, 0, -Math.PI / 3);
  panel('#dbeafe', 6, 4, 0, -4.2, 1.5, -Math.PI / 2, 0);
  panel('#fef3c7', 1.8, 7, 3.6, 1.5, -3.5, 0, -Math.PI * 0.72);
  panel('#e0f2fe', 2.2, 7, -3.6, 1.0, -3.5, 0, Math.PI * 0.72);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt;
}

// Dark sintered graphite base texture with subtle stone-grind lines and crisp "Ödzzi." ghost wordmark.
function createBaseTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f131a';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle vertical sintered stone-grind micro-texture
  ctx.strokeStyle = 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let x = 2; x < c.width; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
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

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Soft radial shadow plane under the standing skis
function createShadowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 120);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.08)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// Rasterises the recoloured SVG design tile into a high-resolution topsheet CanvasTexture + wordmark + optional glitter/rigid grain.
function renderTopsheetCanvas(state) {
  const { tileSvg, tile, colours, equipment, dims, spec } = state;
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

  return new Promise((resolve) => {
    const img = new Image();
    const blob = new Blob([fullSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      // Match the visual tile density from the 2D preview
      const maxWmm = Math.max(dims.tip, dims.waist, dims.tail);
      const lenMm = dims.length * 10;
      const pxPerMmY = H / lenMm;
      const pxPerMmX = W / maxWmm;
      const tileScale = 0.58;
      const previewScale = 960 / (equipment === 'snowboard' ? 1900 : 2000);
      const tileMmW = (tile.w * tileScale) / previewScale;
      const tileMmH = (tile.h * tileScale) / previewScale;
      const drawW = Math.max(24, tileMmW * pxPerMmX);
      const drawH = Math.max(24, tileMmH * pxPerMmY);

      ctx.fillStyle = safeCols[0];
      ctx.fillRect(0, 0, W, H);

      for (let y = 0; y < H + drawH; y += drawH) {
        for (let x = 0; x < W + drawW; x += drawW) {
          ctx.drawImage(img, x, y, drawW, drawH);
        }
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

      // Crisp "Ödzzi." wordmark near the tail (clears swallowtail V-cutout cleanly)
      const ink = hexLum(safeCols[0]) > 0.216 ? '#1e293b' : '#ffffff';
      const halo = ink === '#ffffff' ? 'rgba(0,0,0,0.32)' : 'rgba(255,255,255,0.35)';
      ctx.save();
      const wmY = H * (state.type?.tail === 'swallow' ? 0.825 : 0.89);
      const fontSize = Math.round(W * 0.14);
      ctx.font = `800 ${fontSize}px Montserrat, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, fontSize * 0.08);
      ctx.strokeStyle = halo;
      ctx.strokeText('Ödzzi.', W / 2, wmY);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.94;
      ctx.fillText('Ödzzi.', W / 2, wmY);
      ctx.restore();

      resolve(c);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      ctx.fillStyle = safeCols[0];
      ctx.fillRect(0, 0, W, H);
      resolve(c);
    };
    img.src = url;
  });
}

export async function createSki3DViewer(container) {
  const { THREE, OrbitControls } = await loadThree();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';

  const scene = new THREE.Scene();
  const envRT = buildStudioEnv(THREE, renderer);
  scene.environment = envRT.texture;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 25);
  camera.position.set(0.88, 0.24, 3.28);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 1.2;
  controls.maxDistance = 5.4;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.15;
  controls.target.set(0, -0.07, 0);

  // Stop auto-rotate the moment the user interacts manually
  let userPaused = false;
  controls.addEventListener('start', () => {
    userPaused = true;
    controls.autoRotate = false;
    container.dispatchEvent(new CustomEvent('odzzi3d:spin', { detail: { spinning: false } }));
  });

  // Studio 3-point lighting
  const amb = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.85);
  scene.add(amb);
  const key = new THREE.DirectionalLight('#ffffff', 1.45);
  key.position.set(2.4, 3.8, 3.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#dbeafe', 0.9);
  rim.position.set(-2.6, 1.6, -2.8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight('#ffffff', 0.55);
  fill.position.set(-2.2, -1.2, 2.2);
  scene.add(fill);

  // Soft studio shadow under standing skis
  const shadowTex = createShadowTexture(THREE);
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.55),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.96;
  scene.add(shadowPlane);

  // Shared materials
  const topMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.0,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.08 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.92 });
  const baseTex = createBaseTexture(THREE);
  const baseMat = new THREE.MeshStandardMaterial({ map: baseTex, roughness: 0.38, metalness: 0.12 });
  const materials = [topMat, sidewallMat, edgeMat, baseMat];

  const rootGroup = new THREE.Group();
  // Slight dynamic lean so skis feel sculpted in 3D space immediately
  rootGroup.rotation.x = -0.04;
  scene.add(rootGroup);

  let geoKey = '';
  let texKey = '';
  let topTex = null;
  let texSeq = 0;
  let active = true;
  let rafId = 0;
  let targetCamPos = null;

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
      camera.position.lerp(targetCamPos, 0.1);
      if (camera.position.distanceTo(targetCamPos) < 0.015) targetCamPos = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  function applyMaterialProps(spec) {
    topMat.color.set(spec.metal === 'gold' ? 0xffe49c : spec.metal === 'silver' ? 0xf1f5f9 : 0xffffff);
    if (spec.metal === 'silver' || spec.metal === 'gold') {
      topMat.metalness = spec.matte ? 0.55 : 0.82;
      topMat.roughness = spec.matte ? 0.44 : 0.15;
      topMat.clearcoat = spec.matte ? 0.12 : 1.0;
      topMat.clearcoatRoughness = 0.06;
      topMat.envMapIntensity = spec.matte ? 1.15 : 1.65;
      topMat.iridescence = 0;
    } else if (spec.metal === 'holo' || spec.prizm) {
      topMat.metalness = spec.matte ? 0.35 : 0.62;
      topMat.roughness = spec.matte ? 0.46 : 0.14;
      topMat.clearcoat = spec.matte ? 0.15 : 1.0;
      topMat.clearcoatRoughness = 0.05;
      topMat.iridescence = 1.0;
      topMat.iridescenceIOR = 1.42;
      topMat.iridescenceThicknessRange = [180, 620];
      topMat.envMapIntensity = 1.5;
    } else if (spec.bloom) {
      topMat.metalness = 0.14;
      topMat.roughness = 0.22;
      topMat.clearcoat = 0.85;
      topMat.clearcoatRoughness = 0.12;
      topMat.iridescence = 0.55;
      topMat.iridescenceIOR = 1.3;
      topMat.iridescenceThicknessRange = [200, 440];
      topMat.envMapIntensity = 1.25;
    } else {
      topMat.metalness = spec.glitter !== 'none' ? 0.18 : 0.04;
      topMat.roughness = spec.matte ? 0.78 : (spec.rigid ? 0.42 : 0.16);
      topMat.clearcoat = spec.matte ? 0.0 : 1.0;
      topMat.clearcoatRoughness = spec.glitter !== 'none' ? 0.05 : 0.08;
      topMat.iridescence = 0;
      topMat.envMapIntensity = spec.matte ? 0.55 : 1.05;
    }
    topMat.needsUpdate = true;
  }

  function rebuildGeometry(equipment, type, dims) {
    while (rootGroup.children.length) {
      const m = rootGroup.children.pop();
      m.geometry.dispose();
    }
    const maxHalfW = Math.max(dims.tip, dims.waist, dims.tail) / 2000;
    const len = dims.length / 100;
    if (equipment === 'ski') {
      const geo = buildBoardGeometry(THREE, equipment, type, dims, 0);
      const offset = maxHalfW + 0.022;
      const left = new THREE.Mesh(geo, materials);
      left.position.x = -offset;
      const right = new THREE.Mesh(geo.clone(), materials);
      right.position.x = offset;
      rootGroup.add(left, right);
    } else if (type.split) {
      const gL = buildBoardGeometry(THREE, equipment, type, dims, -1);
      const gR = buildBoardGeometry(THREE, equipment, type, dims, 1);
      rootGroup.add(new THREE.Mesh(gL, materials), new THREE.Mesh(gR, materials));
    } else {
      const geo = buildBoardGeometry(THREE, equipment, type, dims, 0);
      rootGroup.add(new THREE.Mesh(geo, materials));
    }
    shadowPlane.position.y = -len * 0.5 - 0.08;
  }

  async function update(state) {
    const spec = finishSpec(state.material, state.finish);
    applyMaterialProps(spec);

    const nextGeoKey = `${state.equipment}|${state.type.id}|${state.dims.length}|${state.dims.tip}|${state.dims.waist}|${state.dims.tail}`;
    if (nextGeoKey !== geoKey) {
      geoKey = nextGeoKey;
      rebuildGeometry(state.equipment, state.type, state.dims);
    }

    const nextTexKey = `${state.designId}|${state.colours.join(',')}|${spec.glitter}|${spec.rigid}|${state.equipment}|${state.type.tail}|${state.dims.length}|${state.dims.tip}`;
    if (nextTexKey !== texKey) {
      texKey = nextTexKey;
      const mySeq = ++texSeq;
      const canvas = await renderTopsheetCanvas({ ...state, spec });
      if (mySeq !== texSeq || !active) return;
      const nextTex = new THREE.CanvasTexture(canvas);
      nextTex.colorSpace = THREE.SRGBColorSpace;
      nextTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      nextTex.needsUpdate = true;
      if (topTex) topTex.dispose();
      topTex = nextTex;
      topMat.map = topTex;
      topMat.needsUpdate = true;
    }
  }

  function setView(preset) {
    userPaused = true;
    controls.autoRotate = false;
    container.dispatchEvent(new CustomEvent('odzzi3d:spin', { detail: { spinning: false } }));
    if (preset === 'front') targetCamPos = new THREE.Vector3(0.62, 0.18, 3.35);
    else if (preset === 'side') targetCamPos = new THREE.Vector3(2.95, 0.12, 1.05);
    else if (preset === 'back') targetCamPos = new THREE.Vector3(-0.62, 0.16, -3.35);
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
    controls.dispose();
    if (topTex) topTex.dispose();
    baseTex.dispose();
    shadowTex.dispose();
    envRT.dispose();
    renderer.dispose();
  }

  return { update, setView, toggleSpin, setActive, resize, dispose };
}
