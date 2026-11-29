import type { ReactNode } from 'react';
import { Download, Volume2, X } from 'lucide-react';
import { useOfflineManager } from '../hooks/useOfflineManager';
import type { Language } from '../i18n/translations';
import './unifiedReadingControls.css';

interface ControlsProps {
    visible: boolean;
    isRTL: boolean;
    panel: 'main' | 'active' | 'practice' | 'more' | 'zoom';
    onInteraction: () => void;
    children: ReactNode;
}

export default function UnifiedReadingControls({ visible, isRTL, panel, onInteraction, children }: ControlsProps) {
    return (
        <div
            id="navigation-bar"
            className="unified-reading-controls"
            data-unified-controls="true"
            data-controls-visible={visible}
            data-reading-panel={panel}
            aria-hidden={!visible}
            inert={!visible}
            dir={isRTL ? 'rtl' : 'ltr'}
            onTouchStart={onInteraction}
            onClick={onInteraction}
        >
            <div key={panel} className="unified-reading-controls-content">
                {children}
            </div>
        </div>
    );
}

interface ActionProps {
    action: string;
    label: string;
    icon: ReactNode;
    onClick: () => void;
    id?: string;
    active?: boolean;
    prominent?: boolean;
    disabled?: boolean;
    badge?: ReactNode;
}

export function ReadingControlAction({ action, label, icon, onClick, id, active, prominent, disabled, badge }: ActionProps) {
    return (
        <button
            type="button"
            id={id}
            className="unified-reading-action"
            data-reading-action={action}
            data-prominent={prominent || undefined}
            aria-pressed={active}
            disabled={disabled}
            onClick={onClick}
        >
            <span className="unified-reading-icon" aria-hidden="true">{icon}{badge}</span>
            <span>{label}</span>
        </button>
    );
}

export function ReadingDownloadAction({ language, label, native, onClick }: {
    language: Language;
    label: string;
    native: boolean;
    onClick: () => void;
}) {
    const { isDownloading, isStandalone, hasOfflineData } = useOfflineManager(language);
    return <ReadingControlAction action="download" id="tour-download-btn-floating" label={label}
        icon={native ? <Volume2 /> : <Download />} onClick={onClick}
        disabled={!native && (isDownloading || (isStandalone && hasOfflineData))} />;
}

interface PanelProps {
    label: string;
    closeLabel: string;
    onBack: () => void;
    onAction?: () => void;
    keepOpenAction?: string;
    headerAction?: ReactNode;
    children: ReactNode;
}

export function ReadingControlsCloseButton({ label, onClose }: {
    label: string;
    onClose: () => void;
}) {
    return (
        <button type="button" id="reading-controls-back" className="modal-standard-close"
            aria-label={label} title={label} onClick={onClose}>
            <X aria-hidden="true" />
        </button>
    );
}

export function ReadingControlsPanel({ label, closeLabel, onBack, onAction, keepOpenAction, headerAction, children }: PanelProps) {
    return (
        <section aria-label={label} onClick={onAction && (event => {
            if (!(event.target instanceof Element)) return;
            const button = event.target.closest<HTMLButtonElement>('button:enabled:not(#reading-controls-back)');
            if (button && (!keepOpenAction || button.dataset.readingAction !== keepOpenAction)) onAction();
        })}>
            <div className="unified-reading-panel-heading">
                <ReadingControlsCloseButton label={closeLabel} onClose={onBack} />
                <span>{label}</span>
                {headerAction}
            </div>
            {children}
        </section>
    );
}
