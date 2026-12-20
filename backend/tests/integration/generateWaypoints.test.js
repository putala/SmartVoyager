jest.mock('../../src/services/mapService', () => require('../helpers/mapServiceStub').createMapServiceStub());

const mapService = require('../../src/services/mapService');
const aiService = require('../../src/services/aiService');
const { createFakeGroqClient, lastPrompt } = require('../helpers/fakeGroqClient');
const {
    KRAKOW,
    WROCLAW,
    buildTrip,
    buildUser,
    buildModelWaypoints,
    pointAlongRoad,
} = require('../helpers/tripFixtures');

const modelStop = (name, location, address = 'Miasto') => ({ name, address, description: `Opis: ${name}`, location });

const progressOf = (waypoint) => mapService.routePosition(waypoint.location, [KRAKOW, WROCLAW]).progress;

const useModelResponse = (options) => {
    const client = createFakeGroqClient(options);
    aiService.setClient(client);
    return client;
};

describe('aiService.generateWaypoints - generowanie punktów trasy (moduły planowania razem)', () => {
    beforeEach(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        mapService.findPlace.mockResolvedValue(null);
        mapService.isLinkAlive.mockResolvedValue(true);
        mapService.townsAlongRoad.mockResolvedValue([]);
        mapService.attractionsInTown.mockResolvedValue([]);
        mapService.attractionsInArea.mockResolvedValue([]);
    });

    afterEach(() => {
        aiService.setClient(null);
    });

    test('zwraca tyle punktów, ile ustawiono suwakiem: start, przystanki w kolejności przejazdu i cel', async () => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints: 6 } });
        useModelResponse({ waypoints: buildModelWaypoints(6) });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints).toHaveLength(6);
        expect(waypoints[0]).toMatchObject({ name: 'Kraków', location: KRAKOW, verified: true });
        expect(waypoints[5]).toMatchObject({ name: 'Wrocław', location: WROCLAW, verified: true });
        expect(waypoints.map(point => point.order_index)).toEqual([1, 2, 3, 4, 5, 6]);
        const progress = waypoints.map(progressOf);
        expect(progress).toEqual([...progress].sort((a, b) => a - b));
    });

    test.each([3, 8, 12])('dla suwaka liczby punktów = %i plan ma dokładnie tyle punktów', async (numberOfPoints) => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints } });
        useModelResponse({ waypoints: buildModelWaypoints(numberOfPoints + 3) });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints).toHaveLength(numberOfPoints);
    });

    test('propozycja z katalogu OpenStreetMap dostaje prawdziwe dane bez dodatkowego wyszukiwania', async () => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints: 3 } });
        const castle = {
            name: 'Zamek Rabsztyn',
            town: 'Olkusz',
            type: 'castle',
            location: pointAlongRoad(0.5),
            openingHours: 'Tu-Su 10:00-18:00',
            website: 'https://rabsztyn.pl/',
            osmId: 'way/123',
        };
        mapService.townsAlongRoad.mockResolvedValue(['Kraków', 'Olkusz', 'Wrocław']);
        mapService.attractionsInTown.mockImplementation(async (_town, category) => (category === 'attraction' ? [castle] : []));
        const client = useModelResponse({
            waypoints: [
                modelStop('Kraków', KRAKOW),
                modelStop('zamek rabsztyn', { lat: 50.3, lng: 19.5 }, 'Rabsztyn, Olkusz'),
                modelStop('Wrocław', WROCLAW),
            ],
        });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints[1]).toMatchObject({
            name: 'zamek rabsztyn',
            location: castle.location,
            openingHours: 'Tu-Su 10:00-18:00',
            website: 'https://rabsztyn.pl/',
            osmId: 'way/123',
            verified: true,
        });
        expect(mapService.findPlace).not.toHaveBeenCalled();
        expect(lastPrompt(client)).toContain('- Zamek Rabsztyn (Olkusz, zamek/pałac)');
    });

    test('propozycja spoza katalogu znaleziona w Nominatim jest potwierdzona, nieznaleziona zostaje propozycją AI', async () => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints: 4 } });
        const found = { osmName: 'Muzeum Regionalne', location: pointAlongRoad(0.3), openingHours: 'Mo-Fr 09:00-17:00', website: 'https://muzeum.pl/', osmId: 'node/7' };
        mapService.findPlace.mockResolvedValueOnce(found).mockResolvedValue(null);
        useModelResponse({
            waypoints: [
                modelStop('Kraków', KRAKOW),
                modelStop('Muzeum Regionalne', pointAlongRoad(0.32), 'Rynek 1, Olkusz'),
                modelStop('Nieznany Zamek', pointAlongRoad(0.7), 'Opole'),
                modelStop('Wrocław', WROCLAW),
            ],
        });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints[1]).toMatchObject({ name: 'Muzeum Regionalne', location: found.location, verified: true, website: 'https://muzeum.pl/' });
        expect(waypoints[2]).toMatchObject({ name: 'Nieznany Zamek', location: pointAlongRoad(0.7), verified: false });
    });

    test('obiekt o innej nazwie z Nominatim nie potwierdza propozycji, a martwy link jest usuwany', async () => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints: 4 } });
        const otherObject = { osmName: 'Albergo Caffè Vecchio', location: pointAlongRoad(0.3), openingHours: 'Mo-Su 07:00-22:00', website: 'https://albergo.it/', wikipedia: '', osmId: 'node/8' };
        const deadLinkPlace = { osmName: 'Zamek Bobolice', location: pointAlongRoad(0.6), openingHours: '', website: 'https://stary-zamek.pl/', wikipedia: 'https://pl.wikipedia.org/wiki/Zamek_w_Bobolicach', osmId: 'way/9' };
        mapService.findPlace.mockResolvedValueOnce(otherObject).mockResolvedValueOnce(deadLinkPlace);
        mapService.isLinkAlive.mockImplementation(async (url) => url !== 'https://stary-zamek.pl/');
        useModelResponse({
            waypoints: [
                modelStop('Kraków', KRAKOW),
                modelStop('Zamek Rabsztyn', pointAlongRoad(0.32), 'Rabsztyn'),
                modelStop('Zamek Bobolice', pointAlongRoad(0.6), 'Bobolice'),
                modelStop('Wrocław', WROCLAW),
            ],
        });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints[1]).toMatchObject({ name: 'Zamek Rabsztyn', location: pointAlongRoad(0.32), verified: false, website: '', wikipedia: '' });
        expect(waypoints[1].openingHours).toBeUndefined();
        expect(waypoints[2]).toMatchObject({ name: 'Zamek Bobolice', website: '', wikipedia: 'https://pl.wikipedia.org/wiki/Zamek_w_Bobolicach' });
    });

    test('zasięg eksploracji decyduje, czy miejsce 24 km od drogi może zostać przystankiem', async () => {
        // Arrange
        const middle = pointAlongRoad(0.5);
        const response = {
            waypoints: [
                modelStop('Kraków', KRAKOW),
                modelStop('Blisko drogi', pointAlongRoad(0.15)),
                modelStop('24 km od drogi', { lat: middle.lat + 0.25, lng: middle.lng }),
                modelStop('Wrocław', WROCLAW),
            ],
        };
        const narrowTrip = buildTrip({ aiSettings: { numberOfPoints: 3, maxDetourKm: 9 } });
        const wideTrip = buildTrip({ aiSettings: { numberOfPoints: 3, maxDetourKm: 50 } });

        // Act
        useModelResponse(response);
        const narrow = await aiService.generateWaypoints(narrowTrip, buildUser());
        useModelResponse(response);
        const wide = await aiService.generateWaypoints(wideTrip, buildUser());

        // Assert
        expect(narrow[1].name).toBe('Blisko drogi');
        expect(wide[1].name).toBe('24 km od drogi');
    });

    test('dla 2 punktów zwraca tylko start i cel, bez pobierania katalogu atrakcji', async () => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints: 2 } });
        useModelResponse({ waypoints: buildModelWaypoints(2) });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints.map(point => point.name)).toEqual(['Kraków', 'Wrocław']);
        expect(mapService.attractionsInTown).not.toHaveBeenCalled();
    });

    test('wysyła do modelu zapytanie w trybie JSON z preferencjami użytkownika i ustawieniami wycieczki', async () => {
        // Arrange
        const trip = buildTrip({ budget: 250, aiSettings: { numberOfPoints: 5, stayMinutes: 30 } });
        const user = buildUser({ interests: ['sredniowiecze'], travelStyle: { avoidPaidAttractions: true } });
        const client = useModelResponse({ waypoints: buildModelWaypoints(6) });

        // Act
        await aiService.generateWaypoints(trip, user);

        // Assert
        const request = client.requests[0];
        expect(request).toMatchObject({ model: 'openai/gpt-oss-120b', response_format: { type: 'json_object' } });
        const prompt = lastPrompt(client);
        expect(prompt).toContain('ZAINTERESOWANIA: sredniowiecze.');
        expect(prompt).toContain('STYL PODRÓŻY: unikaj płatnych atrakcji.');
        expect(prompt).toContain('BUDŻET: 250 PLN');
        expect(prompt).toContain('około 30 minut na każdy przystanek');
    });

    test('niepoprawna odpowiedź modelu kończy generowanie czytelnym błędem', async () => {
        // Arrange
        const trip = buildTrip();
        useModelResponse({ rawContent: 'Przepraszam, nie mogę pomóc.' });

        // Act
        const generation = aiService.generateWaypoints(trip, buildUser());

        // Assert
        await expect(generation).rejects.toThrow('Błąd AI: model zwrócił za mało punktów');
    });

    test('błąd usługi Groq jest przekazywany jako błąd AI', async () => {
        // Arrange
        const trip = buildTrip();
        useModelResponse({ error: new Error('Rate limit reached') });

        // Act
        const generation = aiService.generateWaypoints(trip, buildUser());

        // Assert
        await expect(generation).rejects.toThrow('Błąd AI: Rate limit reached');
    });

    test('zmyślone propozycje modelu zastępują prawdziwe miejsca z katalogu rozłożone po trasie', async () => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints: 4 } });
        mapService.attractionsInTown.mockResolvedValue([]);
        mapService.attractionsInArea.mockImplementation(async (category, box) => {
            if (category !== 'attraction') return [];
            return [0.3, 0.7]
                .map(progress => ({
                    name: `Zamek ${progress}`,
                    town: `Miasto ${progress}`,
                    type: 'castle',
                    location: pointAlongRoad(progress),
                    openingHours: '',
                    website: '',
                    osmId: `node/${progress}`,
                }))
                .filter(place => place.location.lat >= box.south && place.location.lat <= box.north
                    && place.location.lng <= box.east && place.location.lng >= box.west);
        });
        useModelResponse({
            waypoints: [
                modelStop('Kraków', KRAKOW),
                modelStop('Wymyślony zamek', pointAlongRoad(0.45)),
                modelStop('Nieistniejące muzeum', pointAlongRoad(0.55)),
                modelStop('Wrocław', WROCLAW),
            ],
        });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints.map(point => point.name)).toEqual(['Kraków', 'Zamek 0.3', 'Zamek 0.7', 'Wrocław']);
        expect(waypoints[1]).toMatchObject({ verified: true, osmId: 'node/0.3', location: pointAlongRoad(0.3) });
        expect(waypoints[2]).toMatchObject({ verified: true, osmId: 'node/0.7' });
    });

    test('gdy OSRM nie zwróci drogi, punkty są wybierane względem linii prostej', async () => {
        // Arrange
        const trip = buildTrip({ aiSettings: { numberOfPoints: 4 } });
        mapService.fetchRoadLine.mockResolvedValueOnce([KRAKOW, WROCLAW]);
        useModelResponse({ waypoints: buildModelWaypoints(4) });

        // Act
        const waypoints = await aiService.generateWaypoints(trip, buildUser());

        // Assert
        expect(waypoints).toHaveLength(4);
        expect(waypoints[0].name).toBe('Kraków');
        expect(waypoints[3].name).toBe('Wrocław');
    });
});
