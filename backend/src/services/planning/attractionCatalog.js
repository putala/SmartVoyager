const mapService = require('../mapService');
const { isAlongRoute, pickEvenly } = require('./stopSelector');
const { DEFAULT_CATEGORIES } = require('./interestCategories');

const MAX_TOWNS = 12;
// Każda miejscowość dostaje 2 kategorie z preferencji, kolejne miejscowości następne z listy
const CATEGORIES_PER_TOWN = 2;
// Gdy w miejscowości nic nie pasuje do preferencji, szukamy ogólnej atrakcji
const FALLBACK_CATEGORY = 'attraction';
const MAX_PLACES = 40;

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
 * Miejsca danej kategorii w miejscowości, leżące przy drodze; `seenKeys` usuwa duplikaty między zapytaniami
 */
const fetchCategoryPlaces = async (town, category, { roadLine, box, toleranceKm, seenKeys }) => {
    const places = [];
    for (const place of await mapService.attractionsInTown(town, category, box)) {
        const key = place.osmId || normalizeName(place.name);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        const position = mapService.routePosition(place.location, roadLine);
        if (isAlongRoute(position, toleranceKm)) places.push({ ...place, progress: position.progress });
    }
    return places;
};

/**
 * Jedno najlepsze miejsce dla miejscowości: najpierw zgodne z preferencjami, w razie braku ogólna atrakcja
 */
const fetchTownPlace = async (town, categories, context) => {
    const places = [];
    for (const category of categories) {
        places.push(...await fetchCategoryPlaces(town, category, context));
    }
    if (places.length === 0) places.push(...await fetchCategoryPlaces(town, FALLBACK_CATEGORY, context));
    return places.sort((a, b) => informationScore(b) - informationScore(a)).slice(0, 1);
};

/**
 * Katalog prawdziwych miejsc z OpenStreetMap, po jednym na miejscowość pośrednią, w kolejności przejazdu.
 * `categories` to kategorie wynikające z zainteresowań i uwag użytkownika (prioritizedCategories).
 */
const collectAttractions = async (roadLine, towns, toleranceKm, categories = DEFAULT_CATEGORIES) => {
    const context = {
        roadLine,
        box: mapService.boundingBox(roadLine, toleranceKm),
        toleranceKm,
        seenKeys: new Set(),
    };
    const places = [];
    for (const [index, town] of pickEvenly(towns.slice(1, -1), MAX_TOWNS).entries()) {
        places.push(...await fetchTownPlace(town, categoriesForTown(categories, index), context));
    }
    return pickEvenly(places.sort((a, b) => a.progress - b.progress), MAX_PLACES);
};

module.exports = { normalizeName, categoriesForTown, collectAttractions };
