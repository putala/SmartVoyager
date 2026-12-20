const DEFAULT_INTENSITY = 5;
const DEFAULT_NUMBER_OF_POINTS = 10;
const DEFAULT_DISCOVERY_SPREAD = 5;
const MAX_SPREAD = 10;

// Zasięg eksploracji 0..10 przekłada się na 5..50 km dopuszczalnego zboczenia z drogi.
// Skala rośnie z kwadratem, żeby niskie wartości dawały dokładną kontrolę, a najwyższe pozwalały na dalekie wypady.
const MIN_DETOUR_KM = 5;
const MAX_DETOUR_KM = 50;

// Margines na niedokładne współrzędne: kandydat może leżeć o połowę dalej, niż prosimy model
const DETOUR_TOLERANCE_FACTOR = 1.5;

// Intensywność 0..10 przekłada się na czas zwiedzania jednego przystanku: od 120 do 30 minut
const MAX_STAY_MINUTES = 120;
const STAY_MINUTES_PER_INTENSITY_STEP = 9;

const detourKmForSpread = (discoverySpread) =>
    Math.round(MIN_DETOUR_KM + (MAX_DETOUR_KM - MIN_DETOUR_KM) * (discoverySpread / MAX_SPREAD) ** 2);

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
        stayMinutes: MAX_STAY_MINUTES - intensity * STAY_MINUTES_PER_INTENSITY_STEP,
    };
};

module.exports = { resolveGenerationSettings };
