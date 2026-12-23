jest.mock('../../src/services/mapService', () => require('../helpers/mapServiceStub').createMapServiceStub());
jest.mock('../../src/models/User');
jest.mock('../../src/models/Trip');
jest.mock('../../src/models/Waypoint');

const request = require('supertest');
const { TEST_JWT_SECRET, createAuthUser } = require('../helpers/testAuth');

process.env.JWT_SECRET = TEST_JWT_SECRET;

const app = require('../../src/app');
const User = require('../../src/models/User');
const Trip = require('../../src/models/Trip');
const Waypoint = require('../../src/models/Waypoint');
const aiService = require('../../src/services/aiService');
const mapService = require('../../src/services/mapService');
const { createFakeGroqClient, lastPrompt } = require('../helpers/fakeGroqClient');
const { buildTrip, buildModelWaypoints, pointAlongRoad } = require('../helpers/tripFixtures');

const tripDoc = (ownerId, aiSettings = {}) => {
    const data = buildTrip({ aiSettings });
    return {
        _id: '64b100000000000000000001',
        id: '64b100000000000000000001',
        user: ownerId,
        title: data.title,
        origin: data.origin,
        destination: data.destination,
        budget: data.budget,
        description: data.description,
        aiSettings: data.aiSettings,
    };
};

const asQuery = (value) => ({
    populate: jest.fn().mockReturnThis(),
    sort: jest.fn().mockResolvedValue(value),
    then: undefined,
});

const generate = (tripId, token) => {
    const call = request(app).post(`/api/trips/${tripId}/generate`);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
};

const useModelResponse = (options) => {
    const client = createFakeGroqClient(options);
    aiService.setClient(client);
    return client;
};

const stubAuthenticatedUser = (user) => {
    User.findById.mockReturnValue({
        select: jest.fn().mockResolvedValue(user),
    });
};

