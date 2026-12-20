import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface ExpandableDescriptionProps {
    text: string;
    story?: string[];
}

/**
 * The short description is always fully visible. The guide story stays hidden until the user
 * asks for it, and the toggle appears only after the story has been generated or loaded.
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
                <div className="mt-3">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Opowieść przewodnika</p>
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
