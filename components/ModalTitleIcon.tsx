import React from 'react';
import type { LucideIcon } from 'lucide-react';

export default function ModalTitleIcon({ icon: Icon }: { icon: LucideIcon }) {
    return (
        <span className="modal-title-icon" aria-hidden="true">
            <Icon size={21} focusable="false" />
        </span>
    );
}
