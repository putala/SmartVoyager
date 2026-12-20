const Groq = require('groq-sdk');
const mapService = require('./mapService');
const { collectAttractions, normalizeName } = require('./planning/attractionCatalog');
const { prioritizedCategories } = require('./planning/interestCategories');
const { NARRATION_SYSTEM_PROMPT, narrationPlan, buildNarrationPrompt } = require('./planning/narration');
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

// Darmowe konto Groq ma limit tokenów na minutę, więc kilka części opowieści pod rząd może go wyczerpać.
// Wtedy zapytanie czeka tyle, ile poda Groq w nagłówku retry-after, i próbuje ponownie.
const RATE_LIMIT_RETRIES = 2;
const DEFAULT_RETRY_SECONDS = 10;
const MAX_RETRY_SECONDS = 30;

const retryDelayMs = (error) => {
    const seconds = Number(error.headers?.['retry-after']);
    return Math.min(MAX_RETRY_SECONDS, Number.isFinite(seconds) ? seconds : DEFAULT_RETRY_SECONDS) * 1000;
};

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const createCompletion = async (request, retriesLeft = RATE_LIMIT_RETRIES) => {
    try {
        return await getClient().chat.completions.create(request);
    } catch (error) {
        if (error.status !== 429 || retriesLeft === 0) throw error;
        await wait(retryDelayMs(error));
        return createCompletion(request, retriesLeft - 1);
    }
};

/**
 * Treść odpowiedzi modelu na polecenie; `json` wymusza odpowiedź w formacie JSON
 */
const complete = async ({ system, prompt, maxTokens, json = false }) => {
    try {
        const completion = await createCompletion({
            messages: [
                { role: 'system', content: system },
                { role: 'user', content: prompt },
            ],
            model: MODEL,
            ...(json && { response_format: { type: 'json_object' } }),
            reasoning_effort: 'low',
            max_completion_tokens: maxTokens,
        });
        return completion.choices[0]?.message?.content;
    } catch (error) {
        console.error('BŁĄD GROQ AI:', error);
        throw new Error(`Błąd AI: ${error.message}`, { cause: error });
    }
};

const requestProposals = async (prompt) => parseProposals(
    await complete({ system: SYSTEM_PROMPT, prompt, maxTokens: 7000, json: true })
);

// Polskie słowo to średnio 2-3 tokeny, a model zużywa część limitu na rozumowanie
const NARRATION_TOKENS_PER_WORD = 3;
const NARRATION_REASONING_TOKENS = 1000;

/**
 * Jedna część opowieści przewodnika o przystanku, o długości wynikającej z suwaka opowieści
 */
exports.generateNarrationPart = async (waypoint, storyMinutes, partIndex, preferences = {}) => {
    const plan = narrationPlan(storyMinutes);
    const text = await complete({
        system: NARRATION_SYSTEM_PROMPT,
        prompt: buildNarrationPrompt({ waypoint, partIndex, plan, preferences }),
        maxTokens: plan.wordsPerPart * NARRATION_TOKENS_PER_WORD + NARRATION_REASONING_TOKENS,
    });
    if (!text?.trim()) throw new Error('Błąd AI: model nie zwrócił opowieści');
    return text.trim();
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
