const { test, expect } = require('../fixtures');
const { PROTO, settle } = require('../helpers');

const SLUGS = ['jak-nakleic', 'przewodnik-po-ksztaltach', 'faq', 'o-nas', 'wysylka-i-platnosci', 'co-w-paczce'];
const LANGS = ['pl', 'en', 'de'];
const RAW_MD = /\*\*|^\s{0,3}#{1,6}\s|\]\(|(^|\s)__\w/m;
// placeholders "[DO UZUPEŁNIENIA: …]" are intentional Polish text inside the content fragments
const PLACEHOLDER = /\[DO UZUPEŁNIENIA[^\]]*\]/gi;
const PL_DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g;

test.describe('Strony z treścią', () => {
  const seen = {}; // slug -> lang -> text, to prove the languages really differ (per worker; best effort)

  for (const slug of SLUGS) {
    for (const lang of LANGS) {
      test(`${slug} · ${lang}: treść przez przełącznik języka, bez surowego markdownu`, async ({ page }) => {
        await page.goto(PROTO + `strona.html?p=${slug}`);
        await settle(page);
        if (lang !== 'pl') {
          await page.locator('#lang').selectOption(lang);
          await page.waitForURL(new RegExp(`lang=${lang}`));
          await settle(page);
        }
        expect(new URL(page.url()).searchParams.get('p'), 'Zmiana języka zgubiła adres podstrony — użytkownik ląduje na innej stronie.').toBe(slug);
        await expect(page.locator('#lang'), 'Przełącznik pokazuje inny język niż wybrany.').toHaveValue(lang);

        const body = page.locator('#page-body');
        const text = (await body.innerText()).trim();
        expect(text, 'Użytkownik widzi komunikat o błędzie zamiast treści strony.').not.toMatch(/Nie udało się wczytać treści|Nie ma takiej strony|^Wczytywanie…$/);
        expect(text.length, 'Strona jest (prawie) pusta.').toBeGreaterThan(150);
        expect(await body.locator('h2, h3, p, li').count(), 'Treść nie ma struktury (nagłówki/akapity).').toBeGreaterThan(2);

        // raw markdown anywhere on the page
        const htmlText = await page.locator('main').innerText();
        expect(htmlText.match(RAW_MD)?.[0] ?? null, 'Na stronie widać surowe znaczniki markdown (**, ##) zamiast formatowania.').toBeNull();
        // formatting really rendered
        expect(await body.locator('strong, h2, h3').count(), 'Brak sformatowanych elementów — treść wygląda jak goły tekst.').toBeGreaterThan(0);

        (seen[slug] ??= {})[lang] = text;
      });
    }
  }

  for (const slug of SLUGS) {
    test(`${slug}: wersje PL / EN / DE różnią się treścią`, async ({ page }) => {
      const t = {};
      for (const lang of LANGS) {
        await page.goto(PROTO + `strona.html?p=${slug}&lang=${lang}`);
        await settle(page);
        t[lang] = (await page.locator('#page-body').innerText()).trim();
      }
      expect(new Set(Object.values(t)).size, 'Przełącznik języka pokazuje tę samą treść w kilku językach — tłumaczenie nie działa.').toBe(3);
    });
  }

  test('html[lang] odpowiada wybranemu językowi (czytniki ekranu)', async ({ page }) => {
    const bad = [];
    for (const lang of ['en', 'de']) {
      await page.goto(PROTO + `strona.html?p=faq&lang=${lang}`);
      await settle(page);
      const l = await page.locator('html').getAttribute('lang');
      if (l !== lang) bad.push(`lang=${lang} → <html lang="${l}">`);
    }
    expect(bad, 'Treść jest po angielsku/niemiecku, ale strona deklaruje język polski — czytnik ekranu czyta ją polską wymową, a przeglądarka może zaproponować tłumaczenie.').toEqual([]);
  });

  test('tytuł strony (h1) jest w wybranym języku', async ({ page }) => {
    await page.goto(PROTO + 'strona.html?p=o-nas&lang=en');
    await settle(page);
    const h1 = (await page.locator('#page-title').textContent()).trim();
    expect(h1, `Nagłówek strony to „${h1}” (po polsku) nad angielską treścią — użytkownik widzi mieszankę języków.`).not.toBe('O nas');
  });

  test('nieznany slug pokazuje komunikat o braku strony (bez błędów sieci)', async ({ page }) => {
    for (const slug of ['nie-ma-takiej', 'faq.pl', '../index', 'constructor', 'toString', '__proto__']) {
      await page.goto(PROTO + `strona.html?p=${encodeURIComponent(slug)}`);
      await expect(page.locator('#page-body'), `Dla ?p=${slug} użytkownik nie widzi komunikatu „Nie ma takiej strony.”`).toHaveText('Nie ma takiej strony.');
      const text = (await page.locator('#page-body').innerText()).trim();
      expect(text, `Dla ?p=${slug} użytkownik widzi „${text}” zamiast komunikatu „Nie ma takiej strony.”`).toBe('Nie ma takiej strony.');
      const h1 = (await page.locator('#page-title').textContent()).trim();
      expect(h1, `Dla ?p=${slug} nagłówek strony to „${h1}” (wyciek wewnętrznej wartości).`).toBe('Strona');
    }
  });

  test('brak ?p= otwiera FAQ; nieznany ?lang= wraca do PL', async ({ page }) => {
    await page.goto(PROTO + 'strona.html');
    await settle(page);
    await expect(page.locator('#page-title')).toHaveText('FAQ');
    await expect(page.locator('#page-body')).not.toHaveText(/Nie udało|Nie ma takiej/);
    await page.goto(PROTO + 'strona.html?p=faq&lang=xx');
    await settle(page);
    await expect(page.locator('#lang')).toHaveValue('pl');
    await expect(page.locator('#page-body')).not.toHaveText(/Nie udało|Nie ma takiej/);
  });

  test('tytuł karty przeglądarki odpowiada podstronie', async ({ page }) => {
    await page.goto(PROTO + 'strona.html?p=o-nas');
    await expect(page).toHaveTitle('O nas · Ödzzi');
  });

  test('EN/DE: brak polskich znaków poza dozwolonymi placeholderami [DO UZUPEŁNIENIA…]', async ({ page }) => {
    const bad = [];
    for (const slug of SLUGS) {
      for (const lang of ['en', 'de']) {
        await page.goto(PROTO + `strona.html?p=${slug}&lang=${lang}`);
        await settle(page);
        const text = (await page.locator('body').innerText()).replace(PLACEHOLDER, ' ');
        const hits = text.match(PL_DIACRITICS);
        if (hits) bad.push(`${slug} ${lang}: ${[...new Set(hits)].join('')}`);
      }
    }
    expect(bad, 'W wersji EN/DE została polska treść (znaki diakrytyczne) poza dozwolonymi placeholderami [DO UZUPEŁNIENIA…] — użytkownik widzi mieszankę języków.').toEqual([]);
  });
});

test.describe('Treść: niedokończone elementy', () => {
  for (const slug of SLUGS) {
    test(`${slug}: surowe ścieżki „/pages/…” nie występują`, async ({ page }) => {
      const bad = [];
      for (const lang of LANGS) {
        await page.goto(PROTO + `strona.html?p=${slug}&lang=${lang}`);
        await settle(page);
        const text = await page.locator('#page-body').innerText();
        for (const m of text.match(/\/pages\/[\w-]+/g) ?? []) bad.push(`${lang}: ${m}`);
      }
      expect(bad, 'Użytkownik widzi w treści goły adres „/pages/…” — nie jest klikalny i nie istnieje w prototypie.').toEqual([]);
    });
  }
});
