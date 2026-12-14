import { useRef, useState, type ChangeEvent } from 'react';
import { Archive, ChevronDown } from 'lucide-react';
import { translations, type Language } from '../i18n/translations';
import backupText from '../i18n/personalBackupText.json';
import {
    BACKUP_MAX_BYTES, personalBackupCount, readPersonalBackupFile, restorePersonalBackup,
    savePersonalBackupFile, type PersonalBackup,
} from '../services/personalBackup';
import { formatNumber } from '../utils/quranUtils';

const button = 'min-h-11 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 font-medium disabled:opacity-50';

export default function PersonalBackupSettings({ language }: { language: Language }) {
    const t = backupText[language];
    const { cancel } = translations[language];
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [backup, setBackup] = useState<PersonalBackup>();
    const formatCount = (text: string, count: number) => text.replace('{count}', formatNumber(count, language));

    const run = async (action: () => Promise<void>, errorMessage = t.failed) => {
        setBusy(true);
        setMessage('');
        try {
            await action();
        } catch {
            setMessage(errorMessage);
        } finally {
            setBusy(false);
        }
    };

    const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setBackup(undefined);
        if (file.size > BACKUP_MAX_BYTES) {
            setMessage(t.size);
            return;
        }
        void run(async () => setBackup(await readPersonalBackupFile(file)), t.invalid);
    };

    return (
        <details data-personal-backup className="rounded-xl border border-[var(--border-primary)] text-[var(--text-primary)]">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-semibold">
                <Archive size={20} aria-hidden="true" />
                <span className="min-w-0 grow">{t.title}</span>
                <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className="space-y-3 border-t border-[var(--border-primary)] p-4 text-sm">
                <p>{t.description}</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label={t.device}>
                    <button type="button" className={button} disabled={busy} onClick={() => void run(async () => {
                        setMessage(await savePersonalBackupFile() ? t.saved : t.size);
                    })}>{t.save}</button>
                    <button type="button" className={button} disabled={busy} onClick={() => input.current?.click()}>{t.open}</button>
                    <input ref={input} type="file" accept=".json,application/json" aria-label={t.open} hidden onChange={chooseFile} />
                </div>
                {backup && (
                    <section className="space-y-2 rounded-lg border border-[var(--border-primary)] p-3" aria-labelledby="backup-preview">
                        <h3 id="backup-preview" className="font-bold">{t.preview}</h3>
                        <p>{formatCount(t.count, personalBackupCount(backup))}</p>
                        <p>{t.merge}</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" className={button} disabled={busy} onClick={() => void run(async () => {
                                const added = await restorePersonalBackup(backup);
                                setBackup(undefined);
                                setMessage(formatCount(t.restored, added));
                            })}>{t.confirm}</button>
                            <button type="button" className={button} disabled={busy} onClick={() => setBackup(undefined)}>{cancel}</button>
                        </div>
                    </section>
                )}
                <p role="status" className="empty:hidden">{busy ? t.working : message}</p>
            </div>
        </details>
    );
}
