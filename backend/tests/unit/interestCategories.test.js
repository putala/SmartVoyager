const { categoriesForInterests, DEFAULT_CATEGORIES } = require('../../src/services/planning/interestCategories');

describe('categoriesForInterests - kategorie OSM z zainteresowań użytkownika', () => {
    test('miłośnik przyrody dostaje rezerwaty, parki i punkty widokowe, a nie muzea', () => {
        // Arrange
        const interests = ['parki_narodowe', 'natura_parki', 'punkty_widokowe'];

        // Act
        const categories = categoriesForInterests(interests);

        // Assert
        expect(categories).toEqual(['nature reserve', 'park', 'viewpoint']);
        expect(categories).not.toContain('museum');
    });

    test('kategoria wskazana przez kilka zainteresowań trafia na początek listy', () => {
        // Arrange
        const interests = ['kuchnia_lokalna', 'sredniowiecze', 'zamki_palace'];

        // Act
        const categories = categoriesForInterests(interests);

        // Assert
        expect(categories[0]).toBe('castle');
        expect(categories).toEqual(['castle', 'restaurant', 'ruins']);
    });

    test.each([
        ['brak zainteresowań', []],
        ['nieznane identyfikatory', ['historia', 'muzea']],
        ['brak pola', undefined],
    ])('%s daje typowy zestaw kategorii', (_label, interests) => {
        // Arrange (dane w tabeli)

        // Act
        const categories = categoriesForInterests(interests);

        // Assert
        expect(categories).toEqual(DEFAULT_CATEGORIES);
    });
});
