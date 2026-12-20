// Wybór przystanków wzdłuż trasy. Kandydat ma postać { stop, progress, offsetKm, fromModel },
// gdzie progress (0..1) to postęp wzdłuż drogi, offsetKm to odległość od niej, a fromModel = false
// oznacza miejsce z katalogu OSM, którego model nie wybrał.

// Punkty przy samym starcie lub celu nie są przystankami po drodze. Strefa ma co najmniej EDGE_KM,
// żeby na krótkich trasach atrakcje miasta startu i celu nie zajmowały miejsc przystanków.
const MIN_ROUTE_EDGE = 0.05;
const MAX_ROUTE_EDGE = 0.2;
const EDGE_KM = 5;

// Kary (w ułamku długości trasy) przy wyborze kandydata dla danego miejsca na trasie.
// Miejsce niepotwierdzone w OSM bierzemy tylko, gdy w pobliżu nie ma żadnego prawdziwego.
const UNVERIFIED_PENALTY = 0.2;
// Miejsce z katalogu, którego model nie wybrał, ustępuje wyborowi modelu leżącemu podobnie
const CATALOG_EXTRA_PENALTY = 0.03;

/**
 * Ułamek trasy przy starcie i celu wyłączony z wyboru przystanków dla drogi o długości `routeKm`
 */
const routeEdge = (routeKm) => (routeKm > 0
    ? Math.min(MAX_ROUTE_EDGE, Math.max(MIN_ROUTE_EDGE, EDGE_KM / routeKm))
    : MIN_ROUTE_EDGE);

const isBetweenEdges = ({ progress }, edge = MIN_ROUTE_EDGE) => progress > edge && progress < 1 - edge;

const isAlongRoute = (position, toleranceKm, edge = MIN_ROUTE_EDGE) =>
    isBetweenEdges(position, edge) && position.offsetKm <= toleranceKm;

const penaltyOf = ({ stop, fromModel = true }) => {
    if (!stop.verified) return UNVERIFIED_PENALTY;
    return fromModel ? 0 : CATALOG_EXTRA_PENALTY;
};

const byProgress = (a, b) => a.progress - b.progress;

/**
 * `count` elementów równomiernie rozłożonych na liście
 */
const pickEvenly = (items, count) => {
    if (items.length <= count) return items;
    const step = items.length / count;
    return Array.from({ length: count }, (_, i) => items[Math.floor(i * step + step / 2)]);
};

/**
 * `count` kandydatów najbliższych równo rozstawionym miejscom na trasie
 */
const pickAlongRoute = (candidates, count) => {
    const pool = [...candidates];
    const chosen = [];
    for (let i = 0; i < count && pool.length > 0; i++) {
        const target = (i + 0.5) / count;
        const cost = candidate => Math.abs(candidate.progress - target) + penaltyOf(candidate);
        const best = pool.reduce((a, b) => (cost(b) < cost(a) ? b : a));
        chosen.push(best);
        pool.splice(pool.indexOf(best), 1);
    }
    return chosen;
};

/**
 * Przystanki przy drodze w kolejności przejazdu. Gdy przy drodze jest ich za mało, lista jest
 * uzupełniana kandydatami najbliższymi drodze (najpierw potwierdzonymi), ale nigdy tymi przy starcie lub celu.
 */
const selectStops = (candidates, count, toleranceKm, edge = MIN_ROUTE_EDGE) => {
    const chosen = pickAlongRoute(candidates.filter(candidate => isAlongRoute(candidate, toleranceKm, edge)), count);
    const nearestRest = candidates
        .filter(candidate => !chosen.includes(candidate) && isBetweenEdges(candidate, edge))
        .sort((a, b) => penaltyOf(a) - penaltyOf(b) || a.offsetKm - b.offsetKm);
    chosen.push(...nearestRest.slice(0, count - chosen.length));
    return chosen.sort(byProgress);
};

module.exports = { routeEdge, isAlongRoute, pickEvenly, pickAlongRoute, selectStops };
