import React, { useState } from 'react';
import { ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { BookOpen } from 'lucide-react-native';
import { tripsService } from '../../api/tripsService';
import { useTheme } from '../../context/ThemeContext';
import { apiErrorMessage, isNetworkError } from '../../utils/apiError';

interface Props {
    waypointId: string;
    narration: string[];
    onChange: (narration: string[]) => void;
}

/**
 * Always-visible book icon: empty outline generates the guide story, filled icon deletes it.
 * A saved story is only loaded with the trip; nothing is generated until this button is pressed.
 */
export function GuideStoryButton({ waypointId, narration, onChange }: Props) {
    const { colors } = useTheme();
    const [generating, setGenerating] = useState(false);
    const hasStory = narration.length > 0;

    const showError = (error: unknown, fallback: string) => {
        Alert.alert('Błąd', isNetworkError(error) ? 'Brak połączenia z serwerem.' : apiErrorMessage(error, fallback));
    };

    const generate = async () => {
        setGenerating(true);
        try {
            const parts = await tripsService.generateNarration(waypointId, onChange);
            if (parts.length === 0) {
                Alert.alert('Błąd', 'Nie udało się wygenerować opowieści przewodnika.');
            }
        } catch (error) {
            showError(error, 'Nie udało się wygenerować opowieści przewodnika.');
        } finally {
            setGenerating(false);
        }
    };

    const remove = async () => {
        try {
            await tripsService.deleteNarration(waypointId);
            onChange([]);
        } catch (error) {
            showError(error, 'Nie udało się usunąć opowieści przewodnika.');
        }
    };

    const handlePress = () => {
        if (generating) return;
        if (hasStory) remove();
        else generate();
    };

    return (
        <TouchableOpacity
            onPress={handlePress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={hasStory ? 'Usuń opowieść przewodnika' : 'Wygeneruj opowieść przewodnika'}
        >
            {generating ? (
                <ActivityIndicator size="small" color={colors.accent} />
            ) : (
                <BookOpen
                    size={20}
                    color={hasStory ? colors.accent : colors.textMuted}
                    fill={hasStory ? colors.accent : 'none'}
                />
            )}
        </TouchableOpacity>
    );
}
