const { test, expect } = require('../fixtures');
const { PROTO, settle } = require('../helpers');

// 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const DIMS = ['length', 'tip', 'waist', 'tail'];
const NOW = new Date().getFullYear();

const TYPES = {
  ski: {
    url: 'produkt.html', shapes: 7, boards: 2, legend: /nart/i,
    ids: ['ski_classic', 'ski_round_twin', 'ski_tapered', 'ski_freeride_twin', 'ski_pin_tail', 'ski_touring', 'ski_unknown'],
    lenRange: [70, 200], wRange: [60, 160],
    ok: { length: 170, tip: 128, waist: 88, tail: 114 },
    alt: { length: 160, tip: 120, waist: 80, tail: 100 },
    dec: { length: '170,5', tip: '128,5', waist: '88,5', tail: '114,5' },
  },
  snowboard: {
    url: 'produkt.html?typ=snowboard', shapes: 6, boards: 1, legend: /deski/i,
    ids: ['sb_twin', 'sb_directional_twin', 'sb_directional', 'sb_swallowtail', 'sb_splitboard', 'sb_unknown'],
    lenRange: [90, 190], wRange: [180, 350],
    ok: { length: 156, tip: 292, waist: 250, tail: 292 },
    alt: { length: 150, tip: 280, waist: 240, tail: 270 },
    dec: { length: '156,5', tip: '292,5', waist: '250,5', tail: '290,5' },
  },
};

const GROUPS = { finish: 2, colours: 2 };
const DESIGNS = require('../../prototype/content/designs/designs.json');

// ---------- helpers ----------
const go = async (page, T, query = '') => {
  await page.goto(PROTO + T.url + (query ? (T.url.includes('?') ? '&' : '?') + query : ''));
  await expect(page.locator('#shapes input').first()).toBeAttached();
  await expect(page.locator('#preview path').first(), 'Podgląd nie narysował się (wzór się nie wczytał).').toBeAttached(); // design tile loaded
};
const setDims = async (page, d) => { for (const k of DIMS) if (k in d) await page.locator('#' + k).fill(String(d[k])); };
const previewD = (page) => page.$$eval('#preview clipPath path', (ps) => ps.map((p) => p.getAttribute('d')).join('|'));
const invalid = (page) => page.$$eval(DIMS.map((k) => '#' + k).join(','), (els) => els.filter((e) => e.getAttribute('aria-invalid') === 'true').map((e) => e.id));
const errDims = (page) => page.locator('#err-dims').innerText();
const pickShape = (page, i = 0) => page.locator('#shapes label').nth(i).click();
const pickType = (page, id) => page.locator(`#shapes label[for="shape-${id}"]`).click();
const submit = (page) => page.locator('#config button[type="submit"]').click();
const activeId = (page) => page.evaluate(() => document.activeElement?.id);
const toast = async (page) => ({ cls: await page.locator('#toast').getAttribute('class'), text: (await page.locator('#toast').innerText()).trim() });
// palette of the currently selected design (from designs.json)
const designPalette = async (page) => {
  const id = await page.locator('#swatches input:checked').getAttribute('value');
  return DESIGNS.find((d) => d.id === id)?.palette || {};
};
async function fillValid(page, T, { photo = 'later' } = {}) {
  await pickShape(page);
  await setDims(page, T.ok);
  if (photo === 'later') await page.locator('#photo-later').check();
  else await page.locator('#photo').setInputFiles({ name: 'deska.png', mimeType: 'image/png', buffer: PNG });
}

