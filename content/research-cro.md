# Research zachowań konsumenta i optymalizacja konwersji (CRO) — Ödzzi

Opracowanie na podstawie badań Baymard Institute (UX konfiguratorów i mobile e-commerce), psychologii zakupowej (IKEA Effect / Endowment Effect) oraz specyfiki sprzedaży personalizowanych akcesoriów narciarskich i snowboardowych.

---

## 1. Jak myśli klient kupujący okleinę na narty / snowboard

1. **Zakup emocjonalny i tożsamościowy:** sprzęt zimowy jest wizytówką na stoku. Klient nie kupuje „folii winylowej” — kupuje efekt wizualny, zazdrosne spojrzenia w kolejce do wyciągu i drugie życie dla starych nart.
2. **Wysoki lęk przed błędem (drogi sprzęt):** narty kosztują 1500–4500 zł. Główne blokery mentalne przed kliknięciem „Dodaj do koszyka” to:
   - *„Nie umiem oklejać, zepsuję folię albo porysuję narty”* → potrzebna rakla w zestawie, jasna instrukcja i wsparcie.
   - *„Czy to na pewno będzie pasować do moich nart?”* → wizualny dobór kształtu (6 sylwetek) + opcja „Nie wiem / dopasujemy po zdjęciu” + opcja „Wymiary wyślę mailem” (usuwa tarcie, gdy klient nie ma nart pod ręką na kanapie!).
   - *„Jak to będzie wyglądać z moimi wiązaniami?”* → tryb 3D z opcjonalnym podglądem wiązań eliminuje wyobrażanie „w ciemno”.
   - *„Czy folia nie odejdzie na mrozie / nie zniszczy topsheetu przy zdejmowaniu?”* → jasne, konkretne mikro-komunikaty o laminacie UV, odporności na mróz i bezpiecznym zdejmowaniu przy przycisku zakupu.

---

## 2. Psychologia sprzedaży konfiguratora (co podnosi konwersję o 20–40%)

### A. Efekt IKEA i poczucie własności (Endowment Effect)
- Kiedy klient sam dobiera wzór, zmienia kolory, wybiera wykończenie (np. Holo Chrome / Glitter), obraca swoje narty w 3D albo **wgrywa własną grafikę i od razu widzi ją na modelu 3D**, jego mózg zaczyna traktować projekt jak *swój własny* jeszcze przed zapłatą.
- Im bardziej realistyczny podgląd na żywo (2D zbliżenie od zapięć + obracane 3D z wiązaniami), tym mniejsza wrażliwość na cenę i mniejszy odsetek porzuceń koszyka.

### B. Zarządzanie obciążeniem poznawczym (Baymard Institute)
- Zbyt dużo otwartych opcji naraz wywołuje paraliż decyzyjny (*paradox of choice*).
- **Co działa najlepiej:**
  - **Pasek postępu konfiguracji** (np. `Gotowe 3/5`) — klient widzi, że do końca zostały tylko 2 kliknięcia.
  - **Oznaczenie „Najpopularniejszy”** przy domyślnym materiale/wykończeniu (redukuje wahanie u niezdecydowanych).
  - **Domyślne inteligentne wartości** i natychmiastowa walidacja inline zamiast ogólnego komunikatu błędu na końcu.
  - **Zapis / udostępnienie projektu jednym kliknięciem** (link z zakodowanym wzorem, kolorami, materiałem, wykończeniem i kształtem) — sesje na telefonie są często przerywane; link pozwala wysłać projekt znajomym przed wyjazdem w góry (darmowy marketing szeptany!) albo dokończyć zakup na komputerze.

---

## 3. Wersja mobilna (60–70% ruchu w e-commerce sportowym)

Według Baymard Institute najczęstsze powody porzucenia konfiguratora na telefonie:
1. **Brak przycisku zakupu w strefie kciuka** → rozwiązanie: **pływający dolny pasek CTA (sticky bottom bar)** z nazwą wybranego wariantu, statusem konfiguracji i dużym przyciskiem `Dodaj do koszyka` (wysokość ≥ 48 px).
2. **Za małe cele dotykowe (Fitts’s Law)** → wszystkie kafelki, przełączniki i miniaturki wzorów ≥ 44–48 px; na telefonie pasek 15 wzorów jako **płynna karuzela pozioma** (scroll-snap) zamiast ciasnej siatki zajmującej pół ekranu.
3. **Utrata podglądu podczas przewijania** → kompaktowy przyklejony pasek podglądu 2D u góry + przycisk `3D`, który na życzenie rozwija pełną interaktywną scenę 3D z obsługą obrotu palcem.
4. **Tarcie przy wpisywaniu wymiarów na telefonie** → `inputmode="decimal"` (klawiatura numeryczna), wyraźna opcja „Wymiary wyślę mailem” dla osób zamawiających z kanapy / wyciągu.

---

## 4. Plan wdrożenia na stronie Ödzzi (wdrażamy teraz)

| Priorytet | Zmiana (Prototyp/Vercel + Motyw Shopify) | Cel CRO |
| --- | --- | --- |
| **1** | **Przełącznik „Z wiązaniami” w podglądzie 3D** (realistyczne wiązania alpejskie 3D na nartach + inserty/wiązania na snowboardzie) | Usuwa obawę „jak wzór wygląda pod wiązaniami” |
| **2** | **Podgląd własnej grafiki na żywo (2D + 3D)** | Maksymalizuje efekt IKEA dla produktu „Własny projekt” |
| **3** | **Pasek postępu konfiguracji + pływający dolny pasek CTA na telefonie** | Eliminuje tarcie mobilne (strefa kciuka) |
| **4** | **Przycisk „Kopiuj link do projektu” (pełny stan konfiguracji w URL)** | Odzyskiwanie przerwanych sesji + wirusowe udostępnianie znajomym |
| **5** | **Dopracowanie mobile (karuzela wzorów ≥44px, zero ucięć na 360px, płynny 3D touch)** | Wyższa konwersja z ruchu mobilnego |
| **6** | **Naprawa wykrytych błędów dostępności i testów (a11y / mobile / konfigurator)** | Czysty kod, brak regresji i pełna dostępność |
