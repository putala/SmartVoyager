jest.mock('../../src/services/mapService', () => require('../helpers/mapServiceStub').createMapServiceStub());

const mapService = require('../../src/services/mapService');
const { collectAttractions, categoriesForTown, normalizeName } = require('../../src/services/planning/attractionCatalog');
const { straightRoad, pointAlongRoad } = require('../helpers/tripFixtures');

const osmAttraction = (name, town, progress, extra = {}) => ({
    name,
    town,
    type: 'attraction',
    location: pointAlongRoad(progress),
    openingHours: '',
    website: '',
    osmId: `node/${name}`,
    ...extra,
});

describe('normalizeName - porównywanie nazw miejsc', () => {
    test('ignoruje wielkość liter, rodzaj myślnika i nadmiarowe spacje', () => {
        // Arrange
        const fromModel = '  Zamek  Ogrodzieniec – Ruiny ';
        const fromMap = 'zamek ogrodzieniec - ruiny';

        // Act
        const result = normalizeName(fromModel);

        // Assert
        expect(result).toBe(fromMap);
    });
});

describe('collectAttractions - katalog atrakcji przy trasie', () => {
    test('pomija start i cel, odrzuca miejsca daleko od drogi i układa resztę w kolejności przejazdu', async () => {
        // Arrange
        const road = straightRoad(10);
        const towns = ['Kraków', 'Olkusz', 'Opole', 'Wrocław'];
        const farAway = { ...osmAttraction('Daleki zamek', 'Olkusz', 0.3), location: { lat: 49.5, lng: 18.5 } };
        mapService.attractionsInTown.mockImplementation(async (town, category) => {
            if (category !== 'attraction') return [];
            if (town === 'Olkusz') return [osmAttraction('Zamek w Rabsztynie', 'Olkusz', 0.25), farAway];
            if (town === 'Opole') return [osmAttraction('Muzeum Śląska Opolskiego', 'Opole', 0.7)];
            return [];
        });

        // Act
        const catalog = await collectAttractions(road, towns, 20);

        // Assert
        expect(catalog.map(place => place.name)).toEqual(['Zamek w Rabsztynie', 'Muzeum Śląska Opolskiego']);
        expect(mapService.attractionsInTown).not.toHaveBeenCalledWith('Kraków', expect.anything(), expect.anything());
        expect(mapService.attractionsInTown).not.toHaveBeenCalledWith('Wrocław', expect.anything(), expect.anything());
    });

    test('z jednej miejscowości bierze jedno miejsce, najpierw znane, z godzinami otwarcia i stroną', async () => {
        // Arrange
        const road = straightRoad(10);
        const towns = ['Kraków', 'Opole', 'Wrocław'];
        const places = [
            osmAttraction('Bez danych', 'Opole', 0.50),
            osmAttraction('Ze stroną', 'Opole', 0.52, { website: 'https://opole.pl/' }),
            osmAttraction('Z godzinami', 'Opole', 0.54, { openingHours: 'Tu-Su 10:00-18:00' }),
            osmAttraction('Pełne dane', 'Opole', 0.58, { openingHours: 'Mo-Fr 09:00-17:00', website: 'https://muzeum.pl/', notable: true }),
        ];
        mapService.attractionsInTown.mockImplementation(async (_town, category) => (category === 'attraction' ? places : []));

        // Act
        const catalog = await collectAttractions(road, towns, 20);

        // Assert
        expect(catalog.map(place => place.name)).toEqual(['Pełne dane']);
    });

    test('szuka kategorii z zainteresowań, a ogólną atrakcję dopiero gdy nic nie pasuje', async () => {
        // Arrange
        const road = straightRoad(10);
        const towns = ['Kraków', 'Olkusz', 'Opole', 'Wrocław'];
        mapService.attractionsInTown.mockImplementation(async (town, category) => {
            if (town === 'Olkusz' && category === 'park') return [osmAttraction('Park Leśny', 'Olkusz', 0.3, { type: 'park' })];
            if (town === 'Opole' && category === 'attraction') return [osmAttraction('Rynek', 'Opole', 0.7)];
            return [];
        });

        // Act
        const catalog = await collectAttractions(road, towns, 20, ['park', 'viewpoint']);

        // Assert
        expect(catalog.map(place => place.name)).toEqual(['Park Leśny', 'Rynek']);
        expect(mapService.attractionsInTown).not.toHaveBeenCalledWith('Olkusz', 'attraction', expect.anything());
        expect(mapService.attractionsInTown).toHaveBeenCalledWith('Opole', 'attraction', expect.anything());
        expect(mapService.attractionsInTown).not.toHaveBeenCalledWith(expect.anything(), 'museum', expect.anything());
    });
});

describe('collectAttractions - odcinki trasy bez miejscowości', () => {
    test('odcinki bez atrakcji z miejscowości przeszukuje w całości, a odcinki już pokryte pomija', async () => {
        // Arrange
        const road = straightRoad(10);
        const towns = ['Kraków', 'Olkusz', 'Wrocław'];
        mapService.attractionsInTown.mockImplementation(async (_town, category) => (
            category === 'attraction' ? [osmAttraction('Zamek w Rabsztynie', 'Olkusz', 0.2)] : []
        ));
        mapService.attractionsInArea.mockClear();
        mapService.attractionsInArea.mockImplementation(async (category, box) => {
            if (category !== 'attraction') return [];
            const inBox = [0.2, 0.5, 0.8].map(progress => osmAttraction(`Atrakcja ${progress}`, '', progress))
                .filter(({ location }) => location.lat >= box.south && location.lat <= box.north);
            return inBox;
        });

        // Act
        const catalog = await collectAttractions(road, towns, 5, ['museum'], 3);

        // Assert
        expect(catalog.map(place => place.name)).toEqual(['Zamek w Rabsztynie', 'Atrakcja 0.5', 'Atrakcja 0.8']);
    });

    test('nie dodaje atrakcji leżących w strefie startu ani celu', async () => {
        // Arrange
        const road = straightRoad(10);
        mapService.attractionsInTown.mockResolvedValue([]);
        mapService.attractionsInArea.mockResolvedValue([
            osmAttraction('Przy starcie', 'Kraków', 0.01),
            osmAttraction('Przy celu', 'Wrocław', 0.99),
        ]);

        // Act
        const catalog = await collectAttractions(road, ['Kraków', 'Wrocław'], 20, ['museum'], 4);

        // Assert
        expect(catalog).toEqual([]);
    });
});

describe('categoriesForTown - kategorie dla kolejnych miejscowości', () => {
    test('kolejne miejscowości dostają kolejne kategorie z listy preferencji', () => {
        // Arrange
        const categories = ['museum', 'castle', 'viewpoint', 'park', 'church'];

        // Act
        const perTown = [0, 1, 2].map(index => categoriesForTown(categories, index));

        // Assert
        expect(perTown).toEqual([
            ['museum', 'castle'],
            ['viewpoint', 'park'],
            ['church', 'museum'],
        ]);
    });
});
