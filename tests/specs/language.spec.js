const { test, expect } = require('../fixtures');
const { PROTO, settle } = require('../helpers');

const PLACEHOLDER = /\[DO UZUPEŁNIENIA[^\]]*\]/gi;
const PL_DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g;

const L = {
  en: {
    navSkis: 'Skis',
    homeTitle: /Wraps for skis/i,
    pages: { 'jak-nakleic': 'How-to', faq: 'FAQ', 'o-nas': 'About' },
    ski: {
      legend: 'Ski shape', gear: 'Your skis', first: 'Classic', unknown: 'Not sure',
      dims: ['Length (cm)', 'Tip (mm)', 'Waist (mm)', 'Tail (mm)'],
      submit: /ADD TO CART/i, badge: 'EXAMPLE', note: /Enter dimensions/i, prop: 'properties[Type]',
    },
    board: {
      legend: 'Board shape', gear: 'Your snowboard', first: 'Twin', unknown: 'Not sure',
      dims: ['Length (cm)', 'Tip (mm)', 'Waist (mm)', 'Tail (mm)'],
      submit: /ADD TO CART/i, badge: 'EXAMPLE', note: /Enter dimensions/i, prop: 'properties[Type]',
    },
  },
  de: {
    navSkis: 'Ski',
    homeTitle: /Folien für Ski/i,
    pages: { 'jak-nakleic': 'Anleitung', faq: 'FAQ', 'o-nas': 'Über uns' },
    ski: {
      legend: 'Skiform', gear: 'Deine Ski', first: 'Classic', unknown: 'Weiß nicht',
      dims: ['Länge (cm)', 'Schaufel (mm)', 'Taille (mm)', 'Ende (mm)'],
      submit: /IN DEN WARENKORB/i, badge: 'BEISPIEL', note: /Maße eingeben/i, prop: 'properties[Typ]',
    },
    board: {
      legend: 'Boardform', gear: 'Dein Snowboard', first: 'Twin', unknown: 'Weiß nicht',
      dims: ['Länge (cm)', 'Schaufel (mm)', 'Taille (mm)', 'Ende (mm)'],
      submit: /IN DEN WARENKORB/i, badge: 'BEISPIEL', note: /Maße eingeben/i, prop: 'properties[Typ]',
    },
  },
};

const badLangLinks = (page, lang) => page.$$eval('a[href]', (as, l) => as
  .map((a) => a.getAttribute('href'))
  .filter((h) => /^(index|produkt|strona|wzory|koszyk)\.html/.test(h))
  .filter((h) => { try { const q = new URL(h, location.href).searchParams.get('lang'); return l === 'pl' ? q !== null : q !== l; /* Polish keeps clean URLs */ } catch { return true; } }), lang);
const plDiacritics = async (page) => ((await page.locator('body').innerText()).replace(PLACEHOLDER, ' ').match(PL_DIACRITICS) || []);

async function assertProduct(page, kind, lang) {
  const E = L[lang][kind];
  await expect(page.locator('#preview path').first()).toBeAttached(); // design tile loaded, preview + badge rendered
  const n = kind === 'ski' ? 7 : 6;
  expect(await page.locator('html').getAttribute('lang'), `Konfigurator (${kind}, ${lang}) ma złe <html lang>.`).toBe(lang);
  await expect(page.locator('#shapes input')).toHaveCount(n);
  expect((await page.locator('#shape-legend').innerText()).trim(), `Legenda typu (${kind}, ${lang}) nie jest przetłumaczona.`).toBe(E.legend);
  expect((await page.locator('#gear-legend').innerText()).trim(), `Legenda sprzętu (${kind}, ${lang}) nie jest przetłumaczona.`).toBe(E.gear);
  expect(await page.$$eval('#shapes input', (els) => [...new Set(els.map((e) => e.name))]), `Nazwa property typu (${kind}, ${lang}) nie jest przetłumaczona.`).toEqual([E.prop]);
  const labels = await page.locator('#shapes label').allInnerTexts();
  expect(labels[0], `Pierwsza karta typu (${kind}, ${lang}) nie jest przetłumaczona.`).toContain(E.first);
  expect(labels.some((t) => t.includes(E.unknown)), `Brak przetłumaczonej karty „${E.unknown}” (${kind}, ${lang}).`).toBe(true);
  const dimLabels = await page.$$eval('#dims label, #config label', (els) => els.map((e) => e.innerText.trim()));
  for (const d of E.dims) expect(dimLabels, `Brak przetłumaczonej etykiety wymiaru „${d}” (${lang}).`).toContain(d);
  await expect(page.locator('#config').getByRole('button', { name: E.submit }), `Przycisk dodania do koszyka nie jest przetłumaczony (${lang}).`).toBeVisible();
  expect((await page.locator('#preview-badge').innerText()).trim(), `Plakietka przykładu nie jest przetłumaczona (${lang}).`).toBe(E.badge);
  expect((await page.locator('#preview-note').innerText()).trim(), `Podpowiedź podglądu nie jest przetłumaczona (${lang}).`).toMatch(E.note);
  expect(await badLangLinks(page, lang), `Część linków wewnętrznych na produkcie (${kind}, ${lang}) gubi język.`).toEqual([]);
  expect(await plDiacritics(page), `Na stronie produktu (${kind}, ${lang}) została polska treść.`).toEqual([]);
}

