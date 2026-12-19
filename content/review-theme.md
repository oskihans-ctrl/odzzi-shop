# Przegląd kodu: konfigurator nart / snowboardu w motywie (Dawn)

Zakres: `theme/assets/odzzi-ski-config.js`, `theme/snippets/odzzi-ski-config.liquid`, `theme/assets/odzzi.css`, blok `odzzi_ski_config` w `theme/sections/main-product.liquid`, `theme/templates/product.ski.json`, `theme/templates/product.snowboard.json`. Kontekst zamiaru: `theme/ODZZI-NOTES.md`.
Legenda: **KRYTYCZNE** (błędne dane / utrata zamówienia / dziura bezpieczeństwa), **WAŻNE** (realnie psuje zakup lub podgląd w typowej konfiguracji), **DROBNE** (brzegowy przypadek, dostępność, higiena).

Podsumowanie: **KRYTYCZNE: 0, WAŻNE: 3, DROBNE: 8.**

Ścieżki w nagłówkach są względem katalogu `theme/`.

---

## WAŻNE

### 1. `variantChange` bez filtra sekcji/produktu podmienia podgląd innym produktem
**Plik:** `assets/odzzi-ski-config.js:172-177`

**Scenariusz → zły wynik:** Na stronie produktu z konfiguratorem jest drugi `<product-info>` z konfiguratorem — np. klient otwiera quick-add innego produktu narciarskiego z karty (blok `complementary-products` z włączonym quick-add albo sekcja featured-collection z quick add; szablon `product.ski`/`product.snowboard` sam z siebie quick-add nie włącza). Dawn publikuje `PUB_SUB_EVENTS.variantChange` **globalnie**, z `data = { sectionId, html, variant }` (`assets/product-info.js:220-226`). Subskrypcja w konfiguratorze nie sprawdza niczego, więc zmiana wariantu w jednym miejscu robi `this.options = data.variant.options` w **obu** konfiguratorach. Klient w modalu wybiera „Holo / Glitter” dla snowboardu, a podgląd na stronie głównej (narty) zaczyna rysować złoty połysk z kolorami wziętymi z opcji obcego produktu — formularz wyśle poprawny wariant strony głównej, więc klient widzi i zatwierdza podgląd innej okleiny niż dostanie.

**Minimalna poprawka:** filtrować po sekcji, tak jak Dawn (`assets/recipient-form.js:39-43`):
```js
const info = this.closest('product-info');
...
this.unsubscribe = subscribe(PUB_SUB_EVENTS.variantChange, ({ data }) => {
  if (!data?.variant?.options) return;
  if (data.sectionId && info && data.sectionId !== info.sectionId) return; // getter: dataset.originalSection || dataset.section (product-info.js:440-442)
  this.options = data.variant.options;
  this.render();
});
```
Nie porównywać z `this.dataset.section` wstawionym w Liquid: quick-add (`assets/quick-add.js:80-93`) nadpisuje descendantom atrybuty `data-section` na `quickadd-<sectionId>`, a event niesie oryginalny `sectionId` z `product-info.originalSection`.

### 2. `stopPropagation()` przy każdym poprawnym submicie — zawsze natywny POST i przejście na /cart, nawet bez pliku
**Plik:** `assets/odzzi-ski-config.js:272-286`

**Scenariusz → zły wynik:** `e.stopPropagation()` jest wywoływane bezwarunkowo, przed sprawdzeniem, czy w ogóle leci plik. Przez to handler Dawna (`assets/product-form.js:20-49`) nigdy się nie wykonuje — także wtedy, gdy zdjęcie nie jest wysyłane (zaznaczony checkbox „Wyślę zdjęcie mailem po zamówieniu” albo klient w ogóle nie dołącza pliku, bo… walidacja wymaga pliku albo checkboxa, więc przypadek „bez pliku” to właśnie checkbox). Skutki: każde dodanie do koszyka to pełne przeładowanie na `/cart` zamiast AJAX-owego dodania z powiadomieniem/szufladą koszyka; w modalu quick-add dialog zostaje porzucony („Dodano” / zamknięcie modala z `product-form.js:88-101` nigdy nie działa), sekcja `cart-notification`/`cart-drawer` nie dostaje zdarzenia. `ODZZI-NOTES.md` (sekcja „Photo upload”) opisuje to jako cenę uploadu pliku, ale dotyczy to **wszystkich** zamówień, nie tylko tych ze zdjęciem.

