import { useState } from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import { tripsService } from '../../api/tripsService';
import { useUI } from '../../context/UIContext';

/**
 * Longer guide story about a stop, loaded part by part on demand, because each part is written by the model.
 */
export const GuideStory = ({ waypointId }: { waypointId: string }) => {
    const { toast } = useUI();
    const [parts, setParts] = useState<string[]>([]);
    const [partCount, setPartCount] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);

    const loadNextPart = async (event: React.MouseEvent) => {
        event.stopPropagation();
        setLoading(true);
        try {
            const { text, partCount: count } = await tripsService.getNarrationPart(waypointId, parts.length);
            setPartCount(count);
            if (text) setParts(previous => [...previous, text]);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message
                || 'Nie udało się pobrać opowieści przewodnika.';
            toast(message, 'error');
        } finally {
            setLoading(false);
        }
    };

    const hasMore = partCount === null || parts.length < partCount;
    const buttonLabel = parts.length === 0
        ? 'Opowieść przewodnika'
        : `Czytaj dalej (część ${parts.length + 1} z ${partCount})`;

    return (
        <div className="mt-2">
            {parts.map((text, index) => (
                <p key={index} className="mt-2 text-xs text-muted leading-relaxed whitespace-pre-line">{text}</p>
            ))}
            {hasMore && (
                <button
                    onClick={loadNextPart}
                    disabled={loading}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline disabled:opacity-60"
                >
                    {loading ? <Loader2 size={12} className="animate-spin" /> : <BookOpen size={12} />}
                    {loading ? 'Przewodnik pisze…' : buttonLabel}
                </button>
            )}
        </div>
    );
};
