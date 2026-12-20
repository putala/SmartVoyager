import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface ExpandableDescriptionProps {
    text: string;
    story?: string[];
}

/**
 * The short description is always fully visible. The guide story stays hidden until the user
 * asks for it, and the toggle appears only after the story has been generated or loaded.
 * The story title collapses the text again, the same way the button under it does.
 */
export const ExpandableDescription = ({ text, story = [] }: ExpandableDescriptionProps) => {
    const [storyOpen, setStoryOpen] = useState(false);
    const hasStory = story.length > 0;

    const toggle = (event: React.MouseEvent) => {
        event.stopPropagation();
        setStoryOpen(previous => !previous);
    };

    return (
        <div className="mt-2">
            {text && (
                <p className="text-xs text-muted leading-relaxed">{text}</p>
            )}
            {hasStory && storyOpen && (
                <div className="mt-5">
                    <button
                        onClick={toggle}
                        className="text-sm font-semibold text-slate-800 dark:text-slate-100 hover:underline"
                        aria-expanded={storyOpen}
                    >
                        Opowieść przewodnika
                    </button>
                    {story.map((part, index) => (
                        <p key={index} className="mt-1.5 text-xs text-muted leading-relaxed whitespace-pre-line">{part}</p>
                    ))}
                </div>
            )}
            {hasStory && (
                <button
                    onClick={toggle}
                    className="mt-1 inline-flex items-center gap-0.5 text-xs font-medium text-accent hover:underline"
                    aria-expanded={storyOpen}
                >
                    {storyOpen ? 'Ukryj opowieść przewodnika' : 'Pokaż opowieść przewodnika'}
                    {storyOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
            )}
        </div>
    );
};