**Minimalna poprawka:** blokować Dawna tylko wtedy, gdy faktycznie jedzie plik (i przy niepoprawnym formularzu):
```js
onSubmit(e) {
  if (e.target.id !== this.formId) return;
  const errs = this.errors();
  const first = FIELDS.find((f) => errs[f]);
  if (first) {
    e.preventDefault();
    e.stopPropagation();
    // ... reszta bez zmian
    return;
  }
  const file = this.$('#odzzi-photo');
  if (!file.disabled && file.files.length) {
    e.stopPropagation();                              // tylko z plikiem: natywny multipart POST
    e.target.enctype = 'multipart/form-data';
  }
  // bez pliku: niech event dojdzie do product-form.js (AJAX + koszyk/powiadomienie/modal)
}
```
Pola z `form="…"` wchodzą do `new FormData(this.form)` (`product-form.js:34`), więc AJAX wyśle wszystkie właściwości tak samo jak POST natywny.

### 3. Duplikaty globalnych `id` przy dwóch konfiguratorach (modal quick-add na stronie produktu z konfiguratorem)
**Pliki:** `snippets/odzzi-ski-config.liquid:93, 98-99, 107, 115, 119, 124, 131, 133, 148, 156, 158, 165, 178, 180, 186, 189-190, 194, 208-211, 215-224`; `assets/odzzi-ski-config.js:117, 130, 133, 137, 200-202, 259` (+ `url(#…)` w `:118-119, 259-260`)

**Scenariusz → zły wynik:** Modal quick-add (`quick-add.js:80-93`) podmienia w swoim HTML tylko napis section id, więc `odzzi-year`, `odzzi-photo`, `odzzi-shape-round`, `odzzi-colours-custom`, `odzzi-z1…z3`, `odzzi-err-*`, `odzzi-photo-hint`, a także id w SVG (`odzzi-ski0`, `finish`, `design`, `glitter`) są **identyczne** w modalu i na stronie głównej. Elementy strony głównej są pierwsze w drzewie, więc:
- `<label for="odzzi-shape-round">` w modalu przełącza ukryte radio **strony głównej** → w modalu `input[data-shape]:checked` pozostaje puste → „Wybierz kształt…” blokuje dodanie do koszyka;
- to samo dotyczy etykiet kolorów (`odzzi-colours-original/custom`), pól tekstowych (kliknięcie etykiety w modalu fokusuje pole pod spodem, za dialogiem) i `aria-labelledby`/`aria-describedby`;
- nawet gdyby kształt dało się wybrać, `fill="url(#design)"`, `fill="url(#finish)"`, `url(#glitter)` i `clip-path="url(#odzzi-ski0)"` rozwiązują się do **pierwszego** SVG w dokumencie, czyli podglądu strony głównej → modal rysuje kolory i przycięcie obcego produktu.
`ODZZI-NOTES.md` („Skipped … already solved … SVG ids”) uznaje ten punkt za rozwiązany — nie jest.

**Minimalna poprawka:** prefiks per instancja. W Liquid: `{%- assign uid = block.id | default: section.id -%}` i `id="odzzi-{{ uid }}-…"`, `for=`, `aria-labelledby`, `aria-describedby`; w JS: na początku `connectedCallback` wygenerować `this.uid` i przepisać wszystkie `id`/`for`/`aria-*` oraz id w SVG (`odzzi-ski${i}`, `finish`, `glitter`, `design` → `…-${this.uid}`), a wyszukiwania `#odzzi-x` zastąpić atrybutami `[data-f="x"]` (czytelniej niż sklejanie prefiksu w selektorach). Alternatywa dla samych radio: opakować input w `<label>` zamiast `for=`. Prefiks z Liquid jest bezpieczny w quick-add, bo `preventDuplicatedIDs` podmienia section id także w środku `id`/`for`.

