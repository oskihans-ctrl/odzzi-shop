// Shared header/footer + tiny i18n for the prototype pages (the Shopify theme has its own header group and locales).
// Language: ?lang= > localStorage > pl. Strings: i18n/odzzi.<lang>.json (copied from theme/locales by scripts/sync-i18n.js)
// plus i18n/site.json (prototype-only copy). Static HTML carries Polish text and data-t="key" / data-th="key" (html) /
// data-ta="attr:key" hooks; pages run their own code in `i18nReady.then(...)`.
const LANGS = ['pl', 'en', 'de', 'fr', 'it'];
const params = new URLSearchParams(location.search);
const storedLang = () => { try { return localStorage.getItem('odzzi-lang'); } catch { return null; } };
const LANG = [params.get('lang'), storedLang()].find((l) => LANGS.includes(l)) || 'pl';
try { localStorage.setItem('odzzi-lang', LANG); } catch { /* private mode: the URL still carries the language */ }
document.documentElement.lang = LANG;

let DICT = {};
const lookup = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), DICT);
// t('config.dims.hint'), t('site.nav.home', {x: 1}) replaces {{ x }}; a missing key shows the key (and is caught by the checks)
const t = (path, vars = {}) => {
  const s = lookup(path);
  return typeof s === 'string' ? s.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in vars ? vars[k] : m)) : path;
};

// data-t = text, data-th = html (our own site.json, never user input), data-ta = "attr:key;attr:key"
function translate(root = document) {
  root.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  root.querySelectorAll('[data-th]').forEach((el) => { el.innerHTML = t(el.dataset.th); });
  root.querySelectorAll('[data-ta]').forEach((el) => el.dataset.ta.split(';').forEach((p) => {
    const [attr, key] = p.split(':');
    el.setAttribute(attr, t(key));
  }));
}

// Every internal page link keeps the language (Polish is the default and keeps its clean URLs).
function localizeLinks(root = document) {
  if (LANG === 'pl') return;
  root.querySelectorAll('a[href]').forEach((a) => {
    const h = a.getAttribute('href');
    if (!/^(index|produkt|strona|wzory|koszyk)\.html/.test(h)) return;
    const u = new URL(h, location.href);
    u.searchParams.set('lang', LANG);
    a.setAttribute('href', u.pathname.split('/').pop() + u.search + u.hash);
  });
}

function getOdzziCartCount() {
  try {
    const items = JSON.parse(localStorage.getItem('odzzi-cart') || '[]');
    return Array.isArray(items) ? items.reduce((s, i) => s + Math.max(1, Number(i?.qty) || 1), 0) : 0;
  } catch { return 0; }
}
function refreshOdzziCartBadge() {
  const el = document.getElementById('hdr-cart');
  if (el) el.textContent = t('site.cart').replace(/\(\d+\)/, `(${getOdzziCartCount()})`);
}
window.odzziCartCount = getOdzziCartCount;
window.refreshOdzziCartBadge = refreshOdzziCartBadge;

const NAV = [
  ['index.html', 'home'],
  ['wzory.html', 'designs'],
  ['produkt.html', 'skis'],
  ['produkt.html?typ=snowboard', 'snowboard'],
  ['strona.html?p=jak-nakleic', 'howto'],
  ['strona.html?p=faq', 'faq'],
  ['strona.html?p=o-nas', 'about'],
];