for (const [type, T] of Object.entries(TYPES)) {
  test.describe(`Produkt · ${type}`, () => {
    test.beforeEach(async ({ page }) => { await go(page, T); });

    // ---------- structure / options ----------
    test('typ sprzętu: przełącznik, okruszki i legenda zgodne z adresem', async ({ page }) => {
      await expect(page.locator('#shape-legend'), 'Legenda kształtów dotyczy innego sprzętu niż wybrany w adresie.').toHaveText(T.legend);
      const cur = page.locator('.switch a[aria-current]');
      await expect(cur, 'Przełącznik Narty/Snowboard nie zaznacza aktualnego typu.').toHaveCount(1);
      await expect(cur).toHaveAttribute('href', type === 'ski' ? /^produkt\.html$/ : /typ=snowboard/);
      await expect(page.locator('#crumb-cat')).toHaveAttribute('href', type === 'ski' ? 'produkt.html' : 'produkt.html?typ=snowboard');
      await expect(page).toHaveTitle(type === 'ski' ? /Narty/ : /Snowboard/);
      // switching works
      await page.locator(type === 'ski' ? '#sw-board' : '#sw-ski').click();
      await expect(page).toHaveURL(type === 'ski' ? /typ=snowboard/ : /produkt\.html$/);
    });

    for (const [group, n] of Object.entries(GROUPS)) {
      test(`pigułki „${group}”: ${n} opcji, klik wybiera dokładnie jedną`, async ({ page }) => {
        const inputs = page.locator(`.pills[data-name="${group}"] input`);
        await expect(inputs, `Brakuje opcji w grupie „${group}”.`).toHaveCount(n);
        await expect(inputs.first(), 'Domyślnie nie jest zaznaczona pierwsza opcja.').toBeChecked();
        for (let i = 0; i < n; i++) {
          await page.locator(`.pills[data-name="${group}"] label`).nth(i).click();
          await expect(inputs.nth(i), `Klik w opcję #${i + 1} grupy „${group}” jej nie zaznacza.`).toBeChecked();
          expect(await page.locator(`.pills[data-name="${group}"] input:checked`).count(), 'Zaznaczone jest więcej niż jedna opcja naraz.').toBe(1);
        }
      });

      test(`pigułki „${group}”: strzałki i spacja z klawiatury`, async ({ page, isMobile }) => {
        test.skip(isMobile, 'klawiatura: tylko desktop');
        const inputs = page.locator(`.pills[data-name="${group}"] input`);
        await inputs.first().focus();
        await page.keyboard.press('ArrowRight');
        await expect(inputs.nth(1), 'Strzałka w prawo nie przechodzi do następnej opcji — użytkownik klawiatury nie wybierze wykończenia.').toBeChecked();
        expect(await activeId(page)).toBe(await inputs.nth(1).getAttribute('id'));
        const label = page.locator(`label[for="${await inputs.nth(1).getAttribute('id')}"]`);
        const outline = await label.evaluate((l) => getComputedStyle(l).outlineStyle);
        expect(outline, 'Po wybraniu klawiaturą opcja nie ma widocznego focusu — użytkownik nie wie, gdzie jest.').not.toBe('none');
        await page.keyboard.press('ArrowLeft');
        await expect(inputs.first()).toBeChecked();
        if (n > 2) { await page.keyboard.press('ArrowDown'); await expect(inputs.nth(1)).toBeChecked(); }
        // Tab leaves the group in one step (single tab stop per radio group)
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => document.activeElement.closest('.pills')?.dataset.name), 'Tab zostaje w tej samej grupie opcji — trzeba tabować przez każdą pigułkę.').not.toBe(group);
      });
    }

    test('typy: wszystkie karty mają ikonę i wybierają się kliknięciem, każdy daje inny podgląd i properties[Typ]', async ({ page }) => {
      const radios = page.locator('#shapes input');
      await expect(radios, `Powinno być ${T.shapes} typów.`).toHaveCount(T.shapes);
      const meta = await page.$$eval('#shapes input', (els) => els.map((e) => {
        const label = document.querySelector(`label[for="${e.id}"]`);
        const svg = label?.querySelector('svg');
        const paths = svg ? [...svg.querySelectorAll('path')] : [];
        return {
          tag: e.tagName, type: e.type, name: e.name, value: e.value, id: e.id, shape: e.dataset.shape,
          hasLabel: !!label, labelText: label?.innerText.trim() || '',
          iconPaths: paths.length,
          badPath: paths.some((p) => !p.getAttribute('d') || /NaN|undefined/.test(p.getAttribute('d'))),
          iconHidden: svg?.getAttribute('aria-hidden') === 'true',
        };
      }));
      expect(meta.map((m) => m.shape), 'Lista typów (data-shape) różni się od oczekiwanej.').toEqual(T.ids);
      for (const m of meta) {
        expect(m.tag, `Karta „${m.shape}” nie jest polem radio.`).toBe('INPUT');
        expect(m.type).toBe('radio');
        expect(m.name, `Pole typu „${m.shape}” nie nazywa się properties[Typ].`).toBe('properties[Typ]');
        expect(m.value.trim(), `Karta „${m.shape}” nie ma wartości dla zamówienia.`).not.toBe('');
        expect(m.hasLabel, `Karta „${m.shape}” nie ma etykiety (label for).`).toBe(true);
        expect(m.labelText, `Karta „${m.shape}” nie ma nazwy/opisu.`).not.toBe('');
        expect(m.iconPaths, `Karta „${m.shape}” nie ma ikony z co najmniej 2 ścieżkami.`).toBeGreaterThanOrEqual(2);
        expect(m.badPath, `Ikona karty „${m.shape}” jest pusta/zepsuta.`).toBe(false);
        expect(m.iconHidden, `Ikona karty „${m.shape}” nie jest ukryta przed czytnikiem (podwójna nazwa).`).toBe(true);
      }
      expect(new Set(meta.map((m) => m.labelText)).size, 'Nazwy typów się powtarzają lub są puste.').toBe(T.shapes);
      expect(await page.locator('#shapes input:checked').count(), 'Typ jest zaznaczony domyślnie — użytkownik może nieświadomie zamówić zły typ.').toBe(0);

      const seen = new Set();
      for (let i = 0; i < T.shapes; i++) {
        await pickShape(page, i);
        await expect(radios.nth(i), `Klik w kartę „${meta[i].shape}” jej nie zaznacza.`).toBeChecked();
        expect(await page.locator('#shapes input:checked').count(), 'Zaznaczone jest więcej niż jedna karta typu.').toBe(1);
        const fd = await page.$eval('#config', (f) => [...new FormData(f).entries()].filter(([k]) => k === 'properties[Typ]'));
        expect(fd.length, `Po wybraniu karty „${meta[i].shape}” properties[Typ] nie trafia do formularza.`).toBe(1);
        expect(fd[0][1], `Wartość properties[Typ] dla karty „${meta[i].shape}” jest inna niż na karcie.`).toBe(meta[i].value);
        seen.add(await previewD(page));
      }
      expect(seen.size, 'Różne typy rysują ten sam podgląd — wybór typu nic nie zmienia na obrazku.').toBe(T.shapes);
    });

    test('typy: wybór z klawiatury (Spacja, strzałki z zawijaniem, Tab) przechodzi przez wszystkie karty', async ({ page }) => {
      const radios = page.locator('#shapes input');
      await radios.first().focus();
      await page.keyboard.press('Space');
      await expect(radios.nth(0), 'Spacja nie zaznacza skupionej karty typu.').toBeChecked();
      for (let i = 1; i < T.shapes; i++) {
        const prev = i - 1;
        await page.keyboard.press('ArrowRight');
        await expect(radios.nth(i), `Strzałka w prawo nie przechodzi z karty #${prev + 1} do #${i + 1}.`).toBeChecked();
        expect(await activeId(page), `Fokus nie podąża za wyborem karty #${i + 1}.`).toBe(await radios.nth(i).getAttribute('id'));
        expect(await page.locator('#shapes input:checked').count()).toBe(1);
      }
      await page.keyboard.press('ArrowRight');
      await expect(radios.nth(0), 'Strzałka w prawo z ostatniej karty nie wraca do pierwszej.').toBeChecked();
      await page.keyboard.press('ArrowLeft');
      await expect(radios.nth(T.shapes - 1), 'Strzałka w lewo z pierwszej karty nie przechodzi do ostatniej.').toBeChecked();
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.closest('#shapes') !== null), 'Tab zostaje w grupie typów — trzeba tabować przez wszystkie karty.').toBe(false);
    });

    // ---------- preview ----------
    test('podgląd: liczba desek, przykładowy podgląd tylko przy pustych wymiarach', async ({ page }) => {
      await expect(page.locator('#preview clipPath'), `Podgląd ${type === 'ski' ? 'nart powinien mieć 2 deski (para)' : 'snowboardu powinien mieć 1 deskę'}.`).toHaveCount(T.boards);
      await expect(page.locator('#preview g[clip-path]')).toHaveCount(T.boards);
      await expect(page.locator('#preview-badge'), 'Przy pustych wymiarach podgląd nie jest oznaczony jako przykładowy.').toBeVisible();
      expect((await page.locator('#preview-badge').innerText()).trim(), 'Plakietka nie mówi, że podgląd jest przykładem.').toMatch(/przykład/i);
      const note = (await page.locator('#preview-note').innerText()).trim();
      expect(note, 'Przy pustych wymiarach użytkownik nie dostaje podpowiedzi, że ma wpisać wymiary.').toMatch(/wpisz wymiary/i);
      expect(note, 'Pusty podgląd nadal podaje przykładowe wymiary.').not.toContain(' cm');
      expect(await page.locator('#preview').innerHTML()).not.toMatch(/NaN|undefined/);
      const pieces = await page.$$eval('#preview clipPath', (cs) => cs.map((c) => c.querySelectorAll('path').length));
      expect(pieces, 'Każda deska na podglądzie nie składa się z 2 części (połówka + odbicie).').toEqual(Array(T.boards).fill(2));
    });

    test('podgląd: przerysowuje się po zmianie wymiarów i pokazuje wpisane wartości', async ({ page }) => {
      const d0 = await previewD(page);
      await setDims(page, T.alt);
      const d1 = await previewD(page);
      expect(d1, 'Po wpisaniu wymiarów podgląd się nie zmienił.').not.toBe(d0);
      const note = await page.locator('#preview-note').innerText();
      expect(note, 'Opis pod podglądem nie pokazuje wpisanych wymiarów.').toContain(`${T.alt.length} cm`);
      expect(note).toContain(`${T.alt.tip}-${T.alt.waist}-${T.alt.tail}`);
      expect(note, 'Opis nadal mówi „przykład” mimo wpisanych wymiarów.').not.toMatch(/przykład/i);
      await expect(page.locator('#preview clipPath')).toHaveCount(T.boards);
      for (const k of DIMS) {
        const before = await previewD(page);
        await page.locator('#' + k).fill(String(T.alt[k] + (k === 'length' ? 10 : 3)));
        expect(await previewD(page), `Zmiana pola „${k}” nie przerysowuje podglądu.`).not.toBe(before);
      }
      expect(await page.locator('#preview').innerHTML()).not.toMatch(/NaN/);
    });

    test('podgląd: zmiana wykończenia (połysk/mat) zmienia wygląd, ale nie kształt', async ({ page }) => {
      const defs0 = await page.locator('#preview defs').innerHTML();
      const shape0 = await previewD(page);
      await page.locator('.pills[data-name="finish"] label').nth(1).click();
      expect(await page.locator('#preview defs').innerHTML(), 'Zmiana wykończenia (mat) nie zmienia podglądu.').not.toBe(defs0);
      expect(await previewD(page), 'Zmiana wykończenia zmienia kształt deski — powinna tylko zmienić wygląd powierzchni.').toBe(shape0);
      await page.locator('.pills[data-name="finish"] label').nth(0).click();
      expect(await page.locator('#preview defs').innerHTML(), 'Powrót do połysku nie odtwarza pierwotnego podglądu.').toBe(defs0);
    });

    if (type === 'snowboard') {
      test('podgląd: splitboard rysuje 2 zamknięte części na deskę (także po wpisaniu wymiarów)', async ({ page }) => {
        await pickType(page, 'sb_splitboard');
        await expect(page.locator('#shape-sb_splitboard')).toBeChecked();
        const check = async (label) => {
          await expect(page.locator('#preview clipPath'), `${label}: podgląd ma złą liczbę desek.`).toHaveCount(T.boards);
          const perBoard = await page.$$eval('#preview clipPath', (cs) => cs.map((c) => [...c.querySelectorAll('path')].map((p) => ({
            d: p.getAttribute('d') || '', t: p.getAttribute('transform') || '',
          }))));
          expect(perBoard.length, `${label}: brak clipPath dla deski.`).toBe(T.boards);
          for (const pieces of perBoard) {
            expect(pieces.length, `${label}: splitboard nie ma 2 części na deskę.`).toBe(2);
            for (const p of pieces) {
              expect(p.d.trim().endsWith('Z'), `${label}: część splitboardu nie jest zamkniętym kawałkiem (brak „Z”).`).toBe(true);
              expect(p.d, `${label}: ścieżka części splitboardu jest zepsuta.`).not.toMatch(/NaN|undefined/);
            }
            expect(pieces[0].t, `${label}: obie części mają to samo przesunięcie — brak szczeliny.`).not.toBe(pieces[1].t);
            expect(pieces[0].t).toBe('translate(0 -5)');
            expect(pieces[1].t, `${label}: druga część nie jest odbiciem (scale(1 -1)).`).toMatch(/scale\(1 -1\)$/);
          }
          const outline = await page.$$eval('#preview > g > g > path', (ps) => ps.map((p) => p.getAttribute('d') || ''));
          expect(outline.length, `${label}: obrys splitboardu nie ma 2 części na deskę.`).toBe(2 * T.boards);
          for (const d of outline) expect(d.trim().endsWith('Z'), `${label}: obrys części splitboardu nie jest zamknięty.`).toBe(true);
        };
        await check('przykład');
        await setDims(page, T.ok);
        await check('własne wymiary');
        // a normal board stays one mirrored open outline (2 open halves)
        await pickType(page, 'sb_twin');
        const twin = await page.$$eval('#preview clipPath path', (ps) => ps.map((p) => (p.getAttribute('d') || '').trim()));
        expect(twin.length).toBe(2);
        expect(twin.every((d) => !d.endsWith('Z')), 'Zwykła deska też jest rysowana jako dwie zamknięte części.').toBe(true);
      });
    }

    // ---------- validation matrix ----------
    const [lMin, lMax] = T.lenRange, [wMin, wMax] = T.wRange;
    const wOk = T.ok;
    const dimCases = [
      ['długość za mała', { length: lMin - 1 }, 'length', new RegExp(`${lMin}.{1,3}${lMax}`)],
      ['długość za duża', { length: lMax + 1 }, 'length', new RegExp(`${lMin}.{1,3}${lMax}`)],
      ['długość ujemna', { length: -wOk.length }, 'length', new RegExp(`${lMin}.{1,3}${lMax}`)],
      ['długość 0', { length: 0 }, 'length', new RegExp(`${lMin}.{1,3}${lMax}`)],
      ['przód za szeroki', { tip: wMax + 1 }, 'tip', new RegExp(`${wMin}.{1,3}${wMax}`)],
      ['przód za wąski', { tip: wMin - 1 }, 'tip', new RegExp(`${wMin}.{1,3}${wMax}`)],
      ['środek za wąski', { waist: wMin - 1 }, 'waist', new RegExp(`${wMin}.{1,3}${wMax}`)],
      ['środek ujemny', { waist: -wOk.waist }, 'waist', new RegExp(`${wMin}.{1,3}${wMax}`)],
      ['tył za szeroki', { tail: wMax + 1 }, 'tail', new RegExp(`${wMin}.{1,3}${wMax}`)],
      ['przód = środek', { tip: wOk.waist }, 'tip', /Przód/i],
      ['przód węższy niż środek', { tip: wOk.waist - 1 }, 'tip', /Przód/i],
      ['tył = środek', { tail: wOk.waist }, 'tail', /Tył/i],
      ['tył węższy niż środek', { tail: wOk.waist - 1 }, 'tail', /Tył/i],
      ['pole puste przy reszcie wypełnionej (długość)', { length: '' }, 'length', new RegExp(`${lMin}.{1,3}${lMax}`)],
      ['pole puste przy reszcie wypełnionej (tył)', { tail: '' }, 'tail', new RegExp(`${wMin}.{1,3}${wMax}`)],
    ];
    for (const [name, patch, field, re] of dimCases) {
      test(`wymiary: ${name} → błąd tylko przy polu „${field}”`, async ({ page }) => {
        await setDims(page, { ...T.ok, ...patch });
        const msg = await errDims(page);
        expect(msg, `Użytkownik nie dostaje komunikatu błędu dla: ${name}.`).toMatch(re);
        expect(await invalid(page), `Zaznaczone jako błędne są złe pola (aria-invalid) — użytkownik czytnika ekranu/widzący czerwoną ramkę nie wie, które pole poprawić (${name}).`).toEqual([field]);
        await expect(page.locator('#preview-badge'), 'Przy błędnych wymiarach podgląd nie wraca do przykładu.').toBeVisible();
        expect(await page.locator('#preview-badge').innerText()).toMatch(/przykład/i);
        expect(await page.locator('#preview-note').innerText(), 'Przy błędnych wymiarach podgląd nie wraca do podpowiedzi „wpisz wymiary”.').toMatch(/wpisz wymiary/i);
        expect(await page.locator('#preview').innerHTML()).not.toMatch(/NaN/);
        // fixing it clears the error
        await setDims(page, T.ok);
        expect(await errDims(page), 'Po poprawieniu wartości komunikat błędu nie znika.').toBe('');
        expect(await invalid(page)).toEqual([]);
        await expect(page.locator('#preview-badge'), 'Po wpisaniu poprawnych wymiarów plakietka „przykład” zostaje.').toBeHidden();
      });
    }

    test('wymiary: pola tekstowe z inputmode=decimal akceptują przecinek („170,5” = 170.5)', async ({ page }) => {
      for (const k of DIMS) {
        await expect(page.locator('#' + k), `Pole „${k}” nie jest polem tekstowym — przecinek może znikać.`).toHaveAttribute('type', 'text');
        await expect(page.locator('#' + k), `Pole „${k}” nie ma inputmode=decimal (klawiatura dziesiętna).`).toHaveAttribute('inputmode', 'decimal');
      }
      await pickShape(page);
      await setDims(page, T.dec);
      expect((await errDims(page)).trim(), 'Poprawne wymiary z przecinkiem są odrzucane.').toBe('');
      expect(await invalid(page)).toEqual([]);
      for (const k of DIMS) await expect(page.locator('#' + k), `Pole „${k}” zgubiło lub zamieniło przecinek.`).toHaveValue(T.dec[k]);
      const note = await page.locator('#preview-note').innerText();
      expect(note, 'Opis podglądu nie pokazuje długości z przecinkiem.').toContain(`${T.dec.length} cm`);
      expect(note, 'Opis podglądu nie pokazuje szerokości z przecinkiem.').toContain(`${T.dec.tip}-${T.dec.waist}-${T.dec.tail} mm`);
      await expect(page.locator('#preview-badge')).toBeHidden();
      expect(await page.locator('#preview').innerHTML()).not.toMatch(/NaN|undefined/);

      // "12,5" (too short) must stay 12,5 and fail validation — never silently become 125 cm
      await page.locator('#length').fill('12,5');
      await expect(page.locator('#length'), 'Pole zamieniło „12,5” na inną wartość.').toHaveValue('12,5');
      expect(await errDims(page), '„12,5” (za krótkie) nie wywołuje błędu długości.').toMatch(new RegExp(`${lMin}.{1,3}${lMax}`));
      expect(await invalid(page)).toEqual(['length']);
      await expect(page.locator('#preview-badge'), 'Przy zbyt krótkiej długości podgląd nie jest oznaczony jako przykład.').toBeVisible();
      expect(await page.locator('#preview').innerHTML()).not.toMatch(/NaN/);
      // error clears as soon as the field is fixed
      await page.locator('#length').fill(T.dec.length);
      expect((await errDims(page)).trim(), 'Po poprawieniu długości błąd nie znika od razu.').toBe('');
      expect(await invalid(page)).toEqual([]);
      await expect(page.locator('#preview-badge')).toBeHidden();
      // dot decimal is accepted too (shown with comma in PL)
      const dot = String(T.ok.tip + 0.5);
      await page.locator('#tip').fill(dot);
      await expect(page.locator('#tip'), 'Pole nie przyjmuje kropki dziesiętnej.').toHaveValue(dot);
      expect((await errDims(page)).trim(), `Poprawna wartość z kropką „${dot}” jest odrzucana.`).toBe('');
      expect(await page.locator('#preview-note').innerText(), 'Kropka dziesiętna nie jest pokazywana jako przecinek.').toContain(`${dot.replace('.', ',')}-${T.dec.waist}-${T.dec.tail} mm`);
    });

    test('wymiary: tylko jedno pole z przecinkiem (reszta pusta) nie jest ignorowane po cichu', async ({ page }) => {
      await page.locator('#waist').pressSequentially('88,5');
      await expect(page.locator('#waist'), 'Pole zamieniło „88,5” na inną wartość.').toHaveValue('88,5');
      expect((await errDims(page)).trim(), 'Przy samym „88,5” (brak reszty wymiarów) nie ma komunikatu błędu.').not.toBe('');
      expect(await invalid(page), 'Puste wymiary nie są wskazane jako błędne.').toEqual(['length']);
      expect(await page.locator('#preview').innerHTML()).not.toMatch(/NaN/);
      await expect(page.locator('#preview-badge')).toBeVisible();
    });

    test('wymiary: litery są przyjmowane w polu tekstowym, ale odrzucane walidacją z błędem', async ({ page }) => {
      await setDims(page, T.ok);
      await page.locator('#length').fill('abc');
      await expect(page.locator('#length'), 'Pole tekstowe nie przyjmuje wpisanych liter (użytkownik nie widzi, co wpisał).').toHaveValue('abc');
      const msg = (await errDims(page)).trim();
      expect(msg, 'Litery w długości nie wywołują błędu walidacji.').not.toBe('');
      expect(msg).toMatch(new RegExp(`${lMin}.{1,3}${lMax}`));
      expect(await invalid(page)).toEqual(['length']);
      await expect(page.locator('#preview-badge'), 'Przy literach w długości podgląd nie jest oznaczony jako przykład.').toBeVisible();
      expect(await page.locator('#preview').innerHTML()).not.toMatch(/NaN/);
      await page.locator('#length').fill(String(T.ok.length));
      expect((await errDims(page)).trim(), 'Po zastąpieniu liter liczbą błąd nie znika od razu.').toBe('');
      expect(await invalid(page)).toEqual([]);
      await expect(page.locator('#preview-badge'), 'Po poprawieniu długości plakietka „przykład” zostaje.').toBeHidden();
    });

    // year
    const yearBad = [['litery „abcd”', 'abcd'], ['rok 1979', '1979'], [`rok ${NOW + 2}`, String(NOW + 2)], ['dwie cyfry „24”', '24']];
    for (const [name, v] of yearBad) {
      test(`rok: ${name} → błąd, aria-invalid tylko na roku`, async ({ page }) => {
        await setDims(page, T.ok);
        await page.locator('#year').fill(v);
        const msg = (await page.locator('#err-year').innerText()).trim();
        expect(msg, `Przy roku „${v}” użytkownik nie widzi błędu.`).toContain('1980');
        expect(msg).toContain(String(NOW + 1));
        expect(await page.locator('#year').getAttribute('aria-invalid'), `Pole „Rok” z wartością „${v}” nie ma aria-invalid="true" — czytnik ekranu nie zgłosi, że pole jest błędne.`).toBe('true');
        expect(await invalid(page), 'Błąd roku zaznacza pola wymiarów.').toEqual([]);
        await page.locator('#year').fill('2020');
        expect((await page.locator('#err-year').innerText()).trim(), 'Błąd roku nie znika po poprawie.').toBe('');
        expect(await page.locator('#year').getAttribute('aria-invalid')).not.toBe('true');
      });
    }
    test(`rok: 1980, ${NOW}, ${NOW + 1} i puste są poprawne`, async ({ page }) => {
      for (const v of ['1980', String(NOW), String(NOW + 1), '']) {
        await page.locator('#year').fill(v);
        expect((await page.locator('#err-year').innerText()).trim(), `Poprawny rok „${v}” jest odrzucany.`).toBe('');
        expect(await page.locator('#year').getAttribute('aria-invalid')).not.toBe('true');
      }
    });

    // ---------- "later" switches ----------
    test('„wymiary później”: wyłącza pola i czyści błędy; odznaczenie przywraca', async ({ page }) => {
      await setDims(page, { ...T.ok, length: 5 });
      expect(await errDims(page)).not.toBe('');
      await page.locator('#later').check();
      for (const k of DIMS) await expect(page.locator('#' + k), `Pole „${k}” nadal można edytować mimo „wymiary później”.`).toBeDisabled();
      expect(await errDims(page), 'Po zaznaczeniu „wymiary później” błąd wymiarów zostaje na ekranie.').toBe('');
      expect(await invalid(page), 'Wyłączone pola dalej są oznaczone jako błędne.').toEqual([]);
      await expect(page.locator('#preview-badge'), 'Po zaznaczeniu „wymiary później” podgląd nie jest oznaczony jako przykład.').toBeVisible();
      expect(await page.locator('#preview-note').innerText(), 'Po zaznaczeniu „wymiary później” podgląd nie mówi o wysłaniu wymiarów mailem.').toMatch(/mailem/i);
      await submit(page);
      expect(await errDims(page), 'Wysłanie z „wymiary później” nadal zgłasza błąd wymiarów.').toBe('');
      await expect(page.locator('#preview-badge')).toBeVisible();
      await page.locator('#later').uncheck();
      for (const k of DIMS) await expect(page.locator('#' + k)).toBeEnabled();
      expect((await errDims(page)).trim(), 'Po odznaczeniu „wymiary później” błędna długość nie jest znowu walidowana.').not.toBe('');
      await expect(page.locator('#preview-badge')).toBeVisible();
      expect(await page.locator('#preview-note').innerText(), 'Po odznaczeniu „wymiary później” podgląd nie wraca do podpowiedzi „wpisz wymiary”.').toMatch(/wpisz wymiary/i);
    });

    test('„zdjęcie później”: wyłącza wybór pliku; odznaczenie przywraca', async ({ page }) => {
      await expect(page.locator('#photo')).toBeEnabled();
      await page.locator('#photo-later').check();
      await expect(page.locator('#photo'), 'Pole pliku jest aktywne mimo „zdjęcie później”.').toBeDisabled();
      await page.locator('#photo-later').uncheck();
      await expect(page.locator('#photo')).toBeEnabled();
    });

    test('zdjęcie: wgranie pliku spełnia wymóg zdjęcia', async ({ page }) => {
      await pickShape(page);
      await setDims(page, T.ok);
      await submit(page);
      expect((await page.locator('#err-photo').innerText()).trim(), 'Bez zdjęcia nie ma komunikatu o brakującym zdjęciu.').not.toBe('');
      expect(await activeId(page)).toBe('f-photo');
      await page.locator('#photo').setInputFiles({ name: 'deska.png', mimeType: 'image/png', buffer: PNG });
      expect(await page.locator('#photo').evaluate((i) => i.files.length)).toBe(1);
      expect((await page.locator('#err-photo').innerText()).trim(), 'Po wgraniu zdjęcia komunikat „dodaj zdjęcie” dalej wisi na stronie.').toBe('');
      await submit(page);
      expect((await page.locator('#err-photo').innerText()).trim()).toBe('');
      const t = await toast(page);
      expect(t.cls, `Wgrany plik nie wystarcza do wysłania formularza (toast: „${t.text}”).`).toContain('toast--ok');
    });

    // ---------- colour zones ----------
    test('kolory: strefy ukryte i wyłączone dla oryginalnych, widoczne i aktywne dla własnych', async ({ page }) => {
      const zones = page.locator('#zones');
      const inputs = zones.locator('input[type="color"]'); // colour pickers carry properties[Strefa N]
      await expect(zones).toBeHidden();
      await expect(inputs).toHaveCount(3);
      for (let i = 0; i < 3; i++) await expect(inputs.nth(i), 'Ukryta strefa koloru jest aktywna — trafi do zamówienia mimo oryginalnych kolorów.').toBeDisabled();
      const defs = () => page.locator('#preview defs').innerHTML();
      const palette = await designPalette(page);
      const hexes = [palette.c1, palette.c2, palette.c3].filter(Boolean).map((h) => h.toLowerCase());
      expect(hexes.length, 'Wybrany wzór nie ma palety kolorów (c1–c3).').toBeGreaterThanOrEqual(1);
      const orig = (await defs()).toLowerCase();
      for (const hex of hexes) expect(orig, `Oryginalny kolor wzoru ${hex} nie trafia do podglądu.`).toContain(hex);

      await page.locator('.pills[data-name="colours"] label').nth(1).click();
      await expect(zones, 'Wybór „Własne kolory” nie pokazuje wyboru kolorów.').toBeVisible();
      for (let i = 0; i < 3; i++) await expect(inputs.nth(i)).toBeEnabled();
      await page.locator('#z1').fill('#00ff00');
      await page.locator('#z3').fill('#0000ff');
      const own = (await defs()).toLowerCase();
      expect(own, 'Zmiana koloru tła nie zmienia podglądu.').toContain('#00ff00');
      expect(own, 'Zmiana koloru wzoru nie zmienia podglądu.').toContain('#0000ff');
      if (palette.c1) expect(own, 'Oryginalne kolory zostają w podglądzie po wybraniu własnych.').not.toContain(palette.c1.toLowerCase());

      await page.locator('.pills[data-name="colours"] label').nth(0).click();
      await expect(zones, 'Po powrocie do oryginalnych kolorów strefy zostają widoczne.').toBeHidden();
      for (let i = 0; i < 3; i++) await expect(inputs.nth(i)).toBeDisabled();
      const back = (await defs()).toLowerCase();
      for (const hex of hexes) expect(back, 'Podgląd nie wraca do oryginalnych kolorów wzoru.').toContain(hex);
      expect(back, 'Własne kolory zostają w podglądzie po powrocie do oryginalnych.').not.toContain('#00ff00');
    });

    test('dane formularza: ukryte strefy i wyłączone wymiary nie trafiają do zamówienia', async ({ page }) => {
      await page.locator('#later').check();
      const keys = () => page.$eval('#config', (f) => [...new FormData(f).keys()]);
      let k = await keys();
      expect(k.filter((x) => /Strefa/.test(x)), 'Strefy kolorów trafiają do zamówienia mimo oryginalnych kolorów.').toEqual([]);
      expect(k.filter((x) => /Długość|Przód|Środek|Tył/.test(x)), 'Wymiary trafiają do zamówienia mimo „podam mailem”.').toEqual([]);
      expect(k).toContain('properties[Wymiary]');
      await page.locator('.pills[data-name="colours"] label').nth(1).click();
      k = await keys();
      expect(k.filter((x) => /Strefa/.test(x)).length, 'Własne kolory nie trafiają do zamówienia.').toBe(3);
    });

    // ---------- submit ----------
    test('wysyłka niewypełnionego formularza: focus na pierwszym problemie, toast z podsumowaniem', async ({ page }) => {
      await submit(page);
      expect(await activeId(page), 'Po wysłaniu pustego formularza focus nie trafia na pierwsze brakujące pole (kształt).').toBe('f-shape');
      expect((await page.locator('#err-shape').innerText()).trim(), 'Brak komunikatu o niewybranym kształcie.').not.toBe('');
      expect((await errDims(page)).trim(), 'Brak komunikatu o brakujących wymiarach.').not.toBe('');
      expect((await page.locator('#err-photo').innerText()).trim(), 'Brak komunikatu o braku zdjęcia.').not.toBe('');
      expect(await invalid(page), 'Przy pustych wymiarach nie wiadomo, które pole jest błędne.').toEqual(['length']);
      const t = await toast(page);
      expect(t.cls).toContain('toast--error');
      expect(t.text, `Podsumowanie błędów („${t.text}”) nie jest komunikatem błędu.`).toMatch(/popraw/i);
      expect(t.text, `Toast („${t.text}”) nadal podaje nieaktualną liczbę problemów.`).not.toMatch(/\d/);
      // focused section is on screen
      await expect.poll(() => page.locator('#f-shape').evaluate((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }), { message: 'Pole z błędem nie jest widoczne na ekranie po wysłaniu.' }).toBe(true);
    });

    test('wysyłka: kolejność fokusu — kształt → rok → wymiary → zdjęcie, toast błędu', async ({ page }) => {
      await pickShape(page);
      await submit(page);
      expect(await activeId(page), 'Fokus nie przeskakuje na wymiary po wybraniu kształtu.').toBe('length');
      let t = await toast(page);
      expect(t.cls, 'Po błędzie walidacji toast nie jest błędem.').toContain('toast--error');
      expect(t.text, 'Toast błędu nie mówi, co poprawić.').toMatch(/popraw/i);

      await setDims(page, { ...T.ok, tip: T.ok.waist });
      await submit(page);
      expect(await activeId(page), 'Fokus nie trafia na błędne pole „Przód”.').toBe('tip');
      expect(await invalid(page)).toEqual(['tip']);
      t = await toast(page);
      expect(t.cls).toContain('toast--error');
      expect(t.text).toMatch(/popraw/i);

      await setDims(page, T.ok);
      await page.locator('#year').fill('1979');
      await submit(page);
      expect(await activeId(page), 'Fokus nie trafia na błędne pole „Rok”.').toBe('year');
      t = await toast(page);
      expect(t.cls, 'Błąd roku nie pokazuje toastu błędu.').toContain('toast--error');
      expect(t.text, 'Toast przy błędzie roku nie mówi, co poprawić.').toMatch(/popraw/i);
      expect(t.text).not.toMatch(/\d/);

      await page.locator('#year').fill('');
      await submit(page);
      expect(await activeId(page), 'Fokus nie trafia na brakujące zdjęcie.').toBe('f-photo');
      const t1 = await toast(page);
      expect(t1.text, 'Przy jednym problemie toast nie wskazuje, co poprawić.').toMatch(/popraw/i);
      expect(t1.cls).toContain('toast--error');
    });

    test('wysyłka: błędy znikają, gdy użytkownik je naprawi (kształt, zdjęcie)', async ({ page }) => {
      await submit(page);
      await pickShape(page, 1);
      expect((await page.locator('#err-shape').innerText()).trim(), 'Po wybraniu kształtu czerwony komunikat „wybierz kształt” dalej wisi.').toBe('');
      await page.locator('#photo-later').check();
      expect((await page.locator('#err-photo').innerText()).trim(), 'Po zaznaczeniu „zdjęcie później” komunikat o braku zdjęcia dalej wisi.').toBe('');
    });

    test('wysyłka: poprawny formularz → komunikat sukcesu bez błędów', async ({ page }) => {
      await fillValid(page, T);
      await submit(page);
      const t = await toast(page);
      expect(t.cls, `Poprawnie wypełniony formularz nie kończy się sukcesem (toast: „${t.text}”).`).toContain('toast--ok');
      expect(t.text).not.toBe('');
      for (const id of ['err-shape', 'err-year', 'err-dims', 'err-photo']) expect((await page.locator('#' + id).innerText()).trim(), `Po sukcesie wisi błąd #${id}.`).toBe('');
      expect(await invalid(page)).toEqual([]);
      // and back to error when something breaks
      await page.locator('#length').fill('1');
      await submit(page);
      expect((await toast(page)).cls, 'Po zepsuciu danych toast nadal pokazuje sukces.').toContain('toast--error');
    });

    test('wysyłka: tylko kształt + „wymiary/zdjęcie później” wystarcza', async ({ page }) => {
      await pickShape(page);
      await page.locator('#later').check();
      await page.locator('#photo-later').check();
      await submit(page);
      expect((await toast(page)).cls, 'Użytkownik, który zaznaczył „podam mailem”, nie może złożyć zamówienia.').toContain('toast--ok');
    });

    // ---------- type "Nie wiem" / soft types / photo rules ----------
    const unknownCard = (page) => page.locator('#shapes label').filter({ hasText: 'Nie wiem' });
    test('typ „Nie wiem”: zdjęcie obowiązkowe, „wyślę mailem” znika; powrót do zwykłego typu przywraca opcję', async ({ page }) => {
      await page.locator('#photo-later').check();
      await expect(page.locator('#photo')).toBeDisabled();
      await unknownCard(page).click();
      await expect(page.locator('#photo-later-wrap'), 'Przy „Nie wiem” nadal można odłożyć zdjęcie na później — a bez niego nie da się ustalić obrysu.').toBeHidden();
      await expect(page.locator('#photo-req')).toBeVisible();
      await expect(page.locator('#photo-later'), 'Wcześniej zaznaczone „zdjęcie mailem” zostało po wybraniu „Nie wiem”.').not.toBeChecked();
      await expect(page.locator('#photo'), 'Pole zdjęcia zostaje zablokowane przez ukryte „zdjęcie później”.').toBeEnabled();
      await setDims(page, T.ok);
      await submit(page);
      expect(await activeId(page)).toBe('f-photo');
      expect((await page.locator('#err-photo').innerText()).trim(), 'Brak komunikatu o obowiązkowym zdjęciu.').not.toBe('');
      await page.locator('#photo').setInputFiles({ name: 'deska.png', mimeType: 'image/png', buffer: PNG });
      expect((await page.locator('#err-photo').innerText()).trim(), 'Po wgraniu zdjęcia dla „Nie wiem” błąd zdjęcia nie znika od razu.').toBe('');
      await submit(page);
      expect((await toast(page)).cls, 'Z wgranym zdjęciem „Nie wiem” nie przechodzi.').toContain('toast--ok');

      await page.reload();
      await unknownCard(page).click();
      await expect(page.locator('#photo-later-wrap')).toBeHidden();
      await pickShape(page, 0);
      await expect(page.locator('#photo-later-wrap'), 'Po powrocie do zwykłego typu nie można znowu odłożyć zdjęcia na później.').toBeVisible();
      await expect(page.locator('#photo-req')).toBeHidden();
      await expect(page.locator('#photo-later')).toBeEnabled();
      await page.locator('#photo-later').check();
      await expect(page.locator('#photo')).toBeDisabled();
      await page.locator('#photo-later').uncheck();
      await expect(page.locator('#photo')).toBeEnabled();
    });

    test('typ miękki („Nie wiem”): przód/tył ≤ środek to ostrzeżenie, nie błąd; zdejmuje się po zmianie typu', async ({ page }) => {
      await unknownCard(page).click();
      await setDims(page, { ...T.ok, tip: T.ok.waist });
      expect(await errDims(page), 'Dla typu „Nie wiem” zbyt wąski przód blokuje formularz (miało być tylko ostrzeżenie).').toBe('');
      expect(await invalid(page)).toEqual([]);
      await expect(page.locator('#warn-dims'), 'Brak widocznego ostrzeżenia o przodzie węższym niż środek.').toBeVisible();
      expect((await page.locator('#warn-dims').innerText()).trim(), 'Brak treści ostrzeżenia o przodzie węższym niż środek.').not.toBe('');
      await setDims(page, { ...T.ok, tip: T.ok.waist, tail: T.ok.waist });
      expect(await errDims(page), 'Dla „Nie wiem” zbyt wąski tył blokuje formularz.').toBe('');
      expect((await page.locator('#warn-dims').innerText()).trim(), 'Brak ostrzeżenia, gdy i przód, i tył są ≤ środek.').not.toBe('');
      await setDims(page, T.ok);
      expect((await page.locator('#warn-dims').innerText()).trim(), 'Ostrzeżenie zostaje po wpisaniu poprawnych wymiarów.').toBe('');
      if (type === 'ski') {
        // Pin tail is soft too: warning only, no error, and no focus field marked invalid
        await pickType(page, 'ski_pin_tail');
        await expect(page.locator('#shape-ski_pin_tail')).toBeChecked();
        await setDims(page, { ...T.ok, tip: T.ok.waist, tail: T.ok.waist });
        expect(await errDims(page), 'Dla typu Puch zbyt wąski przód/tył blokuje formularz (miało być tylko ostrzeżenie).').toBe('');
        expect(await invalid(page)).toEqual([]);
        expect((await page.locator('#warn-dims').innerText()).trim(), 'Dla typu Puch brak ostrzeżenia o przodzie/tyle ≤ środek.').not.toBe('');
        // warning does not block submission
        await page.locator('#photo-later').check();
        await submit(page);
        expect((await toast(page)).cls, 'Samo ostrzeżenie (Puch) blokuje wysłanie formularza.').toContain('toast--ok');
        expect((await toast(page)).text, 'Po wysłaniu z ostrzeżeniem nie ma komunikatu sukcesu.').not.toBe('');
        expect((await page.locator('#warn-dims').innerText()).trim(), 'Ostrzeżenie znika po wysłaniu (nie powinno blokować, ale może zostać).').not.toBe('');
      }
      // a hard type errors on the same dims; warning disappears
      await setDims(page, { ...T.ok, tip: T.ok.waist }); // tip = waist → hard types must reject it
      await pickShape(page, 0);
      expect(await errDims(page), 'Dla zwykłego typu przód = środek powinien być błędem.').not.toBe('');
      expect(await invalid(page)).toEqual(['tip']);
      expect((await page.locator('#warn-dims').innerText()).trim(), 'Ostrzeżenie zostaje przy błędzie twardego typu.').toBe('');
    });

    test('zdjęcie: plik nie-graficzny i plik > 10 MB są odrzucane', async ({ page }) => {
      await pickShape(page);
      await setDims(page, T.ok);
      await page.locator('#photo').setInputFiles({ name: 'notatki.txt', mimeType: 'text/plain', buffer: Buffer.from('to nie jest zdjęcie') });
      await submit(page);
      expect((await page.locator('#err-photo').innerText()).trim(), 'Plik tekstowy zostaje przyjęty jako zdjęcie sprzętu.').not.toBe('');
      expect((await toast(page)).cls).toContain('toast--error');
      await page.locator('#photo').setInputFiles({ name: 'ogromne.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
      await submit(page);
      expect((await page.locator('#err-photo').innerText()).trim(), 'Plik większy niż 10 MB zostaje przyjęty.').not.toBe('');
      expect((await toast(page)).cls).toContain('toast--error');
    });

    // ---------- accordion ----------
    test('akordeony: treść ładuje się po otwarciu', async ({ page }) => {
      const details = page.locator('.acc details');
      const n = await details.count();
      expect(n).toBe(4);
      for (let i = 0; i < n; i++) {
        const d = details.nth(i);
        const body = d.locator('.rte');
        const lazy = (await body.getAttribute('data-page')) !== null;
        if (lazy) expect(await body.evaluate((e) => e.childElementCount), 'Treść akordeonu ładuje się, zanim go otwarto (niepotrzebne żądanie).').toBe(0);
        await d.locator('summary').click();
        await expect(d).toHaveAttribute('open', '');
        await expect(body, `Akordeon #${i + 1} po otwarciu jest pusty.`).not.toBeEmpty();
        await expect.poll(async () => (await body.innerText()).trim().length, { message: `Akordeon #${i + 1} nie wczytał treści.` }).toBeGreaterThan(30);
        const text = await body.innerText();
        expect(text, `Akordeon #${i + 1} pokazuje błąd zamiast treści.`).not.toMatch(/Nie udało się wczytać|Nie ma takiej strony|Wczytywanie/);
        await d.locator('summary').click();
        await expect(d).not.toHaveAttribute('open', '');
      }
    });

    test('akordeony: respektują ?lang= (en)', async ({ page }) => {
      await go(page, T, 'lang=en');
      const d = page.locator('.acc details').nth(1);
      await d.locator('summary').click();
      await expect.poll(async () => (await d.locator('.rte').innerText()).trim().length).toBeGreaterThan(30);
      expect(await d.locator('.rte').innerText(), 'Treść akordeonu nie jest po angielsku mimo ?lang=en.').toMatch(/\b(the|your|and|with)\b/i);
    });

    test('przełącznik języka zachowuje typ sprzętu', async ({ page }) => {
      await page.locator('#lang').selectOption('de');
      await page.waitForURL(/lang=de/);
      await expect(page.locator('#shapes input'), 'Po zmianie języka konfigurator przełączył się na inny typ sprzętu.').toHaveCount(T.shapes);
    });

    test('mobile: formularz mieści się w ekranie, pola dotykowe nie są mikroskopijne', async ({ page, isMobile }) => {
      test.skip(!isMobile, 'tylko mobile');
      const sw = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
      expect(sw[0], 'Strona produktu przewija się poziomo na telefonie.').toBeLessThanOrEqual(sw[1]);
      const small = await page.$$eval('#config input:not([type=radio]):not([type=checkbox]):not([type=file]), #config button', (els) => els.filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 32).map((e) => e.id || e.type));
      expect(small, 'Pola/przyciski są zbyt niskie, żeby wygodnie w nie trafić palcem.').toEqual([]);
    });
  });
}