---

## DROBNE

### 4. Ponowne podłączenie elementu dubluje listenery i resetuje wybrany kształt
**Plik:** `assets/odzzi-ski-config.js:155, 162-166, 182-185`

**Scenariusz → zły wynik:** `disconnectedCallback` nie zdejmuje listenerów `input`/`change` założonych na `this`, a `connectedCallback` przy każdym podłączeniu woła `buildShapes()` (nadpisuje `[data-shapes].innerHTML`) i ponownie dodaje listenery. Jeśli inny skrypt/edycja motywu przeniesie ten sam węzeł (odłączy i wstawi ponownie), wybór kształtu znika, a każde zdarzenie pola renderuje podwójnie.
**Minimalna poprawka:** trzymać referencje do handlerów i usuwać je w `disconnectedCallback`, a `buildShapes()` wołać tylko gdy kontener jest pusty (`if (!this.$('[data-shapes]').children.length)`).

### 5. Kontrast `--odzzi-muted: #999`
**Pliki:** `assets/odzzi.css:7, 55, 74`

**Scenariusz → zły wynik:** `.odzzi-config__note` („Przykład…”, „Wpisz wymiary…”) i `.odzzi-hint` (gdzie znaleźć wymiary, wymagania zdjęcia) to 12 px w `#999` na `#fff`/`#f6f5f5` → kontrast ~2,85:1 / ~2,64:1, poniżej WCAG AA 4,5:1. To nie jest tylko estetyka — to instrukcje potrzebne do wypełnienia formularza.
**Minimalna poprawka:** `--odzzi-muted: #6b6b6b` (5,3:1 na białym, 4,9:1 na `#f6f5f5`).

### 6. `paint()` przepisuje wszystkie `role="alert"` przy każdym `render()`
**Plik:** `assets/odzzi-ski-config.js:222-229`

**Scenariusz → zły wynik:** Po nieudanym submicie wszystkie 7 `<p role="alert">` ma treść. Każde naciśnięcie klawisza w **dowolnym** polu (także „Marka”/„Model”, które nie mają walidacji) wywołuje `render()` → `paint()` i ponownie ustawia `textContent` na tych samych siedmiu alertach, choć nic się nie zmieniło; czytnik ekranu może powtarzać komunikaty.
**Minimalna poprawka:** zapisywać tylko przy zmianie: `const el = this.$('#odzzi-err-' + f); if (el.textContent !== msg) el.textContent = msg;` (i tak samo dla `aria-invalid`).

### 7. Walidacja wymiarów: ułamki, notacja wykładnicza, zależność od locale przecinka
**Pliki:** `assets/odzzi-ski-config.js:8-11, 20-29, 49, 188-189`; `snippets/odzzi-ski-config.liquid:151-153`

**Scenariusz → zły wynik:** `parseFloat` + porównanie zakresu przyjmuje `170.5`, `88.5`, a nawet `1e2`; `step="1"` nic nie wymusza, bo formularz ma `novalidate`, a JS nie sprawdza całkowitości. Właściwością zamówienia zostaje `"170.5"`/`"1e2"`. Do tego `type="number"`: w przeglądarce z polskim locale `170,5` jest normalizowane do `170.5` (przechodzi), a w UI `en-US` przecinek jest odrzucany/ignorowany (`170,5` → `1705` albo puste pole → mylący błąd „Wpisz wymiar…”). Wymiary w mm mają być całkowite.
**Minimalna poprawka:** w `validateDims` po `Number.isNaN` odrzucać `!Number.isInteger(d[f])` (klucz `required` albo nowy `integer`), zaktualizować asercję z `tip: 180.5` w bloku `<pure>` (`:49`) na wartość całkowitą i dodać asercję na odrzucenie `180.5`. Ewentualnie `type="text" inputmode="decimal"` + normalizacja `value.replace(',', '.')` + `Number.isInteger`. (Uwaga: przy `1e2` i ułamkach `paint`/`render` traktują pole jako poprawne — po zmianie walidacji błąd pokaże się też w podglądzie jako plansza przykładowa.) Wartości ujemne i białe znaki w roku są już obsłużone poprawnie; „Marka”/„Model” nie są trymowane (spacje trafiają do właściwości) — można dodać `.trim()`.

