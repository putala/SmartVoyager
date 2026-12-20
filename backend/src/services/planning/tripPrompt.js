// Budowa polecenia dla modelu językowego. Funkcje są czyste: te same dane dają ten sam tekst.

const SYSTEM_PROMPT = 'Jesteś precyzyjnym asystentem Voyager AI. Twoim zadaniem jest dostarczenie danych geograficznych w formacie JSON.';

const TRAVEL_STYLE_LABELS = {
    avoidPaidAttractions: 'unikaj płatnych atrakcji',
    onlyHiddenGems: 'preferuj mniej znane miejsca zamiast najpopularniejszych',
    kidFriendly: 'miejsca odpowiednie dla dzieci',
    disabilityAccess: 'miejsca dostępne dla osób z niepełnosprawnościami',
    preferWalking: 'krótkie dojścia piesze od parkingu',
};

const OSM_TYPE_LABELS = {
    museum: 'muzeum',
    attraction: 'atrakcja',
    castle: 'zamek/pałac',
    gallery: 'galeria',
    viewpoint: 'punkt widokowy',
    monument: 'pomnik',
    memorial: 'miejsce pamięci',
    zoo: 'zoo',
    theme_park: 'park rozrywki',
    artwork: 'dzieło sztuki',
    park: 'park',
    garden: 'ogród',
    nature_reserve: 'rezerwat przyrody',
    peak: 'szczyt',
    beach: 'plaża',
    ruins: 'ruiny',
    place_of_worship: 'świątynia',
    restaurant: 'restauracja',
    cafe: 'kawiarnia',
    water_park: 'park wodny',
    aquarium: 'akwarium',
};

const describeInterests = (preferences) => preferences?.interests?.join(', ') || 'ogólne zwiedzanie';

const describeTravelStyle = (preferences) => {
    const style = preferences?.travelStyle || {};
    const rules = Object.keys(TRAVEL_STYLE_LABELS).filter(key => style[key]).map(key => TRAVEL_STYLE_LABELS[key]);
    const notes = preferences?.personalNotes?.trim();
    if (notes) rules.push(`notatka użytkownika: ${notes}`);
    return rules.length > 0 ? rules.join('; ') : 'brak';
};

const describeBudget = (budget) => (budget > 0 ? `${budget} PLN` : 'budżet ekonomiczny');

const describeSpecialRequests = (description) => (description
    ? `DODATKOWE WYTYCZNE UŻYTKOWNIKA (PRIORYTET): ${description}`
    : 'Brak dodatkowych życzeń.');

const minutesOfDay = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
};

const describeSchedule = ({ startTime, endTime }) => {
    if (startTime && endTime) {
        const hours = Math.round((minutesOfDay(endTime) - minutesOfDay(startTime)) / 6) / 10;
        const window = hours > 0 ? ` (około ${hours} h na jazdę i zwiedzanie)` : '';
        return `Wyjazd o ${startTime}, koniec najpóźniej o ${endTime}${window}. Dobierz przystanki tak, aby zmieścić się w tych godzinach, i uwzględnij godziny otwarcia atrakcji.`;
    }
    if (startTime) return `Wyjazd o ${startTime}. Uwzględnij godziny otwarcia atrakcji.`;
    if (endTime) return `Koniec najpóźniej o ${endTime}. Uwzględnij godziny otwarcia atrakcji.`;
    return 'Brak ograniczeń.';
};

// Opis z planu ma zająć około minuty słuchania. Przy wielu punktach jest krótszy,
// żeby cała odpowiedź zmieściła się w limicie tokenów. Dłuższa opowieść powstaje osobno.
const descriptionSentences = (totalPoints) => {
    if (totalPoints <= 10) return '5-6';
    if (totalPoints <= 16) return '4-5';
    return '3-4';
};

const describeDescriptionRules = (totalPoints) => `W polu "description" napisz ${descriptionSentences(totalPoints)} pełnych zdań, które pozwolą poznać miejsce przed przyjazdem: czym jest, krótka historia (daty, postacie, wydarzenia), co konkretnie warto zobaczyć, ciekawostka, ile czasu zaplanować i czy wstęp jest płatny oraz dlaczego pasuje do zainteresowań użytkownika. Pisz rzeczowo jak przewodnik. Nie pisz o kolejności punktów, rozłożeniu na trasie, odległości od drogi, dalszej jeździe ani o pozostałym budżecie wycieczki. Dla startu i celu opisz samo miejsce.`;

const describeRoad = (towns) => (towns.length > 0
    ? `Droga samochodowa prowadzi kolejno przez: ${towns.join(', ')}. Wybieraj atrakcje w tych miejscowościach albo tuż obok nich, w tej kolejności.`
    : '');

const describeCatalog = (catalog) => {
    if (catalog.length === 0) return '';
    const lines = catalog.map(place => `- ${place.name} (${place.town}, ${OSM_TYPE_LABELS[place.type] || place.type})`);
    return `
        PRAWDZIWE ATRAKCJE Z OPENSTREETMAP (w kolejności przejazdu):
        ${lines.join('\n        ')}
        Propozycje po drodze wybieraj Z TEJ LISTY, dopasowując je do zainteresowań i budżetu, 
        a nazwę przepisuj dokładnie, bez zmian i dopisków. Punkty mają być rozłożone równomiernie na całej trasie, 
        najwyżej 2 z jednej miejscowości. Własne miejsce zaproponuj tylko wtedy, gdy na jakimś odcinku drogi lista 
        nie ma nic odpowiedniego, i tylko takie, którego istnienia i położenia jesteś pewien.`;
};

