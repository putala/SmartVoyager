const { routePosition, boundingBox, lineSection } = require('../../src/services/mapService');

// Droga wzdłuż południka: 1 stopień szerokości geograficznej, około 110,6 km
const NORTH_ROAD = [{ lat: 50, lng: 20 }, { lat: 51, lng: 20 }];

describe('routePosition - położenie punktu względem drogi', () => {
    test('punkt w połowie drogi ma postęp 0,5 i zerową odległość od niej', () => {
        // Arrange
        const point = { lat: 50.5, lng: 20 };

        // Act
        const position = routePosition(point, NORTH_ROAD);

        // Assert
        expect(position.progress).toBeCloseTo(0.5, 3);
        expect(position.offsetKm).toBeCloseTo(0, 3);
    });

    test('punkt przesunięty na wschód o 0,14 stopnia leży około 10 km od drogi', () => {
        // Arrange
        const point = { lat: 50.5, lng: 20.14 };

        // Act
        const position = routePosition(point, NORTH_ROAD);

        // Assert
        expect(position.progress).toBeCloseTo(0.5, 3);
        expect(position.offsetKm).toBeCloseTo(9.9, 0);
    });

    test('punkt przed startem ma postęp 0 i odległość równą dystansowi do startu', () => {
        // Arrange
        const point = { lat: 49.9, lng: 20 };

        // Act
        const position = routePosition(point, NORTH_ROAD);

        // Assert
        expect(position.progress).toBe(0);
        expect(position.offsetKm).toBeCloseTo(11.06, 1);
    });
});

describe('lineSection - fragment drogi', () => {
    test('wycina odcinek między podanym początkiem i końcem trasy', () => {
        // Arrange
        const road = [{ lat: 50, lng: 20 }, { lat: 50.5, lng: 20 }, { lat: 51, lng: 20 }];

        // Act
        const section = lineSection(road, 0.25, 0.75);

        // Assert
        expect(section[0].lat).toBeCloseTo(50.25, 2);
        expect(section[section.length - 1].lat).toBeCloseTo(50.75, 2);
        expect(section.some(point => point.lat === 50.5)).toBe(true);
    });
});

describe('boundingBox - prostokąt wokół drogi', () => {
    test('powiększa prostokąt drogi o margines podany w kilometrach', () => {
        // Arrange
        const marginKm = 11.057;

        // Act
        const box = boundingBox(NORTH_ROAD, marginKm);

        // Assert
        expect(box.south).toBeCloseTo(49.9, 3);
        expect(box.north).toBeCloseTo(51.1, 3);
        expect(box.west).toBeLessThan(20);
        expect(box.east).toBeGreaterThan(20);
    });
});