### 8. Brak walidacji typu i rozmiaru pliku zdjęcia
**Pliki:** `assets/odzzi-ski-config.js:213`; `snippets/odzzi-ski-config.liquid:184`

**Scenariusz → zły wynik:** JS sprawdza tylko `files.length`, a `accept="image/*"` jest wyłącznie podpowiedzią przeglądarki („Wszystkie pliki” albo przeciągnięcie). Klient może wysłać natywnym POST-em 300 MB PDF-a — długie oczekiwanie, żądanie odrzucone przez serwer, klient nie wie dlaczego.
**Minimalna poprawka:** w `errors()` dla pliku sprawdzać `file.type.startsWith('image/')` i `file.size <= 10 * 1024 * 1024` i zwracać nowy klucz błędu (np. `photoType`/`photoSize`, dopisany do `errors` w `data-i18n` i do obu plików locale).

### 9. Nieescapowane dane wstawiane do HTML
**Pliki:** `snippets/odzzi-ski-config.liquid:103, 250, 255`; `assets/odzzi-ski-config.js:197-203`

**Scenariusz → zły wynik:** `href="{{ block.settings.shape_guide_link }}"` i `href="{{ block.settings.how_to_link }}"` bez `escape`; `block.settings.production_time` (tekst z ustawień bloku) wchodzi do `t: time: …` bez `escape`; w `buildShapes()` tłumaczona nazwa kształtu (`this.i18n.shapes[s.id]`, edytowalna w Translate & Adapt) jest wstawiana do `innerHTML` w `value="${label}"` i w treść etykiety bez escapowania — cudzysłów w tłumaczeniu rozjeżdża atrybut i wstrzykuje znaczniki. Ryzyko głównie przy edycji treści przez tłumacza/appkę, ale to niepotrzebna furtka.
**Minimalna poprawka:** `| escape` na obu URL-ach i `production_time`; w `buildShapes()` składać elementy przez `document.createElement` + `textContent`/`.value = label`, albo escapować `label` funkcją `esc()`.

### 10. Statyczny `aria-label` podglądu i niepowiązana notatka
**Pliki:** `snippets/odzzi-ski-config.liquid:87-89`; `assets/odzzi-ski-config.js:261-264`

**Scenariusz → zły wynik:** `<svg data-preview role="img" aria-label="Podgląd okleiny na Twoich nartach">` nigdy nie jest aktualizowane; gdy wyświetlana jest plansza przykładowa (brak wymiarów albo „wyślę później”), użytkownik czytnika słyszy „na Twoich nartach” mimo że to przykład; nie słyszy też wymiarów ani kształtu z `[data-note]`, bo `<p>` nie jest powiązany z SVG (`aria-describedby` brak).
**Minimalna poprawka:** w `render()` ustawiać `preview.setAttribute('aria-label', …)` zależnie od `sample` (np. etykieta „Przykład” + tekst notatki) i dodać `aria-describedby` wskazujący na `data-note` (z prefiksem z pkt 3).

### 11. Szablony bez bloku `quantity_selector` — zawsze 1 sztuka
**Pliki:** `templates/product.ski.json`, `templates/product.snowboard.json` (sekwencja bloków, brak `quantity_selector`)

