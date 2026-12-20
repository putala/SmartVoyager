import { buildWaypointSpeechText, type SpeakableWaypoint, type SpeechSource } from './speech';

/**
 * Text for the narrator: first the name, address, opening hours and short description,
 * then the guide story parts already saved for the stop. Missing parts are not generated here.
 */
export function guideNarrationSource(wp: SpeakableWaypoint, storedParts: string[]): SpeechSource {
    return async (index) => {
        if (index === 0) return buildWaypointSpeechText(wp);
        return storedParts[index - 1] ?? null;
    };
}
