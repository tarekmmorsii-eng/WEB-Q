import { useLayoutEffect, useRef } from 'react';

type DialogScope = 'ayah' | 'downloads' | 'feedback' | 'recorder' | 'reminders' |
    'settings' | 'startup' | 'stats' | 'word';

const steps = new Map<DialogScope, Array<() => boolean | void>>();

export function dismissDialogStep(scope: DialogScope): boolean {
    const handler = steps.get(scope)?.at(-1);
    return handler !== undefined && handler() !== false;
}

/** Let the latest child opened in this dialog handle Back. */
export function useDialogBack(scope: DialogScope, active: boolean, onBack: () => boolean | void) {
    const latest = useRef(onBack);
    useLayoutEffect(() => { latest.current = onBack; }, [onBack]);

    useLayoutEffect(() => {
        if (!active) return;
        const handlers = steps.get(scope) ?? [];
        const handler = () => latest.current();
        handlers.push(handler);
        steps.set(scope, handlers);
        return () => {
            handlers.splice(handlers.indexOf(handler), 1);
            if (!handlers.length) steps.delete(scope);
        };
    }, [scope, active]);
}
