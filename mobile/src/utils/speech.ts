import * as Speech from 'expo-speech';
import { describeOpeningHoursForSpeech } from './openingHours';

export interface SpeakableWaypoint {
    name?: string;
    address?: string;
    description?: string;
    openingHours?: string;
}

// Returns the text to read at the given position, or null when there is nothing more to read.
export type SpeechSource = (index: number) => Promise<string | null>;

// Android rejects longer utterances, so long texts are read sentence by sentence in chunks.
const MAX_UTTERANCE_LENGTH = Math.min(Speech.maxSpeechInputLength, 3500);

let activeKey: string | null = null;
// Each playback gets an id so callbacks of a stopped playback cannot affect the current one.
let playbackId = 0;

export function buildWaypointSpeechText(wp: SpeakableWaypoint): string | null {
    const parts: string[] = [];
    if (wp.name?.trim()) parts.push(wp.name.trim());
    if (wp.address?.trim()) parts.push(wp.address.trim());
    const spokenHours = describeOpeningHoursForSpeech(wp.openingHours);
    if (spokenHours) parts.push(`Godziny otwarcia: ${spokenHours}`);
    if (wp.description?.trim()) parts.push(wp.description.trim());
    if (parts.length === 0) return null;
    return parts.join('. ');
}

/**
 * Splits text into chunks that the speech engine accepts, cutting between sentences when possible
 */
export function splitForSpeech(text: string, maxLength = MAX_UTTERANCE_LENGTH): string[] {
    const chunks: string[] = [];
    let current = '';
    const sentences = (text.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? [text]).map((sentence) => sentence.trim());
    for (const sentence of sentences.filter(Boolean)) {
        if (current && current.length + sentence.length + 1 > maxLength) {
            chunks.push(current);
            current = '';
        }
        current = current ? `${current} ${sentence}` : sentence;
        while (current.length > maxLength) {
            chunks.push(current.slice(0, maxLength));
            current = current.slice(maxLength);
        }
    }
    if (current.trim()) chunks.push(current);
    return chunks;
}

export function stopSpeech() {
    playbackId += 1;
    activeKey = null;
    Speech.stop();
}

/**
 * Starts reading texts from the source one after another, or stops when the same key is already playing.
 * The next text is requested while the current one is read, so a slow source causes no long pauses.
 */
export function toggleSpeech(key: string, source: SpeechSource) {
    if (activeKey === key) {
        stopSpeech();
        return;
    }

    stopSpeech();
    const id = playbackId;
    activeKey = key;
    const isCurrent = () => playbackId === id;
    const finish = () => {
        if (isCurrent()) activeKey = null;
    };

    const pending = new Map<number, Promise<string | null>>();
    const load = (index: number) => {
        let text = pending.get(index);
        if (!text) {
            text = source(index).catch(() => null);
            pending.set(index, text);
        }
        return text;
    };

    const speakChunks = (chunks: string[], onDone: () => void) => {
        const [first, ...rest] = chunks;
        if (first === undefined) {
            onDone();
            return;
        }
        Speech.speak(first, {
            language: 'pl-PL',
            rate: 0.95,
            onDone: () => {
                if (isCurrent()) speakChunks(rest, onDone);
            },
            onStopped: finish,
            onError: finish,
        });
    };

    const playFrom = async (index: number) => {
        const text = await load(index);
        if (!isCurrent()) return;
        if (!text) {
            finish();
            return;
        }
        load(index + 1);
        speakChunks(splitForSpeech(text), () => playFrom(index + 1));
    };

    playFrom(0);
}

export function toggleWaypointSpeech(wp: SpeakableWaypoint, waypointKey: string) {
    toggleSpeech(waypointKey, async (index) => (index === 0 ? buildWaypointSpeechText(wp) : null));
}
