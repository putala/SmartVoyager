const { describeInterests } = require('./tripPrompt');

const NARRATION_SYSTEM_PROMPT = 'Jesteś doświadczonym przewodnikiem Voyager AI. Twój tekst będzie czytany na głos przez lektora podczas zwiedzania.';

// Tyle słów ma mniej więcej standardowy opis przystanku w planie trasy
const BASE_WORDS = 180;
// Jedna część opowieści musi zmieścić się w minutowym limicie tokenów darmowego konta Groq
const MAX_PART_WORDS = 900;

// Kolejne tematy opowieści; przy kilku częściach każda dostaje swój fragment tej listy
const NARRATION_THEMES = [
    'czym jest to miejsce i jakie robi pierwsze wrażenie',
    'początki i dawna historia',
    'najważniejsze wydarzenia i postacie związane z miejscem',
    'co konkretnie zobaczyć na miejscu: architektura, wnętrza, przyroda albo ekspozycja',
    'legendy, anegdoty i mniej znane ciekawostki',
    'jak miejsce wygląda dziś oraz praktyczne wskazówki dla zwiedzających',
];

/**
 * Na ile części podzielić opowieść i ile słów ma mieć każda z nich.
 * Przy długości standardowej lub krótszej opowieści nie ma, wystarcza opis z planu.
 */
const narrationPlan = (descriptionScale) => {
    if (!(descriptionScale > 1)) return { partCount: 0, wordsPerPart: 0 };
    const totalWords = Math.round(descriptionScale * BASE_WORDS);
    const partCount = Math.ceil(totalWords / MAX_PART_WORDS);
    return { partCount, wordsPerPart: Math.round(totalWords / partCount) };
};

const themesForPart = (partIndex, partCount) => {
    const start = Math.floor(partIndex * NARRATION_THEMES.length / partCount);
    const end = Math.floor((partIndex + 1) * NARRATION_THEMES.length / partCount);
    return NARRATION_THEMES.slice(start, end);
};

const describePlace = (waypoint) => (waypoint.address
    ? `${waypoint.name} (${waypoint.address})`
    : waypoint.name);

const describePartPosition = (partIndex, partCount) => {
    if (partCount === 1) return 'Opowiedz o tym miejscu w całości.';
    const continuation = partIndex > 0
        ? ' Słuchacz zna już poprzednie części, więc nie witaj go ponownie i nie powtarzaj wcześniejszych tematów.'
        : '';
    const ending = partIndex === partCount - 1 ? ' Zakończ krótkim podsumowaniem całej opowieści.' : '';
    return `To jest część ${partIndex + 1} z ${partCount} opowieści.${continuation}${ending}`;
};

/**
 * Polecenie dla modelu na jedną część opowieści przewodnika o przystanku
 */
const buildNarrationPrompt = ({ waypoint, partIndex, plan, preferences }) => `Miejsce: ${describePlace(waypoint)}.
Krótki opis z planu wycieczki: ${waypoint.description || 'brak'}
${describePartPosition(partIndex, plan.partCount)}
W tej części omów: ${themesForPart(partIndex, plan.partCount).join('; ')}.
Napisz około ${plan.wordsPerPart} słów po polsku. Zainteresowania słuchacza: ${describeInterests(preferences)}.
Podawaj tylko fakty, których jesteś pewien; jeśli czegoś nie wiesz, pomiń to zamiast zgadywać.
Zwróć sam tekst do przeczytania na głos: pełne zdania w akapitach, bez nagłówków, list, punktorów, emotikon i formatowania Markdown.`;

module.exports = { NARRATION_SYSTEM_PROMPT, narrationPlan, themesForPart, buildNarrationPrompt };
