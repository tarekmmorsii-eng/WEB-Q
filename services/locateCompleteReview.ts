import type { LocateCompleteQuestion, QuizVerse } from './locateCompleteQuiz';

export const LOCATE_MISTAKES_STORAGE_KEY = 'mushaf-locate-mistakes-v1';
const databaseName = 'MushafLocateReview';
const storeName = 'mistakes';

const reviewLength = 5;

export type LocateMistakeType = 'surah' | 'completion' | 'both';
export type LocateReviewStatus = 'saved' | 'reviewed' | 'unchanged' | 'unavailable';

interface SavedChoice {
    ref: string;
    at: number;
    text: string;
}

interface SavedMistake {
    prompt: string;
    choices: SavedChoice[];
    type: LocateMistakeType;
    state: 'pending' | 'reviewed';
    updatedAt: number;
}

interface StoredMistake extends SavedMistake {
    key: string;
}

export interface LocateRoundEntry {
    question: LocateCompleteQuestion;
    mistake?: LocateMistakeType;
}

const verseRef = (verse: QuizVerse) => verse.surah + ':' + verse.ayah;
const mistakeKey = (prompt: string, correct: SavedChoice) => JSON.stringify([correct.ref, prompt, correct.text]);

function isChoice(value: unknown): value is SavedChoice {
    if (!value || typeof value !== 'object') return false;
    const choice = value as Partial<SavedChoice>;
    return typeof choice.ref === 'string' && /^\d{1,3}:\d{1,3}$/.test(choice.ref)
        && typeof choice.at === 'number' && Number.isInteger(choice.at) && choice.at >= 0
        && typeof choice.text === 'string' && choice.text.length > 0;
}

function isMistake(value: unknown): value is SavedMistake {
    if (!value || typeof value !== 'object') return false;
    const entry = value as Partial<SavedMistake>;
    return typeof entry.prompt === 'string' && entry.prompt.length > 0 && Array.isArray(entry.choices)
        && (entry.choices.length === 2 || entry.choices.length === 3) && entry.choices.every(isChoice)
        && (entry.type === 'surah' || entry.type === 'completion' || entry.type === 'both')
        && (entry.state === 'pending' || entry.state === 'reviewed') && Number.isFinite(entry.updatedAt);
}

function legacyMistakes(): StoredMistake[] {
    try {
        const data: unknown = JSON.parse(localStorage.getItem(LOCATE_MISTAKES_STORAGE_KEY) ?? '{}');
        if (data && typeof data === 'object' && !Array.isArray(data)) {
            return Object.values(data).filter(isMistake).map(entry => ({ ...entry, key: mistakeKey(entry.prompt, entry.choices[0]) }));
        }
    } catch {
        // The database can still be used when old web storage is unavailable.
    }
    return [];
}

function openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, 1);
        request.onupgradeneeded = () => {
            const store = request.result.createObjectStore(storeName, { keyPath: 'key' });
            for (const entry of legacyMistakes()) store.put(entry);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function recordLocateAnswer(question: LocateCompleteQuestion, outcome: { surah: boolean; completion: boolean }): Promise<LocateReviewStatus> {
    let database: IDBDatabase | undefined;
    try {
        const choices = question.choices.map(({ verse, at, text }) => ({ ref: verseRef(verse), at, text }));
        const key = mistakeKey(question.prompt, choices[0]);
        const db = database = await openDatabase();
        return await new Promise<LocateReviewStatus>((resolve, reject) => {
            // Feedback is shown only after the durable write completes.
            const transaction = db.transaction(storeName, 'readwrite', { durability: 'strict' });
            const store = transaction.objectStore(storeName);
            let status: LocateReviewStatus = 'unchanged';
            transaction.oncomplete = () => resolve(status);
            transaction.onabort = () => reject(transaction.error);
            if (outcome.surah && outcome.completion) {
                const lookup = store.get(key);
                lookup.onsuccess = () => {
                    const prior = lookup.result as StoredMistake | undefined;
                    if (!prior || prior.state !== 'pending') return;
                    store.put({ ...prior, state: 'reviewed', updatedAt: Date.now() });
                    status = 'reviewed';
                };
            } else {
                const type = outcome.surah ? 'completion' : outcome.completion ? 'surah' : 'both';
                store.put({ key, prompt: question.prompt, choices, type, state: 'pending', updatedAt: Date.now() } satisfies StoredMistake);
                status = 'saved';
            }
        });
    } catch {
        return 'unavailable';
    } finally {
        database?.close();
    }
}

async function readMistakes(): Promise<StoredMistake[]> {
    const database = await openDatabase();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = database.transaction(storeName, 'readonly');
            const request = transaction.objectStore(storeName).getAll();
            transaction.oncomplete = () => resolve(request.result);
            transaction.onabort = () => reject(transaction.error);
        });
    } finally {
        database.close();
    }
}

export async function getLocateReviewRound(verses: Map<string, QuizVerse>): Promise<LocateRoundEntry[]> {
    const pending = (await readMistakes())
        .filter(entry => isMistake(entry) && entry.state === 'pending')
        .sort((a, b) => a.updatedAt - b.updatedAt);
    const round: LocateRoundEntry[] = [];

    for (const entry of pending) {
        const choices = entry.choices.flatMap(({ ref, at, text }) => {
            const verse = verses.get(ref);
            return verse && verse.text.slice(at, at + text.length) === text ? [{ verse, at, text }] : [];
        });
        if (choices.length !== entry.choices.length || new Set(choices.map(choice => choice.verse.surah)).size !== choices.length) continue;
        const correct = choices[0];
        if (!correct.verse.text.slice(0, correct.at).includes(entry.prompt)) continue;
        round.push({ question: { id: entry.key, prompt: entry.prompt, correct, choices }, mistake: entry.type });
        if (round.length >= reviewLength) break;
    }
    return round;
}
