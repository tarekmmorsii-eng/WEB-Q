import ModalTitleIcon from './ModalTitleIcon';
import { Shield, X } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { translations, type Language } from '../i18n/translations';
import { getPrivacyContributionText } from '../i18n/privacyContributionText';
import { applyMeasurementChoice } from '../services/measurementConsent';

const KEY = 'mushaf_measurement_choice_v1';
type Age = 'under18' | 'adult' | 'unknown';
type Choice = { version: 1; age: Age; allowed: boolean; savedAt: string };
function readChoice(): Choice | null {
    try {
        const value = JSON.parse(localStorage.getItem(KEY) || 'null');
        return value?.version === 1 && ['under18', 'under13', '13to17', 'adult', 'unknown'].includes(value.age)
            && typeof value.allowed === 'boolean' && (!value.allowed || value.age === 'adult') ? { ...value, age: ['under13', '13to17'].includes(value.age) ? 'under18' : value.age } : null;
    } catch { return null; }
}

export default function MeasurementConsent({ language, ready, onVisibilityChange }: { language: string; ready: boolean; onVisibilityChange?: (visible: boolean) => void }) {
    const [choice, setChoice] = useState(readChoice);
    const [editing, setEditing] = useState(false);
    const [age, setAge] = useState<Age | ''>('');
    const [error, setError] = useState(false);
    const [saving, setSaving] = useState(false);
    const [retryChoice, setRetryChoice] = useState<{ age: Age; allowed: boolean } | null>(null);
    const { copy, dir } = getPrivacyContributionText(language);
    useLayoutEffect(() => { onVisibilityChange?.(ready && (!choice || editing)); }, [ready, choice, editing, onVisibilityChange]);
    useEffect(() => { applyMeasurementChoice(readChoice()).catch(() => { setError(true); setEditing(true); }); }, []);
    useEffect(() => {
        const open = () => { const saved = readChoice(); setAge(saved?.age === 'unknown' ? '' : saved?.age || ''); setEditing(true); setError(false); setRetryChoice(null); };
        window.addEventListener('open-measurement-choice', open);
        return () => window.removeEventListener('open-measurement-choice', open);
    }, [choice]);
    const save = async (selected: Age, allowed: boolean) => {
        if (saving) return;
        setRetryChoice({ age: selected, allowed });
        setSaving(true);
        const next: Choice = { version: 1, age: selected, allowed: selected === 'adult' && allowed, savedAt: new Date().toISOString() };
        try { localStorage.setItem(KEY, JSON.stringify(next)); }
        catch { setError(true); setSaving(false); return; }
        try { await applyMeasurementChoice(next); }
        catch {
            // Do not leave a failed activation queued for automatic retry at next launch.
            if (next.allowed) {
                const denied = { ...next, allowed: false };
                try { localStorage.setItem(KEY, JSON.stringify(denied)); } catch { /* Keep error visible. */ }
                await applyMeasurementChoice(denied).catch(() => undefined);
            }
            setError(true); setSaving(false); return;
        }
        setSaving(false);
        setChoice(next); setEditing(false); setError(false); setRetryChoice(null);
        window.dispatchEvent(new CustomEvent('measurement-choice-changed', { detail: next }));
    };
    const close = () => {
        if (choice) setEditing(false);
        else void save(age || 'unknown', false);
    };
    if (!ready || (choice && !editing)) return null;
    return <div className="app-modal dialog-harmonized fixed inset-0 z-[100000] bg-black/60 flex items-center justify-center p-4" dir={dir}>
        <section role="dialog" aria-modal="true" aria-labelledby="measurement-title" className="modal-size-large flex flex-col overflow-hidden rounded-2xl bg-[var(--dialog-surface)] text-[var(--dialog-ink)] shadow-xl">
            <header className="modal-standard-header shrink-0 justify-between border-b border-[var(--dialog-line)]">
                <h2 id="measurement-title" className="modal-branded-title text-xl font-bold"><ModalTitleIcon icon={Shield} />{copy.title}</h2>
                <button type="button" className="modal-standard-close" aria-label={(translations[language as Language] || translations.en).close} onClick={close} disabled={saving}><X aria-hidden="true" /></button>
            </header>
            <div data-age-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-6 pb-4">
            <label htmlFor="measurement-age" className="block mb-2">{copy.age}</label>
            <select autoFocus disabled={saving} id="measurement-age" value={age} onChange={e => { setAge(e.target.value as Age); setRetryChoice(null); setError(false); }} className="w-full dialog-field border rounded-lg p-3 mb-4">
                <option value="" disabled>{copy.select}</option>
                <option value="under18">{copy.under18}</option>
                <option value="adult">{copy.adult}</option>
            </select>
            {age === 'adult' && <>
                <p className="font-semibold mb-3">{copy.heading}</p>
                <p className="text-sm leading-7 mb-3">{copy.intro}</p>
                <p className="text-sm leading-7 mb-3">{copy.purpose}</p>
                <p className="text-sm leading-7 mb-3">{copy.excluded}</p>
                <p className="text-sm leading-7 mb-3">{copy.disclosure}</p>
                <a href="/privacy.html" target="_blank" rel="noreferrer" className="dialog-accent underline">{copy.policy}</a>
                {choice && !choice.allowed && <div className="text-sm leading-7 mt-3 space-y-3">
                    <p>{copy.welcome}</p>
                    <p>{copy.pending}</p>
                    <p>{copy.withdraw}</p>
                </div>}
            </>}
            <p className="text-sm mt-3 mb-4">{age === 'under18'
                ? (copy.minor)
                : (copy.general)}</p>
            </div>
            <div data-age-actions className="shrink-0 border-t border-[var(--dialog-line)] dialog-surface-subtle p-4">
            <div className="flex flex-col gap-3">
                {age === 'adult' && <button disabled={saving} onClick={() => save('adult', true)} className="dialog-action rounded-lg p-3 font-bold">{copy.allow}</button>}
                <button disabled={saving} onClick={() => save(age || 'unknown', false)} className="dialog-action rounded-lg p-3 font-bold">{age === 'under18' ? (copy.continue) : (copy.skip)}</button>
            </div>
            {error && <div className="mt-3">
                <p role="alert" className="dialog-status dialog-status--error">{copy.error}</p>
                <button disabled={saving} className="mt-3 dialog-action rounded-lg p-3 font-bold" onClick={() => {
                    const retry = retryChoice || readChoice() || { age: 'unknown' as Age, allowed: false };
                    void save(retry.age, retry.allowed);
                }}>{copy.retry}</button>
            </div>}
            </div>
        </section>
    </div>;
}
