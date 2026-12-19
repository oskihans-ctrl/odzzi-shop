# Przegląd kodu — konfigurator oklein Ödzzi

Zakres: `prototype/ski-config.js`, `prototype/produkt.html`, `prototype/style.css`.
Tryb: tylko do odczytu (nic nie zmieniono w istniejących plikach).
Cel: realne błędy funkcjonalne i przypadki brzegowe, w tym gotowość do przeniesienia na motyw Shopify (pole `theme/` używa `product-form.js`, które robi `new FormData(this.form)` i POST do `cart_add_url`).

Legenda wagi: **Krytyczny** = psuje dane zamówienia / nie da się wdrożyć, **Wysoki** = błędne zachowanie lub dostępność, **Średni** = mylące / kruche, **Niski** = drobne.

---

## 1. [Krytyczny] `material`, `finish`, `colours` nie trafiają do koszyka (brak `properties[...]`)

**Plik:** `prototype/ski-config.js:91` (generator), `:93-95` (wywołania), `:103` (`value()`)

`pills()` ustawia `name="${name}"`, więc powstają pola `name="material"`, `name="finish"`, `name="colours"`. Tylko kształt i wymiary używają `properties[...]`. Motyw (`theme/assets/product-form.js:34`) wysyła `new FormData(this.form)`, a Shopify przetwarza wyłącznie `id`, `quantity`, `properties[...]`, `selling_plan`. Efekt: klient wybiera np. „Chrome" + „Gold Glitter" + „Własne kolory", a w zamówieniu **nie ma żadnej z tych trzech informacji** — zostaje sam kształt i wymiary. Sprzeczne z komentarzem w nagłówku pliku („ports to the theme as-is").

**Poprawka:** rozdzielić klucz logiki od nazwy właściwości i oprzeć `value()` na `data-pill`:

```js
function pills(key, prop, values) {
  const box = form.querySelector(`.pills[data-name="${key}"]`);
  box.innerHTML = values.map((v, i) =>
    `<input type="radio" id="${key}-${i}" name="properties[${prop}]" value="${v}" data-pill="${key}"${i ? '' : ' checked'}>` +
    `<label for="${key}-${i}">${v}</label>`).join('');
}
pills('material', 'Materiał', MATERIALS);
pills('finish', 'Wykończenie', FINISHES);
pills('colours', 'Kolory', COLOURS);

const value = (key) => form.querySelector(`input[data-pill="${key}"]:checked`)?.value;
```

---

## 2. [Krytyczny] Ukryte strefy kolorów nadal się wysyłają przy „Oryginalne kolory"

**Plik:** `prototype/ski-config.js:114`, `prototype/produkt.html:93-96`

`$('#zones').hidden = value('colours') === COLOURS[0];` tylko chowa `<div>`. Pola `properties[Strefa 1..3]` pozostają w formularzu i są submitowane z domyślnymi wartościami `#f6f5f5 / #be0405 / #252525`. Efekt: przy „Oryginalne kolory" zamówienie i tak dostaje trzy właściwości stref, które sugerują własną paletę — produkcja może wyciąć zły nadruk. To samo dotyczy sytuacji, gdy klient ustawił własne kolory, a potem wrócił na „Oryginalne".

**Poprawka:** wyłączać pola, gdy strefy są ukryte (disabled = nie są wysyłane):

```js
const custom = value('colours') !== COLOURS[0];
$('#zones').hidden = !custom;
for (const id of ['z1', 'z2', 'z3']) $('#' + id).disabled = !custom;
```

---

## 3. [Krytyczny] Upload zdjęcia nie zadziała na Shopify (file + normalny formularz)

**Plik:** `prototype/produkt.html:85`, `:40`; `prototype/ski-config.js:138`

`<input id="photo" type="file" name="properties[Zdjęcie]">` w zwykłym formularzu: przeglądarka wyśle część `multipart` z plikiem, ale Shopify `cart/add` **nie przyjmuje plików** — właściwość zostanie pominięta (albo zapisze się sama nazwa). Dodatkowo formularz nie ma `enctype="multipart/form-data"`, a motyw nie ma ukrytego `id` wariantu ani `quantity`. Efekt: „wymagane zdjęcie" nigdy nie dociera do sklepu, a `properties[Zdjęcie]` jest puste.

