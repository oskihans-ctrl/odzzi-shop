# Import produktów Ödzzi – instrukcja

Plik: [`products-import.csv`](./products-import.csv) – gotowy do importu w Shopify (16 produktów, 576 wariantów, opisy, SEO, tagi). Generowany skryptem [`scripts/gen-products-csv.js`](../scripts/gen-products-csv.js) na podstawie `content/designs/designs.json`.

## Co zawiera plik

- **16 produktów** (15 wzorów z `content/designs/designs.json` + **Własny projekt**) po **36 wariantów** każdy → **576 wierszy wariantów** + wiersz nagłówka = **577 linii**.
- **Zasada `Handle = id wzoru`:** motyw Shopify automatycznie dopasowuje grafikę i podgląd okleiny po adresie (`Handle`) produktu. Nie zmieniaj `Handle` w panelu Shopify dla 15 gotowych wzorów, inaczej konfigurator cofnie się do domyślnego wzoru.
- Produkty są **szkicami**: `Status = draft`, `Published = FALSE` – nic nie pojawi się w sklepie, dopóki świadomie nie opublikujesz produktów.
- Wspólne pola produktów: `Vendor = Ödzzi`, `Type = Okleina na narty`, kategoria Shopify `Sporting Goods > Outdoor Recreation > Winter Sports & Activities > Skiing & Snowboarding`.
- Opisy, tagi i meta opisy (SEO) są po polsku, krótkie i z przymrużeniem oka. Tagi celowo bez polskich znaków (ASCII, małe litery i myślniki).
- **Ceny: wszystkie `0.00`** – **obowiązkowo do uzupełnienia przed publikacją** (patrz sekcja „Ceny”).
- **Zdjęcia: `Image Src` jest puste** – zdjęcia dodasz po imporcie.
- Warianty (każdy wiersz): waga `300` g (`Variant Grams = 300`, `Variant Weight Unit = g`), wysyłka `TRUE`, podatek `TRUE`, inwentarz nieśledzony, polityka `continue`, fulfillment `manual`.

| Handle (= id wzoru) | Tytuł | Prefix SKU |
| --- | --- | --- |
| `red-line` | Red Line | `ODZ-RED-` |
| `kropka-nad-o` | Kropka nad Ö | `ODZ-KRO-` |
| `lesny-duch` | Leśny Duch | `ODZ-LES-` |
| `szachownica` | Szachownica | `ODZ-SZA-` |
| `apres-sunset` | Après Sunset | `ODZ-APR-` |
| `rys-sniezny` | Ryś Śnieżny | `ODZ-RYS-` |
| `prad-zmienny` | Prąd Zmienny | `ODZ-PRD-` |
| `izohipsa` | Izohipsa | `ODZ-IZO-` |
| `krysztal-lodu` | Kryształ Lodu | `ODZ-KRY-` |
| `karbon-hexa` | Karbon Hexa | `ODZ-KAR-` |
| `dziki-kwiat` | Dziki Kwiat | `ODZ-DZI-` |
| `szczyt-formy` | Szczyt Formy | `ODZ-SZC-` |
| `sloj-deski` | Słój Deski | `ODZ-SLO-` |
| `pajecza-siec` | Pajęcza Sieć | `ODZ-PAJ-` |
| `fala-puchu` | Fala Puchu | `ODZ-FAL-` |
| `wlasny-projekt` | Własny projekt | `ODZ-WLA-` |

## Warianty i SKU

Każdy produkt ma dwie opcje:

- `Option1 Name = Materiał` (4 wartości): `Zwykły nadruk` (`STD`), `Chrome` (`CHR`), `Gold Chrome` (`GCH`), `Holo Chrome` (`HCH`).
- `Option2 Name = Wykończenie` (9 wartości): `Połysk` (`GLS`), `Mat` (`MAT`), `Cosmic Glitter` (`CGL`), `Gold Glitter` (`GGL`), `Silver Glitter` (`SGL`), `Red Glitter` (`RGL`), `Rigid` (`RGD`), `Prizm` (`PRZ`), `Bloom` (`BLM`).

**Wzór SKU:** `ODZ-<prefix>-<kod materiału>-<kod wykończenia>`, np. `ODZ-LES-STD-GLS`, `ODZ-FAL-HCH-CGL`, `ODZ-WLA-GCH-BLM`. Wszystkie 576 SKU jest unikalnych.

## Ceny – obowiązkowo przed publikacją

Wszystkie `Variant Price` mają wartość `0.00`. Produkty są szkicami (`draft`, `Published = FALSE`), ale **przed publikacją musisz uzupełnić ceny**:

- **Bazowe (`Połysk`, `Mat` + `Zwykły nadruk`):** cena bazowa `B`.
- **Glitter (`Cosmic/Gold/Silver/Red Glitter`):** dopłata za wykończenie.
- **Specjalne (`Rigid`, `Prizm`, `Bloom`):** wyższa dopłata za wykończenie.
- **Materiały Chrome (`Chrome`, `Gold Chrome`, `Holo Chrome`):** dopłata materiałowa niezależna od wykończenia.

Ceny najszybciej uzupełnisz w arkuszu (filtrując po końcówce/środku `Variant SKU`) i ponownie importując CSV z zaznaczoną opcją **„Overwrite products with matching handles”**, albo zbiorczo w panelu Shopify.

## Szablony `product.ski` i `product.snowboard` – przypisanie ręczne

Format CSV w Shopify **nie obsługuje kolumny `Template Suffix`**, więc szablon produktu przypisujesz po imporcie:

1. Panel Shopify → **Produkty** → otwórz produkt (lub zaznacz wszystkie 16 i kliknij **Edycja zbiorcza** → dodaj kolumnę **Szablon motywu**).
2. Wybierz szablon **`ski`** (`theme/templates/product.ski.json`) dla oklein na narty albo **`snowboard`** (`theme/templates/product.snowboard.json`) dla produktów snowboardowych.
3. Kliknij **Zapisz**.

Uwagi:
- Oba szablony korzystają z opcji nr 1 (`Materiał`) i nr 2 (`Wykończenie`) — nie zmieniaj ich kolejności.
- Ten sam szablon `ski` (lub `snowboard`) ustaw również dla produktu **Własny projekt** (`wlasny-projekt`).
- Aby szablony `ski` i `snowboard` były widoczne na liście w panelu, motyw Ödzzi musi być opublikowany (lub wybrany w podglądzie).

## Import w Shopify – krok po kroku

1. Panel Shopify → **Produkty** → **Importuj**.
2. Wybierz plik `content/products-import.csv` (UTF-8 bez BOM).
3. Przy pierwszym imporcie **nie zaznaczaj** „Overwrite products with matching handles”; przy kolejnych (np. po uzupełnieniu cen) – zaznacz.
4. Przypisz szablon **`ski`** (albo **`snowboard`** dla desek).
5. Uzupełnij ceny i dopiero wtedy zmień status na **Aktywny** (`active`).

## Ponowne generowanie

Po zmianach w `content/designs/designs.json` uruchom:

```bash
node scripts/gen-products-csv.js
```

Skrypt generuje CSV (UTF-8 bez BOM, LF, 47 kolumn, cytowanie RFC 4180) i od razu weryfikuje liczbę wierszy (576), unikalność SKU i kombinacji opcji, zgodność handle z `designs.json` oraz limity długości SEO.
