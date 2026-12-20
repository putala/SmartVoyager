export type ColorMode = 'light' | 'dark' | 'system';
export type AccentColor = 'slate' | 'blue' | 'violet' | 'emerald' | 'rose' | 'amber';
export type Density = 'comfortable' | 'compact';
export type FontSize = 'small' | 'medium' | 'large';

export interface AppearanceSettings {
    colorMode: ColorMode;
    accent: AccentColor;
    density: Density;
    fontSize: FontSize;
}

export const VALID_ACCENTS: AccentColor[] = ['slate', 'blue', 'violet', 'emerald', 'rose', 'amber'];
export const VALID_FONT_SIZES: FontSize[] = ['small', 'medium', 'large'];

// Small keeps the sizes designed in the screens. Medium and large make every text bigger.
export const FONT_SCALE: Record<FontSize, number> = {
    small: 1,
    medium: 1.12,
    large: 1.28,
};

export const DEFAULT_APPEARANCE: AppearanceSettings = {
    colorMode: 'system',
    accent: 'slate',
    density: 'comfortable',
    fontSize: 'medium',
};
