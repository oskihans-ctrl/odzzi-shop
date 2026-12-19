# Przegląd wizualny (Art Direction) — prototyp Ödzzi

Zakres oceny: [index.html](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/index.html), [produkt.html](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/produkt.html) (`?typ=snowboard` oraz widok narciarski), [strona.html](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/strona.html?p=faq), [style.css](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/style.css), [layout.js](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/layout.js) i [ski-config.js](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/ski-config.js) — sprawdzone w kodzie oraz wizualnie na `1280px` i `390px`.

---

## Werdykt dyrektora artystycznego

**Czy to wygląda jak pewna siebie marka action-sports premium, czy jak szablon?**  
Obecnie prototyp ma **bardzo dobre fundamenty konstrukcyjne** (odważna struktura pasów z GetMTO, czysta paleta ze Squatch `#ffffff` / `#252525` / `#4d4d4d` / `#be0405`, dynamiczny krój Montserrat i zdyscyplinowany copywriting bez lania wody), ale wizualnie wciąż czyta się jak **czysty wireframe deweloperski**, a nie gotowa marka z pazurem.

Główne powody:
1. **Brak głębi i realizmu materiałowego:** CSS-owe paski i kropki zamiast zdjęć produktów oraz brak wizualnego zróżnicowania wykończeń (`Chrome`, `Glitter`, `Rigid`, `Prizm`) w konfiguratorze sprawiają, że produkt wygląda abstrakcyjnie.
2. **Niedopracowana geometria konfiguratora na obu szerokościach:** W podglądzie SVG narty i deska są dosunięte do lewej krawędzi (zostaje 15–19% pustego marginesu po prawej), lewa kolumna na `1280px` ma `275px` wysokości przy `~2210px` wysokości formularza (morze pustej bieli pod podglądem), a na `390px` trzykolumnowe pola `Marka / Model / Rok` ściskają tekst i brak jest lekkiego podglądu podczas przewijania.
3. **Detale zdradzające prototyp:** Czerwony przycisk `Dodaj do koszyka` po najechaniu zamienia się w białe pole, upload zdjęcia używa surowego przycisku systemowego przeglądarki, akordeony mają domyślne trójkąty, a na jasnych wzorach banerów (`Szachownica`, `Twój projekt`) biały tekst traci kontrast przy brzegach.

---

## 22 konkretne zmiany wizualne (wg wpływu na odbiór)

> **Uwaga przy przenoszeniu do motywu Shopify (`theme/assets/odzzi.css`):** w motywie Dawn bazowy rozmiar `html` to `10px` (`1rem = 10px`), a klasy mają prefiks `.odzzi-*`. Podane niżej reguły odnoszą się bezpośrednio do `prototype/style.css` (gdzie `1rem = 16px`), z dopiskiem w nawiasie, gdzie zmiana dotyczy też pliku JS/HTML lub motywu.

