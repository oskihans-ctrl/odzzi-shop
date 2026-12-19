# Research: Aplikacja produkcyjna „Ödzzi Studio” (generowanie plików gotowych na maszynę)

Cel: Osobna aplikacja, która pobiera dane z zamówienia klienta (wzór, 3 kolory strefowe / własna grafika, kształt, długość i taliowanie, materiał, wykończenie, zdjęcie z góry) i generuje **plik produkcyjny 1:1 w milimetrach** gotowy do wrzucenia prosto do RIP-a drukarki i plotera tnącego.

---

## 1. Standardy plików produkcyjnych (Print & Cut / Wide-Format)

1. **Format i skala:**
   - **PDF (PDF/X-4 lub PDF 1.7)** w skali **1:1 w milimetrach** (`1 mm = 2.83464567 pt`), dodatkowo opcjonalnie **SVG / DXF / EPS** (dla ploterów stołowych / Corel / Illustrator).
   - **Rozdzielczość elementów rastrowych** (np. własna grafika klienta): **150–300 DPI** w skali 1:1. Wzory Ödzzi są **wektorowe (SVG → PDF)** — ostrość nieskończona przy minimalnej wadze pliku!
2. **Linie cięcia (Spot Colors rozpoznawane przez RIP):**
   - **Kiss-cut (nacinanie samej folii bez podkładu):** kolor dodatkowy (Separation Spot Color) nazwany dokładnie np. **`CutContour`** (Roland VersaWorks, Mimaki RasterLink, Onyx, Caldera, Summa) lub inna nazwa konfigurowalna pod konkretny RIP, obrys `0.25 pt` (hairline), **Overprint Stroke = ON** (żeby linia nie wycinała białej obwódki w grafice).
   - **PerfCut / Thru-cut (przecinanie z podkładem na arkusze):** opcjonalnie osobny spot color **`PerfCutContour`** (np. prostokąt wokół pary nart do łatwego pakowania).
3. **Spad (Bleed) i naddatek montażowy (Oversize):**
   - **Dwa różne tryby cięcia stosowane w branży oklein narciarskich:**
     - **Tryb A — Cięcie „oversize” do ręcznego przycięcia na narcie:** obrys cięty np. **+5 do +10 mm** szerzej dookoła (klient nakleja i przycina nożykiem po krawędzi narty — brak ryzyka minimalnej szpary na bokach).
     - **Tryb B — Cięcie „exact-fit” pod wymiar (z minimalnym spadem 2–3 mm grafiki poza linię `CutContour`):** klient nakleja gotowy wycięty kształt bez nożyka (wymaga kalibracji obrysu ze zdjęciem nart klienta).
4. **Kolory (CMYK / RGB):**
   - Drukarki solwentowe/ekosolwentowe/lateksowe/UV: **CMYK (FOGRA39 / ISO Coated v2)** lub sRGB konwertowane przez profil ICC RIP-a (niektóre RIP-y Roland/HP Latex preferują wektor CMYK lub RGB pod własny profil mediów — warto móc wybrać w ustawieniach!).
5. **Znaczniki optyczne (Registration Marks):**
   - Zazwyczaj generuje je sam RIP (VersaWorks Crop Marks, Summa OPOS w GoSign, Graphtec ARMS, Zünd), więc plik wejściowy **nie powinien** ich dublować — ale opcjonalna ramka z metadanymi zamówienia w marginesie (poza cięciem!) jest bezcenna na produkcji.
6. **Układanie na roli (Nesting) i metryczka zamówienia:**
   - Standardowe szerokości roli: **1370 mm (54")**, **1520 mm (60")**, **1600 mm (63")** (użyteczne pole zadruku ~1320–1550 mm).
   - Jedna para nart zajmuje tylko ~280–340 mm szerokości — na roli 1370 mm mieści się **4–5 par obok siebie** (w tym naprzemiennie dziób-piętka!).
   - **Metryczka w marginesie (slug):** `#nr zamówienia · Nazwa wzoru · Materiał + Wykończenie · Marka/Model · 176 cm 128-88-114 · kod QR`.

---

## 2. Kluczowa przewaga Ödzzi: Kalibracja kształtu na zdjęciu klienta!

Ponieważ konfigurator Ödzzi już zbiera **zdjęcie nart z góry** oraz **wymiary (długość + przód/środek/tył)**:
- Aplikacja produkcyjna wczytuje dane zamówienia (z Shopify API / CSV / linku konfiguracyjnego), generuje **parametryczny obrys wektorowy 1:1** i pozwala nałożyć w tle **zdjęcie klienta**.
- Operator klika 2 punkty (czubek i koniec narty → automatyczna skala `cm` + wyprostowanie obrotu), sprawdza czy obrys pasuje do krzywizny dziobu/piętki (ew. lekko koryguje suwakiem / uchwytami Béziera) i klika **„Eksportuj PDF na maszynę”**.
- Czas przygotowania jednego zamówienia spada z **15–25 minut w Illustratorze/Corelu** do **~30–60 sekund**.

---

## 3. Proponowana architektura aplikacji

- **Aplikacja webowa / desktopowa (lokalnie w przeglądarce lub jako okienko Windows `.exe` / Electron / Vite + Node.js):**
  - **Wejście:** integracja z **Shopify Orders API** (automatyczna kolejka zamówień!) + ręczne wpisanie/wklejenie linku konfiguracyjnego Ödzzi + wgranie zdjęcia z góry / własnej grafiki.
  - **Edytor 1:1 (Canvas/SVG):** podgląd obrysu w mm, nakładanie i kalibracja zdjęcia z góry, wybór naddatku (`oversize` mm) i spadu (`bleed` mm), kontrola bezpiecznej strefy wiązań i pozycji logo `Ödzzi.`.
  - **Silnik eksportu (`pdf-lib` + wektorowy PDF/X):** prawdziwy **Separation Spot Color (`CutContour`)** z `Overprint`, dokładne `MediaBox` / `TrimBox` / `BleedBox` w mm, obsługa wektorów SVG (wszystkie 15 wzorów Ödzzi z własnymi kolorami!) i rastrów 300 DPI (własne grafiki klientów), metryczka zamówienia + opcjonalny **Nesting** wielu zamówień na jedną szerokość roli (np. 1370 mm) pogrupowanych wg Materiału i Wykończenia!
