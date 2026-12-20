# Smart Voyager

## Nazwa kursu

Testowanie i Jakość Oprogramowania II

## Autor

Mateusz Putała

## Temat projektu

Generowanie punktów trasy na podstawie ustawień wycieczki

## Opis projektu

Smart Voyager to aplikacja webowa i mobilna do planowania podróży. Użytkownik podaje start, cel, budżet i zainteresowania. Serwer pobiera z OpenStreetMap prawdziwe atrakcje leżące przy drodze samochodowej, a model Groq wybiera z nich te, które pasują do zainteresowań i budżetu. Położenie, godziny otwarcia i strony www pochodzą z OpenStreetMap. Plany są zapisywane w MongoDB, więc ta sama wycieczka jest dostępna w przeglądarce i na telefonie.

W ramach przedmiotu testowany jest fragment odpowiedzialny za generowanie punktów: przeliczenie suwaków wycieczki, dobór przystanków wzdłuż drogi, weryfikację miejsc w OpenStreetMap oraz zapis planu przez `POST /api/trips/:id/generate`.

## Technologie użyte w projekcie

* **Backend:** Node.js, Express, JWT, bcrypt, MongoDB Atlas, Mongoose
* **Web:** React, TypeScript, Vite, Tailwind, Leaflet
* **Mobile:** React Native, Expo SDK 54, TypeScript, Zustand, mapy systemowe, lektor (`expo-speech`)
* **Trasa i AI:** OpenStreetMap (Nominatim, OSRM) oraz Groq (`openai/gpt-oss-120b`)
* **Bezpieczeństwo:** helmet, express-rate-limit
* **Testy:** Jest, Supertest

## Struktura

* `/backend` — API
* `/web` — aplikacja w przeglądarce
* `/mobile` — aplikacja na telefon

## Konfiguracja

W `backend/.env` (plik nie trafia do gita):

```
PORT=5000
MONGO_URI=mongodb+srv://...
JWT_SECRET=...
GROQ_API_KEY=gsk_...
```

Bez `JWT_SECRET` serwer nie wystartuje. Opcjonalnie `CORS_ORIGIN` (adresy po przecinku, np. `http://localhost:5173`) ogranicza, z jakich stron przeglądarka może wołać API. Bez tej zmiennej API przyjmuje żądania z każdego adresu.

