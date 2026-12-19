# Błędy znalezione przez testy E2E (prototyp Ödzzi)

Stan z uruchomienia: 2026-12-19, Chromium (Playwright 1.66.1), projekty `desktop` 1280×800 i `mobile` 390×844.
Każdy błąd ma odpowiadający mu test, który zacznie przechodzić dopiero po naprawie (testów nie osłabiano).
Uruchomienie: `tests\run.ps1` (serwer statyczny musi działać na `http://127.0.0.1:8080/`).

Uwaga: teksty w `prototype/` zmieniały się w trakcie pisania testów (skrócone komunikaty), dlatego testy sprawdzają
strukturę i liczby (np. zakres „100–200”), a nie dosłowne zdania.

---

## B1. Pole „Rok” nigdy nie dostaje `aria-invalid` (wysoki priorytet dla dostępności)
- **Co:** przy złym roku (litery, 1979, rok+2, dwie cyfry) pojawia się tekst błędu pod polem, ale `#year` nie ma `aria-invalid="true"`. Pozostałe pola (wymiary) je mają.
- **Gdzie:** `prototype/ski-config.js`, `render()` — `#err-year` jest ustawiane, ale nic nie oznacza `#year`; w `submit` też tylko `problems.push('#year')`. Brak też stylu czerwonej ramki (`.input input[aria-invalid="true"]` w `style.css` nigdy nie zadziała dla roku).
- **Jak odtworzyć:** `produkt.html` → w polu „Rok” wpisz `1979` → sprawdź `document.getElementById('year').getAttribute('aria-invalid')` (jest `null`). Użytkownik nie widzi czerwonej ramki, czytnik ekranu nie zgłasza błędu pola.
- **Testy:** `rok: … → błąd, aria-invalid tylko na roku` (4 przypadki × ski/snowboard).

## B2. Przecinek dziesiętny w wymiarach jest po cichu usuwany („12,5” → 125)
- **Co:** pola wymiarów są `type="number"`; Chromium (także przy `locale: pl-PL`) wpisując `,` po prostu ją gubi. „12,5” staje się `125`, „170,5” → `1705`, „88,5” → `885`. Wartość jest zwykle poza zakresem (wtedy jest błąd, ale mylący), a czasem trafia w zakres i **przechodzi walidację jako zupełnie inna liczba** (np. długość nart „12,5” → 125 cm; dla snowboardu „15,6” → 156 cm).
- **Gdzie:** `prototype/produkt.html` (inputy `length/tip/waist/tail`, `type="number"`), `ski-config.js` (`num()` / `allEmpty()` nie widzą `validity.badInput`).
- **Jak odtworzyć:** `produkt.html` → kliknij „Długość”, wpisz klawiaturą `12,5` → pole pokazuje `125`, brak błędu, podgląd rysuje deskę 125 cm. Zachowanie zależy od przeglądarki/ustawień językowych (Chrome z polskim UI może przyjąć przecinek jako separator), ale w testowanym Chromium wartość jest zmieniana bez ostrzeżenia.
- **Sugestia:** `type="text" inputmode="decimal"` + zamiana `,`→`.` i własna walidacja.
- **Testy:** `wymiary: przecinek dziesiętny „12,5” …`, `wymiary: tylko jedno pole z przecinkiem …` (ten drugi przechodzi tylko dlatego, że 885 jest poza zakresem).

## B3. Błędy „Wybierz kształt” i „Dodaj zdjęcie” nie znikają po naprawieniu
- **Co:** po nieudanej wysyłce komunikaty `#err-shape` i `#err-photo` (oraz toast „Popraw: N.”) zostają na ekranie nawet po wybraniu kształtu, wgraniu zdjęcia lub zaznaczeniu „Zdjęcie wyślę mailem”. Czyszczone są dopiero przy kolejnym kliknięciu „Dodaj do koszyka”. (Błędy wymiarów i roku znikają na bieżąco — niespójność.)
- **Gdzie:** `ski-config.js` — `render()` (wywoływane na `input`) nie dotyka `#err-shape`, `#err-photo`, `#toast`.
- **Jak odtworzyć:** `produkt.html` → „Dodaj do koszyka” (pusty formularz) → wybierz dowolny kształt → czerwony komunikat o kształcie dalej widoczny; wgraj plik PNG → komunikat o zdjęciu dalej widoczny.
- **Testy:** `wysyłka: błędy znikają, gdy użytkownik je naprawi`, `zdjęcie: wgranie pliku spełnia wymóg zdjęcia`.

## B4. Pole wyboru zdjęcia (`#photo`) nie ma etykiety (axe: critical)
- **Co:** `<input type="file" id="photo">` nie ma `<label>`, `aria-label` ani `aria-labelledby`. `<legend>` fieldsetu nazywa grupę, a nie samo pole; axe zgłasza `label` (critical) i `label-title-only` (serious). Czytnik ekranu odczyta „Wybierz plik, nie wybrano pliku” bez kontekstu.
- **Gdzie:** `prototype/produkt.html`, blok `#f-photo`.
- **Jak odtworzyć:** `produkt.html` (ski lub `?typ=snowboard`) → uruchom axe/Lighthouse albo sprawdź `document.getElementById('photo').labels.length` (0).
- **Testy:** `produkt ski/snowboard: każde pole formularza ma nazwę dostępną`, `produkt …: axe`.

