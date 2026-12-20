import React from 'react';
import {
    StyleSheet,
    Text as NativeText,
    TextInput as NativeTextInput,
    type StyleProp,
    type TextInputProps,
    type TextProps,
    type TextStyle,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { FONT_SCALE } from '../../theme/types';

// React Native uses 14 when a text style does not set its own size
const DEFAULT_FONT_SIZE = 14;

function scaleTextStyle(
    style: StyleProp<TextStyle>,
    scale: number,
    fallbackSize?: number,
): StyleProp<TextStyle> {
    if (scale === 1) return style;
    // Text without a style uses the default size; nested text without its own size inherits the parent
    if (style == null) {
        return fallbackSize ? { fontSize: Math.round(fallbackSize * scale) } : style;
    }
    const flat = StyleSheet.flatten(style) ?? {};
    const scaled: TextStyle = { ...flat };
    if (typeof flat.fontSize === 'number') {
        scaled.fontSize = Math.round(flat.fontSize * scale);
    } else if (fallbackSize) {
        scaled.fontSize = Math.round(fallbackSize * scale);
    }
    if (typeof flat.lineHeight === 'number') {
        scaled.lineHeight = Math.round(flat.lineHeight * scale);
    }
    return scaled;
}

/** Text that follows the font size chosen in appearance settings */
export function Text({ style, ...props }: TextProps) {
    const { settings } = useTheme();
    const scale = FONT_SCALE[settings.fontSize];
    // Only text with no style at all gets the default size, so nested text can inherit
    return <NativeText {...props} style={scaleTextStyle(style, scale, style == null ? DEFAULT_FONT_SIZE : undefined)} />;
}

/** Text input that follows the font size chosen in appearance settings */
export const TextInput = React.forwardRef<NativeTextInput, TextInputProps>(
    function TextInput({ style, ...props }, ref) {
        const { settings } = useTheme();
        return (
            <NativeTextInput
                {...props}
                ref={ref}
                style={scaleTextStyle(style, FONT_SCALE[settings.fontSize], DEFAULT_FONT_SIZE)}
            />
        );
    },
);