**Scenariusz → zły wynik:** Formularz nie ma pola `quantity`, więc natywny POST i AJAX wysyłają ilość domyślną 1; klient nie może zamówić dwóch kompletów jednym zamówieniem (a właściwości `properties[...]` i tak są per pozycja).
**Minimalna poprawka:** jeśli to nie jest celowe, dodać blok `{"type": "quantity_selector", "settings": {}}` do `blocks` i `block_order` przed `buy_buttons` w obu szablonach.

---

## Sprawdzone i uznane za poprawne

- **Klucze tłumaczeń:** wszystkie `odzzi.*` użyte w snippecie i w `data-i18n` (w tym `shape.*`, `sb.*`, `errors.*`, `preview_*`, `props.*`, `trust.time`, `guide_html`) istnieją w `locales/pl.json` i `locales/en.default.json`.
- **Schemat bloku `odzzi_ski_config`** (`sections/main-product.liquid`): id/typy ustawień (`equipment`, `material_option`, `finish_option`, `shape_guide_link`, `how_to_link`, `production_time`) zgadzają się z użyciem w snippecie; `limit: 1`; JSON schematu się parsuje; oba szablony (`product.ski.json`, `product.snowboard.json`) są poprawnymi JSON-ami, a typy bloków i wartości ustawień istnieją w schematach sekcji.
- **Blok `<pure>` w JS:** składnia OK (`node --check`), 34 asercje przechodzą w node (0 błędów). Logika `halfOutline`/`skiSvg`/`finishOverlay`/`designPattern` generuje poprawny SVG; `clipPath` w `defs` z `url(#odzzi-skiN)` istnieje.
- **Ścieżka „wszystko poprawne”:** capture-owy listener `submit` na `document` wykonuje się przed listenerem Dawna na formularzu; `preventDefault` + `stopPropagation` faktycznie blokuje dodanie; `enctype` ustawiane przed wysłaniem jest respektowane; brak `quantity` → 1; `id` wariantu w formularzu jest aktualizowane przez `product-form`/`product-info.updateVariantInputs`; `stopPropagation` w capture nie blokuje domyślnej akcji przeglądarki, więc natywny POST faktycznie się wykonuje.
- **Powiązanie pól z formularzem:** wszystkie pola (także generowane w JS radios kształtu) mają `form="{{ product_form_id }}"`; strefy kolorów i wymiary są `disabled`, gdy nieaktywne (nie trafiają do submitu); przy „wyślij później” wymiary nie są walidowane i nie są wysyłane; radio „oryginalne/custom” i checkboxy „później” mają unikalne nazwy właściwości; nazwa właściwości zdjęcia jest wspólna dla pliku i checkboxa, a jedno z pól jest zawsze wyłączone.
- **Pubsub:** `subscribe`, `PUB_SUB_EVENTS`, `variantChange` są globalne (`theme.liquid:52-54`), payload `{ data: { sectionId, html, variant } }` i `variant.options` zgodne z `product-info.js:220-226`; zdarzenie `optionValueSelectionChange` z `global.js:1086` nie jest wymagane.
- **Quick-add:** `preventDuplicatedIDs` przepisuje `form="product-form-…"`, `id` formularza i `data-form-id`, więc `formId` i `document.getElementById(formId)` w modalu trafiają we właściwy formularz; `HTMLUpdateUtility.setInnerHTML` reinjektuje skrypty, a strażnik `customElements.get('odzzi-ski-config')` pozwala na ponowne wykonanie; `product.ski.json`/`product.snowboard.json` nie mają quick-add na stronie produktu (dotyczy tylko kart w innych sekcjach).
- **CSS:** reguły `.odzzi-after-buy`/`.odzzi-trust*` nie są zawężone do `.odzzi-config`, więc przeniesienie bloku pod przyciski nie psuje stylów; jawne `[hidden]` dla badge i stref kolorów; brak selektorów globalnych w `odzzi.css` (poza zmiennymi w `:root`, zgodnie z konwencją pliku).
- **Cykl życia (normalny przepływ):** `disconnectedCallback` usuwa listener `submit` i subskrypcję pubsub; `this.after ||= …` nie duplikuje bloku zaufania w zwykłym montażu.
