# Badanie kształtów i geometrii nart oraz snowboardów dla konfiguratora Ödzzi

> **Cel dokumentu:** Uporządkowanie wiedzy o rzeczywistych kategoriach i obrysach nart oraz desek snowboardowych (rzut z góry pod wycinanie oklein winylowych *topsheet skin*) na podstawie specyfikacji producentów i niezależnych baz pomiarowych (SoothSki, Blister Review, SkiEssentials, Evo). Wyniki służą do zastąpienia obecnych, abstrakcyjnych nazw kształtów w konfiguratorze Ödzzi intuicyjnym wyborem typu sprzętu zrozumiałym dla klienta.

---

## 1. Streszczenie wykonawcze i kluczowe wnioski dla Ödzzi

### Dlaczego obecna lista kształtów wymaga zmiany
W obecnym konfiguratorze ([odzzi-ski-config.liquid](../theme/snippets/odzzi-ski-config.liquid), [odzzi-ski-config.js](../theme/assets/odzzi-ski-config.js)) klient wybiera spośród 8 geometrycznych opisów końcówek nart (*„Zaokrąglony przód i tył”*, *„Zwężany przód, płaski tył”*, *„Zwężany przód, ostry tył (pin)”*, *„Wcięty przód i tył”*) oraz 4 kształtów snowboardów (*„Twin”*, *„Directional”*, *„Directional twin”*, *„Swallowtail”*).

Badanie rynku pokazuje cztery główne problemy tego podejścia:
1. **Klienci nie myślą w kategoriach geometrii końcówek.** Narciarz wie, że ma *„slalomówki”*, *„all-mountain”*, *„parkówki twin-tip”* albo *„skitury”* — nie wie natomiast, czy jego Atomic Maverick 88 to „zaokrąglony przód i tył”, czy „zwężany przód i tył”.
2. **„Wcięty przód i tył” (`notched`) w obecnym SVG wprowadza w błąd.** Obecny rysunek sugeruje głębokie wycięcie V na obu końcach. W rzeczywistości **narty skiturowe mają przede wszystkim wycięcie na piętce (tail notch)** pod klamrę foki, natomiast **wcięcie/szczelina z przodu (tip notch / slot)** występuje głównie w lekkich nartach skimo/touring jako mały zaczep na gumkę foki (np. Atomic Backland, Dynafit, Fischer Transalp, Ski Trab). Zwykli narciarze często mylą słowo „wcięty” z taliowaniem bocznym narty.
3. **„Ostry tył (pin)” (`tapered_pin`) to skrajna nisza (<1% rynku)**, podczas gdy popularniejsze w puchu narty z jaskółczym ogonem (np. Line Pescado, Line Sakana) nie mają swojej etykiety, a **narty dziecięce (<100 cm)** są wręcz blokowane przez walidację formularza (`LIMITS.ski.length = [100, 200]`).
4. **Brakuje splitboardów (`split`) w snowboardach.** Deska splitboardowa jest fabrycznie przecięta wzdłuż osi na dwie osobne połówki ze stalowymi krawędziami wewnętrznymi i zaczepami — wymaga zupełnie innego wykroju niż jednoczęściowa deska snowboardowa.

### Najważniejsze odkrycia techniczne dla cięcia oklein
- **Liczy się nie tylko szerokość, ale i położenie punktów `tp`, `wp`, `ap` oraz promień skrętu ($R$):** Dwie narty o wymiarach `122-68-104` i `130-90-115` mają nie tylko inne szerokości, lecz także zupełnie inną pozycję najszerszego punktu dziobu (`tp`) i piętki (`ap`) oraz krzywiznę boczną wynikającą z promienia skrętu ($R$).
- **Narty damskie nie wymagają osobnego kształtu:** Damskie modele (np. Blizzard Black Pearl, Atomic Cloud, Rossignol Nova, Elan Wildcat, Nordica Santa Ana) korzystają z dokładnie tych samych kategorii obrysów co modele unisex/męskie — różnią się krótszymi długościami, lżejszym rdzeniem/flexem i punktem montażu wiązań przesuniętym o ok. `0,5–1 cm` do przodu.
- **Korekty limitów walidacji w [odzzi-ski-config.js](../theme/assets/odzzi-ski-config.js):**
  - Obniżyć minimalną długość nart ze `100 cm` do **`70 cm`** (narty juniorskie zaczynają się od `70 cm`, np. Atomic Redster J2 70 cm, Völkl Deacon Jr 70 cm).
  - Podnieść maksymalną szerokość snowboardu z `320 mm` do **`350 mm`** (szerokie deski powder/swallowtail osiągają `327–333 mm` na nosie, np. Jones Storm Chaser 157 `327 mm`, Capita Spring Break Powder Racers 157 `333 mm`, K2 Cool Bean `330 mm`).
  - Złagodzić regułę `tip > waist` / `tail > waist` z twardego błędu na ostrzeżenie w przypadku nart puchowych (ekstremalne pintail/reverse-sidecut jak K2 Pon2oon `157-132-112` czy Armada ARG II UL `125-135-120` mają tył lub nawet przód węższy niż środek!).

---

## 2. Metodologia wyznaczania ułamków `tp`, `wp`, `ap` i znaczenie promienia skrętu

W konfiguratorze Ödzzi obrys połówki narty lub deski opiera się na trzech ułamkach całkowitej długości $L$ (od czubka dziobu `0.0` do końca piętki `1.0`):
- **`tp`** — ułamek długości, w którym dziób (tip/nose) osiąga największą szerokość,
- **`wp`** — ułamek długości, w którym talia (waist) jest najwęższa,
- **`ap`** — ułamek długości, w którym piętka/ogon (tail) osiąga największą szerokość.