const typeLabel = (type) => OSM_TYPE_LABELS[type] || type || 'atrakcja';

/**
 * Krótki opis miejsca z katalogu oparty wyłącznie na danych z mapy
 */
const describePlaceFromMap = (place) =>
    `${place.name} – ${typeLabel(place.type)}${place.town ? ` w miejscowości ${place.town}` : ''}, obiekt z bazy OpenStreetMap.`;

/**
 * Polecenie opisania prawdziwych miejsc z katalogu, które trafiły do planu bez propozycji modelu
 */
const buildCatalogDescriptionPrompt = ({ places, preferences }) => {
    const lines = places.map(place => `- ${place.name} (${place.address || 'brak miejscowości'}): ${place.description}`);
    return `Jesteś profesjonalnym przewodnikiem Voyager AI. Opisz poniższe prawdziwe miejsca z OpenStreetMap:
        ${lines.join('\n        ')}
        ZAINTERESOWANIA: ${describeInterests(preferences)}.
        ${describeDescriptionRules(places.length + 2)}
        Jeśli nie znasz danego miejsca, opisz tylko to, co wynika z jego nazwy i rodzaju, bez wymyślania dat i faktów.
        Odpowiedź musi być WYŁĄCZNIE obiektem JSON:
        { "waypoints": [ { "name": "nazwa dokładnie jak na liście", "description": "opis" } ] }`;
};

/**
 * Pełne polecenie dla modelu na podstawie wycieczki, profilu użytkownika i danych z mapy
 */
const buildTripPrompt = ({ trip, preferences, settings, towns, catalog }) => {
    const origin = trip.origin.address;
    const destination = trip.destination.address;
    const totalPoints = settings.candidateCount + 2;

    return `Jesteś profesjonalnym przewodnikiem Voyager AI. 
        Zaplanuj trasę z: ${origin} do: ${destination}. ${describeRoad(towns)}
        Zwróć uwagę jakie miejscowości leżą na drodze między tymi lokalizacjami, aby na całej trasie znaleźć coś ciekawego.
        ${describeCatalog(catalog)}
        PARAMETRY LOGICZNE:
        - GEOGRAFIA: Punkty pośrednie MUSZĄ leżeć przy głównej drodze z ${origin} do ${destination}, najdalej ${settings.maxDetourKm} km od niej. Nie proponuj miejsc w innych kierunkach ani poza tym pasem. Nie proponuj atrakcji w miejscowości startu ani celu: przystanki mają leżeć pomiędzy nimi.
        - CZAS ZWIEDZANIA: około ${settings.stayMinutes} minut na każdy przystanek. Wybieraj miejsca, które da się sensownie zwiedzić w tym czasie: przy krótkim czasie np. punkt widokowy lub mały zabytek, przy kilku godzinach np. szlak górski lub duże muzeum.
        - GODZINY: ${describeSchedule(trip)}
        - LICZBA PUNKTÓW: DOKŁADNIE ${totalPoints} (start, ${settings.candidateCount} propozycji po drodze, cel).
        - ZAINTERESOWANIA: ${describeInterests(preferences)}.
        - BUDŻET: ${describeBudget(trip.budget)}. Dobieraj miejsca, których koszt zwiedzania mieści się w budżecie.
        - STYL PODRÓŻY: ${describeTravelStyle(preferences)}.
        - KONIECZNE WYTYCZNE: ${describeSpecialRequests(trip.description)}

        WYMAGANIA TECHNICZNE:
        1. Każde miejsce MUSI istnieć w rzeczywistości. W polu "name" podaj krótką, oficjalną nazwę obiektu, pod którą jest na mapie (bez dopisków i myślników).
        2. Podaj współrzędne geograficzne (lat, lng) jako float.
        3. Odpowiedź musi być WYŁĄCZNIE obiektem JSON.
        4. Pierwszym punktem trasy ma być ${origin}.
        5. Ostatnim punktem trasy ma być ${destination}.
        6. Punkty ułóż w kolejności przejazdu. Każdy kolejny punkt jest bliżej celu niż poprzedni, bez cofania się.
        7. W polu "address" podaj ulicę (jeśli ją znasz) i miejscowość.
        8. ${describeDescriptionRules(totalPoints)}

        STRUKTURA JSON:
        {
          "waypoints": [
            {
              "name": "Pełna nazwa",
              "address": "Ulica, Miasto",
              "description": "Opis miejsca zgodnie z punktem 8.",
              "location": { "lat": 0.0, "lng": 0.0 },
              "order_index": 1
            }
          ]
        }`;
};

module.exports = {
    SYSTEM_PROMPT,
    buildTripPrompt,
    buildCatalogDescriptionPrompt,
    describePlaceFromMap,
    describeInterests,
    describeTravelStyle,
    describeSchedule,
};
