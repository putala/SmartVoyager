// Zainteresowania z profilu użytkownika przełożone na kategorie wyszukiwania w Nominatim ("castle in Olkusz")

// Typowy zestaw, gdy użytkownik nie zaznaczył zainteresowań albo żadne nie ma odpowiednika na mapie
const DEFAULT_CATEGORIES = ['museum', 'castle', 'viewpoint', 'park'];

const INTEREST_CATEGORIES = {
    architektura_zabytkowa: ['castle', 'ruins'],
    architektura_starozytna: ['archaeological site', 'ruins'],
    architektura_nowoczesna: ['artwork'],
    industrializm: ['museum'],
    sakralna: ['church', 'monastery'],
    muzea_sztuki: ['gallery', 'museum'],
    muzea_techniki: ['museum'],
    historia_wojenna: ['memorial', 'fort'],
    archeologia: ['archaeological site', 'ruins'],
    sredniowiecze: ['castle', 'ruins'],
    renesans_barok: ['castle', 'church'],
    lokalny_folklor: ['museum'],
    zamki_palace: ['castle'],
    skanseny: ['museum'],
    pomniki_miejsca_pamieci: ['memorial', 'monument'],
    parki_narodowe: ['nature reserve'],
    rezerwaty_przyrody: ['nature reserve'],
    'góry': ['peak', 'viewpoint'],
    gory_hiking: ['peak', 'viewpoint'],
    jeziora_i_rzeki: ['beach', 'viewpoint'],
    natura_parki: ['park', 'nature reserve'],
    wybrzeze_plaze: ['beach'],
    jaskinie: ['cave entrance'],
    ogrody_botaniczne: ['garden'],
    kuchnia_lokalna: ['restaurant'],
    street_food: ['fast food'],
    kawiarnie: ['cafe'],
    winiarnie_browary: ['brewery', 'winery'],
    opcje_wege: ['restaurant'],
    fine_dining: ['restaurant'],
    targi_rolnicze: ['marketplace'],
    punkty_widokowe: ['viewpoint'],
    fotografia: ['viewpoint'],
    zycie_nocne: ['pub'],
    zakupy: ['marketplace'],
    lokalne_targi: ['marketplace'],
    relaks_spa: ['spa'],
    termy_baseny: ['water park'],
    technologia: ['museum'],
    zoo_akwaria: ['zoo', 'aquarium'],
    parki_rozrywki: ['theme park', 'water park'],
};

// Początki słów z uwag w profilu i specjalnych wymagań wycieczki, np. „góry”, „górskie”, „w górach”
const TEXT_KEYWORDS = [
    [/gór|szczyt|szlak|wędr|trekking/, ['peak', 'viewpoint']],
    [/jezior|rzek|plaż|kąpiel/, ['beach']],
    [/zamk|zamek|pałac|twierdz/, ['castle']],
    [/kości|sakral|klasztor|cerkw|sanktuar/, ['church', 'monastery']],
    [/staroży|antycz|archeolog|ruin|grodzisk/, ['archaeological site', 'ruins']],
    [/muze|wystaw/, ['museum']],
    [/widok|panoram/, ['viewpoint']],
    [/jaskin/, ['cave entrance']],
    [/przyrod|rezerwat|(^|\s)las|puszcz/, ['nature reserve']],
    [/ogród|ogrod/, ['garden']],
    [/(^|\s)zoo/, ['zoo']],
    [/basen|aquapark|termy|termach|termaln/, ['water park']],
    [/restaur|kuchni|jedzeni|obiad/, ['restaurant']],
    [/kawiar|kawa|kawę/, ['cafe']],
];

/**
 * Kategorie wynikające z tekstu wpisanego przez użytkownika, w kolejności z listy słów kluczowych
 */
const categoriesFromText = (text = '') => {
    const lower = text.toLowerCase();
    const categories = TEXT_KEYWORDS.filter(([pattern]) => pattern.test(lower)).flatMap(([, list]) => list);
    return [...new Set(categories)];
};

/**
 * Kategorie do wyszukania dla zainteresowań, od najczęściej wskazywanej; bez trafień zestaw domyślny
 */
const categoriesForInterests = (interests = []) => {
    const counts = new Map();
    for (const interest of interests) {
        for (const category of INTEREST_CATEGORIES[interest] || []) {
            counts.set(category, (counts.get(category) || 0) + 1);
        }
    }
    if (counts.size === 0) return DEFAULT_CATEGORIES;
    return [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));
};

/**
 * Kategorie z uwag i specjalnych wymagań mają pierwszeństwo: stoją na co drugim miejscu listy,
 * więc w każdej miejscowości (po 2 kategorie) jedna z nich jest szukana
 */
const prioritizedCategories = (interests, texts = []) => {
    const fromText = categoriesFromText(texts.filter(Boolean).join(' '));
    const fromInterests = categoriesForInterests(interests).filter(category => !fromText.includes(category));
    if (fromText.length === 0) return categoriesForInterests(interests);
    if (fromInterests.length === 0) return fromText;
    const length = Math.max(fromText.length, fromInterests.length);
    return Array.from({ length }, (_, i) => [fromText[i % fromText.length], fromInterests[i % fromInterests.length]]).flat();
};

module.exports = { DEFAULT_CATEGORIES, categoriesFromText, categoriesForInterests, prioritizedCategories };
