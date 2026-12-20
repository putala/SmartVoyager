// Zainteresowania z profilu użytkownika przełożone na kategorie wyszukiwania w Nominatim ("castle in Olkusz")

// Typowy zestaw, gdy użytkownik nie zaznaczył zainteresowań albo żadne nie ma odpowiednika na mapie
const DEFAULT_CATEGORIES = ['museum', 'castle', 'viewpoint', 'park'];

const INTEREST_CATEGORIES = {
    architektura_zabytkowa: ['castle', 'ruins'],
    architektura_nowoczesna: ['artwork'],
    industrializm: ['museum'],
    sakralna: ['church'],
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

module.exports = { DEFAULT_CATEGORIES, categoriesForInterests };
