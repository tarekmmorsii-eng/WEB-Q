import React from 'react';
import { X } from 'lucide-react';
import { ayahToolsText } from '../i18n/ayahToolsText';

type Props = { language: string; onClick: () => void; disabled?: boolean; label?: string };
export default function AyahDialogButton({ language, onClick, disabled, label }: Props) {
    return <button type="button" data-ayah-dialog-button="close" aria-label={label || ayahToolsText(language).close} disabled={disabled} onClick={onClick}
        className="modal-standard-close disabled:opacity-40">
        <X size={20} aria-hidden="true" />
    </button>;
}
