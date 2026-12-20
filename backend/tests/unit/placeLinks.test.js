jest.mock('../../src/services/mapService', () => require('../helpers/mapServiceStub').createMapServiceStub());

const mapService = require('../../src/services/mapService');
const { namesMatch, withWorkingLinks } = require('../../src/services/planning/placeLinks');

describe('namesMatch - czy obiekt z OpenStreetMap to miejsce zaproponowane przez model', () => {
    test.each([
        ['Zamek Królewski w Chęcinach', 'Zamek Królewski', true],
        ['Muzeum Śląskie', 'Muzeum Slaskie', true],
        ['Ogród Botaniczny Uniwersytetu Wrocławskiego', 'Ogród Botaniczny', true],
        ['Muzeum Regionalne w Olkuszu', 'Muzeum Narodowe', false],
        ['Zamek Rabsztyn', 'Albergo Caffè Vecchio', false],
        ['Rezerwat Przyrody Ojców', 'Rezerwat Przyrody', true],
    ])('„%s” i „%s” -> %s', (proposalName, osmName, expected) => {
        // Arrange (dane w tabeli)

        // Act
        const result = namesMatch(proposalName, osmName);

        // Assert
        expect(result).toBe(expected);
    });

    test('bez nazwy z mapy obiekt jest przyjmowany', () => {
        // Arrange
        const osmName = '';

        // Act
        const result = namesMatch('Muzeum Regionalne', osmName);

        // Assert
        expect(result).toBe(true);
    });
});

describe('withWorkingLinks - linki tylko do działających stron', () => {
    test('usuwa link, pod którym nie ma strony, i zostawia działający', async () => {
        // Arrange
        mapService.isLinkAlive.mockImplementation(async (url) => url === 'https://pl.wikipedia.org/wiki/Zamek');
        const stop = { name: 'Zamek', website: 'https://nieistnieje.pl/', wikipedia: 'https://pl.wikipedia.org/wiki/Zamek' };

        // Act
        const result = await withWorkingLinks(stop);

        // Assert
        expect(result).toMatchObject({ name: 'Zamek', website: '', wikipedia: 'https://pl.wikipedia.org/wiki/Zamek' });
    });

    test('nie sprawdza pustych linków', async () => {
        // Arrange
        mapService.isLinkAlive.mockClear();
        const stop = { name: 'Propozycja AI' };

        // Act
        const result = await withWorkingLinks(stop);

        // Assert
        expect(result).toMatchObject({ website: '', wikipedia: '' });
        expect(mapService.isLinkAlive).not.toHaveBeenCalled();
    });
});
