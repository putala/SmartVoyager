const { parseProposals, anchorEndpoints } = require('../../src/services/planning/proposals');

describe('parseProposals - odczyt odpowiedzi modelu', () => {
    test('zamienia punkty z odpowiedzi JSON na punkty trasy ze współrzędnymi liczbowymi', () => {
        // Arrange
        const content = JSON.stringify({
            waypoints: [
                { name: 'Kraków', address: 'Kraków', description: 'Start', location: { lat: '50.06', lng: '19.94' } },
                { name: 'Zamek w Ogrodzieńcu', address: 'Podzamcze', description: 'Ruiny', lat: 50.45, lng: 19.55 },
                { name: 'Wrocław', address: 'Wrocław', description: 'Cel', location: { lat: 51.11, lng: 17.04 } },
            ],
        });

        // Act
        const proposals = parseProposals(content);

        // Assert
        expect(proposals).toHaveLength(3);
        expect(proposals[0].location).toEqual({ lat: 50.06, lng: 19.94 });
        expect(proposals[1]).toEqual({
            name: 'Zamek w Ogrodzieńcu',
            address: 'Podzamcze',
            description: 'Ruiny',
            location: { lat: 50.45, lng: 19.55 },
        });
    });

    test.each([
        ['niepoprawny JSON', 'to nie jest JSON'],
        ['brak pola waypoints', JSON.stringify({ points: [] })],
        ['tylko jeden punkt', JSON.stringify({ waypoints: [{ name: 'Kraków', location: { lat: 50, lng: 19 } }] })],
    ])('zgłasza błąd, gdy odpowiedź modelu to %s', (_case, content) => {
        // Arrange (dane w tabeli)

        // Act
        const parse = () => parseProposals(content);

        // Assert
        expect(parse).toThrow('Błąd AI: model zwrócił za mało punktów');
    });
});

describe('anchorEndpoints - start i cel w miejscach wpisanych przez użytkownika', () => {
    const proposals = [
        { name: 'Kraków', location: { lat: 50.5, lng: 20.5 } },
        { name: 'Przystanek', location: { lat: 50.6, lng: 19.0 } },
        { name: 'Wrocław', location: { lat: 51.5, lng: 17.5 } },
    ];

    test('zastępuje współrzędne modelu współrzędnymi ustalonymi przez serwer', () => {
        // Arrange
        const route = { start: { lat: 50.0614, lng: 19.9366 }, end: { lat: 51.1079, lng: 17.0385 } };

        // Act
        const { first, last } = anchorEndpoints(proposals, route);

        // Assert
        expect(first.location).toEqual(route.start);
        expect(last.location).toEqual(route.end);
        expect(first.verified).toBe(true);
        expect(last.verified).toBe(true);
    });

    test('gdy serwer nie ustalił położenia, zostawia współrzędne modelu i oznacza punkt jako niepotwierdzony', () => {
        // Arrange
        const route = { start: null, end: { lat: 51.1079, lng: 17.0385 } };

        // Act
        const { first } = anchorEndpoints(proposals, route);

        // Assert
        expect(first.location).toEqual({ lat: 50.5, lng: 20.5 });
        expect(first.verified).toBe(false);
    });

    test('zgłasza błąd, gdy nie da się ustalić położenia startu', () => {
        // Arrange
        const withoutCoordinates = [{ name: 'Nieznane', location: { lat: NaN, lng: NaN } }, ...proposals.slice(1)];
        const route = { start: null, end: null };

        // Act
        const anchor = () => anchorEndpoints(withoutCoordinates, route);

        // Assert
        expect(anchor).toThrow('nie udało się ustalić położenia startu lub celu');
    });
});
