import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { RecitationImport } from './personalRecitationPackage';

export interface IncomingRecitationImport {
    id: string;
    preview?: RecitationImport;
}

const incomingRecitation = registerPlugin<{
    addListener(event: 'incomingImport', listener: () => void): Promise<PluginListenerHandle>;
    getPendingImport(): Promise<{ id?: string; url?: string; error?: boolean }>;
    discardPendingImport(options: { id: string }): Promise<void>;
}>('IncomingRecitation');

async function previewIncomingRecitation(url: string, signal: AbortSignal): Promise<RecitationImport | undefined> {
    if (!url.startsWith('file://')) return undefined;
    try {
        const response = await fetch(Capacitor.convertFileSrc(url), { signal, cache: 'no-store' });
        if (!response.ok) return undefined;
        const file = await response.blob();
        const { readRecitationPackage } = await import('./personalRecitationPackage');
        return await readRecitationPackage(file);
    } catch {
        // Unreadable and invalid packages use the same import error in the library.
    }
}

export function listenForIncomingRecitation(
    onImport: (result: IncomingRecitationImport) => void,
    lastHandledId?: string,
): () => void {
    if (Capacitor.getPlatform() !== 'android') return () => {};

    const controller = new AbortController();
    const { signal } = controller;
    let delivered = false;
    let requests = Promise.resolve();
    const checkPending = () => {
        requests = requests.then(async () => {
            if (signal.aborted || delivered) return;
            const { id, url, error } = await incomingRecitation.getPendingImport();
            if (!id || signal.aborted) return;
            if (id === lastHandledId) {
                await incomingRecitation.discardPendingImport({ id });
                return;
            }

            const preview = !error && url ? await previewIncomingRecitation(url, signal) : undefined;
            if (signal.aborted) return;
            // Keep the native package queued across a WebView reload until the dialog closes.
            delivered = true;
            onImport({ id, preview });
        }).catch(() => {});
    };

    const listener = incomingRecitation.addListener('incomingImport', checkPending);
    // Check cold-start files after subscribing, including any staged before WebView startup.
    void listener.then(checkPending, checkPending);
    return () => {
        controller.abort();
        void listener.then(handle => handle.remove()).catch(() => {});
    };
}
