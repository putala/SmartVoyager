// Same scales as the backend (tripSettings.js), so the form can show what the sliders mean

const MIN_DETOUR_KM = 5;
const MAX_DETOUR_KM = 100;
const MIN_STAY_MINUTES = 30;
const MAX_STAY_MINUTES = 300;
const STAY_ROUNDING_MINUTES = 5;
const MAX_SLIDER = 10;

/**
 * Allowed detour from the road for the discovery spread slider, in kilometres
 */
export function detourKmForSpread(spread: number): number {
    return Math.round(MIN_DETOUR_KM + (MAX_DETOUR_KM - MIN_DETOUR_KM) * (spread / MAX_SLIDER) ** 2);
}

/**
 * Sightseeing time per stop for the intensity slider, in minutes
 */
function stayMinutesForIntensity(intensity: number): number {
    const minutes = MIN_STAY_MINUTES + (MAX_STAY_MINUTES - MIN_STAY_MINUTES) * ((MAX_SLIDER - intensity) / MAX_SLIDER) ** 2;
    return Math.round(minutes / STAY_ROUNDING_MINUTES) * STAY_ROUNDING_MINUTES;
}

/**
 * Sightseeing time as text, e.g. "45 min" or "2 h 40 min"
 */
export function formatStayTime(intensity: number): string {
    const minutes = stayMinutesForIntensity(intensity);
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) return `${rest} min`;
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * Time picked in the picker as "HH:MM", the format stored in the trip
 */
export function toTimeText(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
