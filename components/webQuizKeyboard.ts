import type { KeyboardEvent } from 'react';

export function handleWebQuizKeys(event: KeyboardEvent<HTMLElement>, onClose: () => void) {
    if (event.key === 'Escape' && !event.defaultPrevented) {
        event.stopPropagation();
        onClose();
    }
    if (event.key !== 'Tab' || event.currentTarget.getAttribute('aria-modal') === 'false') return;

    const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select:not([disabled]), input:not([disabled]), summary',
    )].filter(element => element.getClientRects().length);
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    const target = event.target;
    if (!edge || (target !== edge && !(event.shiftKey && target instanceof HTMLElement && target.tabIndex === -1))) return;

    event.preventDefault();
    (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
}
