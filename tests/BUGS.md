# Błędy znalezione przez testy E2E (prototyp Ödzzi)

Ostatnie uruchomienie: Chromium (Playwright), projekty `desktop` 1280×800 i `mobile` 390×844.
Wynik: **312 zaliczonych, 0 niezaliczonych, 8 pominiętych** (pominięte = testy tylko dla drugiego projektu).
Uruchomienie: `cd tests && npx playwright test --workers=6` (serwer statyczny musi działać na `http://127.0.0.1:8080/`).

## Otwarte

Brak.

## NAPRAWIONE

- **B9. Błąd JS „Cannot read properties of undefined (reading 'palette')”** — konfigurator rysował podgląd, zanim wczytał się plik wzoru (szybkie wpisanie wymiarów/roku zaraz po otwarciu strony). `prototype/ski-config.js` `render()` czeka teraz na wzór.
- **B10. Błąd JS „reading 'length'” przy „Dodaj do koszyka”** — ta sama przyczyna: kliknięcie przed wczytaniem wzoru. Formularz ignoruje wysyłkę, dopóki wzór się nie wczyta.
- **B11. Pole wgrywania grafiki (`#custom-art-file`) bez etykiety** (axe: critical) — dodane `aria-label` (tłumaczone, `site.studio.upload`).
- **B12. Przycisk „Edytor · Grafika i napis” za niski na telefonie** (< 32 px) — `min-height: 34px`.
- B1–B8 (poprzednia lista: rok bez `aria-invalid`, przecinek dziesiętny, błędy nieznikające po poprawce, pole zdjęcia bez etykiety, kontrast, `html lang`, język gubiony w linkach, tytuły stron po polsku) — naprawione wcześniej, testy przechodzą.

## Zmiany w testach (nieaktualne oczekiwania, nie błędy strony)

- Testy czekają na wczytanie wzoru (`#preview path`) i tłumaczeń (`body.i18n-ready`) zanim cokolwiek sprawdzą.
- Polskie linki mają czyste adresy (bez `?lang=pl`) — test sprawdza to zamiast wymagać `lang=pl`.
- Przycisk koszyka szukany w `#config` (na telefonie jest też przyklejony przycisk na dole ekranu).
- Tło menu mobilnego klikane po prawej stronie (szuflada wysuwa się z lewej).
- Błędy JS w raporcie zawierają teraz miejsce w kodzie (pierwsza linia stosu).
