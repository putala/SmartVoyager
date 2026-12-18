jest.mock('../../src/services/mapService', () => require('../helpers/mapServiceStub').createMapServiceStub());

const mapService = require('../../src/services/mapService');
const {
    extractTown,
    simplifyName,
    buildSearchQueries,
    findVerifiedPlace,
} = require('../../src/services/planning/placeVerifier');

describe('simplifyName - nazwa obiektu rozpoznawana przez wyszukiwarkę', () => {
    test.each([
        ['Muzeum Regionalne w Myślenicach', 'Muzeum Regionalne'],
        ['Zamek Królewski – dziedziniec', 'Zamek Królewski'],
        ['Kościół pw. św. Anny', 'Kościół św. Anny'],
        ['Bazylika Mariacka (wnętrze)', 'Bazylika Mariacka'],
        ['Muzeum w Wieliczce', 'Muzeum w Wieliczce'],
    ])('„%s” -> „%s”', (name, expected) => {
        // Arrange (dane w tabeli)

        // Act
        const result = simplifyName(name);

        // Assert
        expect(result).toBe(expected);
    });
});

describe('extractTown - miejscowość z adresu', () => {
    test('zwraca ostatnią część adresu bez dopisku w nawiasie', () => {
        // Arrange
        const address = 'ul. Rynek 27, Myślenice (centrum)';

        // Act
        const town = extractTown(address);

        // Assert
        expect(town).toBe('Myślenice');
    });
});

describe('buildSearchQueries - zapytania do Nominatim', () => {
    test('najpierw pełna nazwa z adresem, potem nazwa uproszczona z miejscowością', () => {
        // Arrange
        const proposal = { name: 'Muzeum Regionalne w Myślenicach', address: 'Rynek 27, Myślenice' };

        // Act
        const queries = buildSearchQueries(proposal);

        // Assert
        expect(queries).toEqual([
            'Muzeum Regionalne w Myślenicach, Rynek 27, Myślenice',
            'Muzeum Regionalne, Myślenice',
        ]);
    });
});

describe('findVerifiedPlace - potwierdzenie propozycji w OpenStreetMap', () => {
    test('gdy pełna nazwa nie daje wyniku, szuka nazwy uproszczonej i zwraca znalezione miejsce', async () => {
        // Arrange
        const box = { south: 49, north: 52, west: 16, east: 21 };
        const osmPlace = { location: { lat: 49.83, lng: 19.94 }, openingHours: 'Tu-Su 10:00-16:00', website: 'https://muzeum.pl/', osmId: 'node/1' };
        mapService.findPlace
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(osmPlace);

        // Act
        const place = await findVerifiedPlace({ name: 'Muzeum Regionalne w Myślenicach', address: 'Rynek 27, Myślenice' }, box);

        // Assert
        expect(place).toEqual(osmPlace);
        expect(mapService.findPlace).toHaveBeenCalledTimes(2);
        expect(mapService.findPlace).toHaveBeenLastCalledWith('Muzeum Regionalne, Myślenice', box);
    });

    test('zwraca null, gdy żadne zapytanie nie znalazło miejsca', async () => {
        // Arrange
        mapService.findPlace.mockResolvedValue(null);

        // Act
        const place = await findVerifiedPlace({ name: 'Nieistniejący Zamek w Kaczkowie', address: 'Kaczków' }, null);

        // Assert
        expect(place).toBeNull();
    });
});
