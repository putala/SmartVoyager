const Groq = require('groq-sdk');
const mapService = require('./mapService');
const { collectAttractions, normalizeName } = require('./planning/attractionCatalog');
const { prioritizedCategories } = require('./planning/interestCategories');
const { findVerifiedPlace } = require('./planning/placeVerifier');
const { namesMatch, withWorkingLinks } = require('./planning/placeLinks');
const { selectStops } = require('./planning/stopSelector');
const { SYSTEM_PROMPT, buildTripPrompt } = require('./planning/tripPrompt');
const { resolveGenerationSettings } = require('./planning/tripSettings');
const { hasCoordinates, parseProposals, anchorEndpoints } = require('./planning/proposals');

const MODEL = 'openai/gpt-oss-120b';
// Więcej próbek na drodze daje więcej miejscowości, a katalog bierze po jednym miejscu z każdej
const TOWN_SAMPLES = 16;

let client = null;

// Pozwala testom podstawić udawanego klienta Groq; setClient(null) przywraca prawdziwego
exports.setClient = (mockClient) => {
    client = mockClient;
};

const getClient = () => {
    if (!client) {
        client = new Groq({ apiKey: process.env.GROQ_API_KEY });
    }
    return client;
};

const locate = (place) => (place.lat && place.lng
    ? { lat: place.lat, lng: place.lng }
    : mapService.geocode(place.address));

/**
 * Dane z mapy: współrzędne startu i celu, przebieg drogi, miejscowości i atrakcje po drodze
 */
const exploreRoute = async (trip, settings, preferences = {}) => {
    const start = await locate(trip.origin);
    const end = await locate(trip.destination);
    const roadLine = start && end ? await mapService.fetchRoadLine(start, end) : null;
    const towns = roadLine ? await mapService.townsAlongRoad(roadLine, TOWN_SAMPLES) : [];
    const categories = prioritizedCategories(preferences.interests, [trip.description, preferences.personalNotes]);
    const catalog = roadLine && settings.middleCount > 0
        ? await collectAttractions(roadLine, towns, settings.toleranceKm, categories)
        : [];
    return { start, end, roadLine, towns, catalog };
};

const requestProposals = async (prompt) => {
    let completion;
    try {
        completion = await getClient().chat.completions.create({
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: prompt },
            ],
            model: MODEL,
            response_format: { type: 'json_object' },
            reasoning_effort: 'low',
            max_completion_tokens: 7000,
        });
    } catch (error) {
        console.error('BŁĄD GROQ AI:', error);
        throw new Error(`Błąd AI: ${error.message}`, { cause: error });
    }
    return parseProposals(completion.choices[0]?.message?.content);
};

// Godziny i linki innego obiektu niż proponowany wprowadzałyby w błąd, zostaje tylko położenie
const placeDetails = (place, sameObject) => ({
    location: place.location,
    openingHours: sameObject ? place.openingHours : '',
    website: sameObject ? place.website : '',
    wikipedia: sameObject ? place.wikipedia : '',
    osmId: place.osmId,
});

/**
 * Propozycje z danymi z OpenStreetMap; nieznalezione zostają z położeniem od modelu i verified: false
 */
const verifyProposals = async (proposals, catalog, box) => {
    const catalogByName = new Map(catalog.map(place => [normalizeName(place.name), place]));
    const results = [];
    for (const proposal of proposals) {
        const place = catalogByName.get(normalizeName(proposal.name)) || await findVerifiedPlace(proposal, box);
        if (place) {
            const sameObject = namesMatch(proposal.name, place.osmName);
            results.push({ ...proposal, ...placeDetails(place, sameObject), verified: true });
        } else if (hasCoordinates(proposal)) {
            results.push({ ...proposal, verified: false });
        }
    }
    return results;
};

/**
 * Punkty trasy dla wycieczki: start, przystanki po drodze w kolejności przejazdu i cel,
 * w liczbie ustawionej suwakiem (mniej tylko wtedy, gdy model i mapa nie dały dość kandydatów)
 */
exports.generateWaypoints = async (trip, user) => {
    console.log(`[Groq AI] Generowanie trasy: ${trip.origin.address} -> ${trip.destination.address}`);
    const settings = resolveGenerationSettings(trip);

    const route = await exploreRoute(trip, settings, user.preferences);
    console.log(`[Groq AI] Katalog OpenStreetMap: ${route.catalog.length} atrakcji przy trasie.`);

    const prompt = buildTripPrompt({
        trip,
        preferences: user.preferences,
        settings,
        towns: route.towns,
        catalog: route.catalog,
    });
    const proposals = await requestProposals(prompt);
    const { first, last } = anchorEndpoints(proposals, route);

    const line = route.roadLine || [first.location, last.location];
    const box = mapService.boundingBox(line, settings.toleranceKm);
    const verified = await verifyProposals(proposals.slice(1, -1), route.catalog, box);
    const candidates = verified.map(stop => ({ stop, ...mapService.routePosition(stop.location, line) }));
    const selected = selectStops(candidates, settings.middleCount, settings.toleranceKm).map(candidate => candidate.stop);
    const stops = await Promise.all(selected.map(withWorkingLinks));

    const verifiedCount = stops.filter(stop => stop.verified).length;
    console.log(`[Groq AI] Sukces: zapisano ${stops.length + 2} punktów, ${verifiedCount} z ${stops.length} pośrednich potwierdzonych w OpenStreetMap.`);

    return [first, ...stops, last].map((stop, index) => ({ ...stop, order_index: index + 1 }));
};