for (const lang of ['en', 'de']) {
  test.describe(`Język: ${lang}`, () => {
    test(`?lang=${lang}: cała strona (home, konfigurator nart i snowboardu, treść) jest w wybranym języku`, async ({ page }) => {
      await page.goto(PROTO + `index.html?lang=${lang}`);
      await page.waitForSelector('body.i18n-ready');
      expect(await page.locator('html').getAttribute('lang')).toBe(lang);
      await expect(page).toHaveTitle(L[lang].homeTitle);
      // the header renders nav items in uppercase (CSS text-transform) — compare case-insensitively
      expect((await page.locator('header.header').textContent()).toLowerCase(), `Menu na stronie głównej (${lang}) nie jest przetłumaczone.`).toContain(L[lang].navSkis.toLowerCase());
      expect(await badLangLinks(page, lang), `Linki na stronie głównej (${lang}) gubią język.`).toEqual([]);
      expect(await plDiacritics(page), `Na stronie głównej (${lang}) została polska treść.`).toEqual([]);

      await page.goto(PROTO + `produkt.html?lang=${lang}`);
      await page.waitForSelector('body.i18n-ready');
      await assertProduct(page, 'ski', lang);

      await page.goto(PROTO + `produkt.html?typ=snowboard&lang=${lang}`);
      await page.waitForSelector('body.i18n-ready');
      await assertProduct(page, 'board', lang);

      await page.goto(PROTO + `strona.html?p=o-nas&lang=${lang}`);
      await settle(page);
      expect(await page.locator('html').getAttribute('lang')).toBe(lang);
      expect((await page.locator('#page-title').innerText()).trim().toLowerCase(), `Nagłówek treści (${lang}) nie jest przetłumaczony.`).toBe(L[lang].pages['o-nas'].toLowerCase());
      expect((await page.locator('#page-body').innerText()).trim().length, `Treść o-nas (${lang}) jest pusta.`).toBeGreaterThan(80);
      expect(await badLangLinks(page, lang), `Linki na stronie treści (${lang}) gubią język.`).toEqual([]);
      expect(await plDiacritics(page), `Na stronie treści (${lang}) została polska treść.`).toEqual([]);
    });
  });
}