describe('POST /api/trips/:id/generate - generowanie i zapis punktów trasy', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        mapService.findPlace.mockResolvedValue(null);
        Waypoint.deleteMany.mockResolvedValue({ deletedCount: 0 });
        Waypoint.create.mockImplementation(async (data) => ({ ...data, _id: `wp-${data.order_index}` }));
        Waypoint.find.mockReturnValue(asQuery([]));
        Trip.findByIdAndUpdate.mockResolvedValue(null);
        Trip.create.mockImplementation(async (data) => ({
            _id: '64b100000000000000000099',
            id: '64b100000000000000000099',
            ...data,
            aiSettings: data.aiSettings || { stayMinutes: 90, numberOfPoints: 10, maxDetourKm: 30 },
        }));
    });

    afterEach(() => {
        aiService.setClient(null);
    });

    test('zapisuje tyle punktów, ile ustawiono w wycieczce, w kolejności od startu do celu', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const trip = tripDoc(user._id, { numberOfPoints: 5, maxDetourKm: 9 });
        Trip.findById.mockResolvedValue(trip);
        useModelResponse({ waypoints: buildModelWaypoints(6) });

        // Act
        const response = await generate(trip._id, token);

        // Assert
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveLength(5);
        expect(Waypoint.deleteMany).toHaveBeenCalledWith(expect.objectContaining({ trip: trip._id }));
        expect(Waypoint.create).toHaveBeenCalledTimes(5);
        expect(Waypoint.create.mock.calls.map(([point]) => point.order_index)).toEqual([1, 2, 3, 4, 5]);
        expect(Waypoint.create.mock.calls[0][0].name).toBe('Kraków');
        expect(Waypoint.create.mock.calls[4][0].name).toBe('Wrocław');
    });

    test('wycieczka utworzona przez API z suwakiem 4 punktów dostaje plan z 4 punktów', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const created = await request(app)
            .post('/api/trips')
            .set('Authorization', `Bearer ${token}`)
            .send({ ...buildTrip(), aiSettings: { numberOfPoints: 4, stayMinutes: 180, maxDetourKm: 30 } });
        Trip.findById.mockResolvedValue({
            ...created.body.data,
            user: user._id,
            aiSettings: { numberOfPoints: 4, stayMinutes: 180, maxDetourKm: 30 },
        });
        useModelResponse({ waypoints: buildModelWaypoints(5) });

        // Act
        const response = await generate(created.body.data._id, token);

        // Assert
        expect(created.status).toBe(201);
        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(4);
    });

    test('ustawienia spoza dozwolonego zakresu są odrzucane przy tworzeniu wycieczki', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        Trip.create.mockRejectedValueOnce(Object.assign(new Error('Validation failed'), { name: 'ValidationError' }));

        // Act
        const response = await request(app)
            .post('/api/trips')
            .set('Authorization', `Bearer ${token}`)
            .send({ ...buildTrip(), aiSettings: { numberOfPoints: 25 } });

        // Assert
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
    });

    test('ponowne generowanie najpierw zapisuje nowy plan, a potem usuwa poprzednie punkty', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const trip = tripDoc(user._id, { numberOfPoints: 4 });
        Trip.findById.mockResolvedValue(trip);
        useModelResponse({
            waypoints: buildModelWaypoints(4).map(point => ({ ...point, name: `Nowy ${point.name}` })),
        });

        // Act
        const response = await generate(trip._id, token);

        // Assert
        expect(response.status).toBe(200);
        const newIds = Waypoint.create.mock.calls.map(([point]) => `wp-${point.order_index}`);
        expect(Waypoint.deleteMany).toHaveBeenCalledWith({ trip: trip._id, _id: { $nin: newIds } });
        expect(Waypoint.create).toHaveBeenCalledTimes(4);
        expect(Waypoint.create.mock.calls.every(([point]) => point.name.startsWith('Nowy'))).toBe(true);
        const deleteOrder = Waypoint.deleteMany.mock.invocationCallOrder[0];
        const createOrder = Waypoint.create.mock.invocationCallOrder[0];
        expect(createOrder).toBeLessThan(deleteOrder);
    });

    test('błąd modelu nie usuwa istniejącego planu', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const trip = tripDoc(user._id, { numberOfPoints: 4 });
        Trip.findById.mockResolvedValue(trip);
        useModelResponse({ error: new Error('Service unavailable') });

        // Act
        const response = await generate(trip._id, token);

        // Assert
        expect(response.status).toBe(503);
        expect(response.body.message).toBe('Błąd AI: Service unavailable');
        expect(Waypoint.deleteMany).not.toHaveBeenCalled();
        expect(Waypoint.create).not.toHaveBeenCalled();
    });

    test('dane potwierdzone w OpenStreetMap trafiają do zapisywanych punktów trasy', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const trip = tripDoc(user._id, { numberOfPoints: 3 });
        Trip.findById.mockResolvedValue(trip);
        mapService.findPlace.mockResolvedValueOnce({
            osmName: 'Atrakcja 1',
            location: pointAlongRoad(0.5),
            openingHours: 'Tu-Su 10:00-18:00',
            website: 'https://zamek.pl/',
            osmId: 'way/42',
        });
        useModelResponse({ waypoints: buildModelWaypoints(1) });

        // Act
        const response = await generate(trip._id, token);

        // Assert
        expect(response.status).toBe(200);
        expect(response.body.data[1]).toMatchObject({
            verified: true,
            openingHours: 'Tu-Su 10:00-18:00',
            website: 'https://zamek.pl/',
            osmId: 'way/42',
        });
    });

    test('preferencje użytkownika z tokenu trafiają do polecenia dla modelu', async () => {
        // Arrange
        const preferences = {
            interests: ['muzea_techniki', 'punkty_widokowe'],
            travelStyle: { kidFriendly: true },
            personalNotes: 'jedziemy z dziećmi',
        };
        const { user, token } = createAuthUser({ preferences });
        stubAuthenticatedUser(user);
        const trip = tripDoc(user._id, { numberOfPoints: 3 });
        Trip.findById.mockResolvedValue(trip);
        const client = useModelResponse({ waypoints: buildModelWaypoints(2) });

        // Act
        await generate(trip._id, token);

        // Assert
        const prompt = lastPrompt(client);
        expect(prompt).toContain('ZAINTERESOWANIA: muzea_techniki, punkty_widokowe.');
        expect(prompt).toContain('miejsca odpowiednie dla dzieci; notatka użytkownika: jedziemy z dziećmi');
    });

    test('bez tokenu serwer zwraca 401 i nie wywołuje modelu', async () => {
        // Arrange
        const { user } = createAuthUser();
        const trip = tripDoc(user._id, { numberOfPoints: 4 });
        Trip.findById.mockResolvedValue(trip);
        const client = useModelResponse({ waypoints: buildModelWaypoints(4) });

        // Act
        const response = await generate(trip._id);

        // Assert
        expect(response.status).toBe(401);
        expect(client.requests).toHaveLength(0);
        expect(Waypoint.create).not.toHaveBeenCalled();
    });

    test('użytkownik nie może wygenerować planu cudzej wycieczki', async () => {
        // Arrange
        const { user: owner } = createAuthUser();
        const { user: other, token: otherToken } = createAuthUser();
        stubAuthenticatedUser(other);
        const trip = tripDoc(owner._id, { numberOfPoints: 4 });
        Trip.findById.mockResolvedValue(trip);
        const client = useModelResponse({ waypoints: buildModelWaypoints(4) });

        // Act
        const response = await generate(trip._id, otherToken);

        // Assert
        expect(response.status).toBe(403);
        expect(response.body.message).toBe('Brak uprawnień');
        expect(client.requests).toHaveLength(0);
        expect(Waypoint.create).not.toHaveBeenCalled();
    });

    test('administrator może wygenerować plan wycieczki innego użytkownika', async () => {
        // Arrange
        const { user: owner } = createAuthUser();
        const { user: admin, token: adminToken } = createAuthUser({ role: 'admin' });
        stubAuthenticatedUser(admin);
        const trip = tripDoc(owner._id, { numberOfPoints: 4 });
        Trip.findById.mockResolvedValue(trip);
        useModelResponse({ waypoints: buildModelWaypoints(4) });

        // Act
        const response = await generate(trip._id, adminToken);

        // Assert
        expect(response.status).toBe(200);
        expect(Waypoint.create).toHaveBeenCalledTimes(4);
    });

    test('generowanie dla nieistniejącej wycieczki kończy się błędem i nie wywołuje modelu', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        Trip.findById.mockResolvedValue(null);
        const client = useModelResponse({ waypoints: buildModelWaypoints(4) });

        // Act
        const response = await generate('64b000000000000000000000', token);

        // Assert
        expect(response.status).toBe(404);
        expect(response.body.message).toBe('Nie znaleziono zasobu');
        expect(client.requests).toHaveLength(0);
    });

    test('jedenaste generowanie w ciągu 15 minut przez tego samego użytkownika jest odrzucane', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        Trip.findById.mockResolvedValue(null);
        for (let attempt = 0; attempt < 10; attempt += 1) {
            await generate('64b000000000000000000000', token);
        }

        // Act
        const response = await generate('64b000000000000000000000', token);

        // Assert
        expect(response.status).toBe(429);
        expect(response.body.message).toContain('Zbyt wiele generowań');
    });
});

