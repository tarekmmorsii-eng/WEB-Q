import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { RecitationImport } from './personalRecitationPackage';

export interface IncomingRecitationImport {
    id: string;
    preview?: RecitationImport;
    loading?: boolean;
}

type IncomingSubscription = {
    dismiss: (id: string) => void;
    dispose: () => void;
};

type ActiveImport = {
    id: string;
    controller: AbortController;
    parsing: boolean;
    closing: boolean;
};

const incomingRecitation = registerPlugin<{
    addListener(event: 'incomingImport', listener: () => void): Promise<PluginListenerHandle>;
    getPendingImport(): Promise<{ id?: string; url?: string; error?: boolean; loading?: boolean }>;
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
    onImport: (result: IncomingRecitationImport | undefined) => void,
): IncomingSubscription {
    if (Capacitor.getPlatform() !== 'android') return { dismiss() {}, dispose() {} };

    let disposed = false;
    let active: ActiveImport | undefined;
    let requests = Promise.resolve();
    const checkPending = () => {
        requests = requests.then(async () => {
            if (disposed || active?.closing) return;
            const { id, url, error, loading } = await incomingRecitation.getPendingImport();
            if (disposed || active?.closing) return;
            if (!id) {
                if (active) {
                    active.controller.abort();
                    active = undefined;
                    onImport(undefined);
                }
                return;
            }
            if (active?.id !== id) {
                active?.controller.abort();
                active = { id, controller: new AbortController(), parsing: false, closing: false };
                onImport({ id, loading: true });
            }
            const entry = active;
            if (loading || entry.parsing || entry.closing) return;
            entry.parsing = true;
            const preview = !error && url
                ? previewIncomingRecitation(url, entry.controller.signal)
                : Promise.resolve(undefined);
            void preview.then(parsed => {
                if (!disposed && active === entry && !entry.closing) onImport({ id, preview: parsed });
            });
        }).catch(() => {});
    };

    const listener = incomingRecitation.addListener('incomingImport', checkPending);
    // Check cold-start files after subscribing, including any staged before WebView startup.
    void listener.then(checkPending, checkPending);
    return {
        dismiss(id) {
            const entry = active;
            if (disposed || !entry || entry.id !== id || entry.closing) return;
            entry.closing = true;
            entry.controller.abort();
            onImport(undefined);
            const refresh = () => {
                if (disposed) return;
                active = undefined;
                checkPending();
            };
            // Always recheck after the acknowledgement, even if the next native event arrived early.
            void incomingRecitation.discardPendingImport({ id }).then(refresh, refresh);
        },
        dispose() {
            disposed = true;
            active?.controller.abort();
            void listener.then(handle => handle.remove()).catch(() => {});
        },
    };
}
