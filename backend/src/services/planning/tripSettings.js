const DEFAULT_INTENSITY = 5;
const DEFAULT_NUMBER_OF_POINTS = 10;
const DEFAULT_DISCOVERY_SPREAD = 5;
const MAX_SLIDER = 10;

// Zasięg eksploracji 0..10 przekłada się na 5..100 km dopuszczalnego zboczenia z drogi.
// Skala rośnie z kwadratem, żeby niskie wartości dawały dokładną kontrolę, a najwyższe pozwalały na dalekie wypady.
const MIN_DETOUR_KM = 5;
const MAX_DETOUR_KM = 100;

// Margines na niedokładne współrzędne: kandydat może leżeć o połowę dalej, niż prosimy model
const DETOUR_TOLERANCE_FACTOR = 1.5;

// Intensywność 0..10 przekłada się na czas zwiedzania jednego przystanku: od 5 godzin (np. wyjście w góry)
// do 30 minut. Skala z kwadratem daje większość wartości w przedziale typowego zwiedzania (1-3 h).
const MIN_STAY_MINUTES = 30;
const MAX_STAY_MINUTES = 300;
const STAY_ROUNDING_MINUTES = 5;

const detourKmForSpread = (discoverySpread) =>
    Math.round(MIN_DETOUR_KM + (MAX_DETOUR_KM - MIN_DETOUR_KM) * (discoverySpread / MAX_SLIDER) ** 2);

const stayMinutesForIntensity = (intensity) => {
    const minutes = MIN_STAY_MINUTES + (MAX_STAY_MINUTES - MIN_STAY_MINUTES) * ((MAX_SLIDER - intensity) / MAX_SLIDER) ** 2;
    return Math.round(minutes / STAY_ROUNDING_MINUTES) * STAY_ROUNDING_MINUTES;
};

/**
 * Ustawienia generowania wyliczone z suwaków wycieczki. Model dostaje kilka propozycji zapasowych,
 * bo część może odpaść przy weryfikacji lub leżeć za daleko od drogi.
 */
const resolveGenerationSettings = (trip) => {
    const {
        intensity = DEFAULT_INTENSITY,
        numberOfPoints = DEFAULT_NUMBER_OF_POINTS,
        discoverySpread = DEFAULT_DISCOVERY_SPREAD,
    } = trip.aiSettings || {};
    const middleCount = Math.max(0, numberOfPoints - 2);
    const maxDetourKm = detourKmForSpread(discoverySpread);

    return {
        intensity,
        middleCount,
        candidateCount: middleCount > 0 ? middleCount + Math.min(3, Math.ceil(middleCount / 3)) : 0,
        maxDetourKm,
        toleranceKm: maxDetourKm * DETOUR_TOLERANCE_FACTOR,
        stayMinutes: stayMinutesForIntensity(intensity),
    };
};

module.exports = { resolveGenerationSettings };
