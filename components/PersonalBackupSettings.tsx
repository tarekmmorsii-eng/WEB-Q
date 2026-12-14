import { useRef, useState, type ChangeEvent } from 'react';
import { Archive, ChevronDown, HardDrive } from 'lucide-react';
import { translations, type Language } from '../i18n/translations';
import backupText from '../i18n/personalBackupText.json';
import { formatRecitationMessage } from '../i18n/personalRecitationText';
import { OWN_RECITER_ID } from '../services/personalRecitations';
import {
    BACKUP_MAX_BYTES, NO_BACKUP_RECITATIONS, BackupAudioRestoreError, PersonalBackupSizeError,
    personalBackupCount, readPersonalBackupFile, restorePersonalBackup,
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
    const [audioSelection, setAudioSelection] = useState(NO_BACKUP_RECITATIONS);
    const [backup, setBackup] = useState<PersonalBackup>();
    const formatCount = (text: string, count: number) => text.replace('{count}', formatNumber(count, language));
    const own = backup?.recitations?.find(group => group.id === OWN_RECITER_ID)?.recordings.length ?? 0;
    const imported = backup?.recitations?.reduce((count, group) => (
        group.id === OWN_RECITER_ID ? count : count + group.recordings.length
    ), 0) ?? 0;

    const run = async (action: () => Promise<void>, errorMessage = t.failed) => {
        setBusy(true);
        setMessage('');
        try {
            await action();
        } catch (error) {
            if (error instanceof PersonalBackupSizeError) setMessage(t.size);
            else if (error instanceof BackupAudioRestoreError) setMessage(t.audioRestoreFailed);
            else setMessage(errorMessage);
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
                <span className="min-w-0 grow">
                    <span className="block">{t.title}</span>
                    <span className="block text-xs font-normal opacity-70">{t.device}</span>
                </span>
                <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className="space-y-3 border-t border-[var(--border-primary)] p-4 text-sm">
                <p>{t.description}</p>
                <div className="space-y-2">
                    <h3 className="flex items-center gap-2 font-bold"><HardDrive size={16} aria-hidden="true" />{t.device}</h3>
                    <fieldset className="space-y-2" disabled={busy}>
                        <legend className="mb-2 font-semibold">{t.recordings}</legend>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={audioSelection.own}
                                onChange={event => setAudioSelection({ ...audioSelection, own: event.target.checked })} />
                            {t.ownRecordings}
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={audioSelection.imported}
                                onChange={event => setAudioSelection({ ...audioSelection, imported: event.target.checked })} />
                            {t.importedRecordings}
                        </label>
                    </fieldset>
                    <div className="flex flex-wrap gap-2" role="group" aria-label={t.device}>
                        <button type="button" className={button} disabled={busy} onClick={() => void run(async () => {
                            if (await savePersonalBackupFile(audioSelection)) setMessage(t.saved);
                        })}>{t.save}</button>
                        <button type="button" className={button} disabled={busy} onClick={() => input.current?.click()}>{t.open}</button>
                        <input ref={input} type="file" accept=".json,.mushaf-backup,application/json,application/octet-stream"
                            aria-label={t.open} hidden onChange={chooseFile} />
                    </div>
                </div>
                {backup && (
                    <section className="space-y-2 rounded-lg border border-[var(--border-primary)] p-3" aria-labelledby="backup-preview">
                        <h3 id="backup-preview" className="font-bold">{t.preview}</h3>
                        <p>{formatCount(t.count, personalBackupCount(backup))}</p>
                        {(own > 0 || imported > 0) && <p data-backup-audio-count>{formatRecitationMessage(t.audioCount, {
                            own: formatNumber(own, language), imported: formatNumber(imported, language),
                        })}</p>}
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
