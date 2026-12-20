import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

interface StepperProps {
    label: string;
    value: number;
    range: { min: number; max: number };
    onChange: (value: number) => void;
}

export function Stepper({ label, value, range, onChange }: StepperProps) {
    const { colors, radius } = useTheme();
    const step = (delta: number) => onChange(Math.min(range.max, Math.max(range.min, value + delta)));
    const buttonStyle = [styles.button, { borderRadius: radius.sm, backgroundColor: colors.surface, borderColor: colors.border }];

    return (
        <View style={styles.row}>
            <View style={styles.text}>
                <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
                <Text style={[styles.value, { color: colors.textMuted }]}>{value}</Text>
            </View>
            <View style={styles.buttons}>
                <TouchableOpacity onPress={() => step(-1)} style={buttonStyle} accessibilityLabel={`${label}: mniej`}>
                    <Minus size={16} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => step(1)} style={buttonStyle} accessibilityLabel={`${label}: więcej`}>
                    <Plus size={16} color={colors.text} />
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    text: { flex: 1 },
    label: { fontSize: 14, fontWeight: '500' },
    value: { fontSize: 12, marginTop: 2 },
    buttons: { flexDirection: 'row', gap: 8 },
    button: { width: 36, height: 36, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
