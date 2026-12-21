const PROTO = process.env.PROTO_BASE || '/prototype/'; // set by global-setup.js
const ERROR_TEXTS = ['Nie udało się wczytać treści.', 'Nie ma takiej strony.', 'Wczytywanie…'];

// Wait until a strona.html fragment finished loading (or failed).
async function settle(page) {
  await page.waitForLoadState('load');
  const path = new URL(page.url()).pathname;
  if (path.endsWith('strona.html')) {
    await page.waitForFunction(() => (() => { const t = document.getElementById('page-body').textContent.trim(); return t !== '' && t !== 'Wczytywanie…'; })(), null, { timeout: 5000 }).catch(() => {});
  }
  // body stays hidden until layout.js has the strings (innerText is empty before that), and some pages render main from JS
  await page.waitForFunction(() => document.body.classList.contains('i18n-ready'), null, { timeout: 5000 }).catch(() => {});
  {
    // the configurator renders its main content after JS init — wait for it before judging emptiness
    await page.waitForFunction(() => (document.querySelector('main')?.innerText || '').trim().length >= 80, null, { timeout: 5000 }).catch(() => {});
  }
}

// Returns a list of human-readable problems ([] = the page shows real content).
async function contentProblems(page) {
  await settle(page);
  const text = (await page.locator('main').innerText()).trim();
  const out = [];
  if (text.length < 80) out.push(`strona prawie pusta (${text.length} znaków)`);
  for (const e of ERROR_TEXTS) if (text.includes(e)) out.push(`widoczny komunikat „${e}”`);
  return out;
}

// All distinct same-origin hrefs on the current page (hash stripped), incl. hidden menu links.
async function internalLinks(page) {
  return page.evaluate(() => {
    const set = new Set();
    for (const a of document.querySelectorAll('a[href]')) {
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin) continue;
      u.hash = '';
      if (a.getAttribute('href') === '#' || a.getAttribute('href').startsWith('#')) continue;
      set.add(u.href);
    }
    return [...set];
  });
}

// Every same-origin link: HTTP 200 and the landing page has content. Returns problems.
async function crawlLinks(page) {
  const problems = [];
  for (const url of await internalLinks(page)) {
    const r = await page.request.get(url);
    if (r.status() !== 200) { problems.push(`${url} → HTTP ${r.status()}`); continue; }
    await page.goto(url);
    for (const p of await contentProblems(page)) problems.push(`${url} → ${p}`);
  }
  return problems;
}

// Layout width problems: elements sticking out of the viewport.
async function hScroll(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > vw + 1 && getComputedStyle(e).position !== 'fixed')
      .slice(0, 5).map((e) => `${e.tagName.toLowerCase()}${e.className ? '.' + String(e.className).split(' ')[0] : ''}`);
    return { scrollWidth: document.documentElement.scrollWidth, vw, wide };
  });
}

module.exports = { PROTO, contentProblems, internalLinks, crawlLinks, hScroll, settle };
