const { test, expect } = require('../fixtures');
const AxeBuilder = require('@axe-core/playwright').default;
const { PROTO, settle } = require('../helpers');

const PAGES = [
  ['home', 'index.html'],
  ['produkt ski', 'produkt.html'],
  ['produkt snowboard', 'produkt.html?typ=snowboard'],
  ['strona (FAQ)', 'strona.html?p=faq'],
];

test.describe('Dostępność', () => {
  for (const [name, url] of PAGES) {
    test(`${name}: każde pole formularza ma nazwę dostępną`, async ({ page }) => {
      await page.goto(PROTO + url);
      await settle(page);
      const unnamed = await page.$$eval('input:not([type=hidden]), select, textarea', (els) => els.filter((el) => {
        const byLabel = [...(el.labels || [])].some((l) => l.textContent.replace(/\s+/g, '').length > 0);
        const aria = (el.getAttribute('aria-label') || '').trim();
        const by = (el.getAttribute('aria-labelledby') || '').split(/\s+/).some((id) => document.getElementById(id)?.textContent.trim());
        return !(byLabel || aria || by || (el.getAttribute('title') || '').trim());
      }).map((el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}[type=${el.type}]`));
      expect(unnamed, 'Czytnik ekranu odczyta te pola jako „pole edycji” bez nazwy — osoba niewidząca nie wie, co wpisać.').toEqual([]);
    });

    test(`${name}: axe — brak naruszeń o wadze serious/critical`, async ({ page }) => {
      await page.goto(PROTO + url);
      await settle(page);
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations.filter((v) => ['serious', 'critical'].includes(v.impact));
      const report = bad.map((v) => `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}× np. ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
      expect(report, 'Strona ma poważne bariery dostępności (kontrast, brak etykiet, brak nazw) — osoby z niepełnosprawnością mogą nie dać rady jej użyć.').toEqual([]);
    });
  }

  test('produkt: axe po otwarciu własnych kolorów i błędów walidacji', async ({ page }) => {
    await page.goto(PROTO + 'produkt.html');
    await page.locator('.pills[data-name="colours"] label').nth(1).click();
    await page.locator('#config').getByRole('button', { name: /koszyk/i }).click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    const bad = violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    expect(bad.map((v) => `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}×)`), 'Stan z błędami walidacji i strefami kolorów ma poważne bariery dostępności.').toEqual([]);
  });
});
