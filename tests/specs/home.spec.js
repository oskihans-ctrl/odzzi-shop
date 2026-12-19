const { test, expect } = require('../fixtures');
const { PROTO, crawlLinks, hScroll, contentProblems } = require('../helpers');

test.describe('Strona główna', () => {
  test('brak poziomego scrolla przy 390 px (home, produkt, treść)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const bad = [];
    for (const u of ['index.html', 'produkt.html', 'produkt.html?typ=snowboard', 'strona.html?p=faq']) {
      await page.goto(PROTO + u);
      await contentProblems(page);
      const h = await hScroll(page);
      if (h.scrollWidth > h.vw) bad.push(`${u}: strona ma ${h.scrollWidth}px przy oknie ${h.vw}px; wystają: ${h.wide.join(', ')}`);
    }
    expect(bad, 'Na telefonie (390 px) strona da się przesuwać na boki — użytkownik widzi obcięte elementy i „chwiejącą się” stronę.').toEqual([]);
  });

  test('każdy link wewnętrzny (menu, stopka, kafle, banery) zwraca 200 i prowadzi do strony z treścią', async ({ page }) => {
    await page.goto(PROTO + 'index.html');
    const problems = await crawlLinks(page);
    expect(problems, 'Użytkownik klika link i trafia na błąd 404 albo pustą stronę.').toEqual([]);
  });

  test('linki-kotwice (#sklep) wskazują istniejący element', async ({ page }) => {
    await page.goto(PROTO + 'index.html');
    const missing = await page.evaluate(() =>
      [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.querySelector(h)));
    expect(missing, 'Kliknięcie przycisku „Odpicuj swój sprzęt” nie przewija nigdzie — brak celu kotwicy.').toEqual([]);
  });

  test('kafle kategorii prowadzą do właściwego typu produktu', async ({ page }) => {
    const cases = [
      ['Narty', /produkt\.html$/, 'ski'],
      ['Snowboard', /produkt\.html\?typ=snowboard$/, 'snowboard'],
      ['Własny projekt', /produkt\.html$/, 'ski'],
    ];
    for (const [label, urlRe, type] of cases) {
      await page.goto(PROTO + 'index.html');
      const tile = page.locator('.cats a.cat', { hasText: label });
      await expect(tile, `Brak kafla „${label}” jako linku`).toHaveCount(1);
      await tile.click();
      await expect(page, `Kafel „${label}” prowadzi w złe miejsce`).toHaveURL(urlRe);
      const legend = type === 'snowboard' ? /deski/i : /nart/i;
      await expect(page.locator('#shape-legend'), `Po kliknięciu kafla „${label}” użytkownik widzi konfigurator innego typu sprzętu niż oczekiwał`).toHaveText(legend);
      await expect(page.locator('#shapes input'), `Konfigurator po kliknięciu kafla „${label}” ma złą liczbę typów.`).toHaveCount(type === 'snowboard' ? 6 : 9);
      expect(await page.$$eval('#shapes input', (els) => [...new Set(els.map((e) => e.name))]), 'Pola typu w konfiguratorze nie mają nazwy properties[Typ].').toEqual(['properties[Typ]']);
    }
  });

  test('banery: „Après Sunset” → snowboard, pozostałe → narty', async ({ page }) => {
    await page.goto(PROTO + 'index.html');
    const hrefs = await page.$$eval('a.banner', (as) => as.map((a) => [a.querySelector('h2').textContent.trim(), a.getAttribute('href')]));
    const wrong = hrefs.filter(([name, href]) => (name === 'Après Sunset') !== href.includes('typ=snowboard'));
    expect(wrong, 'Baner prowadzi do konfiguratora złego typu sprzętu.').toEqual([]);
    expect(hrefs.length).toBeGreaterThan(0);
  });

  test('kafel „Rowery” nie jest linkiem i klik niczego nie zmienia', async ({ page }) => {
    await page.goto(PROTO + 'index.html');
    const tile = page.locator('.cat--soon');
    await expect(tile).toHaveCount(1);
    expect(await tile.evaluate((e) => e.tagName), 'Kafel „Rowery” (Wkrótce) jest klikalnym linkiem — użytkownik wejdzie na stronę produktu, której nie ma.').not.toBe('A');
    await expect(tile).not.toHaveAttribute('href', /.*/);
    await expect(tile).toHaveAttribute('aria-disabled', 'true');
    const before = page.url();
    await tile.click();
    expect(page.url(), 'Klik w „Rowery” zmienił adres strony.').toBe(before);
  });

  test('desktop: menu poziome widoczne, hamburger ukryty', async ({ page, isMobile }) => {
    test.skip(isMobile, 'tylko desktop');
    await page.goto(PROTO + 'index.html');
    await expect(page.locator('nav.nav')).toBeVisible();
    await expect(page.locator('details.menu')).toBeHidden();
  });

  test('mobile: hamburger otwiera i zamyka menu, a linki w nim działają', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'tylko mobile');
    await page.goto(PROTO + 'index.html');
    const menu = page.locator('details.menu');
    const panel = page.locator('.menu__panel');
    await expect(page.locator('nav.nav'), 'Na telefonie widać jednocześnie menu poziome — nie mieści się w nagłówku.').toBeHidden();
    await expect(menu).toBeVisible();
    await expect(panel, 'Menu mobilne jest otwarte od razu po wejściu.').toBeHidden();

    await menu.locator('summary').click();
    await expect(panel, 'Klik w hamburger nie otwiera menu.').toBeVisible();
    const links = await panel.locator('a').evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute('href')]));
    expect(links.length).toBeGreaterThanOrEqual(6);
    // panel must fit on screen
    const box = await panel.boundingBox();
    expect(box.x + box.width, 'Panel menu wystaje poza ekran telefonu.').toBeLessThanOrEqual(390 + 1);

    await menu.locator('summary').click();
    await expect(panel, 'Drugi klik w hamburger nie zamyka menu.').toBeHidden();

    for (const [label, href] of links) {
      await page.goto(PROTO + 'index.html');
      await menu.locator('summary').click();
      await panel.getByRole('link', { name: label, exact: true }).click();
      await page.waitForURL((u) => u.pathname.endsWith(href.split('?')[0]));
      const p = await contentProblems(page);
      expect(p, `Link „${label}” w menu mobilnym prowadzi na pustą/błędną stronę.`).toEqual([]);
    }
  });

  test('język zostaje po przejściu przez menu (wybór DE nie wraca do PL)', async ({ page, isMobile }) => {
    await page.goto(PROTO + 'index.html?lang=de');
    if (isMobile) await page.locator('details.menu summary').click();
    const link = (isMobile ? page.locator('.menu__panel') : page.locator('nav.nav')).getByRole('link', { name: 'FAQ' });
    await link.click();
    await contentProblems(page);
    expect(page.url(), 'Użytkownik wybrał niemiecki, kliknął „FAQ” i dostał z powrotem polską wersję — wybór języka nie jest pamiętany między stronami.').toContain('lang=de');
  });
});
