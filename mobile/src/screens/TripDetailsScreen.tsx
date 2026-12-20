import React, { useState, useCallback, useRef } from 'react';
import {
    StyleSheet, View, ScrollView, TouchableOpacity,
    ActivityIndicator, Alert, LayoutAnimation, Linking,
} from 'react-native';
import { SafeAreaView } from '../components/ui/SafeAreaView';
import { Text } from '../components/ui/AppText';
import MapView from 'react-native-maps';
import {
    Sparkles, Heart, Pencil, Navigation,
} from 'lucide-react-native';
import { WaypointCard } from '../components/trips/WaypointCard';
import { TripSummary } from '../components/trips/TripSummary';
import { buildGoogleMapsRoute } from '../utils/navigation';
import { useRefreshOnForeground } from '../hooks/useRefreshOnForeground';
import { tripsService } from '../api/tripsService';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { TripMap } from '../components/trips/TripMap';
import { useTheme } from '../context/ThemeContext';
import type { ScreenProps } from '../navigation/types';
import { apiErrorMessage, isNetworkError } from '../utils/apiError';
import { toggleSpeech, toggleWaypointSpeech, stopSpeech } from '../utils/speech';
import { guideNarrationSource } from '../utils/guideNarration';
import { useFocusEffect } from '@react-navigation/native';
import type { Trip, Waypoint } from '../types';

