import React from 'react';
import type { LucideIcon } from 'lucide-react';

export default function SettingsDialogIcon({ icon: Icon }: { icon: LucideIcon }) {
    return (
        <span className="settings-dialog-icon" aria-hidden="true">
            <Icon size={21} focusable="false" />
        </span>
    );
}
