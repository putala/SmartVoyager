import { formatStayTime } from './tripSettings';

export type SummaryKey = 'dates' | 'times' | 'budget' | 'stay' | 'detour';

interface TripSummarySource {
    startDate?: string;
    endDate?: string;
    startTime?: string;
    endTime?: string;
    budget?: number;
    aiSettings?: { stayMinutes?: number; maxDetourKm?: number };
}

// Data z API ("2027-05-01T00:00:00.000Z") jako "01.05.2027", bez przesunięcia strefy czasowej
const formatDate = (value: string) => value.slice(0, 10).split('-').reverse().join('.');

function describeDates({ startDate, endDate }: TripSummarySource): string {
    const start = startDate ? formatDate(startDate) : '';
    const end = endDate ? formatDate(endDate) : '';
    if (start && end && start !== end) return `${start} – ${end}`;
    return start || end;
}

function describeTimes({ startTime, endTime }: TripSummarySource): string {
    if (startTime && endTime) return `${startTime}–${endTime}`;
    if (startTime) return `wyjazd ${startTime}`;
    if (endTime) return `powrót do ${endTime}`;
    return '';
}

/**
 * Parameters the user entered for the trip, only the filled ones
 */
export function tripSummaryItems(trip: TripSummarySource): { key: SummaryKey; label: string }[] {
    const { stayMinutes, maxDetourKm } = trip.aiSettings || {};
    const items: { key: SummaryKey; label: string }[] = [
        { key: 'dates', label: describeDates(trip) },
        { key: 'times', label: describeTimes(trip) },
        { key: 'budget', label: trip.budget ? `${trip.budget} PLN` : '' },
        { key: 'stay', label: stayMinutes ? `ok. ${formatStayTime(stayMinutes)} na przystanek` : '' },
        { key: 'detour', label: maxDetourKm ? `do ${maxDetourKm} km od trasy` : '' },
    ];
    return items.filter(item => item.label);
}
