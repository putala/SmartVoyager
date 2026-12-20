import { Platform } from 'react-native';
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

export type SpeechStatus = 'idle' | 'playing' | 'paused';

export interface SpeechState {
    key: string | null;
    status: SpeechStatus;
    // Share of the narration already read, from 0 to 1
    progress: number;
}

// Android rejects longer utterances, so long texts are read sentence by sentence in chunks.
const MAX_UTTERANCE_LENGTH = Math.min(Speech.maxSpeechInputLength, 3500);
// expo-speech can pause only on iOS; on Android pausing stops and remembers the place
const CAN_PAUSE = Platform.OS === 'ios';

let activeKey: string | null = null;
let status: SpeechStatus = 'idle';
let chunks: string[] = [];
let chunkIndex = 0;
let charOffset = 0;
// Each playback gets an id so callbacks of a stopped playback cannot affect the current one.
let playbackId = 0;
const listeners = new Set<() => void>();
// useSyncExternalStore compares snapshots by reference, so the object changes only when playback does
let snapshot: SpeechState = { key: null, status: 'idle', progress: 0 };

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
    const parts: string[] = [];
    let current = '';
    const sentences = (text.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? [text]).map((sentence) => sentence.trim());
    for (const sentence of sentences.filter(Boolean)) {
        if (current && current.length + sentence.length + 1 > maxLength) {
            parts.push(current);
            current = '';
        }
        current = current ? `${current} ${sentence}` : sentence;
        while (current.length > maxLength) {
            parts.push(current.slice(0, maxLength));
            current = current.slice(maxLength);
        }
    }
    if (current.trim()) parts.push(current);
    return parts;
}

function totalChars(parts: string[]) {
    return parts.reduce((sum, part) => sum + part.length, 0);
}

function charsBefore(parts: string[], index: number) {
    return parts.slice(0, index).reduce((sum, part) => sum + part.length, 0);
}

/** Share of the narration already read, from 0 to 1 */
export function narrationProgress(parts: string[], partIndex: number, offset: number): number {
    const total = totalChars(parts);
    if (total === 0) return 0;
    return Math.min(1, (charsBefore(parts, partIndex) + offset) / total);
}

/** Place in the narration that matches a share of its length */
export function locateNarration(parts: string[], progress: number): { partIndex: number; charOffset: number } {
    const total = totalChars(parts);
    let remaining = Math.max(0, Math.min(total, Math.round(progress * total)));
    let partIndex = 0;
    while (partIndex < parts.length - 1 && remaining > parts[partIndex].length) {
        remaining -= parts[partIndex].length;
        partIndex += 1;
    }
    return { partIndex, charOffset: remaining };
}

function currentProgress() {
    return narrationProgress(chunks, chunkIndex, charOffset);
}

function emit() {
    snapshot = { key: activeKey, status, progress: currentProgress() };
    listeners.forEach((listener) => listener());
}

export function subscribeSpeech(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function getSpeechState(): SpeechState {
    return snapshot;
}

async function collectChunks(source: SpeechSource) {
    const collected: string[] = [];
    for (let index = 0; ; index += 1) {
        const text = await source(index);
        if (!text) break;
        collected.push(...splitForSpeech(text));
    }
    return collected;
}

function finishPlayback() {
    status = 'idle';
    activeKey = null;
    chunks = [];
    chunkIndex = 0;
    charOffset = 0;
    emit();
}

function speakCurrent() {
    const id = playbackId;
    const chunk = chunks[chunkIndex];
    if (chunk === undefined) {
        finishPlayback();
        return;
    }
    const spoken = chunk.slice(charOffset);
    const startOffset = charOffset;
    if (!spoken) {
        chunkIndex += 1;
        charOffset = 0;
        speakCurrent();
        return;
    }

    Speech.speak(spoken, {
        language: 'pl-PL',
        rate: 0.95,
        onBoundary: (event: { charIndex: number }) => {
            if (playbackId !== id) return;
            charOffset = Math.min(chunk.length, startOffset + event.charIndex);
            emit();
        },
        onDone: () => {
            if (playbackId !== id || status !== 'playing') return;
            chunkIndex += 1;
            charOffset = 0;
            emit();
            speakCurrent();
        },
        onStopped: () => {
            // A pause on Android stops the engine but keeps the remembered place
            if (playbackId !== id || status !== 'playing') return;
            finishPlayback();
        },
        onError: () => {
            if (playbackId === id) finishPlayback();
        },
    });
}

async function startFrom(key: string, source: SpeechSource) {
    playbackId += 1;
    const id = playbackId;
    await Speech.stop();
    if (playbackId !== id) return;

    const collected = await collectChunks(source);
    if (playbackId !== id) return;
    chunks = collected;
    chunkIndex = 0;
    charOffset = 0;

    activeKey = key;
    status = chunks.length > 0 ? 'playing' : 'idle';
    emit();
    if (status === 'playing') speakCurrent();
}

/**
 * Starts reading, or pauses and resumes the same narration from the place where it stopped.
 * A different stop starts from the beginning.
 */
export function toggleSpeech(key: string, source: SpeechSource) {
    if (activeKey === key && status === 'playing') {
        pauseSpeech();
        return;
    }
    if (activeKey === key && status === 'paused') {
        resumeSpeech();
        return;
    }
    startFrom(key, source);
}

export function pauseSpeech() {
    if (status !== 'playing') return;
    status = 'paused';
    emit();
    if (CAN_PAUSE) {
        Speech.pause();
        return;
    }
    playbackId += 1;
    Speech.stop();
}

export function resumeSpeech() {
    if (status !== 'paused' || !activeKey) return;
    status = 'playing';
    emit();
    if (CAN_PAUSE) {
        Speech.resume();
        return;
    }
    playbackId += 1;
    speakCurrent();
}

export function stopSpeech() {
    playbackId += 1;
    Speech.stop();
    finishPlayback();
}

/**
 * Moves the narration to a share of its length. While it was playing, reading continues from there.
 */
export function seekSpeech(progress: number) {
    if (!activeKey || chunks.length === 0) return;
    const place = locateNarration(chunks, progress);
    chunkIndex = place.partIndex;
    charOffset = place.charOffset;
    const wasPlaying = status === 'playing';
    playbackId += 1;
    Speech.stop();
    emit();
    if (wasPlaying) {
        status = 'playing';
        speakCurrent();
    } else {
        status = 'paused';
        emit();
    }
}

/** Jumps one sentence back or forward */
export function skipSpeech(direction: -1 | 1) {
    if (!activeKey || chunks.length === 0) return;
    const nextIndex = Math.max(0, Math.min(chunks.length - 1, chunkIndex + direction));
    const total = totalChars(chunks);
    seekSpeech(total === 0 ? 0 : charsBefore(chunks, nextIndex) / total);
}

export function toggleWaypointSpeech(wp: SpeakableWaypoint, waypointKey: string) {
    toggleSpeech(waypointKey, async (index) => (index === 0 ? buildWaypointSpeechText(wp) : null));
}
