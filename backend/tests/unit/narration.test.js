const { narrationPlan, themesForPart, buildNarrationPrompt } = require('../../src/services/planning/narration');

describe('narrationPlan - podział opowieści przewodnika na części', () => {
    test('brak ustawienia daje domyślne 10 minut opowieści', () => {
        // Act
        const plan = narrationPlan(undefined);

        // Assert
        expect(plan).toEqual({ partCount: 2, wordsPerPart: 700 });
    });

    test('czas krótszy niż 5 minut nie planuje nowej opowieści', () => {
        // Act
        const plan = narrationPlan(4);

        // Assert
        expect(plan).toEqual({ partCount: 0, wordsPerPart: 0 });
    });

    test('najkrótsza opowieść z suwaka mieści się w jednej części', () => {
        // Act
        const plan = narrationPlan(5);

        // Assert
        expect(plan).toEqual({ partCount: 1, wordsPerPart: 700 });
    });

    test('domyślne 10 minut dzielą się na dwie części', () => {
        // Act
        const plan = narrationPlan(10);

        // Assert
        expect(plan).toEqual({ partCount: 2, wordsPerPart: 700 });
    });

    test('najdłuższa opowieść jest dzielona na części mieszczące się w limicie modelu', () => {
        // Act
        const plan = narrationPlan(60);

        // Assert
        expect(plan).toEqual({ partCount: 10, wordsPerPart: 840 });
    });
});

describe('themesForPart - tematy kolejnych części', () => {
    test('części razem omawiają każdy temat dokładnie raz', () => {
        // Arrange
        const partCount = 4;

        // Act
        const themes = Array.from({ length: partCount }, (_, index) => themesForPart(index, partCount));

        // Assert
        expect(themes.every(list => list.length > 0)).toBe(true);
        expect(new Set(themes.flat()).size).toBe(themes.flat().length);
        expect(themes.flat()).toEqual(themesForPart(0, 1));
    });
});

describe('buildNarrationPrompt - polecenie na część opowieści', () => {
    const waypoint = { name: 'Zamek Ogrodzieniec', address: 'Podzamcze', description: 'Ruiny zamku na Jurze.' };

    test('zawiera miejsce, opis z planu, długość części i zainteresowania', () => {
        // Act
        const prompt = buildNarrationPrompt({
            waypoint,
            partIndex: 0,
            plan: { partCount: 1, wordsPerPart: 360 },
            preferences: { interests: ['zamki_palace'] },
        });

        // Assert
        expect(prompt).toContain('Miejsce: Zamek Ogrodzieniec (Podzamcze).');
        expect(prompt).toContain('Ruiny zamku na Jurze.');
        expect(prompt).toContain('około 360 słów');
        expect(prompt).toContain('zamki_palace');
    });

    test('kolejna część nie wita słuchacza ponownie, a ostatnia kończy podsumowaniem', () => {
        // Arrange
        const plan = { partCount: 3, wordsPerPart: 900 };

        // Act
        const middle = buildNarrationPrompt({ waypoint, partIndex: 1, plan });
        const last = buildNarrationPrompt({ waypoint, partIndex: 2, plan });

        // Assert
        expect(middle).toContain('To jest część 2 z 3 opowieści.');
        expect(middle).toContain('nie witaj go ponownie');
        expect(middle).not.toContain('podsumowaniem');
        expect(last).toContain('Zakończ krótkim podsumowaniem');
    });
});
