# Rozdzielczość modeli pogodowych i specyfikacja renderowania warstw mapy (Wiatr, Opady, Temperatura, Ciśnienie)

## 1. Natura danych meteorologicznych z API Open-Meteo

Dane meteorologiczne prezentowane w module **Pogodowe warstwy mapy** pochodzą z bezpłatnego API Open-Meteo, które agreguje operacyjne numeryczne modele prognozowania pogody (NWP — *Numerical Weather Prediction*).

### Fizyczna rozdzielczość siatki numerycznej modeli
Żaden globalny ani regionalny model NWP nie operuje w rozdzielczości pojedynczych metrów czy osiedli. Typowe siatki obliczeniowe dla Europy Środkowej:
- **DWD ICON-EU:** rozdzielczość ~6.5 km – 7 km,
- **ECMWF IFS / AIFS:** rozdzielczość ~9 km – 11 km,
- **NOAA GFS:** rozdzielczość ~22 km – 28 km.

Oznacza to, że pojedyncza komórka obliczeniowa modelu ma powierzchnię od **45 km² do ponad 500 km²**. Wszelkie punkty zapytania leżące wewnątrz tej samej komórki otrzymują z modelu pierwotnego te same dane bazowe (opad, temperaturę, ciśnienie na wysokości 2 m / 10 m n.p.m.).

---

## 2. Diagnoza problemu: małe obszary vs duże obszary ROI

W dotychczasowej implementacji moduł pozwalał na narysowanie dowolnie małego prostokąta (nawet `0.015°`, czyli zaledwie ~1.5 km), pobierając dla niego stałą siatkę `6×6` punktów kontrolnych.

### A. Warstwa Wiatr (animowane smugi cząsteczek)
- **Problem pierwotny:** Sztywna pula 150 cząsteczek na obszar oraz prędkość liczona proporcjonalnie do rozpiętości geograficznej w stopniach.
- **Efekt:** Na prostokącie 5×5 km 150 cząsteczek tworzyło bardzo gęsty, drobniutki raster z krótkimi skokami. Na prostokącie 200×200 km te same 150 cząsteczek było rzadko rozrzuconych z ogromnymi odstępami.
- **Wdrożone rozwiązanie (v0.10.5+):** 
  - Przeliczanie liczby cząsteczek na podstawie **powierzchni ekranowej** (np. `18 cząsteczek na 100×100 px` ekranu z limitami min/max),
  - Wyliczanie przesunięcia w pikselach ekranowych, a nie w stopniach geograficznych,
  - Dodanie modalnego panelu opcji wiatru (`WindOptionsModal`).

### B. Warstwa Deszcz i opady (natężenie mm/h)
- **Problem:**
  1. **Próbkowanie podkomórkowe:** Gdy narysowany obszar miał np. 5×5 km, wszystkie 36 punktów siatki leżało w jednej komórce modelu ICON/ECMWF. Wszędzie odczytywano identyczną wartość opadu (np. `0.45 mm/h`).
  2. **Zbyt niski próg odcięcia (`0.04 mm/h`):** W modelach matematycznych wartości poniżej `0.1 mm/h` to szum progowy, mgła lub wilgotność powietrza, a nie realny deszcz.
  3. **Agresywna rampa Alpha:** Już przy `0.08 mm/h` kolor miał niezerowe krycie, a przy `0.5 mm/h` ponad 50% nieprzezroczystości.
  4. **Bilinear Stretched Box:** Brak wygaszania krawędziowego powodował, że mały prostokąt stawał się ostrym, kwadratowym basenem jednolicie zalanym niebieskim kolorem, podczas gdy na dużym prostokącie naturalny front chmurowy łagodnie opadał do 0 mm/h.
- **Wdrożone rozwiązanie:**
  - Podniesienie radarowego progu widoczności opadu do `≥ 0.15 mm/h` (brak barwienia dla suchego powietrza i mikro-mżawki),
  - Wygładzanie krawędziowe (*feathering*) przy granicach prostokąta ROI, eliminujące ostro ścięte brzegi plamy,
  - Dostosowanie rampy barwnej do standardu radarów meteorologicznych (RainViewer/Windy).

### C. Warstwy Temperatura (°C) i Zachmurzenie (%)
- **Temperatura:** Temperatura powietrza na małych dystansach (kilku kilometrów) w terenie płaskim zmienia się o ułamki stopnia. Rysowanie mikro-obszaru z gęstymi etykietami `21.4°` co 1 km dawało wrażenie powtarzalności. Przy zachowaniu minimalnego obszaru rzędu 15–20 km gradienty termiczne odzwierciedlają realne zróżnicowanie mezoskalowe.
- **Zachmurzenie:** Podobnie jak opady, zachmurzenie poniżej 15% jest traktowane jako niebo bezchmurne/przejrzyste, a krawędzie bitmapy podlegają miękkiemu wygaszaniu.

### D. Warstwa Ciśnienie i widzialność (hPa / km)
- Ciśnienie zredukowane do poziomu morza (QNH/hPa) zmienia się w skali synoptycznej — różnica 1 hPa występuje zazwyczaj na dystansie 50–100 km.
- Wewnątrz obszaru mniejszego niż 15 km ciśnienie jest fizycznie jednorodne. Pojedynczy centralny odczyt ciśnienia i widzialności jest optymalny, a siatka przestrzenna wymaga obszaru o skali mezoskalowej.

---

## 3. Rozwiązanie systemowe: Minimalny obszar ROI (~15–20 km)

Aby zapobiec próbom nadpróbkowania pojedynczej komórki numerycznej i powstawaniu „sztucznych basenów jednorodnych danych”, wprowadzono minimalny wymiar obszaru pogody:
- **`MIN_SPAN_DEG = 0.15°`** (~16.6 km w osi Północ-Południe oraz ~10.5–12 km w osi Wschód-Zachód w Polsce).
- Zarówno podczas rysowania (`normalizeBoundingBox`), jak i edycji uchwytami (`MIN_CORNER_SPAN_DEG = 0.15°`), granice obszaru są zabezpieczone przed zmniejszeniem poniżej wielkości fizycznej komórki modelu.
- Gwarantuje to, że każdy narysowany prostokąt przecina co najmniej 2–4 węzły modelu, zachowując fizyczny sens interpolacji przestrzennej.
