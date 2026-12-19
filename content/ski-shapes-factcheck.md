# Weryfikacja przykładów w `ski-shapes.json` (kształty nart i snowboardów)

Data sprawdzenia: 2026-12-19. Sprawdzono wszystkie kategorie z przykładami: **15 kategorii, 52 przykłady** (13 kategorii × 4 przykłady; `ski_unknown` i `sb_unknown` nie mają przykładów).

## Metoda

Dla każdego przykładu sprawdzono:
1. czy model istnieje (i czy rocznik się zgadza),
2. czy wymiary „tip – waist – tail" dla podanej długości mieszczą się w tolerancji **±2 mm** względem danych producenta (strony marek, katalogi, tabele rozmiarów, sporadycznie renomowane sklepy/testy),
3. czy kształt odpowiada kategorii (twin, directional twin, kierunkowa, jaskółczy ogon, splitboard, „wycięcie pod foki" w nartach turowych).

Werdykty:
- **OK** – model, rocznik, długość i wymiary zgodne (mieszczą się w ±2 mm), kształt zgodny z kategorią.
- **OK (uwaga)** – mieszczą się w ±2 mm, ale jest drobna rozbieżność lub nieaktualne źródło; warto poprawić opisowo.
- **BŁĄD** – wymiary poza ±2 mm, zły rocznik lub kształt niezgodny z kategorią.
- **NIE DA SIĘ SPRAWDZIĆ** – brak wiarygodnego źródła.

## Podsumowanie

| Miara | Liczba |
| --- | ---: |
| Przykłady sprawdzone | 52 |
| **OK** (w tym „OK (uwaga)") | **50** (8 z uwagą) |
| **BŁĄD** | **2** |
| NIE DA SIĘ SPRAWDZIĆ | 0 |

---

## 1. ski_race – Race / Slalom i Gigant (SL / GS)

| # | Model (rok, długość) | Deklarowane (tip–waist–tail) | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Atomic Redster S9 Revoshock S (2026, 165 cm) | 118–68–104 | 118–68–104 | OK |
| 2 | Head Worldcup Rebels e-SL (2024, 160 cm) | 122–68–107 | 122–68–107 | OK |
| 3 | Völkl Racetiger GS (2025, 178 cm) | 115–67–98 | 115–67–98 (identyczne dla wszystkich długości) | OK |
| 4 | Rossignol Hero Elite LT Ti (2026, 177 cm) | 120–71–102 | 120–71–102 | OK |

Źródła: atomic.com (karta produktu aa7218-202600), snowcountry.eu (Rebels e-SL 23/24), pick-a-ski.com (Racetiger GS), rossignol.com (Hero Elite LT Ti, tabela „Product Dimensions").

## 2. ski_piste – Na trasę / Carving rekreacyjny

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Rossignol Forza 70 V-Ti / Master (Forza 70 Ti Master R22) (2026, 173 cm) | 134–77–110 | 134–77–110 | OK |
| 2 | Head Supershape e-Speed (2025, 170 cm) | 119–68–102 | 119–68–102 | OK |
| 3 | Salomon S/Max 12 (2025, 170 cm) | 121–72–106 | 121–72–106 (sezon 2025/26) | OK |
| 4 | Atomic Cloud C12 Revoshock C (2026, 160 cm) | 111,5–69–99,5 | 111,5–69–99,5 | OK |

Źródła: rossignol.com (pl-en, „Product Dimensions"), pick-a-ski.com (Supershape e-Speed), snowcountry.eu (S/Max 12), atomic.com (Cloud C12, aa7186-202600).

## 3. ski_allmountain – All-Mountain

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Blizzard Anomaly 88 (2026, 176 cm) | 127,5–88–109,5 | 127,5–88–109,5 (164 → 126,5–88–108,5; 170/176/182/188 → 127,5–88–109,5) | OK |
| 2 | Atomic Maverick 88 Ti (2025, 176 cm) | 124,5–88–109,5 | 124,5–88–109,5 | OK |
| 3 | Elan Wingman 86 Ti (2025, 174 cm) | 132–86–112 | 132–86–112 (174) | OK |
| 4 | Blizzard Black Pearl 88 (2026, 164 cm) | 126,5–88–108,5 | 126,5–88–108,5 (164) | OK |

Źródła: blizzard-tecnica.com (dane per długość dla Anomaly 88 i Black Pearl 88), buchika.com (Maverick 88 Ti), elansports.com (Wingman 86 Ti).

## 4. ski_park – Park / Freestyle (Twin Tip)

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Armada ARV 94 (2026, 178 cm) | 123–94–118 | 123–94–118 | OK |
| 2 | Line Chronic 94 (2026, 178 cm) | 123–94–117 | 123–94–117 | OK |
| 3 | Faction Prodigy 1 (2026, 171 cm) | 120–88–112 | 120–88–112 (171) | OK (uwaga) |
| 4 | Völkl Revolt 96 (2026, 173 cm) | 126–96–117 | 126–96–117 (identyczne dla wszystkich długości) | OK |

Uwagi: **Faction Prodigy 1** – strona źródłowa w JSON prowadzi do wersji „Prodigy 1 Capsule" (SKU `FCSKW27-…`, kolekcja 2027); wymiary 171 cm (120–88–112) się zgadzają, warto tylko zaktualizować opis rocznika/link. Źródła: armadaskis.com, lineskis.com, factionskis.com, volkl.com.

## 5. ski_freeride – Freeride / Szerokie All-Mountain (94–115 mm)

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Nordica Enforcer 94 (2025, 179 cm) | 128–94–116 | 128–94–116 (to samo dla 167–185) | OK |
| 2 | Völkl M6 Mantra (2024, 177 cm) | 135–96–119 | 135–96–119 (identyczne dla wszystkich długości) | OK |
| 3 | Black Crows Atris (2025, 178 cm) | 138–105–122 | 138–105–122 | OK |
| 4 | Blizzard Rustler 11 (2026, 180 cm) | 140–112–130 | 140–112–130 (dane producenta 2026/27, promień 19 m) | OK (uwaga) |

Uwagi: **Blizzard Rustler 11** – potwierdzone przez skionline.eu (dane producenta; 180 → 140–112–130), natomiast test skiessentials.com podaje dla 186 cm 142–114–132 (inna długość, nie błąd). Źródła: evo.com (Enforcer 94), snowcountry.eu (M6 Mantra 23/24), xspo.com (Atris).

## 6. ski_powder – Powder / Głęboki puch

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Line Pescado (2026, 180 cm) | 158–125–144 | 158–125–144 | OK |
| 2 | Black Crows Nocta (2025, 185 cm) | 145–122–136 | 145–122–136 (185 i 190) | OK |
| 3 | Armada ARV 116 JJ UL (2025, 185 cm) | 139–116–135 | 139–116–135 (165 → 137–116–133; 175/185/192 → 139–116–135) | OK |
| 4 | K2 Pon2oon (2023, 179 cm) | 157–132–112 | 157–132–112 (katalog K2 2022/23) | OK (uwaga) |

Uwagi: **K2 Pon2oon** – katalog K2 2022/23 i skipass.com (rocznik 2023) podają 157–132–112; strona k2snow.com wskazana w źródle wyświetla 157–132–122 (najprawdopodobniej nieaktualny wpis z poprzednich lat). Wartość w JSON jest poprawna, a cecha „ogon węższy od talii" (112 < 132) się potwierdza. Źródła: skiessentials.com (Pescado), evo.com (Nocta), xspo.com (ARV 116 JJ UL).

## 7. ski_touring – Skitour / Skimo (wycięcie pod foki)

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Atomic Backland 85 (2025, 172 cm) | 120–85,5–108 | 120–85,5–108 (172) | OK (uwaga) |
| 2 | Blizzard Zero G 95 (2025, 178 cm) | 127–94–111 | 127–94–111 (157/164/171 → 125–95–109; 178/185 → 127–94–111) | OK |
| 3 | Dynafit Blacklight 88 (2025, 172 cm) | 122–87–110 | 123–88–111 (172) | OK (uwaga) |
| 4 | Black Crows Orb Freebird (2025, 173 cm) | 126–90–111 | 126–90–111 (173,1 cm) | OK |

Uwagi:
- **Atomic Backland 85** – wymiary zgodne z atomic.com (172 cm: Tip 120, Waist 85,5, Tail 108). Wycięcie w dziobie potwierdzone (evo.com, pick-a-ski.com, skikitinfo.com); wycięcie w piętce potwierdza skimo.co dla rodziny Backland 85 / 85 W / UL 85 („Tip notch, flat notched tail"); fabryczne foki Atomic Skin 85/86 mają klips ogonowy. Producent wprost nie opisuje wycięcia w piętce, więc to potwierdzenie pośrednie.
- **Dynafit Blacklight 88** – tabela Dynafit dla 172 cm podaje **123–88–111**; zadeklarowane 122–87–110 to wartości z wiersza 165 cm. Różnica 1 mm mieści się w tolerancji ±2 mm → OK, ale zalecana korekta na 123–88–111. Wycięcia w piętce potwierdzone (skimo.co: „tail clips clasp securely on the flat tail notches found on all Dynafit skis").
- **Blizzard Zero G 95** – wycięcia w piętce potwierdzone (skimo.co, dopasowywane klipsy wchodzą w wycięcia).
- **Black Crows Orb Freebird** – system mocowania fok: wycięcie w kształcie szewronu + haczyk (black-crows.com/pages/freebird).
- Źródła wymiarów: xspo.com (Backland 85, Zero G 95), dynafit.com (Blacklight 88), skitourguru.com (Orb Freebird).

## 8. ski_junior – Narty dziecięce / juniorskie

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Atomic Redster J2 (2026, 120 cm) | 108–68–89 | 108–68–89 (120 cm: promień 9 m) | OK |
| 2 | Rossignol Hero Junior (2025, 130 cm) | 107–68–94 | 108–68–94 (130) | OK (uwaga) |
| 3 | Völkl Racetiger Jr (2025, 130 cm) | 109–69–88 | 109–69–88 (130) | OK |
| 4 | Armada ARV 84 (2025, 150 cm) | 117–84–109 | 117–84–109 (143/150/164/171) | OK |

Uwagi:
- **Rossignol Hero Junior** – wg Rossignol (tabela produktu i katalog 25/26) wersja 100–130 cm (KID-X) ma wymiary **108–68–94** (strona rossignol.com podaje też 108–67–94), a 107–68–94 to wymiary wersji 140–150 cm. Różnica 1 mm → OK, zalecana korekta na 108–68–94 przy 130 cm. pick-a-ski.com podaje 108/67/94.
- **Völkl Racetiger Jr** – link w JSON (volkl.com/en-at/…-2025) zwraca „Product Not Available"; wymiary potwierdzone w snow-online.com (Racetiger JR Red 2024/25: 130 → 109–69–88) oraz mont-shop.com. Warto podmienić martwy link.
- Źródła: atomic.com (Redster J2, aa7233-202600), rossignol.com, snow-online.com, xspo.com (ARV 84).

## 9. sb_twin – Twin / Freestyle (symetryczna)

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | CAPiTA D.O.A. (Defenders of Awesome) (2027, 154 cm) | 295–250–295 | 295–250–295 (154 cm: waist 25,0; nose/tail 29,5/29,5; taper 0) | OK |
| 2 | Salomon Huck Knife (2026, 156 cm) | 295–255–295 | 295–255–295 (156: nose 295, waist 255, tail 295) | OK |
| 3 | Burton Good Company (2026, 155 cm) | 293,7–252–293,7 | 293,7–252–293,7 (155: nose 293,7, waist 252, tail 293,7) | OK |
| 4 | Lib Tech Skate Banana (2025, 156 cm) | 295–255–295 | 295–255–295 (156: nose/tail 29,5/29,5; waist 25,5) | OK (uwaga) |

Uwagi: **Lib Tech Skate Banana** – strona lib-tech.com/skate-banana prezentuje bieżący sezon (tabela dla 156 cm: 295–255–295, set back 0), wymiary bez zmian względem 2025. Kształt: D.O.A. „True Twin", Huck Knife „True Twin"; nose = tail w każdej parze → zgodne z kategorią. Źródła: eu.capitasnowboarding.com, salomon.com, eu.burton.com, lib-tech.com.

## 10. sb_directional_twin – Directional Twin

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Burton Custom Camber (2026, 156 cm) | 294,3–252–294,3 | 294,3–252–294,3 (156: nose 294,3, waist 252, tail 294,3; stance location −12,5 mm) | OK |
| 2 | Salomon Assassin (2025, 156 cm) | 293–253–293 | 293–253–293 (156: tip 293, waist 253, tail 293) | OK |
| 3 | Jones Mountain Twin (2026, 157 cm) | 300–254–300 | **295,9–254–295,9** (157: tip 29,59 cm, waist 25,4 cm, tail 29,59 cm) | **BŁĄD** |
| 4 | Nitro Team (2026, 155 cm) | 297–254–297 | 297–254–297 (155: nose/tail 297/297, waist 254) | OK |

Uwagi: **Jones Mountain Twin 157 cm** – zadeklarowane 300–254–300 zawyża dziób i ogon o 4,1 mm względem tabeli Jonesa (poza ±2 mm). Talia 254 mm się zgadza. Kształt bez zarzutu: taper 0,0 mm, nose = tail, „Directional Twin", nose dłuższy od ogona o 1 cm (tip length 23,5 vs tail length 22,5). Źródła: burton.com (Custom Camber), sportsbasement.com (Assassin), jonessnowboards.com (Mountain Twin), nitrosnowboards.com (Team; kształt „Directional Twin").

## 11. sb_directional – Directional / Freeride i Carving

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Jones Flagship (2026, 158 cm) | 294–249–281 | 294–249–281 (158: tip 29,4, waist 24,9, tail 28,1; taper 13,0 mm) | OK |
| 2 | Burton Family Tree Hometown Hero (2026, 156 cm) | 300,2–252–288,2 | 300,2–252–288,2 (156: nose 300,2, waist 252, tail 288,2; stance location −40 mm) | OK |
| 3 | Lib Tech T.Rice Orca (2026, 153 cm) | 316–267–305 | 316–267–305 (153: nose/tail 31,6/30,5; waist 26,7; set back 2,5") | OK |
| 4 | K2 Excavator (2026, 154 cm) | 318–264–298 | 318–264–298 (154: tip/waist/tail 318/264/298; setback −19 mm) | OK |

Uwagi: różnica nose − tail wynosi 13 / 12 / 11 / 20 mm → w przedziale 8–22 mm z opisu kategorii. Źródła: jonessnowboards.com (Flagship), burton.com/en-au (Hometown Hero), lib-tech.com/orca, melbournesnowboard.com.au (K2 Excavator size chart).

## 12. sb_swallowtail – Swallowtail / Powder (jaskółczy ogon)

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Jones Storm Chaser (2026, 152 cm) | 322,4–275–302,4 | 322,4–275–302,4 (152: nose 322,4, waist 275, tail 302,4; setback 20 mm) | OK |
| 2 | Nitro Squash (2026, 156 cm) | 299–253–293 | 299–253–293 (156: nose/tail 299/293, waist 253; setback −25 mm) | OK |
| 3 | Salomon HPS Wolle Nyvelt Fish (2026, 157 cm) | 316–264–296 | 316–264–296 (157: nose 316, waist 264, tail 296) | OK |
| 4 | Burton Family Tree Territory Manager (2025, 154 cm) | 299,7–255–291,7 | 299,7–255–291,7 (154, ale rocznik **2023**) | **BŁĄD** |

Uwagi:
- **Jones Storm Chaser** – kształt „directional, swallowtail" / „notched swallowtail" (Jones: „stubby shape and nimble swallowtail", „High Tapered"; backcountry.com: „directional, swallowtail"). OK.
- **Nitro Squash** – producent: „Shape: Tapered Swallowtail" (nitrosnowboards.com). OK.
- **Salomon HPS Wolle Nyvelt Fish** – producent opisuje kształt jako „Tapered Directional", ale deska ma wyraźny ogon w formie fishtail/swallow (Snowboard Magazine: „split tail"; thegoodride.com: „small and modest swallow tail"; zelpio.com: „fish notch cut into the tail"). OK.
- **Burton Family Tree Territory Manager** – dwa problemy: (1) **rocznik 2025 nie istnieje** – ostatni rocznik to 2023 (snowboardingprofiles.com: „The 2023 model was the last model of the Territory Manager"; wycofany z linii 2024); (2) **to nie jest swallowtail** – konstrukcja to „tapered twin" / kierunkowa z 8 mm zwężeniem i bliźniaczą długością nosa i ogona (Burton/evo/snowboardrobot: „tapered twin", „8mm Taper", „twin-length nose and tail"), bez wycięcia V w ogonie. Wymiary 299,7–255–291,7 dotyczą wersji 154 cm z 2023 r. i same się zgadzają. Przykład nie pasuje do kategorii – do usunięcia lub zamiany na deskę z prawdziwym jaskółczym ogonem.
- Źródła wymiarów: boardom.co (Storm Chaser 2025-2026), melbournesnowboard.com.au (Nitro Squash size chart), salomon.com (Wolfe Nyvelt Fish), boynecountrysports.com (Territory Manager 2023).

## 13. sb_splitboard – Splitboard

| # | Model (rok, długość) | Deklarowane | Źródło: wymiary | Werdykt |
| --- | --- | --- | --- | --- |
| 1 | Jones Solution Splitboard (2026, 158 cm) | 294–249–281 | 294–249–281 (158: tip 29,4, waist 24,9, tail 28,1; taper 13 mm) | OK |
| 2 | Burton Family Tree Hometown Hero Split (2025, 158 cm) | 304,9–256–292,9 | 304,9–256–292,9 (158 cm: „304.9 x 256 x 292.9 mm", nose/waist/tail) | OK |
| 3 | CAPiTA Neo Slasher Split (2023, 158 cm) | 305–256–283 | 305–256–283 (158: waist 25,6; nose/tail 30,5/28,3) | OK |
| 4 | K2 Marauder Split (2025, 159 cm) | 298–250–294 | 299–250–295 (159) | OK (uwaga) |

Uwagi: wszystkie cztery to prawdziwe splitboardy (Jones Solution Splitboard, Burton Hometown Hero Split, CAPiTA Neo Slasher Splitboard, K2 Marauder Splitboard).
- **K2 Marauder Split** – strona k2snow.com pokazuje obecnie „K2 Marauder Unisex Splitboard Package **2027**" (deska + przycięte foki Pomoca); tabela dla 159 cm: tip 29,9 – waist 25,0 – tail 29,5, czyli 299–250–295. Różnica 1 mm na dziobie i ogonie → w tolerancji ±2 mm; zalecana korekta na 299–250–295. Warto też doprecyzować, że chodzi o „Splitboard Package".
- Źródła: jonessnowboards.com (Solution Splitboard), backcountryskiingcanada.com (Hometown Hero Split), splitboards.eu (Neo Slasher 22/23), k2snow.com (Marauder).

---

## Lista poprawek

### Błędy (do poprawy obowiązkowo)

1. **sb_directional_twin – Jones Mountain Twin 2026, 157 cm**: `300-254-300` → **`295.9-254-295.9`** (tip 29,59 cm, waist 25,4 cm, tail 29,59 cm wg jonessnowboards.com; błąd +4,1 mm na dziobie i ogonie).
2. **sb_swallowtail – Burton Family Tree Territory Manager (wpis: 2025, 154 cm)**: usunąć lub zastąpić. Rocznik 2025 nie istnieje (ostatni to 2023), a deska nie ma jaskółczego ogona (to tapered twin z 8 mm zwężeniem, bez wycięcia V). Wymiary 299,7–255–291,7 są poprawne dla wersji 154 cm z 2023 r., ale przykład nie należy do tej kategorii.

### Korekty zalecane (mieszczą się w ±2 mm, ale warto ujednolicić z danymi producenta)

3. **ski_touring – Dynafit Blacklight 88 2025, 172 cm**: `122-87-110` → **`123-88-111`** (wg tabeli Dynafit; obecne wartości to wiersz dla 165 cm).
4. **ski_junior – Rossignol Hero Junior 2025, 130 cm**: `107-68-94` → **`108-68-94`** (wg Rossignol; 107–68–94 to wersja 140–150 cm).
5. **sb_splitboard – K2 Marauder Split 2025, 159 cm**: `298-250-294` → **`299-250-295`** (aktualna tabela K2 dla 159 cm); doprecyzować nazwę: „K2 Marauder Splitboard Package".
6. **ski_junior – Völkl Racetiger Jr 2025**: link źródłowy volkl.com/en-at zwraca „Product Not Available" – podmienić na działające źródło (np. snow-online.com/ski/voelkl-racetiger-jr-red-2025.htmlp, 130 cm → 109–69–88).
7. **ski_park – Faction Prodigy 1 (2026)**: link prowadzi do „Prodigy 1 Capsule" (kolekcja 2027, SKU `FCSKW27-…`); wymiary 120–88–112 dla 171 cm są zgodne – warto poprawić opis rocznika lub link.

### Uwagi bez zmian wartości

- **ski_powder – K2 Pon2oon 2023, 179 cm**: `157-132-112` zgodne z katalogiem K2 2022/23 i skipass.com; strona k2snow.com w źródle wyświetla `157-132-122` (najpewniej stary wpis). Cecha „ogon węższy od talii" potwierdzona (112 < 132).
- **sb_twin – Lib Tech Skate Banana (2025)**: strona lib-tech.com pokazuje bieżący sezon; dla 156 cm 295–255–295 (bez zmian).
- **ski_freeride – Blizzard Rustler 11 (2026)**: 140–112–130 potwierdzone danymi producenta (180 cm, promień 19 m, skionline.eu); test skiessentials podaje 142–114–132, ale dla 186 cm.
- **ski_touring – Atomic Backland 85 (2025)**: wycięcie w dziobie potwierdzone przez producenta/sklepy; wycięcie w piętce potwierdzone pośrednio (skimo.co dla Backland 85 / 85 W / UL 85: „Tip notch, flat notched tail").

## Zgodność kształtów z kategoriami (podsumowanie)

- **ski_park / sb_twin**: nose = tail w każdym przykładzie (D.O.A. taper 0, „True Twin"; Huck Knife „True Twin"; Skate Banana nose/tail 29,5/29,5, set back 0) – OK.
- **sb_directional_twin**: nose = tail (Custom Camber 294,3/294,3; Assassin 293/293; Mountain Twin 295,9/295,9, taper 0; Nitro Team 297/297) – OK; drobne różnice długości przodu i tyłu (np. Mountain Twin: tip length 23,5 vs tail length 22,5 cm) są zgodne z opisem kategorii.
- **sb_directional**: nose szerszy od tail o 11–20 mm (Orca 11, Flagship 13, Hometown Hero 12, Excavator 20) i cofnięte wiązania (Flagship/Orca/Hometown Hero/Excavator w granicach 8–22 mm) – OK.
- **sb_swallowtail**: Storm Chaser, Squash, Fish – potwierdzony jaskółczy/rybi ogon; **Territory Manager – brak jaskółczego ogona (BŁĄD)**.
- **sb_splitboard**: wszystkie 4 to autentyczne wersje split.
- **ski_touring**: wycięcia/notchy w piętce potwierdzone dla Zero G 95, Blacklight 88, Orb Freebird; dla Backland 85 – potwierdzenie pośrednie (rodzina Backland / skimo.co).
- **ski_powder (K2 Pon2oon)**: tail 112 mm < waist 132 mm – cecha „ogon węższy niż talia" potwierdzona.