**Poprawka:** plik wgrywać osobno przez `fetch`, a do koszyka przekazywać URL; pole pliku nie może mieć `name` wewnątrz formularza koszyka.

```html
<form ... enctype="multipart/form-data">
  <input type="hidden" name="id" value="{{ product.selected_or_first_available_variant.id }}">
  <input type="hidden" name="quantity" value="1">
  <input id="photo" type="file" accept="image/*"> <!-- bez name -->
```

```js
async function uploadPhoto(file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/apps/photo-upload', { method: 'POST', body: fd });
  if (!res.ok) throw new Error('upload');
  return (await res.json()).url; // własny endpoint / Files API / Cloudinary
}
// w submit:
const url = await uploadPhoto($('#photo').files[0]);
formData.append('properties[Zdjęcie]', url);
```

Uwaga: jeśli pola mają być poza `<form>` (np. osobny przycisk koszyka), trzeba dodać `form="cart-form"` do każdego `properties[...]`, inaczej nie wejdą do `FormData`.

---

## 4. [Wysoki] Pole „Rok" przyjmuje śmieci

**Plik:** `prototype/produkt.html:66`

`<input id="year" ... inputmode="numeric" maxlength="4">` to `type="text"` bez walidacji, a formularz ma `novalidate`. Wpisanie `abcd`, `20a6`, `-999` przechodzi i ląduje jako `properties[Rok]`. `maxlength` ogranicza tylko długość, nie treść.

**Poprawka:**

```html
<input id="year" name="properties[Rok]" type="number" min="1950" max="2100" step="1" inputmode="numeric">
```

```js
const y = Number($('#year').value);
const yearOk = Number.isInteger(y) && y >= 1950 && y <= 2100;
```

---

## 5. [Wysoki] Dostępność: `aria-invalid` na wszystkich polach naraz, błędy niepowiązane z polami

**Plik:** `prototype/ski-config.js:110-113`; `prototype/produkt.html:79`, `:58`, `:87`; `prototype/style.css:107`

Pętla ustawia `aria-invalid` na `length`, `tip`, `waist`, `tail` na podstawie **jednego** komunikatu. Konkretnie: długość = 90 (błędna), szerokości poprawne → wszystkie cztery pola dostają `aria-invalid="true"`, więc czytnik ekranu ogłasza cztery błędne pola. Dodatkowo żadne pole nie ma `aria-describedby` do `#err-dims`, a `#err-shape` i `#err-photo` nie mają `role="alert"` ani powiązania — użytkownik klawiatury/czytnika nie wie, które pole poprawić.

**Poprawka:** walidować per pole, opisać każde pole jego komunikatem i dodać `role="alert"` do błędów kształtu/zdjęcia.

```html
<input id="length" ... aria-describedby="err-length">
<p class="error" id="err-length" role="alert"></p>
<!-- analogicznie err-tip, err-waist, err-tail -->
<p class="error" id="err-shape" role="alert"></p>
<p class="error" id="err-photo" role="alert"></p>
```

```js
const fieldErrs = {
  length: lenOk ? '' : 'Długość musi być między 100 a 200 cm.',
  tip: tipOk ? '' : 'Szerokość 60–160 mm i szersza niż środek.',
  // ...
};
for (const id in fieldErrs) {
  $('#' + id).setAttribute('aria-invalid', String(!!fieldErrs[id]));
  $('#err-' + id).textContent = fieldErrs[id];
}
```

---

## 6. [Średni] Błędy kształtu i zdjęcia nie znikają po poprawieniu (walidacja live vs submit)

**Plik:** `prototype/ski-config.js:134-141`

`render()` (na `input`) czyści tylko `#err-dims`. `#err-shape` i `#err-photo` są ustawiane wyłącznie w `submit`. Efekt: po nieudanym submicie klient wybiera kształt / dodaje zdjęcie — podgląd się aktualizuje, ale czerwony komunikat „Wybierz kształt…" / „Wgraj zdjęcie…" **zostaje** aż do kolejnego kliknięcia „Dodaj do koszyka". Niespójne z wymiarami, które walidują się na żywo.

**Poprawka:** czyścić w `render()` (i ustawiać `aria-invalid` na tych kontrolkach):

```js
if (form.querySelector('input[data-shape]:checked')) $('#err-shape').textContent = '';
if ($('#photo').files.length) $('#err-photo').textContent = '';
```

