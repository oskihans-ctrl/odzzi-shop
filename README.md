# Ödzzi — sklep z okleinami na narty i snowboardy

Prototyp sklepu internetowego (PL / EN / DE), konfigurator oklein z podglądem 2D/3D na żywo, motyw Shopify (Dawn + sekcje Ödzzi) oraz generator pliku CSV produktów.

## Struktura

- `prototype/` — statyczna wersja sklepu (`index.html`, `wzory.html`, `produkt.html`, `strona.html`)
- `theme/` — motyw Shopify (Dawn z konfiguracją Ödzzi)
- `content/` — 15 wzorów SVG (`designs/`), podstrony (`pages/`, `pages-html/`), import CSV (`products-import.csv`)
- `scripts/` — narzędzia (`build-vercel.js`, `check-pure.js`, `sync-i18n.js`, `gen-products-csv.js`)

## Deploy na Vercel

Repozytorium zawiera `vercel.json` — Vercel automatycznie uruchamia `node scripts/build-vercel.js` i publikuje katalog `dist/`.
