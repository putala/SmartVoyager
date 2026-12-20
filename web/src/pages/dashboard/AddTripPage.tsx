import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosInstance';
import { useUI } from '../../context/UIContext';
import { BookOpen, Loader2, Clock, MapPinned, Route, MapPin, Flag, Banknote, Calendar, MessageSquare } from 'lucide-react';
import { DESCRIPTION_SCALE, DETOUR_KM, STAY_MINUTES, formatDescriptionScale, formatStayTime, scheduleError } from '../../utils/tripSettings';
import { ScheduleWarning } from '../../components/trips/ScheduleWarning';

export const AddTripPage = () => {
    const navigate = useNavigate();
    const { toast } = useUI();
    const [loading, setLoading] = useState(false);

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
            descriptionScale: DESCRIPTION_SCALE.default,
            searchMode: 'along-route',
            tripStyle: 'leisure'
        }
    });

    const scheduleProblem = scheduleError(formData);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (scheduleProblem) return;
        setLoading(true);
        try {
            const res = await api.post('/trips', formData);
            const tripId = res.data.data?._id || res.data._id;
            navigate(`/trips/${tripId}`);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message || 'Błąd walidacji';
            toast(`Nie udało się utworzyć wycieczki: ${message}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-xl mx-auto">
            <header className="mb-8">
                <h1 className="page-title">Nowa wycieczka</h1>
                <p className="page-subtitle mt-1">Uzupełnij szczegóły podróży i parametry AI</p>
            </header>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Tytuł wycieczki</label>
                    <input required value={formData.title} className="input-field" placeholder="np. Road trip po Polsce" onChange={e => setFormData({...formData, title: e.target.value})} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="form-label">Punkt startowy</label>
                        <div className="relative">
                            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input required value={formData.origin.address} className="input-field pl-10" placeholder="Miasto startowe" onChange={e => setFormData({...formData, origin: { address: e.target.value }})} />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="form-label">Cel podróży</label>
                        <div className="relative">
                            <Flag className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input required value={formData.destination.address} className="input-field pl-10" placeholder="Miasto docelowe" onChange={e => setFormData({...formData, destination: { address: e.target.value }})} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="form-label">Data rozpoczęcia</label>
                        <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input type="date" required value={formData.startDate} className="input-field pl-10" onChange={e => setFormData({...formData, startDate: e.target.value})} />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="form-label">Data zakończenia</label>
                        <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input type="date" required min={formData.startDate} value={formData.endDate} className="input-field pl-10" onChange={e => setFormData({...formData, endDate: e.target.value})} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="form-label">Godzina wyjazdu (opcjonalnie)</label>
                        <div className="relative">
                            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input type="time" value={formData.startTime} className="input-field pl-10" onChange={e => setFormData({...formData, startTime: e.target.value})} />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="form-label">Godzina powrotu (opcjonalnie)</label>
                        <div className="relative">
                            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input type="time" value={formData.endTime} className="input-field pl-10" onChange={e => setFormData({...formData, endTime: e.target.value})} />
                        </div>
                    </div>
                    {scheduleProblem && <ScheduleWarning message={scheduleProblem} />}
                </div>

                <div className="space-y-1.5">
                    <label className="form-label">Specjalne wymagania</label>
                    <div className="relative">
                        <MessageSquare className="absolute left-3 top-3 text-slate-400" size={16} />
                        <textarea
                            value={formData.description}
                            className="input-field pl-10 min-h-[100px] resize-none"
                            placeholder="np. Unikaj autostrad, tylko miejsca przyjazne psom..."
                            onChange={e => setFormData({...formData, description: e.target.value})}
                        />
                    </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Ustawienia AI</h3>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2">
                                <Clock size={14} /> Czas zwiedzania przystanku
                            </label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">ok. {formatStayTime(formData.aiSettings.stayMinutes)}</span>
                        </div>
                        <input type="range" min={STAY_MINUTES.min} max={STAY_MINUTES.max} step={STAY_MINUTES.step} value={formData.aiSettings.stayMinutes} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, stayMinutes: Number(e.target.value)}})} />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2">
                                <Route size={14} /> Zasięg eksploracji
                            </label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">do {formData.aiSettings.maxDetourKm} km od trasy</span>
                        </div>
                        <input type="range" min={DETOUR_KM.min} max={DETOUR_KM.max} step={DETOUR_KM.step} value={formData.aiSettings.maxDetourKm} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, maxDetourKm: Number(e.target.value)}})} />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2">
                                <MapPinned size={14} /> Liczba przystanków
                            </label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{formData.aiSettings.numberOfPoints}</span>
                        </div>
                        <input type="range" min="1" max="20" step="1" value={formData.aiSettings.numberOfPoints} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, numberOfPoints: Number(e.target.value)}})} />
                    </div>
                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-sm">
                            <label className="text-muted flex items-center gap-2"><BookOpen size={14} /> Długość opisów</label>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{formatDescriptionScale(formData.aiSettings.descriptionScale)}</span>
                        </div>
                        <input type="range" min={DESCRIPTION_SCALE.min} max={DESCRIPTION_SCALE.max} step={DESCRIPTION_SCALE.step} value={formData.aiSettings.descriptionScale} className="w-full accent-slate-900 cursor-pointer" onChange={e => setFormData({...formData, aiSettings: {...formData.aiSettings, descriptionScale: Number(e.target.value)}})} />
                    </div>
                    <div className="pt-4 border-t border-slate-200 space-y-1.5">
                        <label className="form-label flex items-center gap-2">
                            <Banknote size={14} /> Budżet (PLN)
                        </label>
                        <input type="number" className="input-field" placeholder="np. 2000" value={formData.budget || ''} onChange={e => setFormData({...formData, budget: Number(e.target.value)})} />
                    </div>
                </div>

                <button disabled={loading || Boolean(scheduleProblem)} type="submit" className="btn-primary w-full py-3">
                    {loading ? <Loader2 className="animate-spin" size={16} /> : 'Utwórz wycieczkę'}
                </button>
            </form>
        </div>
    );
};
