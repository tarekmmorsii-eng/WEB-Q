import {
    isLoopbackAddress, localWordMeaningKey, localWordMeaningLanguages, localWordMeaningPreviewPath,
} from '../services/localWordMeaningPreview';
import { deleteWbwData, isWbwDataStored, saveWbwBatch, type StoredWbwData } from '../services/translationStorageService';

// These checksums match the six files used in Android Beta 89.
const betaFiles: Record<string, string> = {
    'tr.json': '7241248cbe2c6ac646af4d3b7ed0492e08f8da617e6c5ee9bde2329b9c41bbba',
    'tr-phrases.json': '3e226899e803d13cd38ce4f8782843bf66576c120aff0964c93a3e0890c7b5dd',
    'fr.json': '6009fb80893ba20c948c94cadaebdebdafa9823092811983821ac91222d2037f',
    'fr-phrases.json': '4a94ef04c3485c191cd484686f04754cc869411c7ddd64fe113723c779a204a1',
    'fa.json': '0673ef1c0e2d3c9a2a6c12c32f98c19ad53d29decaff73288c012f58f893e38f',
    'fa-phrases.json': '8ac14822436dd3d3eb91a931e38f124abc208b98bf504b5e4c1ca32835d6db7d',
};

type PhraseRow = [verse: string, start: number, end: number, arabic: string, translation: string, positions: number[]];

async function readBetaFile<T>(files: ReadonlyMap<string, File>, filename: string): Promise<T> {
    const file = files.get(filename);
    if (!file) throw new Error('الملف غير موجود في المجلد المختار. ' + filename);
    const bytes = await file.arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hash = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== betaFiles[filename]) throw new Error('الملف يختلف عن نسخة البيتا التي اختبرناها. ' + filename);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

async function makePack(files: ReadonlyMap<string, File>, language: string): Promise<StoredWbwData> {
    const [data, rows] = await Promise.all([
        readBetaFile<StoredWbwData['data']>(files, language + '.json'),
        readBetaFile<PhraseRow[]>(files, language + '-phrases.json'),
    ]);
    const phrases: NonNullable<StoredWbwData['phrases']> = {};
    for (const [verse, , , arabic, translation, positions] of rows) {
        const index = phrases[verse] ??= {};
        const meaning = { arabic, translation };
        for (const position of positions) index[position] = meaning;
    }
    return { languageCode: localWordMeaningKey(language), data, phrases, timestamp: Date.now() };
}

const picker = document.querySelector<HTMLInputElement>('#beta-word-folder')!;
const open = document.querySelector<HTMLAnchorElement>('#open-word-preview')!;
const clear = document.querySelector<HTMLButtonElement>('#clear-word-preview')!;
const status = document.querySelector<HTMLElement>('#word-preview-status')!;
open.href = localWordMeaningPreviewPath;

function showReady(ready: boolean) {
    open.hidden = !ready;
    clear.hidden = !ready;
    status.textContent = ready
        ? 'معاني اللغات الثلاث جاهزة. اختر اللغة من «المظهر واللغة». إذا ظهر عرض تنزيل ترجمة الآيات، يمكنك المتابعة إلى المصحف لتجربة المعاني.'
        : 'اختَر المجلد مرة واحدة لتجهيز التجربة في هذا المتصفح.';
}

if (isLoopbackAddress(location.hostname)) {
    picker.disabled = false;
    const keys = localWordMeaningLanguages.map(localWordMeaningKey);
    void Promise.all(keys.map(isWbwDataStored)).then(saved => showReady(saved.every(Boolean)), () => showReady(false));
    picker.addEventListener('change', async () => {
        const files = new Map(Array.from(picker.files ?? [], file => [file.name, file]));
        if (!files.size) return;
        picker.disabled = true;
        clear.disabled = true;
        status.textContent = 'جارٍ التحقق من ملفات البيتا وحفظها في المتصفح…';
        try {
            await saveWbwBatch(await Promise.all(localWordMeaningLanguages.map(language => makePack(files, language))));
            showReady(true);
        } catch (error) {
            status.textContent = error instanceof Error ? error.message : 'تعذر تجهيز الملفات.';
        } finally {
            picker.disabled = false;
            clear.disabled = false;
            picker.value = '';
        }
    });
    clear.addEventListener('click', async () => {
        picker.disabled = true;
        clear.disabled = true;
        try {
            await Promise.all(keys.map(deleteWbwData));
            showReady(false);
        } catch {
            status.textContent = 'تعذر مسح بيانات المعاينة.';
        } finally {
            picker.disabled = false;
            clear.disabled = false;
        }
    });
} else {
    status.textContent = 'افتح صفحة التجربة من عنوان المعاينة المحلي على الكمبيوتر.';
}