`MONGO_URI` to connection string klastra z MongoDB Atlas. `GROQ_API_KEY` tworzy się w [console.groq.com](https://console.groq.com) w zakładce API Keys. Klucz Groq wygasa, więc po błędzie generowania trzeba sprawdzić datę w konsoli i wkleić nowy.

Web łączy się z `http://localhost:5000/api` (`web/src/api/axiosInstance.ts`). Aplikacja mobilna w Expo Go bierze adres API z komputera, który uruchomił `npx expo start`, więc nie trzeba wpisywać IP ręcznie (`mobile/src/api/apiBaseUrl.ts`). Telefon i komputer muszą być w tej samej sieci routera. `localhost` na telefonie oznacza sam telefon.

## Uruchomienie projektu

W trzech osobnych terminalach, w podanej kolejności.

### Backend

```powershell
cd backend
npm install
npm run dev
```

Serwer nasłuchuje na porcie 5000. Dobry start kończy się komunikatem `MongoDB connected successfully`.

Konto administratora:

```powershell
cd backend
npm run seed:admin
```

Skrypt tworzy użytkownika `superadmin@voyager.pl`. Hasło jest w pliku `backend/seedAdmin.js`.

### Web

```powershell
cd web
npm install
npm run dev
```

Vite podaje adres, zwykle `http://localhost:5173`. Adres API ustawia `VITE_API_URL` w `web/.env` (wzór w `web/.env.example`), domyślnie `http://localhost:5000/api`.

### Mobile

Na telefonie zainstaluj Expo Go w wersji dla SDK 54. Aplikacja ze sklepu jest nowsza i tej wersji projektu nie otworzy. Starszą paczkę na Androida pobiera się z [expo.dev/go?sdkVersion=54&platform=android&device=true](https://expo.dev/go?sdkVersion=54&platform=android&device=true).

```powershell
cd mobile
npm install
npx expo start --offline
```

Flaga `--offline` pomija logowanie do Expo. W Expo Go zeskanuj kod QR. Zalogowana sesja zostaje zapisana na telefonie, więc kolejne uruchomienie aplikacji nie pyta ponownie o hasło. Wylogowanie albo wygasły token wraca do ekranu logowania. Wygląd aplikacji jest w ustawieniach: motyw, kolor akcentu, wielkość czcionki w całej aplikacji i gęstość układu. Na ekranie wycieczki dotknięcie punktu na liście albo jego pinezki na mapie czyta cały opis punktu razem z opowieścią przewodnika. Ponowne dotknięcie wstrzymuje lektora, a kolejne wznawia od tego samego miejsca.

## Generowanie punktów

`POST /api/trips/:id/generate` działa tak:

1. Nominatim zamienia adres startu i celu na współrzędne.
2. OSRM zwraca przebieg drogi samochodowej.
3. Nominatim podaje miejscowości leżące na tej drodze (do 16 próbek, katalog bierze do 12 miejscowości pośrednich).
4. Dla tych miejscowości serwer pobiera z OpenStreetMap miejsca zgodne z zainteresowaniami z profilu (np. przyroda: rezerwaty, parki, punkty widokowe; jedzenie: restauracje, kawiarnie; historia: zamki, muzea). Bez zaznaczonych zainteresowań używa typowego zestawu: muzea, zamki, punkty widokowe i parki. Słowa z uwag w profilu i ze specjalnych wymagań wycieczki (np. „góry”, „kościoły”, „zamek”, „jezioro”) dają dodatkowe kategorie z pierwszeństwem: w każdej miejscowości szukana jest jedna z nich. Bierze jedno najlepsze miejsce na miejscowość, a gdy nic nie pasuje do preferencji, ogólną atrakcję turystyczną. Odrzuca miejsca leżące za daleko od drogi oraz w pasie kilku kilometrów wokół startu i celu (co najmniej 5% długości trasy, najwyżej 20%), bo inaczej atrakcje miasta początkowego i końcowego zapełniałyby plan. Na krótkich trasach próbki miejscowości często trafiają tylko w start i cel, więc każdy odcinek drogi, przy którym nie ma jeszcze miejsca z katalogu, jest przeszukiwany w OpenStreetMap osobno. Dzięki temu lista prawdziwych atrakcji pokrywa całą drogę, a nie tylko okolice startu i celu.
5. Groq (`openai/gpt-oss-120b`) dostaje tę listę razem z zainteresowaniami, budżetem, stylem podróży z profilu oraz godzinami wyjazdu i powrotu (jeśli są podane) i wybiera z niej miejsca, przepisując nazwę dokładnie. Na odcinku, na którym lista nie ma nic odpowiedniego, może zaproponować własne miejsce, ale nie w miejscowości startu ani celu.
6. Propozycja, której nazwa zgadza się z pozycją z listy, dostaje współrzędne, godziny otwarcia i linki z OpenStreetMap bez dodatkowego wyszukiwania. Pozostałe propozycje są szukane w OpenStreetMap i dostają znacznik `verified` tylko wtedy, gdy wyszukiwarka zwróci obiekt o zgodnej nazwie, bo potrafi zwrócić sąsiedni obiekt albo samą miejscowość z adresu. Propozycja nieznaleziona zostaje jako `verified: false`.
7. Serwer wybiera punkty równo rozłożone wzdłuż drogi. Prawdziwe miejsce z katalogu, także takie, którego model nie wybrał, ma pierwszeństwo przed propozycją niepotwierdzoną, więc punkt zmyślony przez AI zostaje tylko wtedy, gdy w pobliżu nie ma żadnego prawdziwego miejsca. Miejsce z katalogu dodane w ten sposób dostaje krótki opis od modelu, a gdy drugie zapytanie się nie uda, opis oparty na danych z mapy. Punkty są układane od startu do celu i zapisywane w liczbie ustawionej na suwaku.
8. Linki wybranych punktów są sprawdzane: strona, która nie odpowiada albo zwraca „nie znaleziono”, jest usuwana.

Kod jest podzielony według odpowiedzialności:

* `services/aiService.js` — przebieg generowania i zapytanie do Groq,
* `services/mapService.js` — komunikacja z Nominatim i OSRM oraz geometria trasy,
* `services/planning/attractionCatalog.js` — katalog atrakcji przy drodze, łącznie z odcinkami bez miejscowości z próbek,
* `services/planning/catalogMatcher.js` — dopasowanie propozycji modelu do pozycji z katalogu,
* `services/planning/interestCategories.js` — zainteresowania z profilu oraz słowa z uwag i specjalnych wymagań przełożone na kategorie OpenStreetMap,
* `services/planning/tripPrompt.js` — treść polecenia dla modelu,
* `services/planning/narration.js` — podział opowieści przewodnika na części i polecenie dla modelu na jedną część,
* `services/planning/placeVerifier.js` — wyszukiwanie propozycji w OpenStreetMap,
* `services/planning/placeLinks.js` — zgodność nazwy obiektu z mapy z propozycją i usuwanie niedziałających linków,
* `services/planning/stopSelector.js` — wybór punktów równo rozłożonych na trasie,
* `services/planning/tripSettings.js` — przeliczenie ustawień wycieczki na liczbę propozycji, zasięg od drogi i czas zwiedzania,
* `services/planning/proposals.js` — odczyt odpowiedzi modelu oraz przypięcie startu i celu.

Moduły w `planning/` poza wyszukiwaniem w mapie to czyste funkcje, więc można je testować bez sieci i bez klucza Groq.

Suwak zasięgu eksploracji ustala dopuszczalne zboczenie z drogi od 5 do 100 km, co 1 km. Suwak czasu zwiedzania ustala czas na jeden przystanek od 30 minut do 5 godzin (np. wyjście w góry), co 15 minut. Model dostaje ten czas wprost i dobiera do niego miejsca. Godziny wyjazdu i powrotu są opcjonalne, a przy wycieczce jednodniowej formularz nie pozwala zapisać powrotu wcześniejszego niż wyjazd. Pierwszy punkt to start, ostatni to cel. Usunięcie wycieczki kasuje też jej punkty.

Opis przystanku w planie zajmuje około minuty słuchania (przy krótkich trasach 5–6 zdań, przy długich 3–4). Suwak długości opowieści przewodnika ustala dodatkowy czas słuchania, od 5 do 60 minut, domyślnie 10. Ta opowieść nie mieści się w jednej odpowiedzi modelu razem z całą trasą (limit 7000 tokenów, a darmowe konto Groq ma też limit tokenów na minutę), więc powstaje osobno dla przystanku. Tworzy ją `POST /api/trips/waypoints/:id/narration/:part` częściami do około 900 słów (przy 10 minutach są to 2 części, przy 60 minutach 10), dopiero gdy użytkownik o nią poprosi. Gotowe części są zapisywane w punkcie trasy razem z czasem słuchania, więc po ponownym wejściu opowieść nadal jest dostępna, a późniejsza zmiana suwaka jej nie zmienia. `DELETE /api/trips/waypoints/:id/narration` usuwa opowieść, a kolejne wygenerowanie korzysta z aktualnego suwaka. Gdy Groq zwróci błąd 429 (limit tokenów), serwer odczekuje czas z nagłówka `retry-after` i ponawia zapytanie. Endpoint generowania ma limit 40 zapytań na 15 minut na użytkownika.

Godziny otwarcia, strona www i link do Wikipedii pojawiają się przy punkcie tylko wtedy, gdy są wpisane w OpenStreetMap. Dla mniejszych obiektów często ich brakuje.

## Szczegóły wycieczki

W narożniku karty punktu, w webie i w aplikacji mobilnej, po prawej od kosza jest zawsze widoczna ikona książki. Pusta ikona po kliknięciu generuje wszystkie części opowieści po kolei. Gdy opowieść jest zapisana, ikona jest wypełniona, a ponowne kliknięcie od razu ją usuwa, bez dodatkowego potwierdzenia. Opowieść nie powstaje sama przy otwarciu wycieczki ani przy uruchomieniu lektora: wczytuje się tylko wtedy, gdy jest już zapisana. Krótki opis jest zawsze widoczny w całości. Przycisk „Pokaż opowieść przewodnika” pojawia się dopiero wtedy, gdy opowieść została wygenerowana albo wczytana z bazy, i dopiero po jego kliknięciu rozwija się jej tekst. Rozwiniętą opowieść można zwinąć przyciskiem pod tekstem albo kliknięciem tytułu „Opowieść przewodnika” na początku. Lektor w aplikacji mobilnej czyta nazwę, adres, godziny, opis i zapisaną opowieść. Pod czytanym punktem pojawia się pasek jak w odtwarzaczu: pokazuje, ile tekstu już przeczytano, i pozwala wstrzymać, wznowić, cofnąć, przewinąć albo przesunąć się w dowolne miejsce. Na Androidzie pauza zapamiętuje ostatnie przeczytane słowo, bo systemowe wstrzymanie mowy tam nie działa. Długi tekst jest dzielony na fragmenty, bo syntezator Androida przyjmuje najwyżej około 4000 znaków naraz.

Nad listą punktów widać parametry podane przy tworzeniu wycieczki: daty, godziny wyjazdu i powrotu, budżet, czas zwiedzania, zasięg od trasy i specjalne wymagania. Wycieczkę można też tam dodać do ulubionych.

Karta punktu trasy w webie i w aplikacji mobilnej pokazuje:

* znacznik „Potwierdzone w mapach” (miejsce znalezione w OpenStreetMap) albo „Propozycja AI”,
* godziny otwarcia po polsku, np. „pon. nieczynne; wt.–pt. 12:00–21:00”, ze stanem „Otwarte teraz” / „Zamknięte”. Lektor czyta je pełnymi słowami. Nietypowe zapisy (np. z miesiącami) są pokazywane w oryginale, bez stanu otwarcia,
* link do strony miejsca i do artykułu w Wikipedii, jeśli działają,
* opis w stylu przewodnika: czym jest miejsce, historia, co zobaczyć, ciekawostka, czas zwiedzania i wstęp. Opis ma około minuty słuchania: przy krótkich trasach 5–6 zdań, przy długich 3–4, żeby odpowiedź AI zmieściła się w limicie tokenów. Karta pokazuje cały ten opis. Opowieść przewodnika rozwija przycisk „Pokaż opowieść przewodnika”, a w aplikacji mobilnej także przytrzymanie karty, gdy opowieść jest już zapisana.

W webie lista punktów przewija się obok mapy, która zostaje cały czas widoczna. Kliknięcie karty przenosi mapę do punktu, a kliknięcie znacznika na mapie przewija listę do jego karty i ją wyróżnia.

Listę wycieczek (web i aplikacja mobilna) oraz tabele panelu administratora (wycieczki, użytkownicy, punkty trasy) można przeszukiwać po nazwie, użytkowniku, e-mailu lub miejscu. Wielkość liter i polskie znaki nie mają znaczenia.

Przycisk „Prowadź” otwiera w Google Maps trasę samochodową od startu do celu przez punkty jeszcze nieodwiedzone. Google Maps przyjmuje do 9 przystanków; przy większej liczbie aplikacja informuje, ile pominięto.

Logika godzin otwarcia i nawigacji jest w `utils/openingHours.ts` i `utils/navigation.ts`, w tej samej postaci w `web/src` i `mobile/src`.

## Testy

Zakres testów przedmiotu Testowanie i Jakość Oprogramowania II: „Generowanie punktów trasy na podstawie ustawień wycieczki”.
Testy są napisane w Jest, w konwencji AAA (Arrange–Act–Assert). Uruchomienie:

```powershell
cd backend
npm test               # 139 testów (103 jednostkowe, 36 integracyjnych)
npm run test:coverage  # pokrycie aiService.js i services/planning
```

### Testy jednostkowe

Sprawdzają pojedyncze funkcje planowania, bez sieci i bez modelu językowego. Lokalizacja: [`backend/tests/unit`](backend/tests/unit).

* [`tripSettings.test.js`](backend/tests/unit/tripSettings.test.js) — przeliczenie ustawień wycieczki na liczbę propozycji, zasięg od drogi i czas zwiedzania
* [`stopSelector.test.js`](backend/tests/unit/stopSelector.test.js) — wybór przystanków wzdłuż trasy
* [`proposals.test.js`](backend/tests/unit/proposals.test.js) — odczyt odpowiedzi modelu
* [`placeVerifier.test.js`](backend/tests/unit/placeVerifier.test.js) — uproszczenie nazwy i zapytania do OpenStreetMap
* [`tripPrompt.test.js`](backend/tests/unit/tripPrompt.test.js) — treść polecenia dla modelu
* [`routeGeometry.test.js`](backend/tests/unit/routeGeometry.test.js) — położenie punktu względem drogi i prostokąt trasy
* [`attractionCatalog.test.js`](backend/tests/unit/attractionCatalog.test.js) — katalog atrakcji przy drodze
* [`interestCategories.test.js`](backend/tests/unit/interestCategories.test.js) — kategorie OpenStreetMap z zainteresowań użytkownika oraz z uwag i specjalnych wymagań
* [`placeLinks.test.js`](backend/tests/unit/placeLinks.test.js) — zgodność nazw z mapą i usuwanie niedziałających linków
* [`catalogMatcher.test.js`](backend/tests/unit/catalogMatcher.test.js) — dopasowanie propozycji modelu do katalogu OpenStreetMap

### Testy integracyjne

Sprawdzają współpracę modułów oraz endpoint HTTP. Lokalizacja: [`backend/tests/integration`](backend/tests/integration).

* [`generateWaypoints.test.js`](backend/tests/integration/generateWaypoints.test.js) — cały przebieg `generateWaypoints` z atrapą modelu i mapy
* [`generateTripApi.test.js`](backend/tests/integration/generateTripApi.test.js) — `POST /api/trips/:id/generate` oraz biała lista pól przy edycji wycieczki i punktu, przez Supertest

Pomocniki testów są w [`backend/tests/helpers`](backend/tests/helpers): atrapa Groq, atrapa mapy, dane Kraków–Wrocław i użytkownik z tokenem JWT. Serwer Express do testów API jest w [`backend/src/app.js`](backend/src/app.js), bez uruchamiania portu.

Testy działają bez sieci i bez klucza Groq. Generowanie na żywych usługach trwa zwykle około minuty, bo OpenStreetMap pozwala na jedno zapytanie na sekundę, a katalog pyta o więcej miejscowości niż wcześniej. Darmowe konto Groq ma limit tokenów na minutę.

## Przypadki testowe dla testera manualnego (TestCase)

Poniższe scenariusze służą do ręcznego sprawdzenia generowania punktów trasy oraz ekranów, które ten proces uruchamiają lub pokazują jego wynik. Układ jest taki jak w przykładzie z wytycznych: ID, tytuł, warunki początkowe, kroki testowe i oczekiwany rezultat.

### TC-01 – Utworzenie wycieczki z ustawieniami AI

| ID | TC-01 |
| --- | --- |
| Tytuł | Utworzenie wycieczki z ustawieniami generowania |
| Warunki początkowe | Użytkownik zalogowany w aplikacji webowej |
| Kroki testowe | 1. Otworzyć „Nowa wycieczka”.<br>2. Podać tytuł, start „Kraków”, cel „Wrocław”.<br>3. Ustawić liczbę punktów na 8, zasięg eksploracji na 3 i budżet 500.<br>4. Zapisać. |
| Oczekiwany rezultat | Przejście do szczegółów wycieczki. Wycieczka jest widoczna na panelu głównym. Ustawienia AI są zapisane. |

### TC-02 – Generowanie planu z ośmioma punktami

| ID | TC-02 |
| --- | --- |
| Tytuł | Generowanie planu według liczby punktów |
| Warunki początkowe | Istnieje wycieczka Kraków–Wrocław z liczbą punktów 8. Połączenie z Internetem działa. |
| Kroki testowe | 1. Otworzyć szczegóły wycieczki.<br>2. Kliknąć „Generuj trasę”.<br>3. Odczekać na zakończenie, zwykle 40–60 s. |
| Oczekiwany rezultat | Pojawia się wskaźnik „Generowanie…”. Po zakończeniu lista zawiera 8 punktów. Pierwszy to start, ostatni to cel. Punkty widać na mapie w kolejności przejazdu. |

### TC-03 – Wpływ zasięgu eksploracji

| ID | TC-03 |
| --- | --- |
| Tytuł | Porównanie wąskiego i szerokiego zasięgu eksploracji |
| Warunki początkowe | Dwie wycieczki o tej samej trasie i liczbie punktów, różniące się tylko zasięgiem, np. 2 i 10 |
| Kroki testowe | 1. Wygenerować plan dla obu wycieczek.<br>2. Porównać lokalizacje punktów pośrednich na mapie. |
| Oczekiwany rezultat | Przy większym zasięgu plan może zawierać miejsca dalej od głównej drogi. Przy małym zasięgu punkty leżą bliżej trasy. |

### TC-04 – Oznaczenie źródła danych miejsca

| ID | TC-04 |
| --- | --- |
| Tytuł | Oznaczenie „Potwierdzone w mapach” / „Propozycja AI” |
| Warunki początkowe | Wygenerowany plan z punktami pośrednimi |
| Kroki testowe | 1. Przejrzeć karty punktów na liście. |
| Oczekiwany rezultat | Każde miejsce ma jednoznaczne oznaczenie źródła. Miejsca potwierdzone mogą mieć godziny otwarcia i link „Strona miejsca”, jeśli dane są w OpenStreetMap. |

### TC-05 – Ponowne generowanie planu

| ID | TC-05 |
| --- | --- |
| Tytuł | Ponowne generowanie zastępuje poprzedni plan |
| Warunki początkowe | Wycieczka ma już wygenerowane punkty |
| Kroki testowe | 1. Zapamiętać nazwy punktów.<br>2. Kliknąć ponownie „Generuj trasę”.<br>3. Poczekać na wynik. |
| Oczekiwany rezultat | Poprzednia lista zostaje zastąpiona nową. Liczba punktów nadal odpowiada ustawieniu suwaka. Nie powstaje podwójna lista starych i nowych punktów. |

### TC-06 – Zachowanie planu przy błędzie generowania

| ID | TC-06 |
| --- | --- |
| Tytuł | Błąd generowania nie niszczy istniejącego planu |
| Warunki początkowe | Wycieczka ma poprawny plan. Chwilowo brak klucza Groq albo brak sieci po stronie serwera. |
| Kroki testowe | 1. Uruchomić generowanie.<br>2. Odczytać komunikat błędu.<br>3. Odświeżyć szczegóły wycieczki. |
| Oczekiwany rezultat | Użytkownik widzi czytelny komunikat o niepowodzeniu. Poprzednie punkty nadal są na liście i na mapie. |

### TC-07 – Preferencje użytkownika a treść planu

| ID | TC-07 |
| --- | --- |
| Tytuł | Uwzględnienie preferencji przy generowaniu |
| Warunki początkowe | W profilu zaznaczono zainteresowania, np. muzea i punkty widokowe, oraz styl „unikaj płatnych atrakcji” |
| Kroki testowe | 1. Utworzyć wycieczkę bez powtarzania tych preferencji w opisie.<br>2. Wygenerować plan.<br>3. Przejrzeć opisy miejsc. |
| Oczekiwany rezultat | Propozycje i opisy odpowiadają wybranym zainteresowaniom. Nie trzeba wpisywać preferencji ponownie w formularzu wycieczki. |

### TC-08 – Widoczność planu w aplikacji mobilnej

| ID | TC-08 |
| --- | --- |
| Tytuł | Synchronizacja wygenerowanego planu na telefonie |
| Warunki początkowe | Plan wygenerowano w aplikacji webowej. Użytkownik zalogowany tym samym kontem w Expo Go. |
| Kroki testowe | 1. Otworzyć aplikację mobilną lub wrócić do niej z tła.<br>2. Wejść w szczegóły tej samej wycieczki. |
| Oczekiwany rezultat | Lista punktów i mapa odpowiadają planowi z wersji webowej bez ręcznego odświeżania danych. |

### TC-09 – Oznaczenie punktu jako odwiedzonego a nawigacja

| ID | TC-09 |
| --- | --- |
| Tytuł | Przycisk „Prowadź” pomija odwiedzone miejsca |
| Warunki początkowe | Wygenerowany plan z co najmniej czterema punktami |
| Kroki testowe | 1. Oznaczyć jeden punkt pośredni jako odwiedzony.<br>2. Kliknąć „Prowadź” / „Prowadź w Google Maps”. |
| Oczekiwany rezultat | Otwiera się Google Maps z trasą przez punkty jeszcze nieodwiedzone. Odwiedzony punkt nie występuje jako przystanek pośredni. |

### TC-10 – Brak dostępu do cudzej wycieczki

| ID | TC-10 |
| --- | --- |
| Tytuł | Generowanie planu tylko przez właściciela |
| Warunki początkowe | Dwa konta użytkowników. Wycieczka należy do pierwszego konta. |
| Kroki testowe | 1. Zalogować się na drugie konto.<br>2. Spróbować otworzyć lub wygenerować plan cudzej wycieczki, np. przez bezpośredni adres. |
| Oczekiwany rezultat | Serwer odmawia dostępu. Plan cudzej wycieczki nie zostaje zmieniony. |

## Synchronizacja

Dane są tylko na serwerze, a obie aplikacje czytają je przez API. Web odświeża listę i szczegóły wycieczki po powrocie do karty przeglądarki. Aplikacja mobilna odświeża je przy wejściu na ekran i po powrocie aplikacji z tła. Zmiana zrobiona na telefonie jest więc widoczna w przeglądarce bez przeładowania strony i odwrotnie.

## Bezpieczeństwo i dane użytkownika

* Hasła są hashowane bcryptem, sesja to token JWT podpisany kluczem z `.env`.
* Logowanie nie zdradza, czy konto o danym e-mailu istnieje.
* Logowanie i rejestracja mają limit 20 prób na 15 minut z jednego adresu IP. Generowanie trasy ma limit 10 na 15 minut na użytkownika, bo korzysta z limitu Groq i publicznych serwerów OpenStreetMap.
* Błędy API mają jeden kształt `{ success: false, message }`. Brak uprawnień zwraca 403, a nieistniejący zasób lub nieprawidłowy identyfikator 404. Wygasła sesja wylogowuje użytkownika w webie i w aplikacji mobilnej.
* Ponowne generowanie najpierw zapisuje nowe punkty, a dopiero potem usuwa stare, więc błąd nie zostawia wycieczki bez trasy. Serwer przyjmuje żądania dopiero po połączeniu z bazą.
* `helmet` ustawia nagłówki bezpieczeństwa HTTP. Błędy nie pokazują stosu wywołań poza `NODE_ENV=development`.
* Tworzenie i edycja wycieczki oraz punktu przyjmują tylko pola z białej listy. Właściciel, identyfikatory, operatory MongoDB (np. `$set`) i dane potwierdzone w OpenStreetMap (`verified`, `osmId`, godziny otwarcia, linki) są pomijane, więc nie da się przepisać cudzej wycieczki ani oznaczyć punktu jako sprawdzonego.
* Linki z OpenStreetMap są przepuszczane tylko jako `http`/`https`.
* Użytkownik może pobrać wszystkie swoje dane (JSON) i usunąć konto razem z wycieczkami po podaniu hasła. Zakładka profilu w webie ma obie opcje, aplikacja mobilna usuwanie konta.

## Dokumentacja API

Żądania poza rejestracją i logowaniem wymagają nagłówka `Authorization: Bearer <token>`.

### Uwierzytelnianie (`/api/auth`)

| Metoda | Endpoint | Opis | Dostęp |
| :--- | :--- | :--- | :--- |
| POST | `/api/auth/register` | Rejestracja | publiczny |
| POST | `/api/auth/login` | Logowanie, zwraca JWT | publiczny |
| GET | `/api/auth/profile` | Dane zalogowanego użytkownika | użytkownik |
| PUT | `/api/auth/profile` | Aktualizacja profilu | użytkownik |

### Wycieczki (`/api/trips`)

| Metoda | Endpoint | Opis | Dostęp |
| :--- | :--- | :--- | :--- |
| GET | `/api/trips` | Własne wycieczki z punktami | użytkownik |
| POST | `/api/trips` | Nowa wycieczka | użytkownik |
| GET | `/api/trips/:id` | Szczegóły wycieczki | właściciel lub admin |
| PUT | `/api/trips/:id` | Edycja wycieczki | właściciel lub admin |
| DELETE | `/api/trips/:id` | Usunięcie wycieczki i jej punktów | właściciel lub admin |
| POST | `/api/trips/:id/generate` | Generowanie punktów trasy | właściciel lub admin |
| GET | `/api/trips/admin/all` | Wszystkie wycieczki | admin |
| GET | `/api/trips/admin/waypoints` | Wszystkie punkty | admin |

### Punkty trasy

| Metoda | Endpoint | Opis | Dostęp |
| :--- | :--- | :--- | :--- |
| GET | `/api/trips/:tripId/waypoints` | Punkty wycieczki | właściciel lub admin |
| POST | `/api/trips/:tripId/waypoints` | Dodanie punktu | właściciel lub admin |
| DELETE | `/api/trips/:tripId/waypoints` | Usunięcie wszystkich punktów wycieczki | właściciel lub admin |
| PUT | `/api/trips/waypoints/:id` | Edycja punktu, na przykład oznaczenie jako odwiedzony | właściciel lub admin |
| DELETE | `/api/trips/waypoints/:id` | Usunięcie jednego punktu | właściciel lub admin |

### Użytkownicy (`/api/users`)

| Metoda | Endpoint | Opis | Dostęp |
| :--- | :--- | :--- | :--- |
| PUT | `/api/users/profile` | Edycja własnego profilu | użytkownik |
| PUT | `/api/users/change-password` | Zmiana własnego hasła | użytkownik |
| GET | `/api/users/me/export` | Pobranie wszystkich własnych danych (JSON) | użytkownik |
| DELETE | `/api/users/me` | Usunięcie własnego konta; w treści `{ "password": "..." }` | użytkownik |
| GET | `/api/users` | Lista użytkowników | admin |
| GET | `/api/users/stats` | Liczba użytkowników i wycieczek | admin |
| PUT | `/api/users/:id/role` | Zmiana roli | admin |
| DELETE | `/api/users/:id` | Usunięcie konta wraz z wycieczkami i punktami | admin |
