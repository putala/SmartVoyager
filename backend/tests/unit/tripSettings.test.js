const { resolveGenerationSettings } = require('../../src/services/planning/tripSettings');

describe('resolveGenerationSettings - przeliczenie ustawień wycieczki', () => {
    test('liczba przystanków po drodze jest o 2 mniejsza od liczby punktów (start i cel)', () => {
        // Arrange
        const trip = { aiSettings: { numberOfPoints: 6, discoverySpread: 3, intensity: 5 } };

        // Act
        const settings = resolveGenerationSettings(trip);

        // Assert
        expect(settings.middleCount).toBe(4);
        expect(settings.candidateCount).toBe(6);
    });

    test('wycieczka bez ustawień AI dostaje wartości domyślne', () => {
        // Arrange
        const trip = {};

        // Act
        const settings = resolveGenerationSettings(trip);

        // Assert
        expect(settings).toEqual({
            intensity: 5,
            middleCount: 8,
            candidateCount: 11,
            maxDetourKm: 29,
            toleranceKm: 43.5,
            stayMinutes: 100,
        });
    });

    test.each([
        [0, 5, 7.5],
        [3, 14, 21],
        [5, 29, 43.5],
        [7, 52, 78],
        [10, 100, 150],
    ])('zasięg eksploracji %i daje zboczenie %i km i tolerancję %f km', (discoverySpread, maxDetourKm, toleranceKm) => {
        // Arrange
        const trip = { aiSettings: { discoverySpread } };

        // Act
        const settings = resolveGenerationSettings(trip);

        // Assert
        expect(settings.maxDetourKm).toBe(maxDetourKm);
        expect(settings.toleranceKm).toBeCloseTo(toleranceKm);
    });

    test.each([
        [0, 300],
        [3, 160],
        [5, 100],
        [7, 55],
        [10, 30],
    ])('intensywność %i daje %i minut zwiedzania na przystanek', (intensity, stayMinutes) => {
        // Arrange
        const trip = { aiSettings: { intensity } };

        // Act
        const settings = resolveGenerationSettings(trip);

        // Assert
        expect(settings.stayMinutes).toBe(stayMinutes);
    });

    test.each([
        [1, 0, 0],
        [2, 0, 0],
        [3, 1, 2],
        [20, 18, 21],
    ])('dla %i punktów: %i przystanków i %i propozycji od modelu', (numberOfPoints, middleCount, candidateCount) => {
        // Arrange
        const trip = { aiSettings: { numberOfPoints } };

        // Act
        const settings = resolveGenerationSettings(trip);

        // Assert
        expect(settings.middleCount).toBe(middleCount);
        expect(settings.candidateCount).toBe(candidateCount);
    });
});
