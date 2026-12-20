import { Calendar, Clock, MessageSquare, Route, Timer, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Trip } from '../../types';
import { tripSummaryItems } from '../../utils/tripSummary';
import type { SummaryKey } from '../../utils/tripSummary';

const ICONS: Record<SummaryKey, LucideIcon> = {
    dates: Calendar,
    times: Clock,
    budget: Wallet,
    stay: Timer,
    detour: Route,
};

export const TripSummary = ({ trip }: { trip: Trip }) => {
    const items = tripSummaryItems(trip);
    if (items.length === 0 && !trip.description) return null;

    return (
        <div className="card p-4 mb-6 space-y-3">
            {items.length > 0 && (
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600 dark:text-slate-400">
                    {items.map(({ key, label }) => {
                        const Icon = ICONS[key];
                        return (
                            <span key={key} className="flex items-center gap-1.5">
                                <Icon size={14} className="text-slate-400" strokeWidth={1.75} />
                                {label}
                            </span>
                        );
                    })}
                </div>
            )}
            {trip.description && (
                <p className="flex gap-2 text-sm text-slate-600 dark:text-slate-400">
                    <MessageSquare size={14} className="text-slate-400 mt-0.5 shrink-0" strokeWidth={1.75} />
                    <span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">Specjalne wymagania: </span>
                        {trip.description}
                    </span>
                </p>
            )}
        </div>
    );
};
