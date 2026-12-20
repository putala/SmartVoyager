import { AlertTriangle } from 'lucide-react';
import { TIME_CONFLICT_MESSAGE } from '../../utils/tripSettings';

export const TimeConflictWarning = () => (
    <p className="md:col-span-2 flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
        <AlertTriangle size={14} />
        {TIME_CONFLICT_MESSAGE}
    </p>
);
