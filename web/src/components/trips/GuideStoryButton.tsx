import { useState } from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import { tripsService } from '../../api/tripsService';
import { useUI } from '../../context/UIContext';

interface GuideStoryButtonProps {
    waypointId: string;
    narration: string[];
    onChange: (narration: string[]) => void;
}

/**
 * Always-visible book icon: empty outline generates the guide story, filled icon deletes it.
 * A saved story is only loaded with the trip; nothing is generated until this button is clicked.
 */
export const GuideStoryButton = ({ waypointId, narration, onChange }: GuideStoryButtonProps) => {
    const { toast } = useUI();
    const [generating, setGenerating] = useState(false);
    const hasStory = narration.length > 0;

    const generate = async () => {
        setGenerating(true);
        try {
            const parts = await tripsService.generateNarration(waypointId, onChange);
            if (parts.length === 0) {
                toast('Nie udało się wygenerować opowieści przewodnika.', 'error');
            }
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message
                || 'Nie udało się wygenerować opowieści przewodnika.';
            toast(message, 'error');
        } finally {
            setGenerating(false);
        }
    };

    const remove = async () => {
        try {
            await tripsService.deleteNarration(waypointId);
            onChange([]);
        } catch {
            toast('Nie udało się usunąć opowieści przewodnika.', 'error');
        }
    };

    const handleClick = (event: React.MouseEvent) => {
        event.stopPropagation();
        if (generating) return;
        if (hasStory) remove();
        else generate();
    };

    const label = generating
        ? 'Przewodnik pisze opowieść…'
        : hasStory ? 'Usuń opowieść przewodnika' : 'Wygeneruj opowieść przewodnika';

    return (
        <button
            onClick={handleClick}
            className={`p-1.5 rounded-lg transition-colors ${
                hasStory || generating
                    ? 'text-accent'
                    : 'text-slate-500 hover:text-accent'
            }`}
            aria-label={label}
            title={label}
        >
            {generating
                ? <Loader2 size={18} className="animate-spin" />
                : <BookOpen size={18} fill={hasStory ? 'currentColor' : 'none'} />}
        </button>
    );
};
