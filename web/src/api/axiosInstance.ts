import axios from 'axios';

// Adres API z web/.env (VITE_API_URL), domyślnie serwer uruchomiony lokalnie
const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Interceptor żądań: Dodaje token do każdego zapytania
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Interceptor odpowiedzi: wygasła sesja kończy się wylogowaniem
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');

            // Przekierowanie do logowania (tylko jeśli nie jesteśmy już na stronie logowania)
            if (!window.location.pathname.includes('/login')) {
                window.location.href = '/login';
            }
        }

        // Zwracamy błąd dalej, aby catch w komponentach (np. TripDetailsPage) też mógł go obsłużyć
        return Promise.reject(error);
    }
);

export default api;
