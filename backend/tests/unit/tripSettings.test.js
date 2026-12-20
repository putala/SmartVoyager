const { resolveGenerationSettings } = require('../../src/services/planning/tripSettings');

describe('resolveGenerationSettings - przeliczenie ustawień wycieczki', () => {
    test('liczba przystanków po drodze jest o 2 mniejsza od liczby punktów (start i cel)', () => {
        // Arrange
        const trip = { aiSettings: { numberOfPoints: 6, maxDetourKm: 9, stayMinutes: 90 } };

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
            middleCount: 8,
            candidateCount: 11,
            maxDetourKm: 30,
            toleranceKm: 45,
            stayMinutes: 90,
            descriptionScale: 1,
        });
    });

    test.each([
        [5, 7.5],
        [37, 55.5],
        [100, 150],
    ])('zasięg %i km daje tolerancję %f km na niedokładne współrzędne', (maxDetourKm, toleranceKm) => {
        // Arrange
        const trip = { aiSettings: { maxDetourKm } };

        // Act
        const settings = resolveGenerationSettings(trip);

        // Assert
        expect(settings.maxDetourKm).toBe(maxDetourKm);
        expect(settings.toleranceKm).toBeCloseTo(toleranceKm);
    });

    test('czas zwiedzania z suwaka trafia bez zmian do ustawień', () => {
        // Arrange
        const trip = { aiSettings: { stayMinutes: 240 } };

        // Act
        const settings = resolveGenerationSettings(trip);

        // Assert
        expect(settings.stayMinutes).toBe(240);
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
