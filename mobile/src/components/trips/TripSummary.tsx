import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../ui/AppText';
import { Calendar, Clock, MessageSquare, Route, Timer, Wallet } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { tripSummaryItems, SummaryKey } from '../../utils/tripSummary';
import type { Trip } from '../../types';

const ICONS: Record<SummaryKey, typeof Calendar> = {
    dates: Calendar,
    times: Clock,
    budget: Wallet,
    stay: Timer,
    detour: Route,
};

export function TripSummary({ trip }: { trip: Trip }) {
    const { colors, common } = useTheme();
    const items = tripSummaryItems(trip);
    if (items.length === 0 && !trip.description) return null;

    return (
        <View style={[common.card, styles.card]}>
            {items.map(({ key, label }) => {
                const Icon = ICONS[key];
                return (
                    <View key={key} style={styles.row}>
                        <Icon size={14} color={colors.textMuted} />
                        <Text style={[styles.text, { color: colors.textSecondary }]}>{label}</Text>
                    </View>
                );
            })}
            {trip.description ? (
                <View style={styles.row}>
                    <MessageSquare size={14} color={colors.textMuted} style={styles.descriptionIcon} />
                    <Text style={[styles.text, { color: colors.textSecondary }]}>
                        <Text style={{ fontWeight: '600', color: colors.text }}>Specjalne wymagania: </Text>
                        {trip.description}
                    </Text>
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    card: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    text: { fontSize: 13, flex: 1, lineHeight: 18 },
    descriptionIcon: { marginTop: 2 },
});
