const {
    categoriesForInterests,
    categoriesFromText,
    prioritizedCategories,
    DEFAULT_CATEGORIES,
} = require('../../src/services/planning/interestCategories');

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

    test('architektura starożytna i sakralna dają stanowiska archeologiczne, ruiny, kościoły i klasztory', () => {
        // Arrange
        const interests = ['architektura_starozytna', 'sakralna'];

        // Act
        const categories = categoriesForInterests(interests);

        // Assert
        expect(categories).toEqual(['archaeological site', 'ruins', 'church', 'monastery']);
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

describe('categoriesFromText - kategorie OSM z uwag i specjalnych wymagań', () => {
    test.each([
        ['Chcemy wejść na jakiś szczyt w górach', ['peak', 'viewpoint']],
        ['Lubię zwiedzać kościoły', ['church', 'monastery']],
        ['Koniecznie jakiś zamek i dobra kawa', ['castle', 'cafe']],
        ['Interesują mnie ruiny starożytne', ['archaeological site', 'ruins']],
    ])('„%s” daje %j', (text, expected) => {
        // Arrange (dane w tabeli)

        // Act
        const categories = categoriesFromText(text);

        // Assert
        expect(categories).toEqual(expected);
    });

    test.each([
        ['tekst bez słów kluczowych', 'Unikaj autostrad, jedziemy z psem'],
        ['słowo zawierające „las” w środku', 'Klasyczna wycieczka w wolnym terminie'],
        ['brak tekstu', undefined],
    ])('%s nie daje kategorii', (_label, text) => {
        // Arrange (dane w tabeli)

        // Act
        const categories = categoriesFromText(text);

        // Assert
        expect(categories).toEqual([]);
    });
});

describe('prioritizedCategories - pierwszeństwo kategorii z uwag użytkownika', () => {
    test('kategorie z tekstu stoją na co drugim miejscu, więc każda miejscowość dostaje jedną z nich', () => {
        // Arrange
        const interests = ['zamki_palace', 'muzea_techniki'];
        const texts = ['Chcemy pochodzić po górach', ''];

        // Act
        const categories = prioritizedCategories(interests, texts);

        // Assert
        expect(categories).toEqual(['peak', 'castle', 'viewpoint', 'museum']);
    });

    test('bez uwag zostają same kategorie z zainteresowań', () => {
        // Arrange
        const interests = ['zamki_palace'];

        // Act
        const categories = prioritizedCategories(interests, [undefined, '']);

        // Assert
        expect(categories).toEqual(['castle']);
    });

    test('kategoria obecna w uwagach i zainteresowaniach nie jest powtarzana', () => {
        // Arrange
        const interests = ['zamki_palace'];
        const texts = ['Najważniejszy jest zamek'];

        // Act
        const categories = prioritizedCategories(interests, texts);

        // Assert
        expect(categories).toEqual(['castle']);
    });
});