### Jak oszacowano wartości (`estimated: true`)
Producenci nart rutynowo publikują długość ($L$), taliowanie (`tip-waist-tail` w mm) i promień skrętu ($R$ w m), natomiast **nie podają w katalogach dokładnych odległości w mm od końca narty do najszerszego punktu dziobu i piętki** (takie pomiary wykonują niezależne laboratoria, np. [SoothSki](https://soothski.com/compare/)). Z kolei producenci snowboardów (zwłaszcza Jones, Burton, Salomon, K2, Lib Tech) publikują **długość efektywnej krawędzi**, **długość styku ze śniegiem (contact / running length)**, **setback**, a Jones podaje bezpośrednio **Tip Length** i **Tail Length** (np. Storm Chaser 152: nos `38,5 cm`, ogon `13,5 cm`).

Aby ułamki w [ski-shapes.json](./ski-shapes.json) były realistyczne:
1. **Dla nart** wykorzystano przybliżoną zależność geometryczną długości odcinka taliowania $S$:
   $$d = \frac{T + A}{4} - \frac{W}{2}, \qquad S \approx \sqrt{8 \cdot R \cdot d}$$
   gdzie $T, W, A$ to szerokości przodu, środka i tyłu (w metrach), a $R$ to promień skrętu. Różnica $L - S$ pokazuje sumaryczną długość stref końcowych (dziób + piętka poza odcinkiem taliowania), którą rozdzielono zgodnie z konstrukcją rockera, taperem i punktem montażu producenta (np. Atomic S9 165 cm: $S \approx 146{,}6\text{ cm}$ z $165\text{ cm} \Rightarrow$ zaledwie ~`11%` na oba końce; Black Crows Atris 178 cm: $S \approx 141{,}4\text{ cm} \Rightarrow$ ~`21%` na końce; Black Crows Nocta 185 cm: $S \approx 118{,}6\text{ cm} \Rightarrow$ ~`36%` na długie zwężane końce).
2. **Dla snowboardów** oparto się na publikowanych wartościach `Effective Edge`, `Contact Length`, `Tip/Tail Length` oraz `Setback` (np. Capita D.O.A. 154 cm ma `Effective Edge = 1177 mm`, czyli ~`11,8%` na każdy koniec przy `setback = 0 mm` $\Rightarrow$ `tp ≈ 0.12`, `wp = 0.50`, `ap ≈ 0.88`).

Ponieważ katalogi nie podają wprost współrzędnych najszerszych punktów obrysu w rzucie z góry, wszystkie trójki `tp`/`wp`/`ap` oznaczono w JSON jako `"estimated": true`.

### Dlaczego promień skrętu ($R$) i taper mają znaczenie dla cięcia okleiny
- **Krzywizna krawędzi bocznej:** Przy tym samym `tip-waist-tail`, narta o krótszym promieniu ($R = 12\text{ m}$, slalom) ma głębsze, bardziej agresywne wcięcie łuku między `tp` a `wp` niż narta o długim promieniu ($R = 20\text{ m}$, freeride/touring), której krawędzie biegną niemal po linii prostej.
- **Taper i Early Rise (rocker):** W nartach z wyraźnym rockerem i taperem (all-mountain wide, freeride, powder) najszersze miejsce dziobu cofa się z `~8–10%` długości do **`15–20%` (`tp = 0.15–0.18`)**, a tyłu z `~95–96%` do **`87–90%` (`ap = 0.87–0.90`)**. Gdyby wyciąć taką nartę według starego szablonu carvingowego (`tp = 0.08–0.13`), folia odstawałaby przy zwężającym się szpicu.

---

## 3. Szczegółowa analiza kategorii nart

### 3.1. Race / Slalom (SL) i Gigant (GS)
- **Kształt z góry:** Zaokrąglony, stosunkowo zwarty dziób (`round`), bardzo wąska talia (`65–71 mm`) i **prosto ścięty, płaski tył (`flat`)** z wyraźnymi (lekko zaoblonymi) narożnikami — maksymalizuje długość efektywnej krawędzi i dynamikę wyjścia ze skrętu.
- **Typowe proporcje:** `tp ≈ 0.08`, `wp ≈ 0.53`, `ap ≈ 0.96` *(estimated)*.
- **Typowe wymiary:** długość `150–185 cm` (SL: `150–170 cm`, GS: `165–185 cm`), przód `108–126 mm`, środek `65–71 mm`, tył `93–107 mm`, promień `10–14 m` (SL) / `15–21 m` (GS).

| Model | Sezon | Długość | Tip–Waist–Tail | Promień | Kształt końcówek | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Atomic Redster S9 Revoshock S | 2026 | 165 cm | 118–68–104 mm | 12.5 m | `round` / `flat` | [atomic.com](https://www.atomic.com/en-ca/products/redster-s9-revoshock-s-i-12-gw-aa7218-202600) |
| Head Worldcup Rebels e-SL | 2024 | 160 cm | 122–68–107 mm | 12.0 m | `round` / `flat` | [snowcountry.eu](https://www.snowcountry.eu/24-head-worldcup-rebels-e-sl.html) |
| Völkl Racetiger GS | 2025 | 178 cm | 115–67–98 mm | 17.5 m | `round` / `flat` | [pick-a-ski.com](https://www.pick-a-ski.com/en/reviews/volklracetigergs) |
| Rossignol Hero Elite LT Ti | 2026 | 177 cm | 120–71–102 mm | 17.0 m | `round` / `flat` | [rossignol.com](https://www.rossignol.com/gb-en/hero-lt-ti-skis-RAPSE01000.html) |
| Fischer RC4 Worldcup SC | 2024 | 165 cm | 119–66–104 mm | 13.0 m | `round` / `flat` | [snowcountry.eu](https://www.snowcountry.eu/24-fischer-rc4-worldcup-sc.html) |

### 3.2. On-Piste Carving (rekreacyjne i sportowe na trasę)
- **Kształt z góry:** Wyraźnie szerszy, zaokrąglony dziób (`round`, ułatwia inicjację skrętu dzięki lekkim 5% tip rockera w wielu modelach) i **płaski lub lekko zaoblony na rogach tył (`flat`)**. Wąska do średnio-wąskiej talia (`68–77 mm`), często bardzo głębokie taliowanie (np. Rossignol Forza 70° ma łopatę aż `134 mm`!).
- **Typowe proporcje:** `tp ≈ 0.10`, `wp ≈ 0.53`, `ap ≈ 0.95` *(estimated)*.
- **Typowe wymiary:** długość `146–184 cm`, przód `108–136 mm`, środek `68–77 mm`, tył `96–112 mm`, promień `11–16.7 m`.

| Model | Sezon | Długość | Tip–Waist–Tail | Promień | Kształt końcówek | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Rossignol Forza 70° V-Ti / Master | 2026 | 173 cm | 134–77–110 mm | 14.0 m | `round` / `flat` | [rossignol.com](https://www.rossignol.com/pl-en/rossignol-forza-70-ti--master-r22-skis-RAOPR01000.html) |
| Head Supershape e-Speed | 2025 | 170 cm | 119–68–102 mm | 14.0 m | `round` / `flat` | [pick-a-ski.com](https://www.pick-a-ski.com/en/reviews/headsupershapeespeed) |
| Salomon S/Max 12 | 2025 | 170 cm | 121–72–106 mm | 15.0 m | `round` / `flat` | [snowcountry.eu](https://www.snowcountry.eu/25-salomon-s-max-12-plus-mi-12-gw.html) |
| Atomic Cloud C12 Revoshock C (damskie) | 2026 | 160 cm | 111.5–69–99.5 mm | 13.9 m | `round` / `flat` | [atomic.com](https://www.atomic.com/en-int/products/cloud-c12-revoshock-c-m-10-gw-aa7186-202600) |
| Rossignol Nova 10 (damskie) | 2025 | 163 cm | 130–75–112 mm | 12.0 m | `round` / `flat` | [xspo.com](https://www.xspo.com/rossignol-nova-10-xpress-171107) |

### 3.3. All-Mountain Frontside (~78–92 mm)
- **Kształt z góry:** Najpopularniejsza kategoria nart uniwersalnych. Dziób zaokrąglony z lekkim early-rise (`round`), środek `78–92 mm`, tył **zaokrąglony lub łagodnie ścięty (`round`)** dla łatwego wypuszczenia skrętu w rozjeżdżonym śniegu.
- **Typowe proporcje:** `tp ≈ 0.12`, `wp ≈ 0.53`, `ap ≈ 0.93` *(estimated)*.
- **Typowe wymiary:** długość `146–188 cm`, przód `121–137 mm`, środek `78–92 mm`, tył `104–120 mm`, promień `13–19 m`.

| Model | Sezon | Długość | Tip–Waist–Tail | Promień | Kształt końcówek | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Blizzard Anomaly 88 | 2026 | 176 cm | 127.5–88–109.5 mm | 16.5 m | `round` / `round` | [blizzard-tecnica.com](https://www.blizzard-tecnica.com/pl/en/collection/men/skis/anomaly/anomaly-88-2) |
| Atomic Maverick 88 Ti | 2025 | 176 cm | 124.5–88–109.5 mm | 18.2 m | `round` / `round` | [buchika.com](https://www.buchika.com/product/atomic-maverick-88-ti-418932-1.htm) |
| Elan Wingman 86 Ti | 2025 | 174 cm | 132–86–112 mm | 16.0 m | `round` / `round` | [elansports.com](https://elansports.com/en-pl/products/wingman-86-ti) |
| Blizzard Black Pearl 88 (damskie) | 2026 | 164 cm | 126.5–88–108.5 mm | 14.0 m | `round` / `round` | [blizzard-tecnica.com](https://www.blizzard-tecnica.com/cs/en/collection/women/skis/black-pearl/black-pearl-88-2) |
| Rossignol Experience 86 Ti | 2022 | 176 cm | 132–86–120 mm | ~16 m | `round` / `round` | [skiessentials.com](https://www.skiessentials.com/Chairlift-Chat/2022-rossignol-experience-86-ti-ski-review) |

### 3.4. All-Mountain Wide (~92–104 mm) i 3.5. Freeride / Big Mountain (~100–116 mm)
W praktyce obie grupy tworzą płynne kontinuum nart szerokich kierunkowych lub freeride-twin — w rzucie z góry łączy je wyraźny **taper z przodu (`tapered`)** (najszerszy punkt dziobu cofnięty do `14–16%` długości, aby czubek nie łapał krawędzi w miękkim lub rozjeżdżonym śniegu), cofnięta talia (`wp ≈ 0.54`) oraz **zaokrąglony lub lekko podniesiony tył (`round`)**, węższy od przodu o `10–20 mm`.
- **Typowe proporcje:** `tp ≈ 0.15`, `wp ≈ 0.54`, `ap ≈ 0.90` *(estimated)*.
- **Typowe wymiary:** długość `159–192 cm`, przód `126–144 mm`, środek `94–115 mm`, tył `116–134 mm`, promień `16–22 m`.

| Model | Podkategoria | Sezon | Długość | Tip–Waist–Tail | Promień | Źródło |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Nordica Enforcer 94 | All-Mountain Wide | 2025 | 179 cm | 128–94–116 mm | 17.5 m | [evo.com](https://www.evo.com/blogs/reviews/nordica-enforcer-94-skis) |
| Völkl M6 Mantra | All-Mountain Wide | 2024 | 177 cm | 135–96–119 mm | 18.0 m | [snowcountry.eu](https://www.snowcountry.eu/24-volkl-m6-mantra.html) |
| K2 Mindbender 99Ti | All-Mountain Wide | 2026 | 178 cm | 134–99–120 mm | 18.1 m | [snowcountry.eu](https://www.snowcountry.eu/26-k2-mindbender-99-ti.html) |
| Fischer Ranger 102 | Freeride / Wide AM | 2026 | 176 cm | 137–102–127 mm | 18.0 m | [freeskier.com](https://www.freeskier.com/gear/ranger-102-2026) |
| Black Crows Atris | Freeride / Big Mountain | 2025 | 178 cm | 138–105–122 mm | 20.0 m | [xspo.com](https://www.xspo.com/black-crows-atris-176711) |
| Salomon QST 106 | Freeride / Big Mountain | 2025 | 181 cm | 139–106–126 mm | ~19 m | [salomon.com](https://www.salomon.com/en-us/product/qst-106-almond-milk-li8133) |
| Blizzard Rustler 11 | Freeride / Big Mountain | 2026 | 180 cm | 140–112–130 mm | 19.0 m | [skiessentials.com](https://www.skiessentials.com/2026-ski-test/skis/2026-blizzard-rustler-11) |

### 3.6. Freestyle / Park (Twin Tip)
- **Kształt z góry:** Symetryczne lub prawie symetryczne **podniesione i szeroko zaokrąglone końcówki (`twin` / `twin`)**. W odróżnieniu od nart kierunkowych, różnica między szerokością przodu a tyłu wynosi zaledwie `4–9 mm`, a najszersze punkty obu końców leżą w podobnej odległości od końców (`tp ≈ 0.12`, `ap ≈ 0.88`). Montaż wiązań blisko geometrycznego środka (`0` do `-5 cm`, stąd `wp ≈ 0.51`).
- **Typowe wymiary:** długość `150–189 cm`, przód `116–132 mm`, środek `84–102 mm`, tył `110–127 mm`, promień `13–19 m`.

| Model | Sezon | Długość | Tip–Waist–Tail | Promień | Punkt montażu | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Armada ARV 94 | 2026 | 178 cm | 123–94–118 mm | 17.0 m | Freestyle `-2.5 cm` / Factory `-5 cm` | [armadaskis.com](https://www.armadaskis.com/en-ca/shop/product/arv-94-ra0654.html) |
| Line Chronic 94 | 2026 | 178 cm | 123–94–117 mm | 16.3 m | Freestyle / directional twin | [lineskis.com](https://lineskis.com/en-us/p/chronic-94-skis-ln261773) |
| Faction Prodigy 1 | 2026 | 171 cm | 120–88–112 mm | 16.0 m | Progressive / Newschool | [factionskis.com](https://factionskis.com/en-ch/products/prodigy-1-capsule-ski) |
| Völkl Revolt 96 | 2026 | 173 cm | 126–96–117 mm | 17.0 m (śr.) | Center-biased twin | [volkl.com](https://volkl.com/en-us/p/revolt-96-skis-v2610156) |

### 3.7. Powder / Głęboki puch (Tapered, Pintail, Swallowtail, Reverse Sidecut)
- **Kształt z góry:** Najszersza i najbardziej zróżnicowana grupa specjalistyczna (`115–138 mm` w talii). Cechą wspólną jest bardzo duży, długi i mocno **zwężany dziób (`tapered`, `tp ≈ 0.18`)**, mocno cofnięty punkt montażu (`wp ≈ 0.56`), oraz zwężony tył (`ap ≈ 0.87`), który występuje w trzech głównych odmianach:
  1. **Tapered freeride/powder twin** (np. Black Crows Nocta, Armada ARV 116 JJ UL, Rossignol Sender Free 118),
  2. **Swallowtail — jaskółczy ogon** (np. Line Pescado, Line Sakana),
  3. **Pintail i Reverse Sidecut** (np. K2 Pon2oon `157-132-112`, Armada ARG II UL `125-135-120` — w reverse sidecut środek jest szerszy niż przód i tył!).
- **Typowe wymiary:** długość `174–193 cm`, przód `137–160 mm`, środek `115–138 mm`, tył `112–145 mm`, promień `17–25+ m`.

| Model | Typ ogona | Sezon | Długość | Tip–Waist–Tail | Promień | Źródło |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Line Pescado | `swallow` (jaskółczy) | 2026 | 180 cm | 158–125–144 mm | 19.5 m | [skiessentials.com](https://www.skiessentials.com/2026-ski-test/skis/2026-line-pescado) |
| Line Sakana | `swallow` (jaskółczy) | 2024 | 174 cm | 150–105–138 mm | 15.0 m | [snowcountry.eu](https://www.snowcountry.eu/24-line-sakana.html) |
| Black Crows Nocta | `tapered` / `round` | 2025 | 185 cm | 145–122–136 mm | 19.0 m | [evo.com](https://www.evo.com/blogs/reviews/black-crows-nocta-skis) |
| Armada ARV 116 JJ UL | `tapered` twin | 2025 | 185 cm | 139–116–135 mm | ~18 m | [xspo.com](https://www.xspo.com/armada-arv-116-jj-ul-143445) |
| K2 Pon2oon | `pin` (ostry, zwężany) | 2023 | 179 cm | 157–132–112 mm | — | [k2snow.com](https://k2snow.com/en-ca/p/pon2oon-mens-skis-2023) |
| Armada ARG II UL | `pin` / reverse sidecut | 2025 | 187 cm | 125–135–120 mm | reverse | [snowcountry.eu](https://www.snowcountry.eu/25-armada-arg-ii-ul.html) |

### 3.8. Skitour i Skimo (wcięcia pod foki — potwierdzenie konstrukcji)
- **Kształt z góry i rola wycięć (`notched`):**
  - **Wcięcie z tyłu (`tail notch`) jest realnym standardem rynkowym** — niewielki rowek, wycięcie V/U lub plastikowa osłona z gniazdem na końcu piętki stabilizuje klamrę foki, aby ta nie zsuwała się na trawersach i w głębokim śniegu (np. Blizzard Zero G 95, Black Crows Orb Freebird, Salomon MTN 86, K2 Wayback 88).
  - **Czy wcięcie z przodu (`notched tip`) istnieje naprawdę?** **Tak, ale zupełnie inaczej niż na starym rysunku Ödzzi:** nie jest to szerokie wycięcie „sercowate”, lecz **wąska fabryczna szczelina, frezowany rowek albo przelotowy otwór przy czubku dziobu** do szybkiego zapięcia gumki lub haka Z-hook foki (tzw. *tip-rip*, czyli ściąganie fok bez wypinania nart). Stosują je m.in. **Atomic Backland / UL** (frezowany tip slot), **Dynafit Blacklight / DNA** (tip slot/hole), **Fischer Transalp** (otwór/szczelina w dziobie), **K2 Wayback** (przelotka/grommet w dziobie) oraz **Ski Trab Maestro.2 / Magico.2** (system Attivo: wycięcia na dziobie i piętce).
- **Typowe proporcje:** `tp ≈ 0.13`, `wp ≈ 0.54`, `ap ≈ 0.95` *(estimated — długi przód do torowania śladu, cofnięty punkt montażu np. Atomic Backland ~ `-12 cm` od środka, niemal płaska piętka z wycięciem pod fokę)*.
- **Typowe wymiary:** skimo race `64–76 mm` w talii (`93–107 mm` przód), klasyczny skitour `80–100 mm` w talii, freetour `95–108 mm`, długość `148–185 cm`, długie promienie `16–24 m`.

| Model | Sezon | Długość | Tip–Waist–Tail | Promień | System zaczepu fok | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Atomic Backland 85 | 2025 | 172 cm | 120–85.5–108 mm | 16.2 m | Frezowany *tip notch* + płaska piętka | [xspo.com](https://www.xspo.com/atomic-backland-85-177691) |
| Blizzard Zero G 95 | 2025 | 178 cm | 127–94–111 mm | 22.0 m | Klasyczny dziób + *tail notch* na piętce | [xspo.com](https://www.xspo.com/blizzard-zero-g-95-orange-75791) |
| Dynafit Blacklight 88 | 2025 | 172 cm | 122–87–110 mm | 18.5 m | *Tip notch/slot* + *tail notch* | [dynafit.com](https://www.dynafit.com/blacklight-88-touring-ski-men-08-0000048492) |
| Black Crows Orb Freebird | 2025 | 173 cm | 126–90–111 mm | 18.0 m | Dziób early-rise + *tail notch* | [skitourguru.com](https://skitourguru.com/en/equipment/detail/21854-black-crows-orb-freebird) |
| Fischer Transalp 86 CTI | 2025 | 169 cm | 116–86–104 mm | ~19 m | Otwór/szczelina *Fast-Fix* + płaski tył | [fischersports.com](https://www.fischersports.com/pl_pl/transalp-86-cti/9002972892974) |
| K2 Wayback 88 | 2023 | 174 cm | 121–88–109 mm | ~17.5 m | Otwór *Skin Grommet* z przodu + *tail notch* | [snowcountry.eu](https://www.snowcountry.eu/23-k2-wayback-88.html) |

### 3.9. Narty juniorskie oraz porównanie nart damskich

#### Narty dziecięce / juniorskie
- **Kształt z góry:** W zdecydowanej większości klasyczny kształt trasowy (`round` / `round` lub `round` / `flat`), a u starszych dzieci pojawiają się też juniorskie twin-tipy (np. Armada ARV 84, Faction Prodigy 0).
- **Typowe proporcje:** `tp ≈ 0.09`, `wp ≈ 0.53`, `ap ≈ 0.95` *(estimated)*.
- **Typowe wymiary:** długość **`70–160 cm`** (dlatego konfigurator nie powinien blokować wartości `<100 cm`!), przód `84–117 mm`, środek `63–85 mm`, tył `69–109 mm`.

| Model | Sezon | Długość | Tip–Waist–Tail | Promień | Zakres długości serii | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Atomic Redster J2 | 2026 | 120 cm | 108–68–89 mm | 9.0 m | 70–150 cm (70 cm: `84-63-69.5`) | [atomic.com](https://www.atomic.com/en-int/products/redster-j2-100-120-c-5-gw-aa7233-202600) |
| Rossignol Hero Junior | 2025 | 130 cm | 107–68–94 mm | 10.0 m | 100–150 cm | [pick-a-ski.com](https://www.pick-a-ski.com/en/reviews/rossignolherojr) |
| Völkl Racetiger Jr | 2025 | 130 cm | 109–69–88 mm | 11.2 m | 80–160 cm | [volkl.com](https://volkl.com/en-at/p/racetiger-jr-red-vmotion-skis-2025) |
| Armada ARV 84 (junior twin) | 2025 | 150 cm | 117–84–109 mm | 11.6 m | 143–171 cm | [xspo.com](https://www.xspo.com/armada-arv-84-143833) |

#### Czy narty damskie mają inne kształty?
**Nie — pod kątem okleiny z góry nie wymagają osobnej kategorii kształtu.** Porównania konstrukcyjne (Blizzard Black Pearl vs Anomaly/Brahma, Nordica Santa Ana vs Enforcer, Atomic Cloud/Maven vs Redster/Maverick) pokazują, że:
- zarys 2D jest przeskalowany do krótszych długości (`145–176 cm`) o lżejszym rdzeniu i cieńszych warstwach tytanalu;
- punkt montażu wiązań jest często przesunięty o ok. `0,5–1 cm` do przodu względem odpowiednika męskiego;
- w rzucie z góry należą dokładnie do kategorii `Na trasę / Carving` (Atomic Cloud C12, Rossignol Nova 10) albo `All-Mountain` (Blizzard Black Pearl 88, Elan Wildcat 82 Ti).

### 3.10. Kształty rzadkie, niszowe i historyczne (czego nie eksponować osobno)
1. **Asymetryczne narty lewa/prawa (Elan Amphibio, np. Wingman 86 Ti, Wildcat 82 Ti):** Mają różny profil rockera na krawędzi wewnętrznej (camber) i zewnętrznej (rocker), jednak w rzucie z góry obrys jest symetryczny względem osi wzdłużnej — okleina pasuje z tych samych danych wymiarowych. Wyjątkiem są nieliczne narty o asymetrycznych końcówkach (np. wczesne generacje Black Crows Nocta lub G3 Synapse), gdzie weryfikacja ze zdjęcia z góry rozwiązuje temat.
2. **5-punktowe taliowanie (np. historyczne Rossignol Soul 7 / Dynastar Cham):** Rozpropagowane w latach 2013–2019 przez mocne cofnięcie najszerszych punktów dziobu i piętki (taper). Dziś stanowi standard konstrukcyjny kategorii `Freeride` i `Powder`.
3. **Reverse sidecut („banana”, np. Volant Spatula z 2001 r., Armada ARG II UL `125-135-120`):** Środek szerszy niż dziób i piętka. Skrajna nisza puchowa — obsługiwana przez kategorię `Powder` po zdjęciu blokady `tip <= waist` / `tail <= waist`.
4. **Blunt / ścięty czubek dziobu:** Spotykany miejscami w nartach freeride/all-mountain (lub z nakładką ochronną w nartach race/rental), ale z punktu widzenia wyboru klienta nie wymaga osobnego przycisku — dokładny zarys dziobu Ödzzi weryfikuje ze zdjęcia z góry.

---

## 4. Szczegółowa analiza kategorii snowboardów

W przeciwieństwie do nart, o kształcie deski snowboardowej decydują cztery główne cechy w rzucie z góry: symetria szerokości (`Nose` vs `Tail`), proporcja długości nosa do ogona, przesunięcie wiązań (`Setback`) oraz ewentualne rozcięcie (jaskółczy ogon lub podział wzdłużny w splitboardzie).

### 4.1. True Twin (symetryczna park / freestyle)
- **Geometria:** Identyczna szerokość nosa i ogona (`Nose == Tail`), identyczna długość końcówek, `Setback = 0 mm`. Często spotyka się lekko ścięte / kwadratowe końce (**blunt tips**, np. Salomon Huck Knife, CAPiTA D.O.A.) dla obniżenia masy bezwładnościowej przy obrotach.
- **Typowe proporcje:** `tp ≈ 0.12`, `wp = 0.50`, `ap ≈ 0.88` *(estimated z Effective Edge)*.
- **Typowe wymiary:** długość `144–162 cm`, szerokość nosa/ogona `283–312 mm`, talia `242–268 mm` (`Wide`: `259–268 mm`).

| Model | Sezon | Długość | Nose–Waist–Tail | Setback | Effective Edge / Contact | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| CAPiTA D.O.A. | 2027 | 154 cm | 295–250–295 mm | 0 mm | Eff. Edge 1177 mm | [capitasnowboarding.com](https://eu.capitasnowboarding.com/products/capita-d-o-a-mens-snowboard-2027) |
| Salomon Huck Knife | 2026 | 156 cm | 295–255–295 mm | 0 mm | Eff. Edge ~1160 mm | [salomon.com](https://www.salomon.com/en-us/product/huck-knife-li1304) |
| Burton Good Company | 2026 | 155 cm | 293.7–252–293.7 mm | 0 mm | Eff. Edge 1155 mm / Run. 1110 mm | [burton.com](https://eu.burton.com/en-gr/products/burton-good-company-camber-snowboard-235951) |
| Lib Tech Skate Banana | 2025 | 156 cm | 295–255–295 mm | 0 mm | Contact 1170 mm | [lib-tech.com](https://www.lib-tech.com/skate-banana) |

### 4.2. Directional Twin (wszechstronna all-mountain)
- **Geometria:** Szerokość nosa i ogona w danych katalogowych jest równa (lub różni się minimalnie), natomiast nos jest nieznacznie dłuższy niż ogon (np. Jones Mountain Twin 157: `Tip Length 23.5 cm` vs `Tail Length 22.5 cm`) i/lub inserty wiązań mają mały setback `10–20 mm`.
- **Typowe proporcje:** `tp ≈ 0.13`, `wp ≈ 0.51`, `ap ≈ 0.87` *(estimated)*.
- **Typowe wymiary:** długość `149–166 cm`, nos/ogon `288–315 mm`, talia `244–267 mm`.

| Model | Sezon | Długość | Nose–Waist–Tail | Setback | Uwagi geometryczne | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Burton Custom Camber | 2026 | 156 cm | 294.3–252–294.3 mm | 12.5 mm | Eff. Edge 1195 mm, Run. 1145 mm | [burton.com](https://www.burton.com/en-us/products/mens-burton-custom-camber-snowboard-106881) |
| Salomon Assassin | 2025 | 156 cm | 293–253–293 mm | 0 mm | Eff. Edge 1180 mm, dłuższy nos (~245 mm) | [sportsbasement.com](https://www.sportsbasement.com/products/assassin-5) |
| Jones Mountain Twin | 2026 | 157 cm | 300–254–300 mm | 20 mm | Tip 23.5 cm, Tail 22.5 cm, blunt tips | [jonessnowboards.com](https://www.jonessnowboards.com/products/mens-mountain-twin-snowboard) |
| Nitro Team | 2026 | 155 cm | 297–254–297 mm | 15 mm | Eff. Edge 1160 mm | [nitrosnowboards.com](https://www.nitrosnowboards.com/products/team-snowboard-1) |

### 4.3. Directional i 4.4. Tapered Directional / Volume-Shifted
W praktyce niemal wszystkie współczesne deski kierunkowe (zarówno klasyczne freeride jak **Jones Flagship** czy **Burton Hometown Hero**, jak i szerokie, krótsze deski *volume-shifted* jak **Lib Tech Orca**, **K2 Excavator**, **Salomon Dancehaul**, **Jones Mind Expander**) mają **zwężenie ku ogonowi (taper)** od `8` do `22 mm` (`Nose > Tail`), wyraźnie dłuższy nos niż ogon oraz setback `19–64 mm` (lub wycentrowany stance na krótkiej efektywnej krawędzi przy długim nosie jak w Dancehaul/Mind Expander).
- **Różnica między klasycznym Directional a Tapered Volume-Shifted:**
  - *Klasyczne Directional / Freeride:* standardowa długość `151–169 cm`, talia `243–265 mm`, taper `8–13 mm` (np. Flagship `13 mm`, Hometown Hero `12 mm`), nos `32–33 cm`, ogon `18–19 cm`.
  - *Tapered Directional / Volume-Shifted:* jedzie się krótszą deską (`139–162 cm`, krótsza o `3–6 cm`), szerszą w talii (`250–270 mm`) i z większym taperem `10–20 mm` (np. Excavator `20 mm`, Orca `11 mm`, Mind Expander `10–20 mm` z nosem aż `40 cm`!).
- **Dlaczego w pickerze warto je scalić w jedną kategorię (`sb_directional`):** Z perspektywy klienta obie grupy wyglądają wyraźnie kierunkowo (dłuższy i szerszy przód, krótszy i węższy tył bez wycięcia swallowtail), a dokładne proporcje długości i szerokości klient i tak podaje w polach liczbowych (`length`, `tip`, `waist`, `tail`).
- **Typowe proporcje:** `tp ≈ 0.18`, `wp ≈ 0.55`, `ap ≈ 0.89` *(estimated z danych Jones Flagship / Mind Expander / Burton Hometown Hero)*.

| Model | Podtyp | Sezon | Długość | Nose–Waist–Tail | Setback | Szczegóły | Źródło |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Jones Flagship | Directional Freeride | 2026 | 158 cm | 294–249–281 mm | 20 mm | Contact 1066 mm, Tip 32.7 cm / Tail 18.7 cm | [jonessnowboards.com](https://www.jonessnowboards.com/products/mens-flagship-snowboard) |
| Burton FT Hometown Hero | Directional Freeride | 2026 | 156 cm | 300.2–252–288.2 mm | 40 mm | Eff. Edge 1177 mm, Run. 1120 mm, taper 12 mm | [burton.com](https://www.burton.com/en-au/products/burton-family-tree-hometown-hero-camber-snowboard-222451) |
| CAPiTA BSOD | Directional All-Mtn | 2027 | 159 cm | 300–259–299 mm | 20 mm | Eff. Edge 1221 mm, płaski ogon *Flat Kick* | [capitasnowboarding.com](https://eu.capitasnowboarding.com/products/capita-the-black-snowboard-of-death-mens-snowboard-2027) |
| Lib Tech T.Rice Orca | Tapered Volume-Shifted | 2026 | 153 cm | 316–267–305 mm | 64 mm | Contact 1100 mm, krótki *Whale Tail* | [lib-tech.com](https://www.lib-tech.com/orca) |
| K2 Excavator | Tapered Volume-Shifted | 2026 | 154 cm | 318–264–298 mm | 19 mm | Eff. Edge 1150 mm, taper 20 mm | [melbournesnowboard.com.au](https://www.melbournesnowboard.com.au/pages/k2-excavator-size-chart) |
| Salomon Dancehaul | Tapered Volume-Shifted | 2026 | 152 cm | 312–264–300 mm | 0 mm* | Eff. Edge 1180 mm, długi nos, taper 12 mm | [salomon.com](https://www.salomon.com/en-us/product/dancehaul-li1299) |
| Jones Mind Expander | Tapered Powder/Surf | 2025 | 154 cm | 300–256–280 mm | 0 mm* | Tip 40.0 cm / Tail 20.0 cm, blunt nose | [jonessnowboards.com](https://ca.jonessnowboards.com/products/mind-expander-snowboard-2025) |

*\*0 mm setback liczony względem efektywnej krawędzi przy bardzo długim nosie i krótkim ogonie.*

### 4.5. Swallowtail / Powder (jaskółczy ogon)
- **Geometria:** Szeroki, długi przód (np. Jones Storm Chaser 152 ma nos `38.5 cm`, czyli aż `25.3%` długości deski!) oraz bardzo krótki, zwężany tył (`13.5 cm`) rozcięty głębokim wcięciem V (`swallowtail` / `fishtail`). Wiele modeli jest mocno *volume-shifted* i bardzo szerokich (`253–287 mm` w talii, do `333 mm` na nosie).
- **Typowe proporcje:** `tp ≈ 0.21`, `wp ≈ 0.58`, `ap ≈ 0.91` *(estimated z Jones Storm Chaser i Burton Fish 3D)*.
- **Typowe wymiary:** długość `138–165 cm`, nos `284–333 mm`, talia `240–287 mm`, ogon `273–311 mm`.

| Model | Sezon | Długość | Nose–Waist–Tail | Setback | Szczegóły | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Jones Storm Chaser | 2026 | 152 cm | 322.4–275–302.4 mm | 20 mm | Tip 38.5 cm, Tail 13.5 cm, Eff. Edge 1070 mm | [boardom.co](https://boardom.co/library/snowboards/jones/storm-chaser/2025-2026) |
| Nitro Squash | 2026 | 156 cm | 299–253–293 mm | 25 mm | Eff. Edge 1120 mm | [melbournesnowboard.com.au](https://www.melbournesnowboard.com.au/pages/nitro-squash-size-chart) |
| Salomon HPS Wolle Nyvelt Fish | 2026 | 157 cm | 316–264–296 mm | 15 mm | Taper 20 mm, krótki jaskółczy ogon | [salomon.com](https://www.salomon.com/en-us/product/hps-wolle-nyvelt-fish-li1569) |
| Burton FT Territory Manager | 2025 | 154 cm | 299.7–255–291.7 mm | 25 mm | Eff. Edge 1140 mm, Run. 1080 mm | [boynecountrysports.com](https://boynecountrysports.com/products/burton-mens-ft-territory-manager-snowboard) |
| Burton Fish 3D | 2025 | 156 cm | 315.3–260–285.3 mm | 50 mm | Eff. Edge 1095 mm, Run. 990 mm, taper 30 mm | [funwind.com.pl](https://funwind.com.pl/pages/3d-fish-directional-flat-top-snowboard-size-chart) |

### 4.6. Splitboard (deska dzielona wzdłuż na pół!)
- **Kluczowa cecha dla okleiny Ödzzi:** Z zewnątrz splitboard ma obrys zbliżony głównie do desek **Directional** (lub Tapered Directional / Swallowtail w modelach puchowych), jednak **jest fabrycznie rozcięty przez środek na dwie połówki przypominające narty**.
- **Wymagania produkcyjne:** Okleina nie może być jednym pełnym arkuszem — musi zostać wycięta jako **dwa osobne elementy (lewa i prawa połówka)** z bezpiecznym cofnięciem od krawędzi zewnętrznych i **wewnętrznych krawędzi stalowych**, a dodatkowo na topsheecie znajdują się otwory montażowe pod interfejs tourowy oraz klipsy na nosie, ogonie i środku (np. Karakoram / Union / Voile).
- **Typowe proporcje:** `tp ≈ 0.18`, `wp ≈ 0.55`, `ap ≈ 0.89` *(estimated z Jones Solution Split 158: Tip 32.7 cm, Tail 18.7 cm, Eff. Edge 1176 mm)*.
- **Typowe wymiary:** długość `146–168 cm`, nos `280–323 mm`, talia `238–270 mm`, ogon `274–317 mm`.

| Model | Sezon | Długość | Nose–Waist–Tail | Setback | Uwagi | Źródło |
| :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| Jones Solution Splitboard | 2026 | 158 cm | 294–249–281 mm | 20 mm | Tip 32.7 cm, Tail 18.7 cm, Eff. Edge 1176 mm | [jonessnowboards.com](https://www.jonessnowboards.com/products/mens-solution-splitboard) |
| Burton FT Hometown Hero Split | 2025 | 158 cm | 304.9–256–292.9 mm | 40 mm | Eff. Edge 1197 mm, Run. 1140 mm, taper 12 mm | [backcountryskiingcanada.com](https://www.backcountryskiingcanada.com/Burton-Family-Tree-Hometown-Hero-Camber-Splitboard) |
| CAPiTA Neo Slasher Split | 2023 | 158 cm | 305–256–283 mm | 12.7 mm | Taper 22 mm | [splitboards.eu](https://www.splitboards.eu/english/splitboards/capita/976/capita-neo-slasher-splitboard-22/23) |
| K2 Marauder Split | 2025 | 159 cm | 298–250–294 mm | 19 mm | Tapered directional split | [k2snow.com](https://k2snow.com/en-us/p/marauder-unisex-splitboard-package-b2302002) |
| Salomon HPS Taka Split 2.0 | 2026 | 158 cm | 307–259–295 mm | 0 mm* | Tapered directional (12 mm taper) | [salomon.com](https://www.salomon.com/en-gb/product/hps-taka-split-2-0-li3550) |

---

## 5. Rekomendowany picker dla strony produktu Ödzzi

Zamiast pytać laika o geometrię dziobu i piętki, proponujemy **8 rozpoznawalnych typów nart + opcję awaryjną „Nie wiem” (razem 9 kafelków)** oraz **5 typów snowboardów + opcję „Nie wiem” (razem 6 kafelków)**. Pełne dane maszynowe zapisano w [ski-shapes.json](./ski-shapes.json).

### 5.1. Rekomendowana lista dla NART (8 typów + „Nie wiem”)

1. **`ski_race` — Race / Slalom i Gigant (SL / GS)**
   - *Opis dla klienta:* Masz wąskie, sztywne narty do szybkiej jazdy ciętym łukiem po przygotowanym, twardym stoku (często z napisem SL, GS, Worldcup, Redster S9/G9, RC4, Hero).
   - *Jak rozpoznać ze zdjęcia:* Bardzo wąski środek (`65–71 mm`), płynnie zaokrąglony dziób i niemal prosto ścięty, płaski tył.
   - *Przykłady:* Atomic Redster S9, Head Worldcup Rebels e-SL, Völkl Racetiger GS, Rossignol Hero Elite LT Ti.
2. **`ski_piste` — Na trasę / Carving rekreacyjny**
   - *Opis dla klienta:* Masz klasyczne narty na przygotowane stoki, przyjaźniejsze niż modele sportowe (np. Head Supershape, Rossignol Forza/Nova, Atomic Cloud, Salomon S/Max).
   - *Jak rozpoznać ze zdjęcia:* Wąska talia (`68–77 mm`), wyraźnie szeroki i zaokrąglony dziób oraz płaski lub lekko zaoblony na rogach tył.
   - *Przykłady:* Rossignol Forza 70° V-Ti, Head Supershape e-Speed, Salomon S/Max 12, Atomic Cloud C12.
3. **`ski_allmountain` — All-Mountain (trasa i miękki śnieg)**
   - *Opis dla klienta:* Masz uniwersalne narty na cały dzień i zmienne warunki na stoku — ani całkiem wąskie na lód, ani bardzo szerokie do głębokiego puchu (talia ok. 78–92 mm).
   - *Jak rozpoznać ze zdjęcia:* Średnio szeroki środek (`80–90 mm`), zaokrąglony dziób i łagodnie zaokrąglony lub lekko ścięty tył.
   - *Przykłady:* Blizzard Anomaly 88, Atomic Maverick 88 Ti, Elan Wingman 86 Ti, Blizzard Black Pearl 88.
4. **`ski_park` — Park / Freestyle (Twin Tip)**
   - *Opis dla klienta:* Masz narty do snowparku, skoków, jazdy tyłem i zabawy na stoku — przód i tył są podniesione do góry i mają bardzo zbliżoną szerokość.
   - *Jak rozpoznać ze zdjęcia:* Zaokrąglony, podgięty do góry dziób i niemal równie szeroka, podgięta piętka (różnica między przodem a tyłem zwykle tylko `4–9 mm`).
   - *Przykłady:* Armada ARV 94, Line Chronic 94, Faction Prodigy 1, Völkl Revolt 96.
5. **`ski_freeride` — Freeride / Szerokie All-Mountain (94–115 mm)**
   - *Opis dla klienta:* Masz szerokie narty do jazdy poza trasami, w rozjeżdżonym śniegu i w świeżym opadzie — szersze w środku niż zwykłe narty trasowe.
   - *Jak rozpoznać ze zdjęcia:* Wyraźnie szeroki środek (`94–115 mm`), dziób zaczyna się wcześniej zwężać ku czubkowi (taper), a tył jest zaokrąglony lub lekko podniesiony (węższy od przodu o `10–18 mm`).
   - *Przykłady:* Nordica Enforcer 94, Völkl M6 Mantra, Black Crows Atris, Blizzard Rustler 11.
6. **`ski_powder` — Powder / Głęboki puch (Pin / Swallowtail)**
   - *Opis dla klienta:* Masz bardzo szerokie narty typowo do głębokiego puchu (od 115 mm pod butem w górę) — często z mocno zwężanym dziobem i ostrym (pintail) albo rozciętym (jaskółczym) tyłem.
   - *Jak rozpoznać ze zdjęcia:* Masywny, szeroki obrys z cofniętym najszerszym punktem dziobu; tył mocno zwęża się w szpic (pintail) lub ma wycięcie V (swallowtail).
   - *Przykłady:* Line Pescado, Black Crows Nocta, Armada ARV 116 JJ UL, K2 Pon2oon.
7. **`ski_touring` — Skitour / Skimo (wycięcie pod foki)**
   - *Opis dla klienta:* Masz lekkie narty do podchodzenia na fokach (skitour / freetour / skialpinizm), z charakterystycznym wcięciem lub zaczepem pod foki na piętce (a czasem także na dziobie).
   - *Jak rozpoznać ze zdjęcia:* Na końcu piętki widać małe wycięcie (notch) pod klamrę foki; część modeli ma też wąską szczelinę lub otwór na dziobie.
   - *Przykłady:* Atomic Backland 85, Blizzard Zero G 95, Dynafit Blacklight 88, Black Crows Orb Freebird.
8. **`ski_junior` — Narty dziecięce / juniorskie**
   - *Opis dla klienta:* Masz krótkie narty dla dziecka lub nastolatka (zwykle 70–150 cm długości), wyraźnie węższe i krótsze niż narty dorosłych.
   - *Jak rozpoznać ze zdjęcia:* Mała długość (poniżej `150–160 cm`), smukły obrys trasowy lub juniorski twin-tip.
   - *Przykłady:* Atomic Redster J2, Rossignol Hero Junior, Völkl Racetiger Jr, Armada ARV 84.
9. **`ski_unknown` — Nie wiem — dopasujcie ze zdjęcia**
   - *Opis dla klienta:* Nie jesteś pewien, do jakiego typu należą Twoje narty? Wybierz tę opcję i wgraj zdjęcie nart z góry (albo podeślij je mailem) — dobierzemy właściwy obrys przed wycięciem.

### 5.2. Rekomendowana lista dla SNOWBOARDÓW (5 typów + „Nie wiem”)

1. **`sb_twin` — Twin / Freestyle (symetryczna)**
   - *Opis dla klienta:* Deska w 100% symetryczna do parku i jazdy w obie strony — wiązania dokładnie na środku.
   - *Jak rozpoznać ze zdjęcia:* Przód i tył są identycznej długości, szerokości i kształtu (lustrzane odbicie).
   - *Przykłady:* CAPiTA D.O.A., Salomon Huck Knife, Burton Good Company, Lib Tech Skate Banana.
2. **`sb_directional_twin` — Directional Twin (wszechstronna all-mountain)**
   - *Opis dla klienta:* Najpopularniejsza jedna deska do wszystkiego — wygląda niemal symetrycznie, ale ma lekko dłuższy nos lub minimalne przesunięcie wiązań do tyłu (`1–2 cm`).
   - *Jak rozpoznać ze zdjęcia:* Przód i tył mają tę samą szerokość (lub różnią się max o `1–3 mm`), ale od wiązań do nosa jest nieco dalej niż do ogona.
   - *Przykłady:* Burton Custom Camber, Salomon Assassin, Jones Mountain Twin, Nitro Team.
3. **`sb_directional` — Directional / Freeride i Carving (kierunkowa / zwężana)**
   - *Opis dla klienta:* Deska do jazdy na krawędzi, w terenie lub krótka i szeroka (*volume-shifted*) — ma wyraźnie dłuższy i szerszy przód niż tył.
   - *Jak rozpoznać ze zdjęcia:* Nos jest szerszy o ok. `8–22 mm` i wyraźnie dłuższy niż krótszy, węższy lub ścięty tył; wiązania cofnięte ku tyłowi.
   - *Przykłady:* Jones Flagship, Burton Hometown Hero, Lib Tech T.Rice Orca, K2 Excavator.
4. **`sb_swallowtail` — Swallowtail / Powder (jaskółczy ogon)**
   - *Opis dla klienta:* Deska do głębokiego puchu lub surfowego carvingu z szerokim przodem i głębokim wycięciem w ogonie.
   - *Jak rozpoznać ze zdjęcia:* Wyraźne głębokie rozcięcie V na samym końcu ogona (dwa rogi) i długi, szeroki przód.
   - *Przykłady:* Jones Storm Chaser, Nitro Squash, Salomon HPS Wolle Nyvelt Fish, Burton Territory Manager.
5. **`sb_splitboard` — Splitboard (deska dzielona wzdłuż na pół)**
   - *Opis dla klienta:* Deska skiturowa rozcięta fabrycznie wzdłuż na dwie połówki — okleina jest wycinana jako 2 osobne elementy pod wewnętrzne krawędzie i klipsy.
   - *Jak rozpoznać ze zdjęcia:* Przez środek deski biegnie rozcięcie z dwiema stalowymi krawędziami wewnętrznymi oraz metalowe zaczepy spinające.
   - *Przykłady:* Jones Solution Splitboard, Burton Hometown Hero Split, CAPiTA Neo Slasher Split, K2 Marauder Split.
6. **`sb_unknown` — Nie wiem — dopasujcie ze zdjęcia**
   - *Opis dla klienta:* Nie wiesz, jaki kształt ma Twoja deska? Prześlij zdjęcie z góry, a dobierzemy szablon przed wycięciem.

---

## 6. Co usunąć, scalić lub zmienić względem obecnych kształtów

### Narty (obecne 8 kształtów -> nowe 8 + 1 fallback)

| Obecny kształt (`odzzi-ski-config.js`) | Decyzja | Uzasadnienie i mapowanie na nowy picker |
| :--- | :--- | :--- |
| `round` (*Zaokrąglony przód i tył*) | **Przekształcić** | Przenieść na kategorię **`ski_allmountain`** (*All-Mountain*) + dodać **`ski_junior`** (*Dziecięce / juniorskie*). |
| `round_flat` (*Zaokrąglony przód, płaski tył*) | **Rozdzielić / nazwać użytkowo** | Rozdzielić na dwie czytelne grupy: **`ski_race`** (*Race SL/GS*) i **`ski_piste`** (*Na trasę / Carving*). |
| `round_twin` (*Twin zaokrąglony*) | **Przemianować** | Zmienić na **`ski_park`** (*Park / Freestyle Twin Tip*) — klienci rozpoznają „Twin Tip / Park”, nie „twin zaokrąglony”. |
| `freeride_twin` (*Freeride twin*) | **Scalić** | Scalić z kierunkowymi szerokimi nartami w jedną kategorię **`ski_freeride`** (*Freeride / Szerokie All-Mountain 94–115 mm*). Różnice między twin a kierunkową piętką precyzuje `tail` + zdjęcie z góry. |
| `tapered` (*Zwężany przód i tył*) | **Scalić** | Klienci nie odróżniają „zwężany przód i tył” od `freeride_twin` / `allmountain` — rozdzielić między **`ski_freeride`** i **`ski_powder`**. |
| `tapered_flat` (*Zwężany przód, płaski tył*) | **Usunąć / scalić** | Jako osobny przycisk myli (wiele nart Enforcer/Mantra ma delikatny taper + płasko-zaoblony tył); wchłonięte przez **`ski_freeride`** i **`ski_allmountain`**. |
| `tapered_pin` (*Zwężany przód, ostry tył (pin)*) | **Scalić** | Zbyt rzadkie (<1% nart) jako osobny kafelek; wchłonięte przez **`ski_powder`** (*Powder / Głęboki puch — Pin / Swallowtail*). |
| `notched` (*Wcięty przód i tył*) | **Zastąpić** | Zastąpić przez **`ski_touring`** (*Skitour / Skimo — wycięcie pod foki*), poprawiając rysunek SVG z podwójnego głębokiego wycięcia na realistyczne wcięcie piętki (z opcjonalną szczeliną na dziobie). |
| *(brak)* | **Dodać** | Dodać **`ski_junior`** (od `70 cm`) oraz **`ski_unknown`** (*Nie wiem — dopasujcie ze zdjęcia*). |

### Snowboardy (obecne 4 kształty -> nowe 5 + 1 fallback)

| Obecny kształt (`odzzi-ski-config.js`) | Decyzja | Uzasadnienie i mapowanie na nowy picker |
| :--- | :--- | :--- |
| `twin` (*Twin symetryczny*) | **Zachować + doprecyzować** | Zmienić na **`sb_twin`** (*Twin / Freestyle*) z jasnym opisem symetrii i setback `0 mm`. |
| `directional_twin` (*Directional twin*) | **Zachować + uprościć opis** | Zmienić na **`sb_directional_twin`** (*Directional Twin — wszechstronna all-mountain*). |
| `directional` (*Directional kierunkowy*) | **Rozszerzyć opis** | Zmienić na **`sb_directional`** (*Directional / Freeride i Carving*), obejmując zarówno klasyczne deski freeride, jak i krótkie, szerokie deski *tapered / volume-shifted* (Orca, Excavator, Dancehaul). |
| `swallowtail` (*Swallowtail / powder*) | **Zachować + poprawić proporcje** | Zmienić na **`sb_swallowtail`** z realistycznymi proporcjami (`tp ≈ 0.21, wp ≈ 0.58, ap ≈ 0.91` zamiast `0.17 / 0.56 / 0.90`). |
| *(brak)* | **Dodać (krytyczne!)** | Dodać **`sb_splitboard`** (*Splitboard — deska dzielona wzdłuż na pół*), aby uniknąć zamawiania 1-częściowych arkuszy na deski split. |
| *(brak)* | **Dodać** | Dodać **`sb_unknown`** (*Nie wiem — dopasujcie ze zdjęcia*). |

---

## 7. Spis głównych źródeł

- **Metodologia pomiaru geometrii nart i definicje taper/rocker/contact length:**
  - SoothSki — Ski Comparison & Geometry Metrics: https://soothski.com/compare/
  - SoothSki — Ski Geometry & Taper Analysis: https://soothski.com/elite-skiing/2021/head-e-race-pro-vs-atomic-redster-x9-revo-vs-fisher-rc4-worldcup/
  - Blister Review / Ski Geometry & Sidecut Basics (via Powder7 & Evo): https://www.evo.com/guides/how-to-choose-skis-size-chart-and-buying-guide
- **Producenci i katalogi nart:**
  - Atomic (Redster S9, Cloud C12, Redster J2, Backland 85): https://www.atomic.com/en-ca/products/redster-s9-revoshock-s-i-12-gw-aa7218-202600 | https://www.atomic.com/en-int/products/cloud-c12-revoshock-c-m-10-gw-aa7186-202600 | https://www.atomic.com/en-int/products/redster-j2-100-120-c-5-gw-aa7233-202600
  - Rossignol (Forza 70°, Hero Elite LT Ti, Hero ST Ti, Sender Free 118): https://www.rossignol.com/pl-en/rossignol-forza-70-ti--master-r22-skis-RAOPR01000.html | https://www.rossignol.com/gb-en/hero-lt-ti-skis-RAPSE01000.html
  - Blizzard (Anomaly 88, Black Pearl 88, Rustler 11, Zero G 95): https://www.blizzard-tecnica.com/pl/en/collection/men/skis/anomaly/anomaly-88-2 | https://www.blizzard-tecnica.com/cs/en/collection/women/skis/black-pearl/black-pearl-88-2 | https://www.blizzard-tecnica.com/pl/en/collection/men/skis/rustler/rustler-11
  - Salomon (S/Max 12, QST 106, MTN 86): https://www.salomon.com/en-us/product/qst-106-almond-milk-li8133 | https://www.salomon.com/en-us/product/mtn-86-carbon-li8310
  - Völkl (Revolt 96, Racetiger Jr, M6 Mantra): https://volkl.com/en-us/p/revolt-96-skis-v2610156 | https://volkl.com/en-at/p/racetiger-jr-red-vmotion-skis-2025
  - Elan (Wingman 86 Ti, Wildcat 82 Ti): https://elansports.com/en-pl/products/wingman-86-ti | https://elansports.com/en-si/products/wildcat-82-ti
  - Armada (ARV 94, ARV 116 JJ UL, ARG II UL, ARV 84): https://www.armadaskis.com/en-ca/shop/product/arv-94-ra0654.html | https://www.snowcountry.eu/25-armada-arg-ii-ul.html
  - Line (Chronic 94, Pescado, Sakana): https://lineskis.com/en-us/p/chronic-94-skis-ln261773 | https://www.skiessentials.com/2026-ski-test/skis/2026-line-pescado | https://www.snowcountry.eu/24-line-sakana.html
  - Faction (Prodigy 1): https://factionskis.com/en-ch/products/prodigy-1-capsule-ski
  - Black Crows (Atris, Nocta, Orb Freebird): https://www.xspo.com/black-crows-atris-176711 | https://www.evo.com/blogs/reviews/black-crows-nocta-skis | https://skitourguru.com/en/equipment/detail/21854-black-crows-orb-freebird
  - Nordica (Enforcer 94): https://www.evo.com/blogs/reviews/nordica-enforcer-94-skis
  - Fischer (Ranger 102, Transalp 86 CTI, RC4 Worldcup SC): https://www.fischersports.com/pl_pl/transalp-86-cti/9002972892974 | https://www.freeskier.com/gear/ranger-102-2026
  - Dynafit & Ski Trab (Blacklight 88, DNA Pro, Maestro.2): https://www.dynafit.com/blacklight-88-touring-ski-men-08-0000048492 | https://www.dynafit.com/dna-pro-touring-ski-unisex-08-0000049704 | https://skimo.co/ski-trab-maestro
  - K2 (Pon2oon, Mindbender 99Ti, Wayback 88): https://k2snow.com/en-ca/p/pon2oon-mens-skis-2023 | https://www.snowcountry.eu/26-k2-mindbender-99-ti.html | https://www.snowcountry.eu/23-k2-wayback-88.html
  - Head (Worldcup Rebels e-SL, Supershape e-Speed): https://www.snowcountry.eu/24-head-worldcup-rebels-e-sl.html | https://www.pick-a-ski.com/en/reviews/headsupershapeespeed
- **Producenci i katalogi snowboardów:**
  - Burton (Custom, Good Company, Hometown Hero, Hometown Hero Split, Territory Manager, Fish 3D): https://www.burton.com/en-us/products/mens-burton-custom-camber-snowboard-106881 | https://eu.burton.com/en-gr/products/burton-good-company-camber-snowboard-235951 | https://www.burton.com/en-au/products/burton-family-tree-hometown-hero-camber-snowboard-222451 | https://www.backcountryskiingcanada.com/Burton-Family-Tree-Hometown-Hero-Camber-Splitboard
  - Jones (Mountain Twin, Flagship, Mind Expander, Storm Chaser, Solution Split): https://www.jonessnowboards.com/products/mens-mountain-twin-snowboard | https://www.jonessnowboards.com/products/mens-flagship-snowboard | https://ca.jonessnowboards.com/products/mind-expander-snowboard-2025 | https://boardom.co/library/snowboards/jones/storm-chaser/2025-2026 | https://www.jonessnowboards.com/products/mens-solution-splitboard
  - CAPiTA (D.O.A., BSOD, Mercury, Neo Slasher Split): https://eu.capitasnowboarding.com/products/capita-d-o-a-mens-snowboard-2027 | https://eu.capitasnowboarding.com/products/capita-the-black-snowboard-of-death-mens-snowboard-2027 | https://www.splitboards.eu/english/splitboards/capita/976/capita-neo-slasher-splitboard-22/23
  - Lib Tech (Skate Banana, T.Rice Orca): https://www.lib-tech.com/skate-banana | https://www.lib-tech.com/orca
  - Salomon (Huck Knife, Assassin, Dancehaul, HPS Wolle Nyvelt Fish, HPS Taka Split 2.0): https://www.salomon.com/en-us/product/huck-knife-li1304 | https://www.salomon.com/en-us/product/dancehaul-li1299 | https://www.salomon.com/en-us/product/hps-wolle-nyvelt-fish-li1569 | https://www.salomon.com/en-gb/product/hps-taka-split-2-0-li3550
  - K2 (Excavator, Marauder Split, Cool Bean): https://www.melbournesnowboard.com.au/pages/k2-excavator-size-chart | https://k2snow.com/en-us/p/marauder-unisex-splitboard-package-b2302002 | https://www.evo.com/products/161699-k2-cool-bean-snowboard-2020
  - Nitro (Team, Squash): https://www.nitrosnowboards.com/products/team-snowboard-1 | https://www.melbournesnowboard.com.au/pages/nitro-squash-size-chart
