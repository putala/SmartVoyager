// Same limits as the Trip model on the backend (aiSettings.stayMinutes, maxDetourKm and descriptionScale)

export const STAY_MINUTES = { min: 30, max: 300, step: 15, default: 90 };
export const POINT_COUNT = { min: 1, max: 20, step: 1 };
export const DETOUR_KM = { min: 5, max: 100, step: 1, default: 30 };

/**
 * Sightseeing time as text, e.g. "45 min" or "2 h 30 min"
 */
export function formatStayTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours === 0) return `${rest} min`;
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

// Description length relative to the standard one; above 1 the narrator reads a longer guide story
export const DESCRIPTION_SCALE = { min: 0.5, max: 20, step: 0.5, default: 1 };
// A standard description has about 180 words and the narrator reads about 140 words per minute
const LISTENING_MINUTES_PER_SCALE = 180 / 140;

/**
 * Description length as text, e.g. "krótkie", "standardowe" or "×5 · ok. 6 min słuchania"
 */
export function formatDescriptionScale(scale: number): string {
    if (scale < 1) return 'krótkie';
    if (scale === 1) return 'standardowe';
    const minutes = Math.max(1, Math.round(scale * LISTENING_MINUTES_PER_SCALE));
    return `×${String(scale).replace('.', ',')} · ok. ${minutes} min słuchania`;
}

interface TripSchedule {
    startDate: string;
    endDate: string;
    startTime: string;
    endTime: string;
}

/**
 * Message about an impossible schedule, empty when dates and times are consistent.
 * Dates are "YYYY-MM-DD" and times "HH:MM", so comparing the strings compares the values.
 */
export function scheduleError(trip: TripSchedule): string {
    if (trip.startDate && trip.endDate && trip.endDate < trip.startDate) {
        return 'Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.';
    }
    const oneDay = !trip.endDate || trip.startDate === trip.endDate;
    if (oneDay && trip.startTime && trip.endTime && trip.endTime <= trip.startTime) {
        return 'Przy wycieczce jednodniowej godzina powrotu musi być późniejsza niż godzina wyjazdu.';
    }
    return '';
}

/**
 * Time picked in the picker as "HH:MM", the format stored in the trip
 */
export function toTimeText(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}