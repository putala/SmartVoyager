const POLISH_LETTERS: Record<string, string> = {
    ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
};

const normalize = (text: string) => text
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, letter => POLISH_LETTERS[letter]);

/**
 * Czy któreś z pól zawiera szukany tekst; wielkość liter i polskie znaki nie mają znaczenia
 */
export const matchesQuery = (query: string, fields: Array<string | undefined | null>) => {
    const needle = normalize(query.trim());
    if (!needle) return true;
    return fields.some(field => field && normalize(field).includes(needle));
};
