import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const WebShelfDialogTarget = createContext<HTMLDivElement | null>(null);

export const useWebShelfDialogTarget = () => useContext(WebShelfDialogTarget);

export function WebShelfDialogs({ children }: { children: ReactNode }) {
    const target = useWebShelfDialogTarget();
    return target ? createPortal(children, target) : <>{children}</>;
}

const wideQuery = '(min-width: 1121px)';

function subscribeToDockWidth(notify: () => void) {
    const media = window.matchMedia(wideQuery);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
}

export function useWideWebShelf() {
    return useSyncExternalStore(
        subscribeToDockWidth,
        () => window.matchMedia(wideQuery).matches,
        () => false,
    );
}