export default function TripDetailsScreen({ route, navigation }: ScreenProps<'TripDetails'>) {
    const { id } = route.params;
    const { colors, common, spacing } = useTheme();
    const [trip, setTrip] = useState<Trip | null>(null);
    const [loading, setLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const mapRef = useRef<MapView>(null);
    const hasLoaded = useRef(false);

    const loadData = useCallback(async () => {
        try {
            const res = await tripsService.getTripDetails(id);
            setTrip(res.data);
            hasLoaded.current = true;
        } catch {
            // A failed background refresh keeps the plan already on screen
            if (hasLoaded.current) return;
            Alert.alert('Błąd', 'Nie udało się wczytać wycieczki.');
            navigation.goBack();
        } finally {
            setLoading(false);
        }
    }, [id, navigation]);

    useFocusEffect(
        useCallback(() => {
            loadData();
            return () => stopSpeech();
        }, [loadData]),
    );

    useRefreshOnForeground(loadData);

    const toggleFavorite = async () => {
        if (!trip) return;
        const newStatus = !trip.isFavorite;
        setTrip((prev) => prev && { ...prev, isFavorite: newStatus });
        try {
            await tripsService.updateTrip(id, { isFavorite: newStatus });
        } catch {
            setTrip((prev) => prev && { ...prev, isFavorite: !newStatus });
            Alert.alert('Błąd', 'Nie udało się zaktualizować ulubionych.');
        }
    };

    const handleWaypointPress = (wp: Waypoint, index: number) => {
        if (mapRef.current && wp.location) {
            mapRef.current.animateToRegion({
                latitude: wp.location.lat,
                longitude: wp.location.lng,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
            }, 800);
        }
        speakWaypoint(wp, index);
    };

    const handleMarkerPress = (index: number) => {
        const wp = trip?.waypoints?.[index];
        if (wp) speakWaypoint(wp, index);
    };

    const updateNarration = (wpId: string, narration: string[]) => {
        setTrip((prev) => prev && ({
            ...prev,
            waypoints: prev.waypoints?.map((w) => w._id === wpId ? { ...w, narration } : w),
        }));
    };

    // Lektor czyta cały opis i zapisaną opowieść; ponowne dotknięcie wstrzymuje i wznawia od tego samego miejsca
    const speakWaypoint = (wp: Waypoint, index: number) => {
        const key = wp._id || String(index);
        const storedParts = wp.narration ?? [];
        if (storedParts.length > 0) {
            toggleSpeech(key, guideNarrationSource(wp, storedParts));
        } else {
            toggleWaypointSpeech(wp, key);
        }
    };

    const handleNavigate = async () => {
        const route = buildGoogleMapsRoute(trip?.waypoints || []);
        if (!route) return;
        try {
            await Linking.openURL(route.url);
        } catch {
            Alert.alert('Błąd', 'Nie udało się otworzyć Google Maps.');
            return;
        }
        if (route.omittedStops > 0) {
            Alert.alert('Nawigacja', `Google Maps przyjmuje do 9 przystanków. Pominięto ${route.omittedStops} ostatnich, odwiedzone punkty nie są uwzględniane.`);
        }
    };

    const toggleDescription = (wpId: string) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpandedId((prev) => (prev === wpId ? null : wpId));
    };

    const handleGenerateAI = async () => {
        setIsGenerating(true);
        try {
            await tripsService.generateAIWaypoints(id);
            await loadData();
            Alert.alert('Sukces', 'Trasa wygenerowana pomyślnie.');
        } catch (err) {
            const message = isNetworkError(err)
                ? 'Brak połączenia z serwerem.'
                : apiErrorMessage(err, 'Generowanie nie powiodło się.');
            Alert.alert('Błąd AI', message);
        } finally {
            setIsGenerating(false);
        }
    };

    const toggleVisited = async (wp: Waypoint) => {
        try {
            const newStatus = !wp.visited;
            await tripsService.updateWaypoint(wp._id, { visited: newStatus });
            setTrip((prev) => prev && ({
                ...prev,
                waypoints: prev.waypoints?.map((w) =>
                    w._id === wp._id ? { ...w, visited: newStatus } : w,
                ),
            }));
        } catch {
            Alert.alert('Błąd', 'Nie udało się zaktualizować statusu punktu.');
        }
    };

    const deleteWaypoint = (wpId: string) => {
        Alert.alert('Usuń punkt', 'Usunąć ten punkt trasy?', [
            { text: 'Anuluj', style: 'cancel' },
            {
                text: 'Usuń',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await tripsService.deleteWaypoint(wpId);
                        setTrip((prev) => prev && ({
                            ...prev,
                            waypoints: prev.waypoints?.filter((w) => w._id !== wpId),
                        }));
                    } catch {
                        Alert.alert('Błąd', 'Usuwanie nie powiodło się.');
                    }
                },
            },
        ]);
    };

    if (loading || !trip) {
        return (
            <View style={common.centered}>
                <ActivityIndicator color={colors.textMuted} size="large" />
            </View>
        );
    }

    const headerRight = (
        <View style={styles.headerActions}>
            <TouchableOpacity onPress={toggleFavorite} style={[common.iconBtn, styles.headerIconBtn]} accessibilityLabel={trip.isFavorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}>
                <Heart
                    size={18}
                    color={trip.isFavorite ? colors.rose : colors.textSecondary}
                    fill={trip.isFavorite ? colors.rose : 'none'}
                />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate('EditTrip', { id })} style={[common.iconBtn, styles.headerIconBtn]} accessibilityLabel="Edytuj wycieczkę">
                <Pencil size={18} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
                onPress={handleGenerateAI}
                disabled={isGenerating}
                accessibilityLabel="Generuj trasę"
                style={[common.primaryBtn, styles.headerGenBtn, isGenerating && { opacity: 0.6 }]}
            >
                {isGenerating ? (
                    <ActivityIndicator size="small" color={colors.onAccent} />
                ) : (
                    <Sparkles size={18} color={colors.onAccent} />
                )}
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={common.screen}>
            <ScreenHeader
                title={trip.title}
                subtitle={`${trip.origin?.address} → ${trip.destination?.address}`}
                onBack={() => navigation.goBack()}
                right={headerRight}
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
                <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <TripMap
                        ref={mapRef}
                        waypoints={trip.waypoints || []}
                        routeLineColor={colors.routeLine}
                        mapBg={colors.elevated}
                        onMarkerPress={handleMarkerPress}
                    />
                </View>

                <View style={{ padding: spacing.lg }}>
                    <TripSummary trip={trip} />
                    {(trip.waypoints?.length ?? 0) >= 2 && (
                        <TouchableOpacity style={[common.secondaryBtn, styles.navigateBtn]} onPress={handleNavigate}>
                            <Navigation size={16} color={colors.textSecondary} />
                            <Text style={common.secondaryBtnText}>Prowadź w Google Maps</Text>
                        </TouchableOpacity>
                    )}
                    <View style={styles.sectionRow}>
                        <Text style={common.sectionTitle}>Punkty trasy</Text>
                        <TouchableOpacity onPress={handleGenerateAI} disabled={isGenerating} style={styles.genLink}>
                            <Sparkles size={14} color={colors.textSecondary} />
                            <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500' }}>
                                {isGenerating ? 'Generowanie…' : 'Generuj trasę'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {trip.waypoints?.length === 0 && (
                        <View style={common.card}>
                            <Text style={{ fontSize: 14, color: colors.textMuted, lineHeight: 20 }}>
                                Brak punktów trasy. Użyj „Generuj trasę”, aby utworzyć plan.
                            </Text>
                        </View>
                    )}

                    {trip.waypoints?.map((waypoint, index) => (
                        <WaypointCard
                            key={waypoint._id || index}
                            waypoint={waypoint}
                            index={index}
                            expanded={expandedId === waypoint._id}
                            onPress={() => handleWaypointPress(waypoint, index)}
                            onLongPress={() => { if (waypoint.narration?.length) toggleDescription(waypoint._id); }}
                            onToggleVisited={() => toggleVisited(waypoint)}
                            onDelete={() => deleteWaypoint(waypoint._id)}
                            onNarrationChange={(narration) => updateNarration(waypoint._id, narration)}
                            onToggleStory={() => toggleDescription(waypoint._id)}
                        />
                    ))}
                </View>
                <View style={{ height: 40 }} />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    headerIconBtn: {
        width: 40,
        height: 40,
        padding: 0,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerGenBtn: {
        width: 40,
        height: 40,
        paddingVertical: 0,
        paddingHorizontal: 0,
    },
    sectionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    genLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    navigateBtn: { justifyContent: 'center', gap: 8, marginBottom: 16 },
});