---

## 7. [Średni] „Podam wymiary później" po cichu wyrzuca już wpisane wymiary

**Plik:** `prototype/ski-config.js:111`, `:139`

Zaznaczenie „later" ustawia `disabled` na czterech polach (`:111`), a `disabled` nie jest submitowane — więc jeśli klient najpierw wpisał 170-128-88-114, a potem zaznaczył „podam mailem", te dane **przepadają** bez ostrzeżenia. Walidacja jest świadomie pomijana (`:139`), co jest OK, ale utrata danych może być niezamierzona. Do potwierdzenia z biznesem.

**Poprawka (jeśli dane mają zostać):** zamiast `disabled` użyć `readOnly` i nadal je wysyłać, albo skopiować wartości do ukrytych pól przed wyłączeniem:

```js
if (later) {
  // zachowaj to, co wpisane, ale oznacz, że dosłane mailem
  for (const id of ['length', 'tip', 'waist', 'tail']) {
    const inp = $('#' + id);
    inp.readOnly = true;      // zamiast disabled — nadal się wyśle
  }
} else {
  for (const id of ['length', 'tip', 'waist', 'tail']) $('#' + id).readOnly = false;
}
```

Jeśli utrata jest zamierzona — zostawić, ale dopisać w `hint`, że wpisane wymiary zostaną zignorowane.

---

## 8. [Średni] Globalne, nienazwane `id` w SVG → kolizje przy dwóch konfiguratorach

**Plik:** `prototype/ski-config.js:63` (`ski0/ski1`), `:74` (`finish`), `:77` (`glitter`), `:81` (`design`)

Identyfikatory `finish`, `design`, `glitter`, `ski0`, `ski1` są wstawiane bez prefiksu. Na stronie produktu jest jeden konfigurator, więc działa, ale na Shopify ten sam snippet bywa renderowany dwa razy (quick-view/modal + strona produktu) albo `#preview` pojawia się w dwóch miejscach. Wtedy `url(#design)` / `url(#ski0)` rozwiązują się do **pierwszego** wystąpienia w dokumencie — drugi podgląd dostaje cudze kolory i przycięcie. (Uwaga: `url(#...)` jest też wrażliwe na `<base href>`.)

**Poprawka:** prefiks unikalny per instancja:

```js
const UID = 'ski' + Math.random().toString(36).slice(2, 8);
// dalej: `${UID}-design`, `${UID}-finish`, `${UID}-glitter`, `${UID}-s0`, `${UID}-s1`
// oraz fill="url(#${UID}-design)" itd.
```

---

## 9. [Średni] Obsługa liczb: ułamki, przecinek dziesiętny, notacja wykładnicza

**Plik:** `prototype/ski-config.js:101`

`parseFloat($('#'+id).value)` przyjmuje ułamki (`170.5`, `88.5`) — dla wymiarów nart to bez sensu, a podgląd wypisze „170.5 cm · 128.5-88.5-114.5 mm". W lokalizacji PL wpisanie `170,5` w `type="number"` bywa odrzucane i `.value` robi się puste → `NaN` → mylący komunikat „Długość musi być między 100 a 200 cm." mimo poprawnych intencji. Dodatkowo `parseFloat` akceptuje notację wykładniczą (`1e2` → 100).

**Poprawka:** normalizacja separatora + wymuszenie liczb całkowitych:

```js
const num = (id) => {
  const raw = $('#' + id).value.trim().replace(',', '.');
  return raw === '' ? NaN : Number(raw);
};

function validateDims({ length, tip, waist, tail }) {
  if (![length, tip, waist, tail].every(Number.isInteger)) return 'Podaj wymiary w liczbach całkowitych.';
  // ... reszta bez zmian
}
```

---

## 10. [Niski] Przy błędnych wymiarach podgląd pokazuje inne liczby niż wpisane

**Plik:** `prototype/ski-config.js:118`, `:129-131`

Gdy wymiary są niepoprawne, `ok` podmienia się na `{170,128,88,114}`, ale `#preview-note` nadal wypisuje `${ok.length} cm · ${ok.tip}-${ok.waist}-${ok.tail} mm`. Klient wpisał np. 90 cm, widzi błąd, ale pod spodem „170 cm · 128-88-114 mm" — wygląda jakby jego dane zostały przyjęte. Rysowanie awaryjne jest dobre, myląca jest etykieta.

