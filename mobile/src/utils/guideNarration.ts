import { tripsService } from '../api/tripsService';
import { buildWaypointSpeechText, type SpeakableWaypoint, type SpeechSource } from './speech';

/**
 * Text for the narrator: first the name, address and opening hours, then the guide story parts from the server.
 * When the story cannot be fetched, the narrator reads the short description from the plan instead.
 */
export function guideNarrationSource(waypointId: string, wp: SpeakableWaypoint): SpeechSource {
    return async (index) => {
        if (index === 0) return buildWaypointSpeechText({ ...wp, description: undefined });
        try {
            const part = await tripsService.getNarrationPart(waypointId, index - 1);
            return part.text;
        } catch {
            return index === 1 ? wp.description?.trim() || null : null;
        }
    };
}
