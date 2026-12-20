import React, { useState, useMemo } from 'react';
import {
    StyleSheet, Text, View, TextInput, ScrollView,
    TouchableOpacity, ActivityIndicator, Alert,
    KeyboardAvoidingView, Platform,
} from 'react-native';
import {
    Send, Sparkles, Minus, Plus,
    Calendar as CalendarIcon, MapPin, Flag, MessageSquare, Banknote, Clock,
} from 'lucide-react-native';
import api from '../api/axiosInstance';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SafeAreaView } from '../components/ui/SafeAreaView';
import { useTheme } from '../context/ThemeContext';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { DETOUR_KM, STAY_MINUTES, formatStayTime, scheduleError, toTimeText } from '../utils/tripSettings';
import { SettingSlider } from '../components/ui/SettingSlider';

export default function AddTripScreen({ navigation }: any) {
    const { colors, common, spacing, radius } = useTheme();
    const [loading, setLoading] = useState(false);
    const [isStartPickerVisible, setStartPickerVisibility] = useState(false);
    const [isEndPickerVisible, setEndPickerVisibility] = useState(false);
    const [timeField, setTimeField] = useState<'startTime' | 'endTime' | null>(null);

    const [formData, setFormData] = useState({
        title: '',
        origin: { address: '' },
        destination: { address: '' },
        startDate: '',
        endDate: '',
        startTime: '',
        endTime: '',
        budget: '',
        description: '',
        aiSettings: { stayMinutes: STAY_MINUTES.default, maxDetourKm: DETOUR_KM.default, numberOfPoints: 10 },
    });

    const handleConfirmStart = (date: Date) => {
        setFormData({ ...formData, startDate: date.toISOString().split('T')[0] });
        setStartPickerVisibility(false);
    };

    const handleConfirmEnd = (date: Date) => {
        setFormData({ ...formData, endDate: date.toISOString().split('T')[0] });
        setEndPickerVisibility(false);
    };

    const handleConfirmTime = (date: Date) => {
        if (timeField) setFormData({ ...formData, [timeField]: toTimeText(date) });
        setTimeField(null);
    };

    const setAiSetting = (key: 'stayMinutes' | 'maxDetourKm', value: number) => {
        setFormData((prev) => ({ ...prev, aiSettings: { ...prev.aiSettings, [key]: value } }));
    };

    const updateAiSetting = (key: string, delta: number, min: number, max: number) => {
        setFormData((prev) => ({
            ...prev,
            aiSettings: {
                ...prev.aiSettings,
                [key]: Math.min(max, Math.max(min, (prev.aiSettings as any)[key] + delta)),
            },
        }));
    };

    const scheduleProblem = scheduleError(formData);

    const handleSubmit = async () => {
        if (!formData.title || !formData.origin.address || !formData.destination.address) {
            Alert.alert('Uwaga', 'Podaj tytuł, punkt startowy i cel podróży.');
            return;
        }
        if (scheduleProblem) {
            Alert.alert('Uwaga', scheduleProblem);
            return;
        }

        setLoading(true);
        try {
            const payload = { ...formData, budget: Number(formData.budget) || 0 };
            await api.post('/trips', payload);
            navigation.navigate('Home');
        } catch (err: any) {
            Alert.alert('Błąd', err.response?.data?.message || 'Nie udało się utworzyć wycieczki.');
        } finally {
            setLoading(false);
        }
    };

    const styles = useMemo(() => StyleSheet.create({
        scroll: { padding: spacing.lg, paddingBottom: 40 },
        field: { marginBottom: spacing.md },
        row: { flexDirection: 'row', gap: spacing.sm },
        inputIcon: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: 14,
            paddingVertical: 12,
        },
        flexInput: { flex: 1, fontSize: 15, color: colors.text },
        textareaWrap: { alignItems: 'flex-start' },
        textarea: { minHeight: 88, textAlignVertical: 'top' },
        warning: { color: colors.error, fontSize: 13, marginTop: -4, marginBottom: spacing.md },
        aiCard: {
            backgroundColor: colors.elevated,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            padding: spacing.md,
            marginBottom: spacing.lg,
            gap: spacing.md,
        },
        aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
        aiTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
        settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
        settingTitle: { fontSize: 14, fontWeight: '500', color: colors.text },
        settingSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
        stepper: { flexDirection: 'row', gap: 8 },
        stepBtn: {
            width: 36,
            height: 36,
            borderRadius: radius.sm,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
        },
    }), [colors, spacing, radius]);

    const Stepper = ({ label, sub, onMinus, onPlus }: any) => (
        <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
                <Text style={styles.settingTitle}>{label}</Text>
                <Text style={styles.settingSub}>{sub}</Text>
            </View>
            <View style={styles.stepper}>
                <TouchableOpacity onPress={onMinus} style={styles.stepBtn}><Minus size={16} color={colors.text} /></TouchableOpacity>
                <TouchableOpacity onPress={onPlus} style={styles.stepBtn}><Plus size={16} color={colors.text} /></TouchableOpacity>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={common.screen}>
            <ScreenHeader title="Nowa wycieczka" subtitle="Szczegóły podróży i AI" onBack={() => navigation.goBack()} />
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    <View style={styles.field}>
                        <Text style={common.label}>Tytuł wycieczki</Text>
                        <TextInput style={common.input} placeholder="np. Road trip po Polsce" placeholderTextColor={colors.textMuted} value={formData.title} onChangeText={(txt) => setFormData({ ...formData, title: txt })} />
                    </View>

                    <View style={styles.field}>
                        <Text style={common.label}>Punkt startowy</Text>
                        <View style={styles.inputIcon}>
                            <MapPin size={18} color={colors.textMuted} />
                            <TextInput style={styles.flexInput} placeholder="Miasto startowe" placeholderTextColor={colors.textMuted} value={formData.origin.address} onChangeText={(txt) => setFormData({ ...formData, origin: { address: txt } })} />
                        </View>
                    </View>

                    <View style={styles.field}>
                        <Text style={common.label}>Cel podróży</Text>
                        <View style={styles.inputIcon}>
                            <Flag size={18} color={colors.textMuted} />
                            <TextInput style={styles.flexInput} placeholder="Miasto docelowe" placeholderTextColor={colors.textMuted} value={formData.destination.address} onChangeText={(txt) => setFormData({ ...formData, destination: { address: txt } })} />
                        </View>
                    </View>

                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={common.label}>Data rozpoczęcia</Text>
                            <TouchableOpacity style={styles.inputIcon} onPress={() => setStartPickerVisibility(true)}>
                                <CalendarIcon size={18} color={colors.textMuted} />
                                <Text style={[styles.flexInput, !formData.startDate && { color: colors.textMuted }]}>
                                    {formData.startDate || 'Wybierz datę'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={common.label}>Data zakończenia</Text>
                            <TouchableOpacity style={styles.inputIcon} onPress={() => setEndPickerVisibility(true)}>
                                <CalendarIcon size={18} color={colors.textMuted} />
                                <Text style={[styles.flexInput, !formData.endDate && { color: colors.textMuted }]}>
                                    {formData.endDate || 'Wybierz datę'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    <DateTimePickerModal isVisible={isStartPickerVisible} mode="date" onConfirm={handleConfirmStart} onCancel={() => setStartPickerVisibility(false)} />
                    <DateTimePickerModal isVisible={isEndPickerVisible} mode="date" minimumDate={formData.startDate ? new Date(formData.startDate) : undefined} onConfirm={handleConfirmEnd} onCancel={() => setEndPickerVisibility(false)} />

                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={common.label}>Godzina wyjazdu</Text>
                            <TouchableOpacity style={styles.inputIcon} onPress={() => setTimeField('startTime')}>
                                <Clock size={18} color={colors.textMuted} />
                                <Text style={[styles.flexInput, !formData.startTime && { color: colors.textMuted }]}>
                                    {formData.startTime || 'Opcjonalnie'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={common.label}>Godzina powrotu</Text>
                            <TouchableOpacity style={styles.inputIcon} onPress={() => setTimeField('endTime')}>
                                <Clock size={18} color={colors.textMuted} />
                                <Text style={[styles.flexInput, !formData.endTime && { color: colors.textMuted }]}>
                                    {formData.endTime || 'Opcjonalnie'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {scheduleProblem ? <Text style={styles.warning}>{scheduleProblem}</Text> : null}

                    <DateTimePickerModal isVisible={timeField !== null} mode="time" is24Hour onConfirm={handleConfirmTime} onCancel={() => setTimeField(null)} />

                    <View style={styles.field}>
                        <Text style={common.label}>Specjalne wymagania</Text>
                        <View style={[styles.inputIcon, styles.textareaWrap]}>
                            <MessageSquare size={18} color={colors.textMuted} style={{ marginTop: 2 }} />
                            <TextInput style={[styles.flexInput, styles.textarea]} placeholder="np. Unikaj autostrad..." placeholderTextColor={colors.textMuted} multiline value={formData.description} onChangeText={(txt) => setFormData({ ...formData, description: txt })} />
                        </View>
                    </View>

                    <View style={styles.aiCard}>
                        <View style={styles.aiHeader}>
                            <Sparkles size={16} color={colors.textSecondary} />
                            <Text style={styles.aiTitle}>Ustawienia AI</Text>
                        </View>

                        <SettingSlider label="Czas zwiedzania przystanku" valueText={`ok. ${formatStayTime(formData.aiSettings.stayMinutes)}`} value={formData.aiSettings.stayMinutes} range={STAY_MINUTES} onChange={(v) => setAiSetting('stayMinutes', v)} />
                        <SettingSlider label="Zasięg eksploracji" valueText={`do ${formData.aiSettings.maxDetourKm} km od trasy`} value={formData.aiSettings.maxDetourKm} range={DETOUR_KM} onChange={(v) => setAiSetting('maxDetourKm', v)} />
                        <Stepper label="Liczba przystanków" sub={`${formData.aiSettings.numberOfPoints}`} onMinus={() => updateAiSetting('numberOfPoints', -1, 1, 20)} onPlus={() => updateAiSetting('numberOfPoints', 1, 1, 20)} />

                        <View style={styles.field}>
                            <Text style={common.label}>Budżet (PLN)</Text>
                            <View style={styles.inputIcon}>
                                <Banknote size={18} color={colors.textMuted} />
                                <TextInput keyboardType="numeric" style={styles.flexInput} placeholder="np. 2000" placeholderTextColor={colors.textMuted} value={formData.budget} onChangeText={(v) => setFormData({ ...formData, budget: v })} />
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity style={[common.primaryBtn, loading && { opacity: 0.6 }]} onPress={handleSubmit} disabled={loading}>
                        {loading ? <ActivityIndicator color={colors.onAccent} /> : (
                            <>
                                <Text style={common.primaryBtnText}>Utwórz wycieczkę</Text>
                                <Send size={18} color={colors.onAccent} />
                            </>
                        )}
                    </TouchableOpacity>
                    <View style={{ height: 40 }} />
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
