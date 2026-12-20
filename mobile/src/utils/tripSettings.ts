// Same limits as the Trip model on the backend (aiSettings.stayMinutes and aiSettings.maxDetourKm)

export const STAY_MINUTES = { min: 30, max: 300, step: 15, default: 90 };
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

export const TIME_CONFLICT_MESSAGE = 'Przy wycieczce jednodniowej godzina powrotu musi być późniejsza niż godzina wyjazdu.';

/**
 * True for a one-day trip whose return time is not after the departure time
 */
export function isReturnBeforeDeparture(trip: { startDate: string; endDate: string; startTime: string; endTime: string }): boolean {
    const oneDay = !trip.endDate || trip.startDate === trip.endDate;
    return oneDay && Boolean(trip.startTime && trip.endTime) && trip.endTime <= trip.startTime;
}

/**
 * Time picked in the picker as "HH:MM", the format stored in the trip
 */
export function toTimeText(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}