const { buildTripPrompt, describeTravelStyle, describeSchedule } = require('../../src/services/planning/tripPrompt');
const { resolveGenerationSettings } = require('../../src/services/planning/tripSettings');
const { buildTrip, buildUser } = require('../helpers/tripFixtures');

const promptFor = ({ trip = buildTrip(), user = buildUser(), towns = [], catalog = [] } = {}) => buildTripPrompt({
    trip,
    preferences: user.preferences,
    settings: resolveGenerationSettings(trip),
    towns,
    catalog,
});

describe('buildTripPrompt - polecenie dla modelu językowego', () => {
    test('przekazuje liczbę punktów, zasięg od drogi, budżet i zainteresowania z ustawień wycieczki', () => {
        // Arrange
        const trip = buildTrip({ budget: 300, aiSettings: { numberOfPoints: 6, maxDetourKm: 9 } });
        const user = buildUser({ interests: ['muzea_sztuki', 'punkty_widokowe'] });

        // Act
        const prompt = promptFor({ trip, user });

        // Assert
        expect(prompt).toContain('DOKŁADNIE 8 (start, 6 propozycji po drodze, cel)');
        expect(prompt).toContain('najdalej 9 km od niej');
        expect(prompt).toContain('CZAS ZWIEDZANIA: około 90 minut na każdy przystanek');
        expect(prompt).toContain('BUDŻET: 300 PLN');
        expect(prompt).toContain('ZAINTERESOWANIA: muzea_sztuki, punkty_widokowe.');
    });

    test('suwak długości poniżej standardu skraca opisy w planie, a powyżej go nie wydłuża', () => {
        // Arrange
        const shortTrip = buildTrip({ aiSettings: { numberOfPoints: 6, descriptionScale: 0.5 } });
        const longTrip = buildTrip({ aiSettings: { numberOfPoints: 6, descriptionScale: 20 } });

        // Act
        const shortPrompt = promptFor({ trip: shortTrip });
        const longPrompt = promptFor({ trip: longTrip });

        // Assert
        expect(shortPrompt).toContain('napisz 3-5 pełnych zdań');
        expect(longPrompt).toContain('napisz 8-10 pełnych zdań');
    });

    test('zawiera katalog atrakcji z OpenStreetMap i miejscowości na trasie', () => {
        // Arrange
        const catalog = [{ name: 'Zamek Ogrodzieniec', town: 'Podzamcze', type: 'castle' }];
        const towns = ['Kraków', 'Olkusz', 'Wrocław'];

        // Act
        const prompt = promptFor({ towns, catalog });

        // Assert
        expect(prompt).toContain('PRAWDZIWE ATRAKCJE Z OPENSTREETMAP');
        expect(prompt).toContain('- Zamek Ogrodzieniec (Podzamcze, zamek/pałac)');
        expect(prompt).toContain('prowadzi kolejno przez: Kraków, Olkusz, Wrocław');
    });

    test('bez katalogu nie zawiera sekcji z atrakcjami z OpenStreetMap', () => {
        // Arrange (domyślna wycieczka bez katalogu)

        // Act
        const prompt = promptFor();

        // Assert
        expect(prompt).not.toContain('PRAWDZIWE ATRAKCJE Z OPENSTREETMAP');
    });

    test('przy dużej liczbie punktów zamawia krótsze opisy miejsc', () => {
        // Arrange
        const shortTrip = buildTrip({ aiSettings: { numberOfPoints: 4 } });
        const longTrip = buildTrip({ aiSettings: { numberOfPoints: 20 } });

        // Act
        const shortPrompt = promptFor({ trip: shortTrip });
        const longPrompt = promptFor({ trip: longTrip });

        // Assert
        expect(shortPrompt).toContain('napisz 8-10 pełnych zdań');
        expect(longPrompt).toContain('napisz 5-6 pełnych zdań');
    });

    test('specjalne wymagania wycieczki trafiają do polecenia jako priorytet', () => {
        // Arrange
        const trip = buildTrip({ description: 'unikaj autostrad' });

        // Act
        const prompt = promptFor({ trip });

        // Assert
        expect(prompt).toContain('DODATKOWE WYTYCZNE UŻYTKOWNIKA (PRIORYTET): unikaj autostrad');
    });

    test('godziny wyjazdu i powrotu trafiają do polecenia razem z dostępnym czasem', () => {
        // Arrange
        const trip = buildTrip({ startTime: '08:00', endTime: '18:30' });

        // Act
        const prompt = promptFor({ trip });

        // Assert
        expect(prompt).toContain('GODZINY: Wyjazd o 08:00, koniec najpóźniej o 18:30 (około 10.5 h na jazdę i zwiedzanie)');
    });
});

describe('describeSchedule - godziny wycieczki', () => {
    test.each([
        ['tylko wyjazd', { startTime: '09:15' }, 'Wyjazd o 09:15.'],
        ['tylko powrót', { endTime: '20:00' }, 'Koniec najpóźniej o 20:00.'],
        ['bez godzin', {}, 'Brak ograniczeń.'],
    ])('%s', (_label, trip, expected) => {
        // Arrange (dane w tabeli)

        // Act
        const description = describeSchedule(trip);

        // Assert
        expect(description).toContain(expected);
    });
});

describe('describeTravelStyle - opis preferencji', () => {
    test('łączy zaznaczone opcje stylu podróży z notatką użytkownika', () => {
        // Arrange
        const preferences = {
            travelStyle: { avoidPaidAttractions: true, kidFriendly: true, preferWalking: false },
            personalNotes: '  jedziemy z psem  ',
        };

        // Act
        const description = describeTravelStyle(preferences);

        // Assert
        expect(description).toBe('unikaj płatnych atrakcji; miejsca odpowiednie dla dzieci; notatka użytkownika: jedziemy z psem');
    });
});