### 1. Wycentrowanie narty/deski w podglądzie SVG + siatka warsztatowa i cień
- **Co:** W [ski-config.js](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/ski-config.js#L342-L349) zmienić stałe `x0 = 20` na dynamiczne centrowanie względem `viewBox`, a w `.preview` dodać subtelną siatkę techniczną i cień pod SVG.
- **Dlaczego:** Obecnie narta `170 cm` zajmuje `85%` szerokości `viewBox` od lewej (`x0 = 20`), przez co po prawej stronie boksu `.preview` zieje asymetryczna pustka (szczególnie widoczna przy snowboardzie `156 cm`). Centrowanie + lekki cień nadają podglądowi charakter profesjonalnego studia customowego.
- **Kod:**
```js
// prototype/ski-config.js (w funkcji render, ok. linii 343 i 349)
const len = d.length * 10 * scale, x0 = (1000 - len) / 2, h = (mm) => (mm * scale) / 2, hMax = h(LIM.width[1]);
// ...
centres.map((cy, i) => boardSvg('board' + i, shape, x0, cy, len, h(d.tip), h(d.waist), h(d.tail))).join('');
```
```css
/* prototype/style.css (.preview — zamiana linii 85–86) */
.preview {
  background: radial-gradient(#dcdcdc 1px, transparent 1px) 0 0 / 16px 16px, var(--bg-alt);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 36px 20px 24px;
}
.preview svg {
  width: 100%;
  height: auto;
  display: block;
  filter: drop-shadow(0 8px 14px rgba(0, 0, 0, .12));
}
```
*(W motywie: analogicznie `.odzzi-config__preview` i `odzzi-ski-config.js`.)*

---

### 2. Naprawa kontrastu na jasnych banerach i kafelkach kategorii
- **Co:** Wzmocnić warstwę przyciemniającą `.banner::after` i `.cat::after` w [style.css](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/style.css#L57-L64).
- **Dlaczego:** Na jasnych polach wzorów `.p-check` (`Szachownica`), `.p-stripes` i `.p-custom` owal `ellipse 45% 40%` o kryciu `0.55` blednie przy brzegach szerszych nagłówków (np. `SZACHOWNICA`, `544px` szerokości) do `0.1`, gdzie kontrast białego tekstu spada poniżej `2:1`. Kafelki `.cat` mają z kolei mały tekst `12px` (`Wzory`, `Twoja grafika`), który przy `rgba(0,0,0,.55)` bywa na granicy WCAG AA.
- **Kod:**
```css
/* prototype/style.css (linie 57 i 64) */
.cat::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(transparent 35%, rgba(0, 0, 0, .76));
}
.banner::after {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 70% 65% at center, rgba(0, 0, 0, .72), rgba(0, 0, 0, .28));
  transition: background .25s ease;
}
```
*(W motywie: `.odzzi-tile::after` i `.odzzi-banner::after`.)*

---

### 3. Stan `:hover` i `:active` dla głównego CTA `.btn--accent` (bez znikania w biel)
- **Co:** Nadpisać `.btn--accent:hover` tak, by przycisk pozostawał czerwony (ciemniejszy odcień `#960304`), i przenieść `width: 100%` z inline HTML do klasy `.btn--block`.
- **Dlaczego:** Obecnie `.btn--accent:hover` dziedziczy z `.btn:hover` białe tło (`#fff`), więc szeroki na `527px` przycisk `Dodaj do koszyka` po najechaniu myszą znika optycznie na białym tle strony. Utrzymanie pełnego wypełnienia czerwienią buduje pewność kliknięcia.
- **Kod:**
```html
<!-- prototype/produkt.html (linia 92) -->
<button class="btn btn--accent btn--block" type="submit">Dodaj do koszyka</button>
```
```css
/* prototype/style.css (po linii 26) */
.btn:active { transform: translateY(1px); }
.btn--block { display: block; width: 100%; text-align: center; }
.btn--accent:hover {
  background: #960304;
  border-color: #960304;
  color: #fff;
  box-shadow: 0 6px 18px rgba(190, 4, 5, .24);
}
```

---

### 4. Zbalansowanie proporcji kolumn na `produkt.html` (wypełnienie pustki pod podglądem na `1280px`)
- **Co:** Dodać pod przełącznikiem `.switch` wewnątrz `.product__media` zwięzły pasek specyfikacji / obietnic produktowych (3 krótkie punkty z ikonami lub mini-podgląd wybranych parametrów) oraz dopasować proporcje siatki `.product`.
- **Dlaczego:** Na desktopie `1280px` cała lewa kolumna `.product__media` ma ok. `275px` wysokości, podczas gdy prawa kolumna ma `2212px`. Przez większość przewijania lewa połowa ekranu jest pusta. Krótka karta podsumowania konfiguracji + 3 ikony techniczne pod `.switch` równoważą kompozycję i utrzymują uwagę przy produkcie.
- **Kod:**
```html
<!-- prototype/produkt.html (wewnątrz .product__media, pod .switch, po linii 25) -->
<ul class="media-specs" aria-label="Cechy okleiny">
  <li><strong>Laminat UV</strong><span>Mróz i słońce</span></li>
  <li><strong>Krój na wymiar</strong><span>Pod Twój model</span></li>
  <li><strong>W zestawie</strong><span>Para + rakla</span></li>
</ul>
```
```css
/* prototype/style.css (po linii 87) */
.product { display: grid; grid-template-columns: 1.15fr 1fr; gap: 48px; padding-bottom: 64px; }
.media-specs {
  list-style: none;
  margin: 12px 0 0;
  padding: 14px 16px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  text-align: center;
  font-size: 12px;
}
.media-specs strong { display: block; color: var(--dark); text-transform: uppercase; letter-spacing: .06em; font-size: 11px; }
.media-specs span { color: var(--muted); }
```

---

### 5. Skrócenie i uporządkowanie konfiguratora: 3 kolumny kształtów na desktopie + separatory sekcji
- **Co:** Zmienić siatkę `.shapes` na `3` kolumny na desktopie (`>= 640px`), zmniejszyć wizualną monotonię między kolejnymi `<fieldset>` przez dodanie subtelnego separatora przed blokami wymiarów/zdjęcia i wyróżnienie sekcji numerami kroków w CSS lub nagłówkach.
- **Dlaczego:** Prawa kolumna ciągnie się na `~2200px` głównie dlatego, że 9 kart kształtów w 2 kolumnach zajmuje aż `655px` (5 rzędów). Siatka 3-kolumnowa redukuje je do 3 rzędów (`~260px` oszczędności!), a delikatne linie oddzielające dzielą formularz na 3 logiczne etapy: *Wygląd*, *Sprzęt i wymiary*, *Kolory*.
- **Kod:**
```css
/* prototype/style.css (linie 90 i 97–103) */
.field { border: 0; padding: 0; margin: 0 0 24px; }
#f-shape, #dims, #f-photo { border-top: 1px solid var(--line); padding-top: 20px; }
.shapes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
@media (max-width: 640px) { .shapes { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 339px) { .shapes { grid-template-columns: 1fr; } }
```
*(W motywie: `.odzzi-shapes` w `odzzi.css`.)*

---

### 6. Kompaktowy przyklejony podgląd (sticky preview) na mobile `< 900px`
- **Co:** Zamiast wyłączać `position: sticky` poniżej `900px` (`position: static`), przypiąć sam blok `.preview` pod headerem na czas przewijania opcji i zmniejszyć jego padding na mobile.
- **Dlaczego:** Na telefonie `390px` opcja `Kolory` znajduje się na dole długiego formularza (`~1700px` niżej). Przy `position: static` klient zmienia wykończenie lub kolory zupełnie „na ślepo”, bez widoku narty/deski.
- **Kod:**
```css
/* prototype/style.css (zamiast linii 123) */
@media (max-width: 900px) {
  .product { grid-template-columns: 1fr; gap: 20px; }
  .product__media { display: contents; }
  .preview { position: sticky; top: 72px; z-index: 8; padding: 14px 12px 10px; box-shadow: 0 6px 16px rgba(0, 0, 0, .06); }
  .preview svg { max-height: 92px; }
  .preview__note { margin-top: 6px; font-size: 11px; }
  .switch { order: -1; margin-top: 0; }
  .media-specs { display: none; }
}
```
*(Uwaga: `display: contents` na `.product__media` sprawia, że `.preview` jest bezpośrednim dzieckiem siatki `.product` i może być niezależnie `sticky` nad formularzem, a `.switch` nie zajmuje cennego miejsca w przyklejonym pasku.)*

---

### 7. Wizualne próbki w pigułkach `Materiał` i `Wykończenie`
- **Co:** Dodać do pigułek `.pills label` małe kółko-próbkę (`::before`) stylizowaną na bazie atrybutu `data-val` lub wartości `input[value="..."] + label::before`.
- **Dlaczego:** Wszystkie 4 materiały i 9 wykończeń (`Chrome`, `Gold Chrome`, `Holo Chrome`, `Cosmic Glitter`, `Red Glitter`, `Rigid`, `Prizm`, `Bloom`) wyglądają teraz jak identyczne białe pastylki tekstowe. Nawet mała `12px` kropka z metalicznym/brokatowym gradientem natychmiast tłumaczy różnicę bez dodawania ani jednego słowa tekstu.
- **Kod:**
```css
/* prototype/style.css (rozszerzenie .pills label, linia 94) */
.pills label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--line);
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  background: #fff;
  transition: border-color .15s, background .15s, color .15s;
}
.pills label:hover { border-color: #bbb; }
.pills input[name="properties[Materiał]"] + label::before,
.pills input[name="properties[Wykończenie]"] + label::before {
  content: "";
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid rgba(0, 0, 0, .15);
  flex-shrink: 0;
  background: #f6f5f5;
}
.pills input[value="Chrome"] + label::before { background: linear-gradient(135deg, #fff, #9ea3a8, #eef0f2); }
.pills input[value="Gold Chrome"] + label::before { background: linear-gradient(135deg, #fff3b0, #d49b27, #fce38a); }
.pills input[value="Holo Chrome"] + label::before { background: linear-gradient(135deg, #ff7eb3, #7afcff, #feff9c); }
.pills input[value="Połysk"] + label::before { background: linear-gradient(135deg, #fff 35%, #d9d9d9 100%); }
.pills input[value="Mat"] + label::before { background: #d6d6d6; }
.pills input[value="Cosmic Glitter"] + label::before { background: radial-gradient(circle at 30% 30%, #fff 15%, #3b2d54 70%); }
.pills input[value="Gold Glitter"] + label::before { background: radial-gradient(circle at 35% 35%, #fff 15%, #d8a22a 75%); }
.pills input[value="Silver Glitter"] + label::before { background: radial-gradient(circle at 35% 35%, #fff 15%, #9aa0a6 75%); }
.pills input[value="Red Glitter"] + label::before { background: radial-gradient(circle at 35% 35%, #ff9b9b 15%, #be0405 75%); }
.pills input[value="Rigid"] + label::before { background: repeating-linear-gradient(45deg, #ddd 0 2px, #bbb 2px 4px); }
.pills input[value="Prizm"] + label::before { background: conic-gradient(#ff5e7e, #ffd166, #06d6a0, #4ea8de, #ff5e7e); }
.pills input[value="Bloom"] + label::before { background: radial-gradient(circle, #fff 20%, #b8d8e8 100%); }
```

---

### 8. Dopracowanie pola uploadu zdjęcia (koniec z surowym `Wybierz plik`)
- **Co:** Nadpisanie wyglądu `<input type="file" id="photo">` za pomocą pseudoelementu `::file-selector-button` oraz ramki typu dropzone.
- **Dlaczego:** Systemowy szary przycisk `Wybierz plik` pośród minimalistycznych kart w stylu Squatch natychmiast zdradza prototyp/szablon i źle wygląda zarówno na macOS, jak i Windows.
- **Kod:**
```css
/* prototype/style.css (po linii 110) */
.input input[type="file"] {
  border: 1.5px dashed #cfcfcf;
  background: var(--bg-alt);
  padding: 12px;
  cursor: pointer;
  font-size: 13px;
  color: var(--muted);
  transition: border-color .15s, background .15s;
}
.input input[type="file"]:hover:not(:disabled) { border-color: var(--dark); background: #efefef; }
.input input[type="file"]:disabled { opacity: .55; cursor: not-allowed; }
.input input[type="file"]::file-selector-button {
  margin-right: 12px;
  padding: 8px 14px;
  border: 1px solid var(--dark);
  border-radius: var(--radius);
  background: var(--dark);
  color: #fff;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .08em;
  cursor: pointer;
}
.input input[type="file"]:hover:not(:disabled)::file-selector-button { background: var(--accent); border-color: var(--accent); }
```

---

### 9. Wzmocnienie kontrastu typograficznego w Hero i tytułach sekcji
- **Co:** Zwiększyć wagę `.hero p` z `300` na `400` (lub `500`), obniżyć nieco rozstrzelenie `.14em` -> `.1em`, oraz powiększyć `.section__title` i `.product h1`.
- **Dlaczego:** Montserrat Light (`300`) w wersalikach na ciemnym `#252525` z ukośnymi liniami wygląda delikatnie i mało pewnie jak na markę sprzętu zimowego. Z kolei `.section__title` (`22px`) jest wizualnie przytłoczone przez `140px` Hero i `64px` banery.
- **Kod:**
```css
/* prototype/style.css (linie 48–49, 54, 88) */
.hero p { font-size: clamp(15px, 2vw, 20px); text-transform: uppercase; letter-spacing: .1em; margin: 10px 0; font-weight: 400; color: rgba(255, 255, 255, .86); }
.hero p strong { font-weight: 800; color: #fff; }
.section__title { text-align: center; text-transform: uppercase; letter-spacing: .1em; font-weight: 800; font-size: clamp(22px, 3vw, 30px); margin-bottom: 32px; }
.product h1 { font-size: clamp(28px, 3.2vw, 36px); font-weight: 800; text-transform: uppercase; letter-spacing: .02em; margin-bottom: 8px; }
```

---

### 10. Rytm i proporcje banerów na stronie głównej + interakcja `:hover`
- **Co:** Dodać `8px` białą przerwę między sąsiednimi `.banner`, lekko spłaszczyć proporcje na desktopie (`2.8 / 1`, `max-height: 440px`) i powiązać hover całego banera z przyciskiem `.btn--accent`.
- **Dlaczego:** 6 banerów po `527px` sklejonych bez przerwy daje `~3160px` ciągłej płachty tekstur — bez oddechu wzrok się męczy. Dodatkowo na banerze po najechaniu nie widać żadnej reakcji poza kursorem.
- **Kod:**
```css
/* prototype/style.css (linie 63–66 i 140) */
.banner {
  position: relative;
  width: 100%;
  aspect-ratio: 2.8 / 1;
  min-height: 240px;
  max-height: 440px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  text-align: center;
  color: #fff;
  overflow: hidden;
  text-decoration: none;
}
.banner + .banner { margin-top: 8px; }
.banner:hover::after { background: radial-gradient(ellipse 75% 70% at center, rgba(0, 0, 0, .8), rgba(0, 0, 0, .35)); }
.banner:hover .btn--accent { background: #960304; border-color: #960304; color: #fff; transform: translateY(-1px); }
@media (max-width: 760px) { .banner { aspect-ratio: 16 / 10; min-height: 220px; } }
```

---

### 11. Pasek ogłoszeń w 1 linii na mobile (`390px`) + większy obszar klikalny hamburgera
- **Co:** Zmniejszyć rozmiar i tracking `.announce` na małych ekranach, aby tekst `DARMOWA WYSYŁKA OD 299 ZŁ · DRUK NA WYMIAR` nie spadał w sierotkę `WYMIAR` na 2. wiersz, oraz powiększyć strefę dotykową `.menu summary` do `40×40px`.
- **Dlaczego:** Na zrzucie z `390px` pasek ogłoszeń ma dwa wiersze (`54px` wysokości), co zabiera przestrzeń i wygląda niechlujnie. Hamburger `28×24px` jest zaś poniżej standardu dotykowego (`44px`).
- **Kod:**
```css
/* prototype/style.css (linie 30 i 127) */
@media (max-width: 560px) {
  .announce { font-size: 10.5px; letter-spacing: .05em; padding: 7px 10px; }
  .header .wrap { gap: 12px; height: 64px; }
  .logo { font-size: 26px; }
}
.menu summary {
  list-style: none;
  cursor: pointer;
  width: 40px;
  height: 40px;
  display: grid;
  align-content: center;
  gap: 5px;
  padding: 6px;
  margin-left: -6px;
}
```

---

### 12. Układ pól `Marka / Model / Rok` na telefonie (`<= 560px`)
- **Co:** Zmienić `.grid3` poniżej `560px` z 3 równych kolumn na układ 2-kolumnowy z pełnoszerokościową `Marką` (lub 2:1 dla `Model / Rok`).
- **Dlaczego:** Przy `390px` szerokości każda z trzech kolumn ma zaledwie `~106px` — nazwy w stylu `Atomic Bent 100` są obcinane już w trakcie wpisywania.
- **Kod:**
```css
/* prototype/style.css (po linii 107) */
@media (max-width: 560px) {
  .grid3 { grid-template-columns: 2fr 1fr; }
  .grid3 > :first-child { grid-column: 1 / -1; }
}
```

---

### 13. Prezentacja ceny i dopisek o komplecie (`.price`)
- **Co:** Nadać `.price` mocniejszą wagę (`700`) i mniejszy dopisek jednostkowy, a przed publikacją cen ubrać stan `Cena: wkrótce` w dyskretną etykietę zamiast gołego tekstu podtytułu.
- **Dlaczego:** Obecne `Cena: wkrótce` (`20px`, waga `600`) wygląda jak niedokończony tekst roboczy, a po wpisaniu kwoty nadal brakuje wizualnego rozdzielenia ceny od informacji „komplet na parę (2 narty) / 1 deska”.
- **Kod:**
```html
<!-- prototype/produkt.html (linia 30) -->
<p class="price" id="price"><span>Cena: wkrótce</span> <small>komplet na parę nart</small></p>
```
```css
/* prototype/style.css (linia 89) */
.price {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 12px;
  font-size: 24px;
  color: var(--dark);
  font-weight: 800;
  margin: 0 0 24px;
}
.price small { font-size: 13px; font-weight: 400; color: var(--muted); }
```

---

### 14. Spójne marginesy boczne `.wrap` na desktopie i wyrównanie `.crumbs`
- **Co:** Zwiększyć poziomy padding `.wrap` na szerokich ekranach (`clamp(16px, 4vw, 40px)`) i wyzerować domyślny górny/dolny margines paragrafu `.crumbs`.
- **Dlaczego:** Na `1280px` logo i krawędź podglądu SVG przyklejają się zaledwie `16px` od krawędzi ekranu, co jest za ciasne dla współczesnego e-commerce. Z kolei `<p class="crumbs">` ma teraz niespójny odstęp od góry przez domyślne `margin: 1em 0` przeglądarki.
- **Kod:**
```css
/* prototype/style.css (linie 18 i 81) */
.wrap { max-width: var(--page); margin: 0 auto; padding: 0 clamp(16px, 3.5vw, 40px); }
.crumbs { font-size: 12px; color: var(--muted); margin: 0; padding: 20px 0 16px; }
```

---

### 15. Wyrazistość aktywnej karty kształtu (`.shapes`) i przełącznika `Narty / Snowboard` (`.switch`)
- **Co:** Dodać subtelną zmianę tła i czerwoną kropkę/znacznik w rogu wybranej karty kształtu oraz poprawić hover niewybranego stanu `.switch a`.
- **Dlaczego:** Przy 9 kartach kształtów cienka `1px` ramka `#252525` słabo krzyczy, co jest aktualnie wybrane. Natomiast `.switch` po najechaniu na nieaktywną zakładkę nie daje żadnej informacji zwrotnej.
- **Kod:**
```css
/* prototype/style.css (rozszerzenie linii 99, 104 i 143–145) */
.shapes label { position: relative; transition: border-color .15s, background .15s, transform .12s; }
.shapes label:hover { border-color: #bbb; background: #fafafa; }
.shapes input:checked + label {
  border-color: var(--dark);
  background: var(--bg-alt);
  box-shadow: inset 0 0 0 1px var(--dark);
}
.shapes input:checked + label::after {
  content: "";
  position: absolute;
  top: 8px;
  right: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
}
.switch a { color: var(--dark); background: #fff; transition: background .15s; }
.switch a:not([aria-current]):hover { background: var(--bg-alt); }
```

---

### 16. Nowoczesne akordeony `.acc` (ikona `+` / `–` zamiast domyślnego trójkąta)
- **Co:** Ukryć domyślny znacznik `<summary>` i zastąpić go wyrównanym do prawej znakami `+` / `–`.
- **Dlaczego:** Domyślny czarny trójkąt przeglądarki przy `ZESTAW / NAKLEJANIE / DOSTAWA / ZWROTY` jest mały, archaiczny i wizualnie odkleja się od geometrycznej estetyki Montserrat.
- **Kod:**
```css
/* prototype/style.css (linie 153–154) */
.acc summary {
  list-style: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  padding: 15px 0;
  font-weight: 700;
  color: var(--dark);
  text-transform: uppercase;
  font-size: 12px;
  letter-spacing: .1em;
}
.acc summary::-webkit-details-marker { display: none; }
.acc summary::after { content: "+"; font-size: 18px; font-weight: 400; line-height: 1; color: var(--muted); }
.acc details[open] summary::after { content: "–"; color: var(--accent); }
```

---

### 17. Uporządkowanie bloku zaufania (`.trust`) i usunięcie krzykliwego `<mark>`
- **Co:** Zastąpić płaskie tło `.trust` czystą ramką z górnym akcentem lub listą z przerwami i przytłumić styl roboczego `<mark>` (albo zamienić go przed startem na realną wartość, np. `3–5 dni roboczych`).
- **Dlaczego:** Żółte zakreślenie `<mark>[do uzupełnienia]</mark>` bezpośrednio pod `Dodaj do koszyka` niszczy wiarygodność sklepu, nawet w testach z użytkownikami.
- **Kod:**
```css
/* prototype/style.css (linie 150–151) */
.trust {
  list-style: none;
  padding: 14px 16px;
  margin: 16px 0 0;
  background: var(--bg-alt);
  border-left: 3px solid var(--dark);
  border-radius: var(--radius);
  font-size: 13px;
  display: grid;
  gap: 6px;
}
.trust mark, .rte mark { background: #efefef; color: var(--dark); padding: 1px 6px; border-radius: 2px; font-style: italic; }
```

---

### 18. Header: aktywna pozycja nawigacji, podkreślenie `:hover` i czytelniejszy koszyk
- **Co:** W [layout.js](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/layout.js#L14) oznaczyć bieżący link atrybutem `aria-current="page"`, a w CSS dodać dolną kreskę w kolorze `--accent` oraz obrysować przycisk `.cart` jako lekki element narzędziowy.
- **Dlaczego:** Użytkownik przechodzący między `Narty`, `Snowboard`, `FAQ` nie ma żadnego sygnału w menu, gdzie jest, a `Koszyk (0)` zlewa się z linkami tekstowymi.
- **Kod:**
```js
// prototype/layout.js (zamiast linii 14)
const here = location.pathname.split('/').pop() + location.search;
const navLinks = NAV.map(([href, label]) =>
  `<a href="${href}"${href === here ? ' aria-current="page"' : ''}>${label}</a>`
).join('');
```
```css
/* prototype/style.css (linie 36–40) */
.nav a { position: relative; padding: 6px 0; text-decoration: none; text-transform: uppercase; font-size: 13px; letter-spacing: .1em; font-weight: 600; color: var(--dark); }
.nav a::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--accent); transform: scaleX(0); transition: transform .18s ease; }
.nav a:hover::after, .nav a[aria-current="page"]::after { transform: scaleX(1); }
.cart { font-weight: 700; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; text-decoration: none; border: 1px solid var(--line); padding: 7px 12px; border-radius: var(--radius); color: var(--dark); transition: border-color .15s; }
.cart:hover { border-color: var(--dark); }
```

---

### 19. Czytelność stron treściowych (`.page`, `.rte` na `strona.html?p=faq`)
- **Co:** Zawęzić szerokość kolumny tekstu `.page` z `820px` do `720px`, dodać lekkie linie podziału między pytaniami `h3` w `.rte` oraz większy odstęp nad `h2`.
- **Dlaczego:** Na `1280px` wiersze w FAQ osiągają ok. 95–105 znaków długości (optymalnie to 60–75 znaków), a kolejne pytania `1.`, `2.`, `3.` zlewają się ze sobą przez jednolity rytm i brak separatorów.
- **Kod:**
```css
/* prototype/style.css (linie 156–160) */
.page { max-width: 720px; padding-bottom: 64px; }
.page h1 { font-size: clamp(28px, 4vw, 38px); font-weight: 800; text-transform: uppercase; letter-spacing: .02em; margin-bottom: 16px; }
.rte h2 { font-size: 20px; font-weight: 800; margin-top: 2em; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
.rte h3 { font-size: 16px; font-weight: 700; margin-top: 1.6em; padding-top: 16px; border-top: 1px solid var(--line); }
.rte p, .rte li { max-width: 65ch; }
```

---

### 20. Kafelki kategorii: hover lift i czytelna plakietka `Wkrótce`
- **Co:** Dodać subtelną animację unoszenia kafelków `.cat` (z pominięciem `.cat--soon`), a dla kafelka `Rowery` wyraźniejszą etykietę w rogu zamiast samego `filter: grayscale(.6)`.
- **Dlaczego:** Kafelek `Rowery` na wzorze drewna wygląda obecnie jak nieaktywny z błędem ładowania; wyraźna plakietka w rogu nadaje mu zamierzony, nowoczesny charakter.
- **Kod:**
```css
/* prototype/style.css (linie 56 i 139) */
.cat { transition: transform .2s ease, box-shadow .2s ease; }
a.cat:hover { transform: translateY(-3px); box-shadow: 0 10px 24px rgba(0, 0, 0, .14); }
.cat--soon { filter: grayscale(.75); cursor: default; opacity: .88; }
.cat--soon::before {
  content: "Wkrótce";
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 2;
  padding: 4px 10px;
  background: var(--dark);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .08em;
  border-radius: 999px;
}
```

---

### 21. Stopka na mobile (`< 700px`) i spójność kontrolek formularza
- **Co:** Ułożyć kolumny `Sklep` i `Pomoc` obok siebie (2 kolumny) pod pełnoszerokościowym blokiem logo na mobile, oraz dodać `accent-color: var(--accent)` dla checkboxów.
- **Dlaczego:** W pionowej stopce na `390px` trzy bloki pod sobą zajmują aż `538px` wysokości, z dużymi pustymi polami po prawej stronie list. Natomiast niebieski domyślny checkbox systemu kłóci się z czerwono-grafitową marką.
- **Kod:**
```css
/* prototype/style.css (linie 116 i 172) */
.check input[type="checkbox"] { width: 18px; height: 18px; accent-color: var(--accent); cursor: pointer; flex-shrink: 0; }
@media (max-width: 700px) {
  .footer .wrap { grid-template-columns: 1fr 1fr; gap: 28px 16px; }
  .footer .wrap > :first-child { grid-column: 1 / -1; }
}
```

---

### 22. Subtelne mikrointerakcje, focus na linkach i `prefers-reduced-motion`
- **Co:** Rozszerzyć `:focus-visible` na linki `a` i `<summary>`, dodać płynny scroll do kotwicy `#sklep` oraz lekkie wejście dla sekcji `#zones` po przełączeniu na `Własne kolory`.
- **Dlaczego:** Klawisz Tab na linkach nawigacji i akordeonach korzysta teraz z domyślnego, niespójnego obrysu przeglądarki. Płynne przewinięcie ze startowego przycisku `Do sklepu` daje odczucie dopracowanego produktu bez efekciarstwa.
- **Kod:**
```css
/* prototype/style.css (uzupełnienie po linii 27 i 119) */
html { scroll-behavior: smooth; }
a:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 2px; }
.zones:not([hidden]) { animation: odzziFade .18s ease-out; }
@keyframes odzziFade { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { transition-duration: .01ms !important; animation-duration: .01ms !important; }
}
```

---

## Photo Shot List dla właściciela (Lista ujęć fotograficznych)

Obecne gradienty CSS (`.p-stripes`, `.p-dots`, `.p-camo`, `.p-check`, `.p-sunset`, `.p-waves`, `.p-wood`, `.p-custom`) muszą ustąpić realnym zdjęciom, żeby produkt budził zaufanie. Poniżej dokładna lista potrzebnych ujęć:

| Miejsce na stronie | Co fotografować / kadr | Proporcje (`aspect-ratio`) | Min. szerokość | Wskazówka kompozycyjna |
|---|---|---|---|---|
| **1. Hero (`index.html`)** | Narciarz lub para oklejonych nart wbitych w świeży śnieg w słońcu, niski kąt lub dynamiczny ślad | `16:9` (desktop) / `4:5` (mobile crop) | `2000 px` | Środkowa trzecia kadru ciemniejsza lub mniej kontrastowa pod biały tytuł `Ödzzi` (można przyciemnić overlayem w Shopify). |
| **2. Kafelki kategorii (`4 szt.`)** | 1) Para oklejonych nart z boku na śniegu<br>2) Deska snowboardowa w zbliżeniu na wiązania/laminat<br>3) Zbliżenie rolki/arkusza z własnym nadrukiem i nożykiem/raklą<br>4) Rama roweru MTB/gravel (na zapowiedź) | `1:1` (kwadrat) | `900 × 900 px` | Dolne `35%` kadru spokojniejsze — tam leżą białe napisy (`Narty`, `Snowboard`, `Własny projekt`, `Rowery`). |
| **3. Banery wzorów (`6 szt.`)** | Zdjęcia **realnie naklejonych nart lub desek** z konkretnymi wzorami (`Red Line`, `Kropka nad Ö`, `Leśny Duch`, `Szachownica`, `Après Sunset`, `Twój projekt`) leżących płasko na jednolitym tle (ciemny beton, drewno lub śnieg) albo w ujęciu z góry pod lekkim skosem | `2.8:1` (desktop) / `16:10` (mobile) | `2000 × 800 px` | Wzór czytelny na całej szerokości, bez ostrych białych refleksów dokładnie na środku (tam siedzi biały tytuł H2 i czerwony przycisk). |
| **4. Próbki materiałów i wykończeń (`produkt.html`)** | Makro pod kątem `45°` przy bocznym świetle (okno / lampa): porównanie `Połysk`, `Mat`, `Chrome`, `Gold Chrome`, `Holo Chrome`, `Glitter`, `Rigid`, `Prizm` na fragmencie tego samego wzoru | `1:1` (miniaturki / galeria w `theme`) | `600 × 600 px` | Światło pod kątem musi złapać odbicie brokatu/chromu/struktury `Rigid`, inaczej na zdjęciu będą wyglądać jak zwykły mat. |
| **5. Krok „Naklejanie” / „Co w paczce”** | Flat-lay zawartości przesyłki (2 rulony/arkusze, filcowa rakla, ściereczka, instrukcja) + 3 zdjęcia z aplikacji: odtłuszczanie IPA, wypychanie raklą od środka, wygrzewanie rantu suszarką | `4:3` lub `16:9` | `1200 px` | Czyste, jasne światło warsztatowe/pokojowe (bez brudnego garażu — wzmacnia obietnicę „naklejasz w ciepłym pokoju”). |
| **6. Zdjęcia typu „przed / po” (social proof)** | Porysowane, zmęczone narty z komisu/wypożyczalni **przed** i dokładnie ta sama para **po** naklejeniu okleiny Ödzzi | `4:5` lub `1:1` (zestawienie 2 kadrów) | `1000 px` | Świetnie działa na stronie głównej lub pod akordeonem na `produkt.html` — rozwiewa obawę „czy przykryje moje stare rysy?”. |
