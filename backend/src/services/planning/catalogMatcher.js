const mapService = require('../mapService');
const { normalizeName } = require('./attractionCatalog');
const { namesMatch } = require('./placeLinks');

// Model często skraca lub rozszerza nazwę z katalogu („Zamek Rabsztyn” zamiast „Ruiny zamku w Rabsztynie”).
// Takie samo charakterystyczne słowo wystarczy, jeśli miejsce leży w tej samej miejscowości lub blisko.
const NEARBY_KM = 15;

const sameArea = (proposal, place) => {
    const text = `${proposal.name} ${proposal.address || ''}`.toLowerCase();
    if (place.town && text.includes(place.town.toLowerCase())) return true;
    const hasLocation = Number.isFinite(proposal.location?.lat) && Number.isFinite(proposal.location?.lng);
    return hasLocation && mapService.distanceKm(proposal.location, place.location) <= NEARBY_KM;
};

/**
 * Miejsce z katalogu OSM odpowiadające propozycji modelu albo null
 */
const findInCatalog = (proposal, catalog) => {
    const name = normalizeName(proposal.name);
    const sameName = catalog.filter(place => normalizeName(place.name) === name);
    if (sameName.length === 1) return sameName[0];
    const candidates = sameName.length > 1 ? sameName : catalog;
    const inArea = candidates.filter(place => sameArea(proposal, place));
    return inArea.find(place => normalizeName(place.name) === name)
        || inArea.find(place => namesMatch(proposal.name, place.name))
        || null;
};

module.exports = { findInCatalog };
