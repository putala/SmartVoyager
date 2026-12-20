// Same scales as the backend (tripSettings.js), so the form can show what the sliders mean

const MIN_DETOUR_KM = 5;
const MAX_DETOUR_KM = 50;
const MAX_SPREAD = 10;

/**
 * Allowed detour from the road for the discovery spread slider, in kilometres
 */
export function detourKmForSpread(spread: number): number {
    return Math.round(MIN_DETOUR_KM + (MAX_DETOUR_KM - MIN_DETOUR_KM) * (spread / MAX_SPREAD) ** 2);
}

/**
 * Sightseeing time per stop for the intensity slider, in minutes
 */
export function stayMinutesForIntensity(intensity: number): number {
    return 120 - intensity * 9;
}
