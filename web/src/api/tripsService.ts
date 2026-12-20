import api from './axiosInstance';
import { isAxiosError } from 'axios';
import type { AdminTrip, AdminWaypoint, NarrationPart, Trip, Waypoint } from '../types';

// Pomocnicza funkcja do obsługi błędów API
const handleApiError = (error: unknown) => {
    if (!isAxiosError<{ message?: string }>(error)) return 'Generowanie trasy nie powiodło się.';
    const status = error.response?.status;
    const message = error.response?.data?.message || error.message;

    if (status === 429) return message || 'Zbyt wiele generowań trasy. Spróbuj ponownie za kilka minut.';
    if (status === 401) return 'Sesja wygasła. Zaloguj się ponownie.';
    if (status === 403) return 'Brak uprawnień do tej wycieczki.';
    if (!error.response) return 'Brak połączenia z serwerem.';

    return message || 'Generowanie trasy nie powiodło się.';
};

// Model może pisać jedną część opowieści kilkanaście sekund, a przy limicie Groq serwer jeszcze czeka
const getNarrationPart = (waypointId: string, part: number) =>
    api.post<{ data: NarrationPart }>(`/trips/waypoints/${waypointId}/narration/${part}`, undefined, { timeout: 120000 })
        .then(res => res.data.data);

export const tripsService = {
    // POBIERANIE WYCIECZEK
    getTrips: () => api.get<{ data: Trip[] }>('/trips').then(res => res.data),

    // SZCZEGÓŁY WYCIECZKI
    getTripDetails: (id: string) => api.get<{ data: Trip }>(`/trips/${id}`).then(res => res.data),

    // TWORZENIE
    createTrip: (tripData: Partial<Trip>) => api.post('/trips', tripData),

    // AKTUALIZACJA
    updateTrip: (id: string, data: Partial<Trip>) => api.put(`/trips/${id}`, data),

    // ULUBIONE
    toggleFavorite: (id: string, isFavorite: boolean) =>
        api.put(`/trips/${id}`, { isFavorite }).then(res => res.data),

    // USUWANIE
    deleteTrip: (id: string) => api.delete(`/trips/${id}`),

    // GENEROWANIE AI - z wbudowanym handlerem błędu dla wygody
    generateAIWaypoints: async (id: string) => {
        try {
            return await api.post(`/trips/${id}/generate`);
        } catch (error) {
            throw new Error(handleApiError(error));
        }
    },

    // WAYPOINTS
    getWaypoints: (tripId: string) => api.get(`/trips/${tripId}/waypoints`),

    updateWaypoint: (id: string, data: Partial<Waypoint>) =>
        api.put(`/trips/waypoints/${id}`, data),

    deleteWaypoint: (id: string) =>
        api.delete(`/trips/waypoints/${id}`),

    // OPOWIEŚĆ PRZEWODNIKA - wszystkie części po kolei, każda to osobne zapytanie do modelu.
    // onPart dostaje dotychczasowe części, więc tekst może pojawiać się w trakcie generowania.
    generateNarration: async (waypointId: string, onPart: (parts: string[]) => void) => {
        const parts: string[] = [];
        for (;;) {
            const { text, partCount } = await getNarrationPart(waypointId, parts.length);
            if (!text) return parts;
            parts.push(text);
            onPart([...parts]);
            if (parts.length >= partCount) return parts;
        }
    },

    deleteNarration: (waypointId: string) => api.delete(`/trips/waypoints/${waypointId}/narration`),

    // ADMIN
    adminGetAllTrips: () => api.get<{ data: AdminTrip[] }>('/trips/admin/all').then(res => res.data),
    adminGetAllWaypoints: () => api.get<{ data: AdminWaypoint[] }>('/trips/admin/waypoints').then(res => res.data),
};