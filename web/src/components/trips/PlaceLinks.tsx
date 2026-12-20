import { ExternalLink } from 'lucide-react';

interface PlaceLinksProps {
    website?: string;
    wikipedia?: string;
}

export const PlaceLinks = ({ website, wikipedia }: PlaceLinksProps) => {
    const links = [
        { url: website, label: 'Strona miejsca' },
        { url: wikipedia, label: 'Wikipedia' },
    ].filter((link): link is { url: string; label: string } => Boolean(link.url));

    if (links.length === 0) return null;

    return (
        <div className="mt-1 flex flex-wrap gap-x-3">
            {links.map(link => (
                <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-xs text-muted inline-flex items-center gap-1 hover:underline"
                >
                    <ExternalLink size={11} />
                    {link.label}
                </a>
            ))}
        </div>
    );
};