**Poprawka:** przy błędzie zmienić notkę:

```js
$('#preview-note').textContent = later
  ? 'Podgląd na przykładowych wymiarach — dokładne wymiary podasz mailem.'
  : err
    ? 'Popraw wymiary, żeby zobaczyć podgląd.'
    : `${ok.length} cm · ${ok.tip}-${ok.waist}-${ok.tail} mm · ${shape.label}`;
```

---

## 11. [Niski] Statyczny `aria-label` podglądu nie nadąża za zmianami

**Plik:** `prototype/produkt.html:35`

`<svg id="preview" role="img" aria-label="Podgląd okleiny na Twoich nartach">` nigdy nie jest aktualizowany. Czytnik ekranu po zmianie kształtu/wymiarów dalej czyta ogólnik. Warto wpisywać bieżący opis.

**Poprawka:**

```js
$('#preview').setAttribute('aria-label',
  `Podgląd okleiny: ${shape.label}, ${ok.length} cm, ${ok.tip}-${ok.waist}-${ok.tail} mm`);
```

---

## 12. [Niski] Pełny re-render podglądu przy każdym znaku w Marka/Model/Rok i przy wyborze pliku

**Plik:** `prototype/ski-config.js:134`

`form.addEventListener('input', render)` łapie też `#brand`, `#model`, `#year` i `#photo`, więc każde naciśnięcie klawisza w polu tekstowym przebudowuje cały `#preview.innerHTML` (SVG z `defs`, clipPath, pattern). Niepotrzebne miganie i koszt; na wolnych telefonach odczuwalne.

**Poprawka:** ograniczyć źródło lub debounce:

```js
form.addEventListener('input', (e) => {
  if (e.target.matches('#brand, #model, #year, #photo')) return;
  render();
});
```

---

## 13. [Niski] `accept="image/*"` nie jest egzekwowane; brak limitu rozmiaru

**Plik:** `prototype/ski-config.js:138`, `prototype/produkt.html:85`

`photoOk = $('#photo').files.length > 0` przepuszcza dowolny plik (np. PDF, 80 MB) — `accept` filtruje tylko okno wyboru, nie blokuje przeciągnięcia ani podmiany. Przy wysyłce na serwer to realne obciążenie.

**Poprawka:**

```js
const f = $('#photo').files[0];
const photoOk = !!f && f.type.startsWith('image/') && f.size <= 15 * 1024 * 1024;
```

---

## Podsumowanie

| # | Waga | Obszar |
|---|------|--------|
| 1 | Krytyczny | material/finish/colours poza `properties[...]` |
| 2 | Krytyczny | ukryte strefy kolorów nadal wysyłane |
| 3 | Krytyczny | upload zdjęcia nie działa na Shopify |
| 4 | Wysoki | „Rok" przyjmuje śmieci |
| 5 | Wysoki | `aria-invalid` na wszystkich polach + brak `aria-describedby` |
| 6 | Średni | błędy kształtu/zdjęcia nie czyszczą się na żywo |
| 7 | Średni | „later" wyrzuca wpisane wymiary |
| 8 | Średni | kolizje globalnych `id` w SVG |
| 9 | Średni | ułamki / przecinek / notacja wykładnicza |
| 10 | Niski | notka podglądu pokazuje inne liczby przy błędzie |
| 11 | Niski | statyczny `aria-label` podglądu |
| 12 | Niski | re-render przy każdym znaku |
| 13 | Niski | brak walidacji typu/rozmiaru pliku |

Rzeczy sprawdzone i **poprawne** (bez zastrzeżeń): walidacja `NaN`/pustych/ujemnych w `validateDims` (kolejność: zakres → tip>waist → tail>waist), `novalidate` + własna walidacja JS, `hidden` na `#zones` z regułą `.zones[hidden]{display:none}` (poprawnie nadpisuje `display:grid`), brak kolizji `id` przy pojedynczym konfiguratorze, spójność `id="ski0"`/`ski1` z `url(#ski0)`, poprawna geometria `halfOutline` (wcięcia `notched` zwierają się na osi — zamierzone), oraz `design`/`finish`/`glitter` obecne dokładnie wtedy, gdy są referencjonowane.
