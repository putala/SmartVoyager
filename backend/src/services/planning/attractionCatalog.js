const mapService = require('../mapService');
const { isAlongRoute, pickEvenly, routeEdge } = require('./stopSelector');
const { DEFAULT_CATEGORIES } = require('./interestCategories');

const MAX_TOWNS = 12;
// Każda miejscowość dostaje 2 kategorie z preferencji, kolejne miejscowości następne z listy
const CATEGORIES_PER_TOWN = 2;
// Gdy w miejscowości nic nie pasuje do preferencji, szukamy ogólnej atrakcji
const FALLBACK_CATEGORY = 'attraction';
const MAX_PLACES = 40;
// Trasa jest dzielona na tyle odcinków, ile ma przystanków (najwyżej MAX_SECTIONS); odcinek bez
// miejsca z miejscowości jest przeszukiwany w całości, żeby katalog pokrywał całą drogę
const DEFAULT_SECTION_COUNT = 6;
const MAX_SECTIONS = 8;

const normalizeName = (name) => (name || '').toLowerCase().replace(/[–—‑]/g, '-').replace(/\s+/g, ' ').trim();

// Znane miejsca (z wpisem w Wikipedii) są ważniejsze, a godziny otwarcia i strona www dają użytkownikowi więcej informacji
const informationScore = (place) =>
    (place.notable ? 2 : 0) + (place.openingHours ? 2 : 0) + (place.website ? 1 : 0);

/**
 * Kategorie dla miejscowości o numerze `townIndex`: kolejne z listy preferowanych, po kolei w kółko
 */
const categoriesForTown = (categories, townIndex) => {
    const count = Math.min(CATEGORIES_PER_TOWN, categories.length);
    return Array.from({ length: count }, (_, i) => categories[(townIndex * CATEGORIES_PER_TOWN + i) % categories.length]);
};

/**
 * Nowe miejsca leżące przy drodze (opcjonalnie tylko w przedziale postępu `range`);
 * `seenKeys` usuwa duplikaty między zapytaniami
 */
const keepNewAlongRoute = (found, { roadLine, toleranceKm, edge, seenKeys }, range) => {
    const places = [];
    for (const place of found) {
        const key = place.osmId || normalizeName(place.name);
        if (seenKeys.has(key)) continue;
        const position = mapService.routePosition(place.location, roadLine);
        const inRange = !range || (position.progress >= range.from && position.progress <= range.to);
        if (!inRange || !isAlongRoute(position, toleranceKm, edge)) continue;
        seenKeys.add(key);
        places.push({ ...place, progress: position.progress });
    }
    return places;
};

/**
 * Jedno najlepsze miejsce z wyszukiwania `search(category)`: najpierw zgodne z preferencjami,
 * w razie braku ogólna atrakcja
 */
const fetchBestPlace = async (search, categories, context, range) => {
    const places = [];
    for (const category of categories) {
        places.push(...keepNewAlongRoute(await search(category), context, range));
    }
    if (places.length === 0) places.push(...keepNewAlongRoute(await search(FALLBACK_CATEGORY), context, range));
    return places.sort((a, b) => informationScore(b) - informationScore(a)).slice(0, 1);
};

/**
 * Odcinki trasy między strefami startu i celu
 */
const routeSections = (count, edge) => {
    const width = (1 - 2 * edge) / count;
    return Array.from({ length: count }, (_, i) => ({ from: edge + i * width, to: edge + (i + 1) * width }));
};

/**
 * Miejsca dla odcinków trasy, przy których nie ma jeszcze nic w katalogu
 */
const fillRouteGaps = async (places, categories, context, sectionCount) => {
    const gaps = routeSections(sectionCount, context.edge)
        .filter(section => !places.some(place => place.progress >= section.from && place.progress <= section.to));
    const found = [];
    for (const [index, section] of gaps.entries()) {
        const box = mapService.boundingBox(mapService.lineSection(context.roadLine, section.from, section.to), context.toleranceKm);
        const search = category => mapService.attractionsInArea(category, box);
        found.push(...await fetchBestPlace(search, categoriesForTown(categories, index), context, section));
    }
    return found;
};

/**
 * Katalog prawdziwych miejsc z OpenStreetMap w kolejności przejazdu: po jednym na miejscowość pośrednią
 * oraz po jednym na każdy odcinek trasy, przy którym nie było miejscowości z atrakcją.
 * `categories` to kategorie wynikające z zainteresowań i uwag użytkownika (prioritizedCategories),
 * `stopCount` to liczba przystanków, które mają powstać.
 */
const collectAttractions = async (roadLine, towns, toleranceKm, categories = DEFAULT_CATEGORIES, stopCount = DEFAULT_SECTION_COUNT) => {
    const context = {
        roadLine,
        box: mapService.boundingBox(roadLine, toleranceKm),
        toleranceKm,
        edge: routeEdge(mapService.lineLengthKm(roadLine)),
        seenKeys: new Set(),
    };
    const places = [];
    for (const [index, town] of pickEvenly(towns.slice(1, -1), MAX_TOWNS).entries()) {
        const search = category => mapService.attractionsInTown(town, category, context.box);
        places.push(...await fetchBestPlace(search, categoriesForTown(categories, index), context));
    }
    const sectionCount = Math.max(1, Math.min(stopCount, MAX_SECTIONS));
    places.push(...await fillRouteGaps(places, categories, context, sectionCount));
    return pickEvenly(places.sort((a, b) => a.progress - b.progress), MAX_PLACES);
};

module.exports = { normalizeName, categoriesForTown, collectAttractions };
