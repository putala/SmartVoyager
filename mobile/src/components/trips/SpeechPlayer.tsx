import React, { useSyncExternalStore } from 'react';
import { TouchableOpacity, View } from 'react-native';
import Slider from '@react-native-community/slider';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import {
    getSpeechState,
    pauseSpeech,
    resumeSpeech,
    seekSpeech,
    skipSpeech,
    subscribeSpeech,
} from '../../utils/speech';

interface Props {
    speechKey: string;
}

/**
 * Audio-style controls for the narrator of one stop: progress, pause, resume and skipping a sentence
 */
export function SpeechPlayer({ speechKey }: Props) {
    const { colors } = useTheme();
    const speech = useSyncExternalStore(subscribeSpeech, getSpeechState);
    if (speech.key !== speechKey || speech.status === 'idle') return null;

    const playing = speech.status === 'playing';

    return (
        <View style={{ marginTop: 10, gap: 4 }}>
            <Slider
                value={speech.progress}
                minimumValue={0}
                maximumValue={1}
                onSlidingComplete={(value) => seekSpeech(value)}
                minimumTrackTintColor={colors.accent}
                maximumTrackTintColor={colors.border}
                thumbTintColor={colors.accent}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 22 }}>
                <TouchableOpacity onPress={() => skipSpeech(-1)} hitSlop={8} accessibilityLabel="Cofnij o zdanie">
                    <SkipBack size={20} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={playing ? pauseSpeech : resumeSpeech}
                    hitSlop={8}
                    accessibilityLabel={playing ? 'Wstrzymaj lektora' : 'Wznów lektora'}
                >
                    {playing ? <Pause size={22} color={colors.text} /> : <Play size={22} color={colors.text} />}
                </TouchableOpacity>
                <TouchableOpacity onPress={() => skipSpeech(1)} hitSlop={8} accessibilityLabel="Przewiń o zdanie">
                    <SkipForward size={20} color={colors.text} />
                </TouchableOpacity>
            </View>
        </View>
    );
}
