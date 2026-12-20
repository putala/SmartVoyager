import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import Slider from '@react-native-community/slider';
import { useTheme } from '../../context/ThemeContext';

interface SettingSliderProps {
    label: string;
    valueText: string;
    value: number;
    range: { min: number; max: number; step: number };
    onChange: (value: number) => void;
}

export function SettingSlider({ label, valueText, value, range, onChange }: SettingSliderProps) {
    const { colors } = useTheme();

    return (
        <View>
            <View style={styles.header}>
                <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
                <Text style={[styles.value, { color: colors.textMuted }]}>{valueText}</Text>
            </View>
            <Slider
                value={value}
                minimumValue={range.min}
                maximumValue={range.max}
                step={range.step}
                onValueChange={onChange}
                minimumTrackTintColor={colors.accent}
                maximumTrackTintColor={colors.border}
                thumbTintColor={colors.accent}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    label: { fontSize: 14, fontWeight: '500' },
    value: { fontSize: 13 },
});