test('język: ?lang= ma pierwszeństwo, localStorage pamięta wybór między stronami', async ({ page }) => {
  await page.goto(PROTO + 'index.html?lang=de');
  await page.waitForSelector('body.i18n-ready');
  expect(await page.evaluate(() => localStorage.getItem('odzzi-lang')), 'Wybór języka z adresu nie trafia do localStorage.').toBe('de');

  await page.goto(PROTO + 'produkt.html?typ=snowboard');
  await page.waitForSelector('body.i18n-ready');
  await assertProduct(page, 'board', 'de');
  expect(await page.evaluate(() => localStorage.getItem('odzzi-lang')), 'Kolejna strona bez ?lang= zgubiła zapamiętany język DE.').toBe('de');

  // EN in the URL wins over stored DE and replaces it
  await page.goto(PROTO + 'index.html?lang=en');
  await page.waitForSelector('body.i18n-ready');
  expect(await page.evaluate(() => localStorage.getItem('odzzi-lang')), '?lang=en nie nadpisało zapamiętanego DE.').toBe('en');
  await page.goto(PROTO + 'strona.html?p=o-nas');
  await settle(page);
  expect(await page.locator('html').getAttribute('lang'), 'Bez ?lang= strona nie użyła zapamiętanego EN.').toBe('en');
  expect((await page.locator('#page-title').innerText()).trim().toLowerCase(), 'Treść nie jest po angielsku mimo zapamiętanego EN.').toBe('about');

  // PL in the URL wins over stored EN and goes back to clean links
  await page.goto(PROTO + 'produkt.html?typ=snowboard&lang=pl');
  await page.waitForSelector('body.i18n-ready');
  expect(await page.evaluate(() => localStorage.getItem('odzzi-lang')), '?lang=pl nie nadpisało zapamiętanego EN.').toBe('pl');
  expect(await page.locator('html').getAttribute('lang')).toBe('pl');
  await expect(page.locator('#shape-legend')).toHaveText(/deski/i);
  expect(await badLangLinks(page, 'pl'), 'Polskie linki po powrocie do PL nadal niosą ?lang=.').toEqual([]);
});

test('przełącznik #lang tłumaczy konfigurator i zachowuje parametr typu', async ({ page }) => {
  await page.goto(PROTO + 'produkt.html?typ=snowboard');
  await page.waitForSelector('body.i18n-ready');
  await page.locator('#lang').selectOption('de');
  await page.waitForURL(/lang=de/);
  const u = new URL(page.url());
  expect(u.searchParams.get('typ'), 'Zmiana języka na produkcie zgubiła typ sprzętu (snowboard).').toBe('snowboard');
  expect(u.searchParams.get('lang')).toBe('de');
  await assertProduct(page, 'board', 'de');
  expect(await page.evaluate(() => localStorage.getItem('odzzi-lang'))).toBe('de');
});

for (const lang of ['en', 'de']) {
  test(`język (${lang}) zostaje po trzech kliknięciach w menu`, async ({ page, isMobile }) => {
    await page.goto(PROTO + `index.html?lang=${lang}`);
    await page.waitForSelector('body.i18n-ready');
    const steps = [
      { p: 'jak-nakleic' },
      { p: 'faq' },
      { p: 'o-nas' },
    ];
    for (const step of steps) {
      if (isMobile) {
        await page.locator('details.menu summary').click();
        await expect(page.locator('.menu__panel'), 'Menu mobilne się nie otwiera.').toBeVisible();
      }
      const root = isMobile ? page.locator('.menu__panel') : page.locator('nav.nav');
      const link = root.locator(`a[href^="strona.html?p=${step.p}"]`).first();
      await Promise.all([
        page.waitForURL((url) => url.pathname.endsWith('strona.html') && url.searchParams.get('p') === step.p),
        link.click(),
      ]);
      await settle(page);
      const u = new URL(page.url());
      expect(u.searchParams.get('lang'), `Po kliknięciu „${step.p}” (${lang}) adres zgubił język.`).toBe(lang);
      expect(await page.locator('html').getAttribute('lang'), `Po kliknięciu „${step.p}” (${lang}) <html lang> się zmienił.`).toBe(lang);
      expect(await page.locator('#lang').inputValue(), `Po kliknięciu „${step.p}” (${lang}) przełącznik pokazuje inny język.`).toBe(lang);
      expect(await page.evaluate(() => localStorage.getItem('odzzi-lang')), `Po kliknięciu „${step.p}” (${lang}) localStorage zgubił język.`).toBe(lang);
      expect((await page.locator('#page-title').innerText()).trim().toLowerCase(), `Po kliknięciu „${step.p}” (${lang}) nagłówek strony nie jest w wybranym języku.`).toBe(L[lang].pages[step.p].toLowerCase());
      expect((await page.locator('#page-body').innerText()).trim().length, `Po kliknięciu „${step.p}” (${lang}) treść jest pusta.`).toBeGreaterThan(50);
      expect(await badLangLinks(page, lang), `Po kliknięciu „${step.p}” (${lang}) linki gubią język.`).toEqual([]);
    }
    expect(await plDiacritics(page), `Po trzech kliknięciach (${lang}) została polska treść.`).toEqual([]);
  });
}
