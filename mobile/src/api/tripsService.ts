import api from './axiosInstance';
import type { NarrationPart, Trip, Waypoint } from '../types';

export const tripsService = {
    getTrips: async () => {
        const response = await api.get<{ data: Trip[] }>('/trips');
        return response.data;
    },

    getTripDetails: async (id: string) => {
        const response = await api.get<{ data: Trip }>(`/trips/${id}`);
        return response.data;
    },

    updateTrip: async (id: string, data: Partial<Trip>) => {
        const response = await api.put<{ data: Trip }>(`/trips/${id}`, data);
        return response.data;
    },

    deleteTrip: async (id: string) => {
        const response = await api.delete(`/trips/${id}`);
        return response.data;
    },

    // Generowanie trwa dłużej niż zwykłe żądanie, stąd osobny limit czasu
    generateAIWaypoints: async (tripId: string) => {
        const response = await api.post<{ data: Waypoint[] }>(`/trips/${tripId}/generate`, undefined, { timeout: 120000 });
        return response.data;
    },

    updateWaypoint: async (wpId: string, data: Partial<Waypoint>) => {
        const response = await api.put<{ data: Waypoint }>(`/trips/waypoints/${wpId}`, data);
        return response.data;
    },

    // OPOWIEŚĆ PRZEWODNIKA - wszystkie części po kolei, każda to osobne zapytanie do modelu.
    // onPart dostaje dotychczasowe części, więc tekst może pojawiać się w trakcie generowania.
    generateNarration: async (waypointId: string, onPart: (parts: string[]) => void) => {
        const parts: string[] = [];
        for (;;) {
            const response = await api.post<{ data: NarrationPart }>(
                `/trips/waypoints/${waypointId}/narration/${parts.length}`,
                undefined,
                { timeout: 120000 },
            );
            const { text, partCount } = response.data.data;
            if (!text) return parts;
            parts.push(text);
            onPart([...parts]);
            if (parts.length >= partCount) return parts;
        }
    },

    deleteNarration: (waypointId: string) => api.delete(`/trips/waypoints/${waypointId}/narration`),

    deleteWaypoint: async (wpId: string) => {
        const response = await api.delete(`/trips/waypoints/${wpId}`);
        return response.data;
    },
};
