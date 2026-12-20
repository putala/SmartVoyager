const { isAlongRoute, pickEvenly, routeEdge, selectStops } = require('../../src/services/planning/stopSelector');

const candidate = (name, progress, offsetKm = 1, verified = true) => ({
    stop: { name, verified },
    progress,
    offsetKm,
});

const names = (candidates) => candidates.map(item => item.stop.name);

describe('isAlongRoute - czy kandydat leży przy drodze', () => {
    test.each([
        [0.5, 5, true],
        [0.5, 25, false],
        [0.01, 1, false],
        [0.99, 1, false],
    ])('postęp %f i odległość %i km przy tolerancji 20 km daje %s', (progress, offsetKm, expected) => {
        // Arrange
        const toleranceKm = 20;

        // Act
        const result = isAlongRoute({ progress, offsetKm }, toleranceKm);

        // Assert
        expect(result).toBe(expected);
    });
});

describe('routeEdge - strefa startu i celu wyłączona z przystanków', () => {
    test.each([
        [400, 0.05],
        [50, 0.1],
        [10, 0.2],
    ])('dla trasy %i km wynosi %f jej długości', (routeKm, expected) => {
        // Arrange (dane w tabeli)

        // Act
        const edge = routeEdge(routeKm);

        // Assert
        expect(edge).toBeCloseTo(expected, 5);
    });
});

describe('pickEvenly - równomierny wybór z listy', () => {
    test('z 10 elementów wybiera 5 rozłożonych równo', () => {
        // Arrange
        const items = Array.from({ length: 10 }, (_, i) => i);

        // Act
        const result = pickEvenly(items, 5);

        // Assert
        expect(result).toEqual([1, 3, 5, 7, 9]);
    });
});

describe('selectStops - wybór przystanków wzdłuż trasy', () => {
    test('wybiera kandydatów najbliższych równo rozstawionym miejscom i zwraca ich w kolejności przejazdu', () => {
        // Arrange
        const candidates = [
            candidate('F', 0.9),
            candidate('B', 0.3),
            candidate('D', 0.5),
            candidate('A', 0.15),
            candidate('E', 0.82),
            candidate('C', 0.45),
        ];

        // Act
        const result = selectStops(candidates, 3, 20);

        // Assert
        expect(names(result)).toEqual(['A', 'D', 'E']);
    });

    test('miejsce potwierdzone w OSM wygrywa z niepotwierdzonym leżącym nieco bliżej celu', () => {
        // Arrange
        const candidates = [
            candidate('Propozycja AI', 0.5, 1, false),
            candidate('Potwierdzone', 0.53, 1, true),
        ];

        // Act
        const result = selectStops(candidates, 1, 20);

        // Assert
        expect(names(result)).toEqual(['Potwierdzone']);
    });

    test('miejsce potwierdzone wygrywa z niepotwierdzonym, nawet gdy leży kawałek dalej od środka luki', () => {
        // Arrange
        const candidates = [
            candidate('Propozycja AI', 0.5, 1, false),
            candidate('Potwierdzone', 0.65, 1, true),
        ];

        // Act
        const result = selectStops(candidates, 1, 20);

        // Assert
        expect(names(result)).toEqual(['Potwierdzone']);
    });

    test('niepotwierdzone miejsce jest wybierane tylko wtedy, gdy w pobliżu luki nie ma prawdziwego', () => {
        // Arrange
        const candidates = [
            candidate('Propozycja AI', 0.5, 1, false),
            candidate('Potwierdzone', 0.8, 1, true),
        ];

        // Act
        const result = selectStops(candidates, 1, 20);

        // Assert
        expect(names(result)).toEqual(['Propozycja AI']);
    });

    test('odrzuca kandydatów za daleko od drogi, jeśli przy drodze jest ich wystarczająco', () => {
        // Arrange
        const candidates = [
            candidate('Przy drodze 1', 0.3, 4),
            candidate('Daleko', 0.5, 60),
            candidate('Przy drodze 2', 0.7, 8),
        ];

        // Act
        const result = selectStops(candidates, 2, 20);

        // Assert
        expect(names(result)).toEqual(['Przy drodze 1', 'Przy drodze 2']);
    });

    test('gdy przy drodze jest za mało kandydatów, uzupełnia listę najbliższymi drodze', () => {
        // Arrange
        const candidates = [
            candidate('Przy drodze', 0.5, 2),
            candidate('Daleko 60 km', 0.2, 60),
            candidate('Daleko 25 km', 0.8, 25),
            candidate('Daleko 40 km', 0.6, 40),
        ];

        // Act
        const result = selectStops(candidates, 3, 20);

        // Assert
        expect(names(result)).toEqual(['Przy drodze', 'Daleko 40 km', 'Daleko 25 km']);
    });

    test('nie uzupełnia listy miejscami przy starcie i celu, nawet gdy leżą tuż przy drodze', () => {
        // Arrange
        const candidates = [
            candidate('Przy drodze', 0.5, 2),
            candidate('W mieście startu', 0.03, 0.5),
            candidate('W mieście celu', 0.9, 0.5),
        ];

        // Act
        const result = selectStops(candidates, 3, 20, 0.15);

        // Assert
        expect(names(result)).toEqual(['Przy drodze']);
    });

    test('miejsce z katalogu, którego model nie wybrał, zastępuje niepotwierdzoną propozycję modelu', () => {
        // Arrange
        const candidates = [
            candidate('Propozycja AI', 0.5, 1, false),
            { ...candidate('Z katalogu OSM', 0.6, 1, true), fromModel: false },
        ];

        // Act
        const result = selectStops(candidates, 1, 20);

        // Assert
        expect(names(result)).toEqual(['Z katalogu OSM']);
    });

    test('dla zerowej liczby przystanków zwraca pustą listę', () => {
        // Arrange
        const candidates = [candidate('A', 0.5)];

        // Act
        const result = selectStops(candidates, 0, 20);

        // Assert
        expect(result).toEqual([]);
    });
});
