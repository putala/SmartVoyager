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

    // Część opowieści przewodnika; model może ją pisać kilkanaście sekund
    getNarrationPart: async (wpId: string, part: number) => {
        const response = await api.post<{ data: NarrationPart }>(`/trips/waypoints/${wpId}/narration/${part}`, undefined, { timeout: 120000 });
        return response.data.data;
    },

    deleteWaypoint: async (wpId: string) => {
        const response = await api.delete(`/trips/waypoints/${wpId}`);
        return response.data;
    },
};
