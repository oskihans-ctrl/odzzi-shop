// Shared test fixture: every test fails if the page logs a console error / pageerror
// or if any request to our own origin comes back 4xx/5xx. Google Fonts is stubbed (offline-safe).
const base = require('@playwright/test');
const { expect } = base;

const test = base.test.extend({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL).origin;
    const problems = [];
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));

    page.on('console', (m) => {
      const t = m.type();
      if (t !== 'error' && t !== 'assert') return;
      const url = m.location().url;
      if (url && !url.startsWith(origin)) return; // third-party noise (fonts)
      problems.push(`console.${t}: ${m.text()}`);
    });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message} @ ${((e.stack || '').split(/\r?\n/)[1] || '').trim()}`)); // first stack frame tells where to fix
    page.on('response', (r) => {
      if (r.url().startsWith(origin) && r.status() >= 400) problems.push(`HTTP ${r.status()} ${r.url()}`);
    });
    page.on('requestfailed', (r) => {
      if (r.failure()?.errorText === 'net::ERR_ABORTED') return; // navigation cancels in-flight prefetch (design tiles) — not a site fault
      if (r.url().startsWith(origin)) problems.push(`request failed ${r.url()} (${r.failure()?.errorText})`);
    });

    await use(page);

    expect(
      problems,
      'Strona zgłosiła błąd w konsoli albo żądanie do naszego serwera zwróciło 4xx/5xx — użytkownik może zobaczyć zepsuty element (brakujący plik, nieudane wczytanie treści) lub nic się nie stanie po kliknięciu.'
    ).toEqual([]);
  },
});

module.exports = { test, expect };
