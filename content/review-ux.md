# Audyt UX i e-commerce prototypu Ödzzi

Przegląd plików [index.html](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/index.html), [produkt.html](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/produkt.html), [style.css](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/style.css) i [ski-config.js](file:///C:/Users/Oskar/.t3/scratch/2026-12-19-https-getmto-com-chcialbym-zalozyc-43c6fdfd/prototype/ski-config.js) (sprawdzone także w podglądzie na `1280px` i `390px`).

---

## [KRYTYCZNE]

1. **Wszystkie kategorie i wzory prowadzą do jednego produktu „Red Line”**
   - **Problem:** W `index.html` kafelki `Narty`, `Snowboard`, `Własny projekt`, wszystkie 6 banerów (`Red Line`, `Kropka nad Ö`, `Leśny Duch`, `Szachownica`, `Après Sunset`, `Twój projekt`) oraz przycisk `Zobacz wszystkie wzory` kierują do tego samego `produkt.html` z konfiguracją „Red Line”.
   - **Dlaczego szkodzi:** Klient klikający np. „Snowboard”, „Własny projekt” albo inny wzór trafia na niepowiązaną stronę produktu, traci zaufanie i opuszcza sklep.
   - **Poprawka:** Utworzyć osobne widoki kolekcji (Narty / Snowboard / Własny projekt) lub przekazywać wybrany wzór i typ sprzętu parametrem URL (`produkt.html?typ=snowboard&wzor=...`), a dla własnego projektu dodać dedykowany uploader grafiki.

2. **Brak obsługi snowboardu w konfiguratorze**
   - **Problem:** Strona główna obiecuje okleiny na snowboardy, ale `produkt.html` i `ski-config.js` obsługują wyłącznie parę nart (dwie deski w SVG, etykiety „Kształt narty” / „Twoje narty”, walidacja `LIMITS.width: [60, 160]` mm odrzucająca szerokość snowboardu).
   - **Dlaczego szkodzi:** Snowboardzista nie jest w stanie wpisać realnych wymiarów swojej deski (talia 240–270 mm) i widzi dwie narty na podglądzie, więc fizycznie nie może złożyć zamówienia.
   - **Poprawka:** Dodać wybór sprzętu (`Narty` / `Snowboard`) na górze konfiguratora (lub osobny szablon snowboardowy) z pojedynczym obrysem SVG, kształtami snowboardowymi i zakresem wymiarów np. długość `120–180 cm`, szerokość `200–350 mm`.

3. **Brak ceny, brak wariantowego cennika i niejasność: para czy jedna sztuka**
   - **Problem:** W `produkt.html` wyświetla się wyłącznie `Cena: ustalimy później`, bez informacji czy zamówienie obejmuje parę nart (2 okleiny), czy jedną sztukę, oraz ile kosztują opcje premium (`Chrome`, `Glitter`).
   - **Dlaczego szkodzi:** Brak ceny w e-commerce praktycznie zeruje konwersję, a brak informacji „cena za parę (2 szt.)” rodzi obawę, że klient otrzyma okleinę na jedną nartę.
   - **Poprawka:** Pokazać cenę bazową za komplet (np. `od XXX zł · komplet na 2 narty (para)`) i dynamicznie aktualizować ją przy wyborze materiału/wykończenia (np. `+XX zł` przy wariantach `Chrome` i `Glitter`), a przed startem sprzedaży zastąpić komunikat zapisem na premierę.

4. **Twardy wymóg wgrania zdjęcia nart przy dodaniu do koszyka**
   - **Problem:** `ski-config.js` (`photoOk = $('#photo').files.length > 0`) blokuje dodanie do koszyka bez pliku zdjęcia, mimo że dla wymiarów istnieje opcja `Podam wymiary później (mailem)`.
   - **Dlaczego szkodzi:** Klient kupujący z telefonu w podróży, w pracy lub na prezent nie ma nart przed sobą, więc wymóg natychmiastowego zdjęcia z góry blokuje zakup.
   - **Poprawka:** Dodać pod polem pliku checkbox `Wyślę zdjęcie mailem po zamówieniu` (analogicznie do wymiarów) i jasno podać, na jaki adres oraz z jakim numerem zamówienia je wysłać.

5. **Brak reakcji strony po błędzie walidacji (brak scrolla i fokusu na pierwszym błędzie)**
   - **Problem:** Gdy klient kliknie `Dodaj do koszyka` bez wybranego kształtu lub zdjęcia, błędy `#err-shape` i `#err-photo` pojawiają się wyżej w formularzu, ale strona nie przewija do nich, a `#toast` pod przyciskiem pozostaje pusty.
   - **Dlaczego szkodzi:** Zwłaszcza na telefonie przycisk `Dodaj do koszyka` wygląda na zepsuty lub nieaktywny, bo błędy są poza ekranem.
   - **Poprawka:** Po nieudanym `submit` przewinąć viewport do pierwszego pola z błędem, przenieść na nie fokus i wyświetlić pod przyciskiem krótki komunikat zbiorczy (np. „Uzupełnij zaznaczone pola powyżej”).

6. **Poziome rozjechanie strony głównej na telefonie (`528 px` przy ekranie `390 px`)**
   - **Problem:** W `style.css` klasa `.banner` ma `aspect-ratio: 2.4 / 1; min-height: 220px; display: flex;` bez `width: 100%`, co na ekranie `390 px` wymusza szerokość `220 × 2,4 = 528 px` (`scrollWidth: 528`).
   - **Dlaczego szkodzi:** Cała strona główna przewija się w bok, banery ucinają się z prawej strony, a układ mobilny sprawia wrażenie niedokończonego.
   - **Poprawka:** Dodać `width: 100%` dla `.banner`, a w `@media (max-width: 760px)` zmienić proporcje na bardziej pionowe (np. `aspect-ratio: 16 / 10; min-height: 200px;`).

7. **Domyślne wpisane wartości wymiarów grożą błędnymi zamówieniami**
   - **Problem:** W `produkt.html` pola `length`, `tip`, `waist`, `tail` mają wpisane na stałe `value="170"`, `"128"`, `"88"`, `"114"` zamiast placeholderów.
   - **Dlaczego szkodzi:** Pośpieszny klient pominie sekcję `Wymiary` (zwłaszcza gdy jest zwinięta wzrokiem przez już wypełnione pola) i zamówi okleinę pod domyślne narty, po czym straci prawo zwrotu.
   - **Poprawka:** Zamienić `value` na `placeholder="np. 170"` i wymagać jawnego wpisania wymiarów albo zaznaczenia checkboxa `Podam wymiary później`, zostawiając `170 / 128-88-114` wyłącznie jako dane rysunkowe dopóki pola są puste.

8. **Martwa nawigacja, brak menu mobilnego i niedziałający koszyk**
   - **Problem:** Wszystkie linki pomocnicze (`Jak nakleić`, `O nas`, `Kontakt`, `przewodnik po kształtach`, `Koszyk (0)`, `Rowery`, cała stopka) prowadzą do `#`, a w `style.css` poniżej `860 px` `.nav { display: none; }` ukrywa menu całkowicie bez ikony hamburgera.
   - **Dlaczego szkodzi:** Klient na telefonie nie ma żadnej nawigacji, a każdy klik szukający instrukcji montażu, zwrotów czy koszyka kończy się skokiem na górę strony.
   - **Poprawka:** Dodać przycisk menu mobilnego (drawer) poniżej `860 px`, podpiąć pod strony docelowe instrukcję montażu, przewodnik kształtów, wysyłkę, regulamin i kontakt, a dla `Koszyk (0)` otwierać szufladę koszyka.

9. **Brak kluczowych sygnałów zaufania i metod płatności (BLIK, czas dostawy, opinie)**
   - **Problem:** Prototyp nie pokazuje ikon metod płatności (w PL kluczowy **BLIK** i Przelewy24/Apple Pay; w DE/EN Klarna/PayPal/karty), całkowitego czasu dostawy (pasek mówi tylko o 5 dniach druku, nie wiadomo czy roboczych i ile trwa przesyłka), opinii klientów ani zdjęć realnych naklejonych nart.
   - **Dlaczego szkodzi:** Produkt jest personalizowany i wyłączony ze zwrotu (`produkt.html`), więc bez dowodów jakości, opinii i znajomych metod płatności kupujący rezygnują przed kasą.
   - **Poprawka:** Dodać pod przyciskiem zakupu listę płatności (BLIK, karty, Apple Pay, PayPal/Klarna), dokładny czas realizacji i wysyłki (`5 dni roboczych + 1–2 dni kurier/Paczkomat`), sekcję ze zdjęciami klientów i gwarancją odporności na mróz/UV.

10. **Brak informacji, co dokładnie zawiera zestaw i jak wygląda montaż wokół wiązań**
    - **Problem:** Na karcie produktu nie wyjaśniono, czy okleina jest docięta z lekkim naddatkiem czy co do milimetra, czy trzeba odkręcać wiązania przed klejeniem, ani czy zestaw zawiera raklę i instrukcję.
    - **Dlaczego szkodzi:** Narciarze z zamontowanymi wiązaniami nie wiedzą, czy poradzą sobie z aplikacją w domu, co jest główną barierą przed zakupem oklein.
    - **Poprawka:** Dodać na stronie produktu krótki blok „Co dostajesz i jak to działa z wiązaniami” (2 okleiny + narzędzie do docisku, informacja o nacięciu pod wiązania lub zdjęciu wiązań oraz link do wideo-instrukcji).

---

## [WAŻNE]

11. **Odwrócona kolejność pól w konfiguratorze i brak podglądu na żywo na mobile przy wyborze kolorów**
    - **Problem:** Konfigurator zaczyna od technicznych opcji (`Materiał`, `Wykończenie`, `Kształt`, `Twoje narty`, `Wymiary`, `Zdjęcie`), a wizualny wybór `Kolorów` jest dopiero na samym końcu (`produkt.html`), kiedy na telefonie podgląd `#preview` (`position: static` poniżej `900 px`) dawno zniknął poza ekranem.
    - **Dlaczego szkodzi:** Klient nie widzi efektu zmiany kolorów na telefonie i męczy się technicznymi danymi nart zanim w ogóle dopasuje wygląd okleiny.
    - **Poprawka:** Przenieść `Kolory`, `Materiał` i `Wykończenie` na początek formularza (zaraz pod ceną), a na ekranach `< 900 px` przypiąć kompaktowy podgląd SVG u góry lub dodać pływający podgląd podczas edycji.

12. **Hero na stronie głównej nie mówi od razu, co sklep sprzedaje**
    - **Problem:** Pierwszy ekran (`index.html`) zawiera jedynie logo `Ödzzi`, hasło `Jeździsz przeciętnie, wyglądasz jak pro. Chroni? Jasne. Bawi? Jeszcze jak.` i przycisk `Odpicuj swoje deski` — słowo „okleiny” nie pada nigdzie na pierwszym ekranie, a „Chroni? Bawi?” nie ma podmiotu.
    - **Dlaczego szkodzi:** Użytkownik z reklamy w 3 sekundy nie rozumie, czy kupuje narty, naklejki ochronne czy pokrowce, a „deski” kojarzą się głównie ze snowboardem.
    - **Poprawka:** Dodać pod `<h1>` jasny podtytuł: „Personalizowane okleiny ochronne na narty i snowboard” oraz doprecyzować hasło (np. „Chroni oryginalny lakier. Wyróżnia na stoku.”).

13. **Nieoznaczone pola wymagane vs opcjonalne i niejasne pole `Rok`**
    - **Problem:** Formularz nie rozróżnia wizualnie pól opcjonalnych (`Marka`, `Model`, `Rok`) od obowiązkowych (`Kształt`, `Wymiary`, `Zdjęcie`), a pole `Rok` (`maxlength="4"`) nie wyjaśnia, po co jest potrzebne i przyjmuje dowolne znaki (np. `abcd`).
    - **Dlaczego szkodzi:** Użytkownik albo wpisuje zbędne dane z lęku przed błędem, albo pomija obowiązkowe pole i dopiero po kliknięciu zakupu dowiaduje się o wymogach.
    - **Poprawka:** Dodać oznaczenie `(opcjonalne)` przy `Twoje narty`, walidować `Rok` jako liczbę z sensownego zakresu (np. `1990–2027`) i dopisać krótką wskazówkę, że model i rocznik pomagają zweryfikować szablon w bazie producenta.

14. **Brak czytelnej różnicy wizualnej wykończeń w podglądzie SVG i tajemnicze nazwy**
    - **Problem:** W `ski-config.js` funkcja `finishOverlay` nie odróżnia wizualnie `Rigid`, `Prizm` i `Bloom` od zwykłego połysku, różnica między `Mat` a `Połysk` jest prawie niewidoczna, a polskie menu miesza określenia `Zwykły nadruk` z nieopisanymi angielskimi nazwami (`Cosmic Glitter`, `Rigid`, `Prizm`, `Bloom`).
    - **Dlaczego szkodzi:** `Zwykły nadruk` brzmi jak gorsza jakość, a klient nie wie, czym różnią się droższe wykończenia i myśli, że podgląd nie reaguje na kliknięcia.
    - **Poprawka:** Zastąpić `Zwykły nadruk` nazwą `Klasyczny winyl (biała baza)`, dodać przy opcjach krótkie opisy lub miniatury realnych próbek (zdjęcia/GIF-y efektu holo, brokatu i faktury `Rigid`) oraz wyraźniej różnicować podgląd.

15. **Ściśnięte 3 kolumny `Marka / Model / Rok` na telefonie (`106 px` na pole)**
    - **Problem:** W `style.css` `.grid3` utrzymuje `repeat(3, 1fr)` na wszystkich rozdzielczościach — przy szerokości `390 px` każde pole ma tylko `106 px` szerokości.
    - **Dlaczego szkodzi:** Nazwy typu „Black Crows” czy „Atomic Bent Chetler 100” nie mieszczą się w polu i ucinają się podczas pisania.
    - **Poprawka:** Poniżej `600 px` zmienić `.grid3` na układ 1-kolumnowy lub `Marka` + `Model` w dwóch kolumnach/wierszach, a `Rok` w osobnym mniejszym polu.

16. **Niestabilny podgląd SVG w trakcie wpisywania wymiarów**
    - **Problem:** W `ski-config.js` (`render()`) wpisanie pierwszej cyfry nowej długości/szerokości (np. `1` w drodze do `175`) wywołuje natychmiastowy błąd `validateDims` i resetuje rysunek narty do domyślnych `170 / 128-88-114`.
    - **Dlaczego szkodzi:** Podczas normalnego kasowania i wpisywania liczb podgląd skacze, a komunikat błędu miga na czerwono przed ukończeniem liczby.
    - **Poprawka:** Walidować pełne relacje (`tip > waist`, zakresy minimalne) dopiero na `blur` lub po krótkim opóźnieniu (debounce), a w trakcie edycji nie podmieniać kształtu skokowo z powrotem na domyślny.

17. **Brak wsparcia dla krótszych nart juniorskich i nietypowego taliowania**
    - **Problem:** `validateDims` odrzuca narty krótsze niż `100 cm` (dziecięce `70–95 cm`) oraz wymaga ściśle `tip > waist` i `tail > waist`.
    - **Dlaczego szkodzi:** Rodzice chcący okleić narty dziecka lub właściciele nart o bardzo małym/prostym taliowaniu dostają blokadę zakupu.
    - **Poprawka:** Obniżyć minimum długości do `70 cm` i zamienić warunek `tip <= waist` / `tail <= waist` na ostrzeżenie do weryfikacji lub `tip < waist`, żeby nie blokować nietypowych kształtów.

18. **Niewystarczający kontrast pomocniczych tekstów (`#999999` — WCAG AA fail)**
    - **Problem:** Zmienna `--muted: #999999` na białym tle (`#ffffff`) daje kontrast `2,85:1`, a w `.preview__note` na `#f6f5f5` jedynie `2,61:1` (minimum WCAG AA dla tekstu 12 px to `4,5:1`).
    - **Dlaczego szkodzi:** Wskazówki o pomiarze nart, okruszki nawigacyjne i opis podglądu są słabo czytelne w słonecznym świetle (np. na stoku lub w telefonie).
    - **Poprawka:** Przyciemnić `--muted` co najmniej do `#666666` (kontrast > `5,7:1` na bieli i > `5,2:1` na `#f6f5f5`).

19. **Pułapki wielojęzyczne i walutowe (PL / EN / DE w Shopify Markets)**
    - **Problem:** Selektor `<select class="lang">` nie przełącza języka ani waluty, pasek na górze podaje sztywną kwotę w złotówkach (`od 299 zł`), a w CSS brakuje zapasu na dłuższe o 25–40% niemieckie etykiety w `.nav` (brak `white-space: nowrap` i ciaśniejszy układ `860–1050 px`) oraz w 2-kolumnowym `.shapes`.
    - **Dlaczego szkodzi:** Niemiecki lub angielski klient widzi kwotę darmowej wysyłki w `zł`, a po tłumaczeniu przycisków i nazw kształtów (`Abgerundete Schaufel, flaches Heck`) kafelki w konfiguratorze oraz pasek nawigacji rozciągną się i połamią układ.
    - **Poprawka:** Powiązać progi wysyłki i ceny z walutą rynku Shopify (`PLN` / `EUR`), rozdzielić przełącznik kraju/waluty od języka, ustawić `white-space: nowrap` oraz elastyczne `gap` dla `.nav`, a `.shapes` na ekranach `< 500 px` przełączyć w 1 kolumnę.

20. **Brakujące podstrony krytyczne dla konwersji i prawa (RODO przy zdjęciach!)**
    - **Problem:** Poza brakującą instrukcją montażu i przewodnikiem po kształtach brakuje polityki prywatności (RODO), regulaminu z procedurą reklamacji błędnie wydrukowanej okleiny, FAQ oraz strony kontaktu.
    - **Dlaczego szkodzi:** Wgrywanie zdjęć przez użytkownika wiąże się z przetwarzaniem plików (często z metadanymi EXIF/GPS), a brak danych firmy i regulaminu w Polsce/Niemczech (obowiązek Impressum w DE!) dyskwalifikuje sklep prawnie i wiarygodnościowo.
    - **Poprawka:** Stworzyć podstrony: `Jak nakleić`, `Przewodnik po kształtach`, `FAQ`, `Wysyłka i płatności`, `Kontakt`, `Regulamin` i `Polityka prywatności` (z obowiązkowym *Impressum* dla rynku niemieckiego).

21. **Brak wyjaśnień przy opcjach `Własne kolory` i brak palety podpowiedzi**
    - **Problem:** Wybór `Własne kolory` otwiera 3 surowe systemowe pola `<input type="color">` (`Tło`, `Akcent`, `Wzór`) bez widocznych kodów HEX, bez predefiniowanych palet kolorystycznych (np. pasujących do popularnych kurtek/kasków) i bez informacji, że w koszyku zapisują się jako nieczytelne `Strefa 1/2/3`.
    - **Dlaczego szkodzi:** Natywny próbnik kolorów na iOS/Android jest niewygodny, klient nie ma punktu odniesienia do dobrania estetycznego zestawu, a w koszyku nie pamięta, co oznacza „Strefa 2”.
    - **Poprawka:** Dodać 4–6 gotowych swatchy kolorów obok próbnika własnego, wyświetlać wybrany kod HEX i zmienić nazwy pól w `properties[...]` na `Kolor tła`, `Kolor akcentu`, `Kolor wzoru`.

22. **Sztuczne pomniejszanie krótkich nart i brak linii pomocniczych w podglądzie SVG**
    - **Problem:** W `ski-config.js` skala jest stała względem narty `200 cm` (`960 / 2000`), więc narta `130 cm` albo `100 cm` zajmuje tylko lewą połowę pola podglądu z wielką pustą przestrzenią po prawej.
    - **Dlaczego szkodzi:** Krótsze narty wyglądają w podglądzie jak ucięte lub źle wyrównane, a klient i tak nie widzi skali odniesienia.
    - **Poprawka:** Wyśrodkować narty w `viewBox` (lub dopasować szerokość SVG do długości wybranej narty) oraz nanieść delikatne oznaczenia wymiarów (`170 cm`, `128 / 88 / 114 mm`).

23. **Podgląd zdjęcia po wgraniu i akceptowane formaty (HEIC z iPhone'a)**
    - **Problem:** Input `#photo` nie pokazuje miniatury wybranego zdjęcia, nie informuje o maksymalnym rozmiarze pliku ani obsługiwanych formatach (zdjęcia z iPhone'a często mają format `.heic`), i nie pozwala łatwo usunąć wybranego pliku.
    - **Dlaczego szkodzi:** Klient nie ma pewności, czy wgrał właściwe zdjęcie i czy nie przekroczył limitu, a w razie pomyłki nie widzi przycisku „Usuń”.
    - **Poprawka:** Dodać podgląd miniatury wybranego pliku z przyciskiem „Usuń / zmień” oraz podpowiedź o akceptowanych formatach (`JPG, PNG, WEBP, HEIC` do np. `10 MB`).

---

## [DROBNE]

24. **Okruszki (`breadcrumbs`) w `produkt.html` cofają na stronę główną zamiast do kategorii**
    - **Problem:** W `produkt.html` link `Narty` w `Start / Narty / Red Line` prowadzi do `index.html#sklep` zamiast do listy wzorów dla nart.
    - **Poprawka:** Skierować link kategorii w okruszkach na docelową stronę kolekcji `Narty`.

25. **Brak podglądu realnego produktu (zdjęć na stoku/nartach) na stronie głównej i produktu**
    - **Problem:** Banery na `index.html` używają wyłącznie abstrakcyjnych gradientów CSS (`.p-stripes`, `.p-dots` itd.), a `produkt.html` tylko płaskiego schematu SVG — brakuje choćby jednego zdjęcia pokazującego okleinę naklejoną na prawdziwej narcie z wiązaniami.
    - **Poprawka:** Dodać w galerii `produkt.html` i na kafelkach prawdziwe zdjęcia/mockupy oklejonych nart (zbliżenie na krawędź i laminat).

26. **Nieczytelne lub mylące nazwy kształtów nart w `ski-config.js`**
    - **Problem:** Nazwy takie jak `Freeride twin` (angielsko-polska) czy `Wcięty przód i tył` (rzadko spotykane wcięcie z przodu narty) mogą mylić początkujących narciarzy.
    - **Poprawka:** Uprościć nazwy na opisowe po polsku i dodać krótkie przykłady typów nart przy etykietach (np. „do jazdy tyłem / park”, „klasyczne carvingowe”).

27. **Brakujące stany `:focus-visible` na linkach i małe cele dotykowe na mobile**
    - **Problem:** W `style.css` styl `:focus-visible` obejmuje przyciski i pola formularza, ale pomija linki `<a>` (w tym kafelki `.cat` i banery `.banner`), a na `390 px` `.lang` (`31 px`), `.cart` (`21 px`), okruszki (`15 px`) i checkbox `#later` (`13×13 px`) są poniżej zalecanych `40–44 px` wysokości klikalnej.
    - **Poprawka:** Dodać `a:focus-visible` do reguły obrysu i zwiększyć `padding` / `min-height` dla `.lang`, `.cart`, `.pills label` i `.check` na mobile.

28. **Brak `role="alert"` dla błędów kształtu i zdjęcia oraz brak `<label>` przy `#photo`**
    - **Problem:** Tylko `#err-dims` ma `role="alert"`, natomiast `#err-shape` i `#err-photo` nie informują czytników ekranu o pojawieniu się błędu; dodatkowo `<input id="photo">` nie ma powiązanego `<label for="photo">` ani `aria-describedby`.
    - **Poprawka:** Dodać `role="alert"` do `#err-shape` i `#err-photo`, dodać ukryty lub jawny `<label for="photo">` oraz powiązać pola przez `aria-describedby`.

29. **Brak wizualnego stanu `:disabled` dla pól wymiarów przy zaznaczonym `#later`**
    - **Problem:** Zaznaczenie `Podam wymiary później (mailem)` wyłącza pola w JS (`disabled = true`), ale `style.css` nie zmienia ich tła ani koloru ramki.
    - **Poprawka:** Dodać regułę `.input input:disabled { background: var(--bg-alt); color: var(--muted); cursor: not-allowed; }` oraz zwinąć lub wyraźnie przygasić całą siatkę `.grid2`.

30. **Kafelek „Rowery — Wkrótce” wygląda jak aktywny link prowadzący donikąd**
    - **Problem:** W `index.html` kafelek `Rowery` jest elementem `<a href="#">`, więc zachęca do kliknięcia, ale nic nie otwiera.
    - **Poprawka:** Zmienić go na nieklikalny kafelek z etykietą `Wkrótce` lub podpiąć zapis na powiadomienie e-mail o starcie kategorii.

31. **Defensywny komunikat pod przyciskiem `Dodaj do koszyka` i brak potwierdzenia wartości**
    - **Problem:** Pod głównym CTA w `produkt.html` znajduje się ostrzeżenie `Nie trzyj okleiny krawędziami nart przy noszeniu` oraz `nie podlega zwrotowi`, bez zrównoważenia zaletami (ochrona przed zarysowaniami, usuwalność bez kleju).
    - **Poprawka:** Umieścić krótkie 3 punkty korzyści (ochrona top-sheetu, laminat UV, łatwe usunięcie) nad przyciskiem zakupu, a ostrzeżenie o krawędziach przenieść do instrukcji pielęgnacji.

32. **Brak wczytywania polskich i niemieckich znaków diakrytycznych w Google Fonts oraz metadanych SEO/OG**
    - **Problem:** Pliki HTML nie mają `<meta name="description">`, favicona ani tagów Open Graph (`og:title`, `og:image`), a `Montserrat` nie ma jawnego fallbacku i weryfikacji kompletności glifów `ąęćłńóśźż` / `äöüß` w wersji offline/Shopify.
    - **Poprawka:** Uzupełnić metadane SEO/Open Graph, dodać faviconę z logo `Ö` i sprawdzić lokalne ładowanie pełnego zestawu znaków `latin-ext` dla wszystkich wag fontu (`300–800`).
