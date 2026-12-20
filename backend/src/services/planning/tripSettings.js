const DEFAULT_NUMBER_OF_POINTS = 10;
const DEFAULT_STAY_MINUTES = 90;
const DEFAULT_DETOUR_KM = 30;
// Domyślny dodatkowy czas opowieści przewodnika, gdy wycieczka nie ma jeszcze tego ustawienia
const DEFAULT_STORY_MINUTES = 10;

// Margines na niedokładne współrzędne: kandydat może leżeć o połowę dalej, niż prosimy model
const DETOUR_TOLERANCE_FACTOR = 1.5;

/**
 * Ustawienia generowania wyliczone z suwaków wycieczki. Model dostaje kilka propozycji zapasowych,
 * bo część może odpaść przy weryfikacji lub leżeć za daleko od drogi.
 */
const resolveGenerationSettings = (trip) => {
    const {
        numberOfPoints = DEFAULT_NUMBER_OF_POINTS,
        stayMinutes = DEFAULT_STAY_MINUTES,
        maxDetourKm = DEFAULT_DETOUR_KM,
    } = trip.aiSettings || {};
    const middleCount = Math.max(0, numberOfPoints - 2);

    return {
        middleCount,
        candidateCount: middleCount > 0 ? middleCount + Math.min(3, Math.ceil(middleCount / 3)) : 0,
        maxDetourKm,
        toleranceKm: maxDetourKm * DETOUR_TOLERANCE_FACTOR,
        stayMinutes,
    };
};

module.exports = { resolveGenerationSettings, DEFAULT_STORY_MINUTES };
