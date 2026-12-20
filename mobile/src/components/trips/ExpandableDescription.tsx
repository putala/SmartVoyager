import React from 'react';
import { TouchableOpacity } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Text } from '../ui/AppText';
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
 * The story title collapses the text again, the same way the button under it does.
 */
export function ExpandableDescription({ text, story = [], expanded, onToggle }: Props) {
    const { colors } = useTheme();
    const Icon = expanded ? ChevronUp : ChevronDown;
    const textStyle = { fontSize: 16, lineHeight: 23, color: colors.textSecondary, marginTop: 6 };

    return (
        <>
            {!!text && <Text style={textStyle}>{text}</Text>}
            {expanded && story.length > 0 && (
                <>
                    <TouchableOpacity onPress={onToggle} hitSlop={8} style={{ marginTop: 16, alignSelf: 'flex-start' }}>
                        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>
                            Opowieść przewodnika
                        </Text>
                    </TouchableOpacity>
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
                    <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                        {expanded ? 'Ukryj opowieść przewodnika' : 'Pokaż opowieść przewodnika'}
                    </Text>
                    <Icon size={12} color={colors.text} />
                </TouchableOpacity>
            )}
        </>
    );
}
