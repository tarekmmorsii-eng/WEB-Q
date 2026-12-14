import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { ayahToolsText, notesDirection } from '../i18n/ayahToolsText';

type Props = { kind?: 'close' | 'back'; language: string; onClick: () => void; disabled?: boolean; label?: string };
export default function AyahDialogButton({ kind = 'close', language, onClick, disabled, label }: Props) {
    return <button type="button" data-ayah-dialog-button={kind} aria-label={label || ayahToolsText(language)[kind]} disabled={disabled} onClick={onClick}
        className="modal-standard-close disabled:opacity-40">
        {kind === 'close' ? <X size={20} aria-hidden="true" />
            : <ArrowRight size={20} className={notesDirection(language) === 'ltr' ? 'rotate-180' : undefined} aria-hidden="true" />}
    </button>;
}
