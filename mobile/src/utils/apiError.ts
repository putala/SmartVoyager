import { isAxiosError } from 'axios';

/**
 * Komunikat zwrócony przez serwer albo tekst zastępczy, gdy serwer go nie podał
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
    if (isAxiosError<{ message?: string }>(error)) {
        return error.response?.data?.message || fallback;
    }
    return fallback;
}

/**
 * Kod HTTP odpowiedzi serwera, jeśli jakakolwiek odpowiedź przyszła
 */
export function apiErrorStatus(error: unknown): number | undefined {
    return isAxiosError(error) ? error.response?.status : undefined;
}

/**
 * Żądanie nie dotarło do serwera (brak sieci lub serwer nie odpowiada)
 */
export function isNetworkError(error: unknown): boolean {
    return isAxiosError(error) && !error.response;
}