## B5. Niski kontrast tekstu pomocniczego (axe: serious, `color-contrast`)
- **Co:** kolor `--muted: #999999` na białym (2,84:1) i na `#f6f5f5` (2,61:1) — wymagane 4,5:1. Dotyczy: okruszków (`.crumbs`, `#crumb-cat`), `#preview-note`, `.hint` (w tym `#dims-hint`, podpowiedź pod zdjęciem, link „Jak rozpoznać?”), `<small>` „(opcj.)”. Na stronie `strona.html` — okruszki.
- **Gdzie:** `prototype/style.css` (`--muted`, `.crumbs`, `.hint`, `.preview__note`, `.input small`).
- **Jak odtworzyć:** axe na `produkt.html`, `produkt.html?typ=snowboard`, `strona.html?p=faq`. Strona główna przechodzi (zostaje tylko `region` — moderate).
- **Testy:** `produkt ski/snowboard: axe`, `strona (FAQ): axe`, `produkt: axe po otwarciu własnych kolorów i błędów walidacji`.

## B6. `<html lang>` nie zmienia się wraz z językiem treści
- **Co:** po wyborze EN/DE strona nadal ma `<html lang="pl">`, a treść jest po angielsku/niemiecku. Czytnik ekranu czyta ją polską wymową; przeglądarka może proponować tłumaczenie.
- **Gdzie:** `prototype/layout.js` (stała `LANG` nie jest zapisywana do `document.documentElement.lang`); wszystkie `*.html` mają na sztywno `lang="pl"`.
- **Jak odtworzyć:** `strona.html?p=faq&lang=de` → `document.documentElement.lang` zwraca `pl`.
- **Test:** `html[lang] odpowiada wybranemu językowi`.

## B7. Wybrany język nie jest pamiętany po kliknięciu w menu/stopkę
- **Co:** linki w nagłówku, stopce, na stronie głównej itd. są statyczne (`strona.html?p=faq`), więc po wybraniu DE i kliknięciu „FAQ” użytkownik wraca do polskiej wersji. Parametr `lang` przetrwa tylko samą zmianę selecta.
- **Gdzie:** `prototype/layout.js` — `NAV`, stopka; `index.html` (linki wewnętrzne).
- **Jak odtworzyć:** `index.html?lang=de` → menu „FAQ” → adres `strona.html?p=faq` bez `lang=de`, treść po polsku.
- **Test:** `język zostaje po przejściu przez menu`.

## B8. Tytuł (h1/okruszek) strony z treścią zawsze po polsku
- **Co:** `?p=o-nas&lang=en` pokazuje nagłówek „O nas” (i okruszek, i `<title>`) nad angielskim tekstem; analogicznie dla DE. Mapa `PAGES` zawiera tylko polskie nazwy.
- **Gdzie:** `prototype/layout.js` (`PAGES`), `prototype/strona.html` (ustawia h1/crumb/title z `PAGES`).
- **Test:** `tytuł strony (h1) jest w wybranym języku`.
- Powiązane: menu, stopka i cała reszta interfejsu nie są tłumaczone (zamierzone w prototypie — komentarz w `layout.js`), więc to głównie kwestia produktowa.

## B9. Nazwy odziedziczone z `Object.prototype` omijają „białą listę” slugów
- **Co:** w `loadPage` warunek `slug in PAGES` jest prawdziwy dla `constructor`, `toString`, `__proto__`, `hasOwnProperty` itp. `strona.html?p=constructor` próbuje pobrać `../content/pages-html/constructor.pl.html` → **HTTP 404**, użytkownik widzi „Nie udało się wczytać treści.” zamiast „Nie ma takiej strony.”, a nagłówek h1 zawiera tekst funkcji (`function Object() { [native code] }`).
- **Gdzie:** `prototype/layout.js:60` (`slug in PAGES`), `prototype/strona.html` (`PAGES[slug] || 'Strona'`).
- **Jak odtworzyć:** `strona.html?p=constructor`, `?p=toString`, `?p=__proto__`.
- **Sugestia:** `Object.hasOwn(PAGES, slug)` (lub `Map`).
- **Test:** `nieznany slug pokazuje komunikat o braku strony`.

## B10. Treść stron zawiera placeholdery „[DO UZUPEŁNIENIA …]” oraz goły adres „/pages/jak-nakleic”
- **Co:** w pobieranych fragmentach HTML widać roboczy tekst `[DO UZUPEŁNIENIA: …]` (FAQ, O nas, Jak nakleić, Przewodnik, Wysyłka i płatności, Co w paczce — we wszystkich językach). `co-w-paczce.*.html` kończy się „(pełna instrukcja: /pages/jak-nakleic)” — to niekliknalny tekst, a ścieżka nie istnieje w prototypie (docelowo adres Shopify). Na stronie produktu „Realizacja: [do uzupełnienia]”.
- **Gdzie:** `content/pages-html/*.html`, `prototype/produkt.html` (`.trust`). Tylko do odnotowania — pliki w `content/` są poza zakresem moich zmian.
- **Testy:** `<slug>: placeholdery „[DO UZUPEŁNIENIA]” nie występują` (5 slugów), `co-w-paczce: surowe ścieżki „/pages/…”`. Te testy będą „czerwone” aż do uzupełnienia treści — to zamierzony bramkarz przed publikacją.

---

## Uwagi (nie są testowane jako błędy)
- Link „Koszyk (0)” ma `href="#"` — klik nic nie robi (prototyp).
- Axe na stronie głównej: tylko `region` (moderate: `.announce` poza landmarkiem) i na produkcie `heading-order` (moderate; stopka `h3` bez `h2`) — poniżej progu serious/critical.
- Błąd roku i wymiarów pojawia się już po wpisaniu pierwszego znaku (np. „2” przy wpisywaniu „2024”) — walidacja „na żywo” bez czekania na blur; UX do rozważenia.
- Nie sprawdzano podglądu pikselowego (wygląd SVG), tylko ścieżki `d`/atrybuty.
