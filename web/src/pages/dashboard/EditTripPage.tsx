import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axiosInstance';
import { useUI } from '../../context/UIContext';
import { BookOpen, Loader2, MapPinned, Route, Banknote, Save, Clock } from 'lucide-react';
import { STORY_MINUTES, DETOUR_KM, STAY_MINUTES, formatStoryMinutes, formatStayTime, scheduleError } from '../../utils/tripSettings';
import { ScheduleWarning } from '../../components/trips/ScheduleWarning';

export const EditTripPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { toast } = useUI();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [formData, setFormData] = useState({
        title: '',
        origin: { address: '' },
        destination: { address: '' },
        startDate: '',
        endDate: '',
        startTime: '',
        endTime: '',
        budget: 0,
        description: '',
        aiSettings: {
            stayMinutes: STAY_MINUTES.default,
            maxDetourKm: DETOUR_KM.default,
            numberOfPoints: 10,
            storyMinutes: STORY_MINUTES.default,
            searchMode: 'along-route',
            tripStyle: 'leisure'
        }
    });

    useEffect(() => {
        api.get(`/trips/${id}`)
            .then(res => {
                const trip = res.data.data || res.data;
                const start = trip.startDate ? new Date(trip.startDate).toISOString().split('T')[0] : '';
                const end = trip.endDate ? new Date(trip.endDate).toISOString().split('T')[0] : '';

                setFormData(prev => ({
                    ...trip,
                    startDate: start,
                    endDate: end,
                    startTime: trip.startTime || '',
                    endTime: trip.endTime || '',
                    aiSettings: { ...prev.aiSettings, ...trip.aiSettings, storyMinutes: trip.aiSettings?.storyMinutes ?? STORY_MINUTES.default }
                }));
            })
            // Pusty formularz po nieudanym wczytaniu mógłby nadpisać wycieczkę, więc wracamy do listy
            .catch(() => {
                toast('Nie udało się wczytać wycieczki do edycji.', 'error');
                navigate('/dashboard');
            })
            .finally(() => setLoading(false));
    }, [id, navigate, toast]);

    const scheduleProblem = scheduleError(formData);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (scheduleProblem) return;
        setSaving(true);
        try {
            await api.put(`/trips/${id}`, formData);
            navigate(`/trips/${id}`);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } }; message?: string }).response?.data?.message
                || (err as { message?: string }).message;
            toast(`Aktualizacja nie powiodła się: ${message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return (
        <div className="py-20 flex justify-center">
            <Loader2 className="animate-spin text-slate-300" size={32} />
        </div>
    );

    return (
        <div className="max-w-xl mx-auto">
            <header className="mb-8">
                <h1 className="page-title">Edytuj wycieczkę</h1>
                <p className="page-subtitle mt-1">Zaktualizuj szczegóły wycieczki i parametry AI</p>
            </header>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                    <label className="form-label">Tytuł wycieczki</label>
                    <input required value={formData.title} className="input-field" onChange={e => setFormData({...formData, title: e.target.value})} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5 opacity-60">
                        <label className="form-label">Punkt startowy</label>
                        <input disabled value={formData.origin.address} className="input-field bg-slate-50 dark:bg-slate-800 cursor-not-allowed text-slate-500" />
                    </div>
                    <div className="space-y-1.5 opacity-60">
                        <label className="form-label">Cel podróży</label>
                        <input disabled value={formData.destination.address} className="input-field bg-slate-50 dark:bg-slate-800 cursor-not-allowed text-slate-500" />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="form-label">Data rozpoczęcia</label>
                        <input type="date" required value={formData.startDate} className="input-field" onChange={e => setFormData({...formData, startDate: e.target.value})} />
                    </div>
                    <div className="space-y-1.5">
                        <label className="form-label">Data zakończenia</label>
                        <input type="date" required min={formData.startDate} value={formData.endDate} className="input-field" onChange={e => setFormData({...formData, endDate: e.target.value})} />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="form-label">Godzina wyjazdu (opcjonalnie)</label>
                        <input type="time" value={formData.startTime} className="input-field" onChange={e => setFormData({...formData, startTime: e.target.value})} />
                    </div>
                    <div className="space-y-1.5">
                        <label className="form-label">Godzina powrotu (opcjonalnie)</label>
                        <input type="time" value={formData.endTime} className="input-field" onChange={e => setFormData({...formData, endTime: e.target.value})} />
                    </div>
                    {scheduleProblem && <ScheduleWarning message={scheduleProblem} />}
                </div>

                <div className="space-y-1.5">
                    <label className="form-label">Specjalne wymagania</label>
                    <textarea value={formData.description} className="input-field min-h-[100px] resize-none text-sm" onChange={e => setFormData({...formData, description: e.target.value})} />
                </div>

                <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Ustawienia AI</h3>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2"><Clock size={14} /> Czas zwiedzania przystanku</label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">ok. {formatStayTime(formData.aiSettings.stayMinutes)}</span>
                        </div>
                        <input type="range" min={STAY_MINUTES.min} max={STAY_MINUTES.max} step={STAY_MINUTES.step} value={formData.aiSettings.stayMinutes} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, stayMinutes: Number(e.target.value)}})} />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2"><Route size={14} /> Zasięg eksploracji</label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">do {formData.aiSettings.maxDetourKm} km od trasy</span>
                        </div>
                        <input type="range" min={DETOUR_KM.min} max={DETOUR_KM.max} step={DETOUR_KM.step} value={formData.aiSettings.maxDetourKm} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, maxDetourKm: Number(e.target.value)}})} />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2"><MapPinned size={14} /> Liczba przystanków</label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{formData.aiSettings.numberOfPoints}</span>
                        </div>
                        <input type="range" min="1" max="20" step="1" value={formData.aiSettings.numberOfPoints} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, numberOfPoints: Number(e.target.value)}})} />
                    </div>
                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2"><BookOpen size={14} /> Długość opowieści przewodnika</label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{formatStoryMinutes(formData.aiSettings.storyMinutes)}</span>
                        </div>
                        <input type="range" min={STORY_MINUTES.min} max={STORY_MINUTES.max} step={STORY_MINUTES.step} value={formData.aiSettings.storyMinutes} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, storyMinutes: Number(e.target.value)}})} />
                    </div>
                    <div className="pt-4 border-t border-slate-200 space-y-1.5">
                        <label className="form-label flex items-center gap-2"><Banknote size={14} /> Budżet (PLN)</label>
                        <input type="number" className="input-field" value={formData.budget} onChange={e => setFormData({...formData, budget: Number(e.target.value)})} />
                    </div>
                </div>

                <button disabled={saving || Boolean(scheduleProblem)} type="submit" className="btn-primary w-full py-3">
                    {saving ? <Loader2 className="animate-spin" size={16} /> : <><Save size={16} /> Zapisz zmiany</>}
                </button>
            </form>
        </div>
    );
};
