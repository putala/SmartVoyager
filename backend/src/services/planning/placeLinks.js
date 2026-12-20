const mapService = require('../mapService');

// Słowa wspólne dla wielu obiektów; „Muzeum Regionalne” i „Muzeum Narodowe” to różne miejsca
const GENERIC_WORDS = new Set([
    'muzeum', 'zamek', 'zamku', 'palac', 'park', 'parku', 'kosciol', 'kosciola', 'kaplica', 'klasztor',
    'rezerwat', 'przyrody', 'ogrod', 'galeria', 'pomnik', 'punkt', 'widokowy', 'centrum', 'dworek',
    'swietego', 'swietej', 'parafia', 'bazylika', 'katedra', 'ruiny', 'rynek', 'miejskie', 'regionalne',
]);
const MIN_WORD_LENGTH = 4;

const words = (name) => (name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(word => word.length >= MIN_WORD_LENGTH);

const distinctiveWords = (name) => {
    const all = words(name);
    const distinctive = all.filter(word => !GENERIC_WORDS.has(word));
    return distinctive.length > 0 ? distinctive : all;
};

/**
 * Czy obiekt znaleziony w OSM to ten sam, który zaproponował model: wspólne charakterystyczne słowo nazwy.
 * Bez nazwy z mapy nie ma czego porównać, więc obiekt jest przyjmowany.
 */
const namesMatch = (proposalName, osmName) => {
    if (!osmName) return true;
    const proposalWords = new Set(words(proposalName));
    return distinctiveWords(osmName).some(word => proposalWords.has(word));
};

const aliveOrEmpty = async (url) => (url && await mapService.isLinkAlive(url) ? url : '');

/**
 * Punkt bez linków prowadzących donikąd (nieistniejąca domena, 404, brak odpowiedzi)
 */
const withWorkingLinks = async (stop) => {
    const [website, wikipedia] = await Promise.all([aliveOrEmpty(stop.website), aliveOrEmpty(stop.wikipedia)]);
    return { ...stop, website, wikipedia };
};

module.exports = { namesMatch, withWorkingLinks };