describe('PUT /api/trips - edycja przyjmuje tylko dozwolone pola', () => {
    test('wycieczka: właściciel i operatory MongoDB z treści żądania nie trafiają do bazy', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        const { user: other } = createAuthUser();
        stubAuthenticatedUser(user);
        const trip = tripDoc(user._id);
        Trip.findById.mockResolvedValue(trip);
        Trip.findByIdAndUpdate.mockResolvedValue(trip);

        // Act
        const response = await request(app)
            .put(`/api/trips/${trip._id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ title: 'Nowy tytuł', user: other._id, $set: { user: other._id } });

        // Assert
        expect(response.status).toBe(200);
        expect(Trip.findByIdAndUpdate.mock.calls[0][1]).toEqual({ title: 'Nowy tytuł' });
    });

    test('punkt trasy: klient nie może sam oznaczyć miejsca jako potwierdzonego w OpenStreetMap', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const waypoint = { _id: '64b100000000000000000077', trip: tripDoc(user._id) };
        Waypoint.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(waypoint) });
        Waypoint.findByIdAndUpdate.mockResolvedValue(waypoint);

        // Act
        const response = await request(app)
            .put(`/api/trips/waypoints/${waypoint._id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ visited: true, verified: true, website: 'https://example.com', trip: '64b100000000000000000002' });

        // Assert
        expect(response.status).toBe(200);
        expect(Waypoint.findByIdAndUpdate.mock.calls[0][1]).toEqual({ visited: true });
    });
});

