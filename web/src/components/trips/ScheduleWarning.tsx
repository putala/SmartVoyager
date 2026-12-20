import { AlertTriangle } from 'lucide-react';

export const ScheduleWarning = ({ message }: { message: string }) => (
    <p className="md:col-span-2 flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
        <AlertTriangle size={14} />
        {message}
    </p>
);