function buildChrome() {
  const here = location.pathname.split('/').pop() || 'index.html';
  const q = new URLSearchParams(location.search);
  q.delete('lang');
  const isNavActive = (href) => {
    if (here === 'produkt.html') {
      return q.get('typ') === 'snowboard' ? href === 'produkt.html?typ=snowboard' : href === 'produkt.html';
    }
    const now = here + (q.toString() ? `?${q}` : '');
    return href === now;
  };
  const navLinks = NAV.map(([href, key]) => `<a href="${href}"${isNavActive(href) ? ' aria-current="page"' : ''}>${t('site.nav.' + key)}</a>`).join('');

  document.getElementById('site-header').outerHTML = `
<header class="header">
  <div class="wrap">
    <details class="menu" id="mobile-menu">
      <summary aria-label="${t('site.aria.menu')}"><span></span><span></span><span></span></summary>
      <div class="menu__backdrop" data-menu-close aria-hidden="true"></div>
      <div class="menu__drawer">
        <div class="menu__top">
          <a class="logo" href="index.html">Ödzzi<span>.</span></a>
          <button type="button" class="menu__close" data-menu-close aria-label="${t('site.aria.close')}">×</button>
        </div>
        <nav class="menu__panel" aria-label="${t('site.aria.mobile')}">${navLinks}</nav>
      </div>
    </details>
    <a class="logo" href="index.html">Ödzzi<span>.</span></a>
    <nav class="nav" aria-label="${t('site.aria.main')}">${navLinks}</nav>
    <div class="header__tools">
      <select class="lang" aria-label="${t('site.aria.lang')}" id="lang">${LANGS.map((l) => `<option value="${l}"${l === LANG ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select>
      <a class="cart" id="hdr-cart" href="koszyk.html">${t('site.cart').replace(/\(\d+\)/, `(${getOdzziCartCount()})`)}</a>
    </div>
  </div>
</header>`;

  const menu = document.getElementById('mobile-menu');
  if (menu) {
    const closeMenu = () => { menu.open = false; };
    menu.addEventListener('click', (e) => {
      if (e.target.closest('[data-menu-close], .menu__panel a')) closeMenu();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) closeMenu(); });
  }

  const page = (slug, key = slug) => `<li><a href="strona.html?p=${slug}">${t('site.pages.' + key)}</a></li>`;
  document.getElementById('site-footer').outerHTML = `
<footer class="footer">
  <div class="wrap">
    <div><a class="logo" href="index.html">Ödzzi<span>.</span></a><p>${t('site.footer.tagline')}</p></div>
    <div><h3>${t('site.footer.shop')}</h3><ul><li><a href="produkt.html">${t('site.nav.skis')}</a></li><li><a href="produkt.html?typ=snowboard">${t('site.nav.snowboard')}</a></li><li><a href="produkt.html?studio=1">${t('site.footer.custom')}</a></li><li><a href="wzory.html">${t('site.nav.designs')}</a></li></ul></div>
    <div><h3>${t('site.footer.help')}</h3><ul>${page('jak-nakleic')}${page('przewodnik-po-ksztaltach')}${page('co-w-paczce')}${page('wysylka-i-platnosci')}${page('faq')}${page('o-nas')}</ul></div>
  </div>
  <p class="copy">${t('site.footer.copy')}</p>
</footer>`;

  document.getElementById('lang').addEventListener('change', (e) => {
    try { localStorage.setItem('odzzi-lang', e.target.value); } catch { /* ignore */ }
    const p = new URLSearchParams(location.search);
    p.set('lang', e.target.value);
    location.search = p.toString();
  });
}

// Wrap designs (content/designs/designs.json): id, name{pl,en,de}, palette{c1,c2,c3}, tile{w,h}, file.
// The tiles are seamless SVGs that paint with var(--c1..3) (base / accent / pattern).
let DESIGNS = [];
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const designName = (d) => d.name[LANG] || d.name.pl;
const designById = (id) => DESIGNS.find((d) => d.id === id) || DESIGNS[0];
const designHref = (id, typ) => `produkt.html?wzor=${id}${typ === 'snowboard' ? '&typ=snowboard' : ''}`;
// [data-design="id"] gets the tile (default palette) as a repeating background; its size is tile px × --tk (set in CSS)
function applyDesigns(root = document) {
  root.querySelectorAll('[data-design]').forEach((el) => {
    const d = designById(el.dataset.design);
    if (d.tile.fit && el.classList.contains('dcard__shape')) return; // catalog draws full-length art per ski itself
    el.style.backgroundImage = `url(content/designs/${d.file})`;
    el.style.setProperty('--tw', d.tile.w);
    el.style.setProperty('--th', d.tile.h);
    if (d.tile.fit) { el.style.backgroundSize = '100% auto'; el.style.backgroundPosition = 'center top'; } // full-length art: show the tip part
  });
}

// Resolves when the header/footer are built and the static text is translated; the body stays hidden until then.
const i18nReady = Promise.all(
  [`i18n/odzzi.${LANG}.json`, 'i18n/site.json', 'content/designs/designs.json'].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); })),
).then(([odzzi, site, designs]) => {
  DICT = { ...odzzi, site: site[LANG] };
  DESIGNS = designs;
}).catch((e) => console.error('i18n', e)).then(() => {
  buildChrome();
  translate();
  applyDesigns();
  localizeLinks();
  document.body.classList.add('i18n-ready'); // pages' own .then() callbacks run before the next paint
});

// Content-page fragments (whitelisted slugs only).
const PAGE_SLUGS = ['jak-nakleic', 'przewodnik-po-ksztaltach', 'faq', 'o-nas', 'wysylka-i-platnosci', 'co-w-paczce'];
const pageTitle = (slug) => (PAGE_SLUGS.includes(slug) ? t('site.pages.' + slug) : t('site.pages.default'));
async function loadPage(slug, el) {
  if (!PAGE_SLUGS.includes(slug)) { el.textContent = t('site.page.missing'); return; }
  try {
    const r = await fetch(`content/pages-html/${slug}.${LANG}.html`);
    if (!r.ok) throw new Error(r.status);
    el.innerHTML = await r.text(); // our own generated files, not user input
    el.querySelectorAll('table').forEach((tbl) => {
      const box = document.createElement('div');
      box.className = 'rte-table';
      box.tabIndex = 0;
      tbl.replaceWith(box);
      box.appendChild(tbl);
    });
    localizeLinks(el);
  } catch {
    el.textContent = t('site.page.failed');
  }
}
