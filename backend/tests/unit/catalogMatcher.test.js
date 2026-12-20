const { findInCatalog } = require('../../src/services/planning/catalogMatcher');

const OLKUSZ = { lat: 50.2813, lng: 19.5653 };
const OPOLE = { lat: 50.6751, lng: 17.9213 };

const catalog = [
    { name: 'Muzeum Regionalne', town: 'Olkusz', location: OLKUSZ },
    { name: 'Zamek Rabsztyn', town: 'Rabsztyn', location: { lat: 50.302, lng: 19.481 } },
];

describe('findInCatalog - dopasowanie propozycji modelu do katalogu OSM', () => {
    test('rozpoznaje nazwę przepisaną z inną wielkością liter i odstępami', () => {
        // Arrange
        const proposal = { name: '  zamek  RABSZTYN ', address: 'Rabsztyn', location: {} };

        // Act
        const place = findInCatalog(proposal, catalog);

        // Assert
        expect(place?.name).toBe('Zamek Rabsztyn');
    });

    test('rozpoznaje nazwę rozszerzoną o miejscowość, gdy miejscowość się zgadza', () => {
        // Arrange
        const proposal = { name: 'Muzeum Regionalne w Olkuszu', address: 'Rynek 1, Olkusz', location: OLKUSZ };

        // Act
        const place = findInCatalog(proposal, catalog);

        // Assert
        expect(place?.name).toBe('Muzeum Regionalne');
    });

    test('nie łączy miejsc o podobnej, ale nie identycznej nazwie w innej części trasy', () => {
        // Arrange
        const proposal = { name: 'Muzeum Regionalne w Opolu', address: 'Opole', location: OPOLE };

        // Act
        const place = findInCatalog(proposal, catalog);

        // Assert
        expect(place).toBeNull();
    });

    test('dokładna nazwa z listy wystarcza, nawet gdy model podał błędne współrzędne', () => {
        // Arrange
        const proposal = { name: 'Zamek Rabsztyn', address: '', location: OPOLE };

        // Act
        const place = findInCatalog(proposal, catalog);

        // Assert
        expect(place?.location).toEqual(catalog[1].location);
    });
});
