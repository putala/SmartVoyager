const { narrationPlan, themesForPart, buildNarrationPrompt } = require('../../src/services/planning/narration');

describe('narrationPlan - podział opowieści przewodnika na części', () => {
    test.each([0.5, 1, undefined])('długość %p nie wymaga opowieści, wystarcza opis z planu', (scale) => {
        // Act
        const plan = narrationPlan(scale);

        // Assert
        expect(plan).toEqual({ partCount: 0, wordsPerPart: 0 });
    });

    test('nieco dłuższy opis mieści się w jednej części', () => {
        // Act
        const plan = narrationPlan(2);

        // Assert
        expect(plan).toEqual({ partCount: 1, wordsPerPart: 360 });
    });

    test('najdłuższa opowieść jest dzielona na części mieszczące się w limicie modelu', () => {
        // Act
        const plan = narrationPlan(20);

        // Assert
        expect(plan).toEqual({ partCount: 4, wordsPerPart: 900 });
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
