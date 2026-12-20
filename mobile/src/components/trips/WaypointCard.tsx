import React from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CheckCircle2, ExternalLink, MapPin, Trash2 } from 'lucide-react-native';
import { Text } from '../ui/AppText';
import { ExpandableDescription } from './ExpandableDescription';
import { GuideStoryButton } from './GuideStoryButton';
import { OpeningHours } from './OpeningHours';
import { PlaceSourceBadge } from './PlaceSourceBadge';
import { SpeechPlayer } from './SpeechPlayer';
import { useTheme } from '../../context/ThemeContext';
import type { Waypoint } from '../../types';

interface Props {
    waypoint: Waypoint;
    index: number;
    expanded: boolean;
    onPress: () => void;
    onLongPress: () => void;
    onToggleVisited: () => void;
    onDelete: () => void;
    onNarrationChange: (narration: string[]) => void;
    onToggleStory: () => void;
}

/** One stop on the trip details list, with its description, guide story and narrator controls */
export function WaypointCard({
    waypoint,
    index,
    expanded,
    onPress,
    onLongPress,
    onToggleVisited,
    onDelete,
    onNarrationChange,
    onToggleStory,
}: Props) {
    const { colors, radius } = useTheme();
    const { website, wikipedia } = waypoint;
    const speechKey = waypoint._id || String(index);

    return (
        <View
            style={[styles.card, {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.lg,
            }, waypoint.visited && { opacity: 0.65 }]}
        >
            <TouchableOpacity
                onPress={onPress}
                onLongPress={onLongPress}
                delayLongPress={350}
                activeOpacity={0.85}
            >
                <View style={styles.top}>
                    <TouchableOpacity
                        onPress={onToggleVisited}
                        accessibilityLabel={waypoint.visited ? 'Oznacz jako nieodwiedzony' : 'Oznacz jako odwiedzony'}
                        style={[styles.badge, {
                            backgroundColor: waypoint.visited ? colors.emerald : colors.elevated,
                            borderColor: waypoint.visited ? colors.emerald : colors.border,
                        }]}
                    >
                        {waypoint.visited ? (
                            <CheckCircle2 size={16} color="#fff" />
                        ) : (
                            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
                                {index + 1}
                            </Text>
                        )}
                    </TouchableOpacity>

                    <View style={{ flex: 1 }}>
                        <View style={styles.header}>
                            <Text
                                style={[{
                                    fontSize: 15,
                                    fontWeight: '600',
                                    color: colors.text,
                                    flex: 1,
                                }, waypoint.visited && { textDecorationLine: 'line-through', color: colors.textMuted }]}
                                numberOfLines={2}
                            >
                                {waypoint.name}
                            </Text>
                            <View style={styles.actions}>
                                <TouchableOpacity
                                    onPress={onDelete}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    accessibilityLabel="Usuń punkt trasy"
                                >
                                    <Trash2 size={18} color={colors.textMuted} />
                                </TouchableOpacity>
                                {waypoint._id ? (
                                    <GuideStoryButton
                                        waypointId={waypoint._id}
                                        narration={waypoint.narration ?? []}
                                        onChange={onNarrationChange}
                                    />
                                ) : null}
                            </View>
                        </View>
                        <PlaceSourceBadge verified={waypoint.verified} />
                        {waypoint.address ? (
                            <View style={styles.address}>
                                <MapPin size={11} color={colors.textMuted} />
                                <Text style={{ fontSize: 12, color: colors.textMuted, flex: 1 }} numberOfLines={1}>
                                    {waypoint.address}
                                </Text>
                            </View>
                        ) : null}
                        {waypoint.openingHours ? <OpeningHours value={waypoint.openingHours} /> : null}
                        {website ? <PlaceLink url={website} label="Strona miejsca" /> : null}
                        {wikipedia ? <PlaceLink url={wikipedia} label="Wikipedia" /> : null}
                    </View>
                </View>
                {waypoint.description || waypoint.narration?.length ? (
                    <ExpandableDescription
                        text={waypoint.description ?? ''}
                        story={waypoint.narration}
                        expanded={expanded}
                        onToggle={onToggleStory}
                    />
                ) : null}
            </TouchableOpacity>
            <SpeechPlayer speechKey={speechKey} />
        </View>
    );
}

function PlaceLink({ url, label }: { url: string; label: string }) {
    const { colors } = useTheme();
    return (
        <TouchableOpacity onPress={() => Linking.openURL(url)} style={styles.address}>
            <ExternalLink size={11} color={colors.textMuted} />
            <Text style={{ fontSize: 12, color: colors.textMuted, textDecorationLine: 'underline' }}>
                {label}
            </Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    card: {
        borderWidth: 1,
        padding: 16,
        marginBottom: 8,
    },
    top: {
        flexDirection: 'row',
        gap: 8,
    },
    badge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    header: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    address: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
});
