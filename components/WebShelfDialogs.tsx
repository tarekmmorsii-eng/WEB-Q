import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const WebShelfDialogTarget = createContext<HTMLDivElement | null>(null);
export const WebShelfDialogPolicy = createContext<{
    docked: boolean;
    keepNavigationOpen: boolean;
    openWindow: (open: () => void, keepHiddenWords?: boolean) => void;
}>({
    docked: false,
    keepNavigationOpen: false,
    openWindow: open => open(),
});

export const useWebShelfDialogTarget = () => useContext(WebShelfDialogTarget);
export const useWebShelfDialogPolicy = () => useContext(WebShelfDialogPolicy);

export function WebShelfDialogs({ children }: { children: ReactNode }) {
    const target = useWebShelfDialogTarget();
    return target ? createPortal(children, target) : <>{children}</>;
}

const wideQuery = '(min-width: 1121px)';
export const desktopShelfQuery = '(min-width: 801px)';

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

function subscribeToDesktopWidth(notify: () => void) {
    const media = window.matchMedia(desktopShelfQuery);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
}

export function useDesktopWebShelf() {
    return useSyncExternalStore(
        subscribeToDesktopWidth,
        () => window.matchMedia(desktopShelfQuery).matches,
        () => false,
    );
}
