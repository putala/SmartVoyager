import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

interface Props {
    text: string;
    story?: string[];
    expanded: boolean;
    onToggle: () => void;
}

/**
 * The short description is always fully visible. The guide story toggle appears only
 * after the story has been generated or loaded from the database.
 */
export function ExpandableDescription({ text, story = [], expanded, onToggle }: Props) {
    const { colors } = useTheme();
    const Icon = expanded ? ChevronUp : ChevronDown;
    const textStyle = { fontSize: 13, color: colors.textSecondary, marginTop: 6, lineHeight: 18 };

    return (
        <>
            {!!text && <Text style={textStyle}>{text}</Text>}
            {expanded && story.length > 0 && (
                <>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text, marginTop: 10 }}>
                        Opowieść przewodnika
                    </Text>
                    {story.map((part, index) => (
                        <Text key={index} style={textStyle}>{part}</Text>
                    ))}
                </>
            )}
            {story.length > 0 && (
                <TouchableOpacity
                    onPress={onToggle}
                    hitSlop={8}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4, alignSelf: 'flex-start' }}
                >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                        {expanded ? 'Ukryj opowieść przewodnika' : 'Pokaż opowieść przewodnika'}
                    </Text>
                    <Icon size={12} color={colors.text} />
                </TouchableOpacity>
            )}
        </>
    );
}