describe('Daty wycieczki - zakończenie nie może być przed rozpoczęciem', () => {
    test('tworzenie wycieczki z odwróconymi datami jest odrzucane', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);

        // Act
        const response = await request(app)
            .post('/api/trips')
            .set('Authorization', `Bearer ${token}`)
            .send({ ...buildTrip(), startDate: '2027-05-16', endDate: '2026-10-08' });

        // Assert
        expect(response.status).toBe(400);
        expect(response.body.message).toContain('Data zakończenia');
        expect(Trip.create).not.toHaveBeenCalled();
    });

    test('edycja samej daty rozpoczęcia jest sprawdzana względem zapisanej daty zakończenia', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const trip = { ...tripDoc(user._id), startDate: new Date('2026-10-01'), endDate: new Date('2026-10-08') };
        Trip.findById.mockResolvedValue(trip);

        // Act
        const response = await request(app)
            .put(`/api/trips/${trip._id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ startDate: '2027-05-16' });

        // Assert
        expect(response.status).toBe(400);
        expect(Trip.findByIdAndUpdate).not.toHaveBeenCalled();
    });
});

describe('POST /api/trips/waypoints/:id/narration/:part - opowieść przewodnika', () => {
    const narrationWaypoint = (owner, storyMinutes, saved = {}) => ({
        _id: '64b100000000000000000077',
        name: 'Zamek Ogrodzieniec',
        address: 'Podzamcze',
        description: 'Ruiny zamku na Jurze.',
        trip: tripDoc(owner, { storyMinutes }),
        narration: [],
        ...saved,
    });

    const askForPart = (waypoint, part, token) => request(app)
        .post(`/api/trips/waypoints/${waypoint._id}/narration/${part}`)
        .set('Authorization', `Bearer ${token}`);

    beforeEach(() => {
        Waypoint.findByIdAndUpdate.mockResolvedValue(null);
    });

    test('brakująca część jest generowana przez model i zapisywana w punkcie trasy', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const waypoint = narrationWaypoint(user._id, 60);
        Waypoint.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(waypoint) });
        const client = useModelResponse({ rawContent: 'Witajcie na zamku Ogrodzieniec.' });

        // Act
        const response = await askForPart(waypoint, 0, token);

        // Assert
        expect(response.status).toBe(200);
        expect(response.body.data).toEqual({ text: 'Witajcie na zamku Ogrodzieniec.', partCount: 10 });
        expect(lastPrompt(client)).toContain('Zamek Ogrodzieniec');
        expect(Waypoint.findByIdAndUpdate.mock.calls[0][1]).toEqual({
            narration: ['Witajcie na zamku Ogrodzieniec.'],
            narrationMinutes: 60,
        });
    });

    test('zapisana opowieść zachowuje swoją długość po zmianie suwaka i nie pyta ponownie modelu', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const waypoint = narrationWaypoint(user._id, 5, { narration: ['Część pierwsza.'], narrationMinutes: 60 });
        Waypoint.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(waypoint) });
        const client = useModelResponse({ rawContent: 'Nie powinno być użyte.' });

        // Act
        const response = await askForPart(waypoint, 0, token);

        // Assert
        expect(response.body.data).toEqual({ text: 'Część pierwsza.', partCount: 10 });
        expect(client.requests).toHaveLength(0);
    });

    test('wycieczka bez ustawienia długości opowieści dostaje domyślne 10 minut', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const waypoint = narrationWaypoint(user._id, undefined);
        Waypoint.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(waypoint) });
        useModelResponse({ rawContent: 'Domyślna opowieść.' });

        // Act
        const response = await askForPart(waypoint, 0, token);

        // Assert
        expect(response.body.data).toEqual({ text: 'Domyślna opowieść.', partCount: 2 });
        expect(Waypoint.findByIdAndUpdate.mock.calls[0][1]).toEqual({
            narration: ['Domyślna opowieść.'],
            narrationMinutes: 10,
        });
    });

    test('cudza wycieczka zwraca 403', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        const { user: owner } = createAuthUser();
        stubAuthenticatedUser(user);
        const waypoint = narrationWaypoint(owner._id, 60);
        Waypoint.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(waypoint) });

        // Act
        const response = await askForPart(waypoint, 0, token);

        // Assert
        expect(response.status).toBe(403);
    });
});

describe('Opowieść przewodnika - usuwanie i limit Groq', () => {
    const storyWaypoint = (owner) => ({
        _id: '64b100000000000000000078',
        name: 'Zamek Ogrodzieniec',
        trip: tripDoc(owner, { storyMinutes: 5 }),
        narration: [],
    });

    test('usunięcie opowieści czyści zapisane części punktu trasy', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const waypoint = { ...storyWaypoint(user._id), narration: ['Stara opowieść.'], narrationMinutes: 5 };
        Waypoint.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(waypoint) });
        Waypoint.findByIdAndUpdate.mockResolvedValue(null);

        // Act
        const response = await request(app)
            .delete(`/api/trips/waypoints/${waypoint._id}/narration`)
            .set('Authorization', `Bearer ${token}`);

        // Assert
        expect(response.status).toBe(200);
        expect(Waypoint.findByIdAndUpdate.mock.calls[0][1]).toEqual({ narration: [], $unset: { narrationMinutes: 1 } });
    });

    test('po przekroczeniu limitu tokenów Groq zapytanie jest ponawiane po czasie z nagłówka retry-after', async () => {
        // Arrange
        const { user, token } = createAuthUser();
        stubAuthenticatedUser(user);
        const waypoint = storyWaypoint(user._id);
        Waypoint.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue(waypoint) });
        Waypoint.findByIdAndUpdate.mockResolvedValue(null);
        const rateLimited = Object.assign(new Error('Rate limit reached'), { status: 429, headers: { 'retry-after': '0' } });
        const create = jest.fn()
            .mockRejectedValueOnce(rateLimited)
            .mockResolvedValueOnce({ choices: [{ message: { content: 'Opowieść po odczekaniu.' } }] });
        aiService.setClient({ chat: { completions: { create } } });

        // Act
        const response = await request(app)
            .post(`/api/trips/waypoints/${waypoint._id}/narration/0`)
            .set('Authorization', `Bearer ${token}`);

        // Assert
        expect(response.status).toBe(200);
        expect(response.body.data.text).toBe('Opowieść po odczekaniu.');
        expect(create).toHaveBeenCalledTimes(2);
    });
});