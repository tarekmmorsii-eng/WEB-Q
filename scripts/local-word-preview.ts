import {
    isLoopbackAddress, localWordMeaningKey, localWordMeaningLanguages, localWordMeaningPreviewPath,
} from '../services/localWordMeaningPreview';
import { deleteWbwData, isWbwDataStored, saveWbwBatch } from '../services/translationStorageService';
import { readBetaWordMeaningPack } from './beta-word-meaning-pack';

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
            const readFile = async (filename: string) => {
                const file = files.get(filename);
                if (!file) throw new Error('الملف غير موجود في المجلد المختار. ' + filename);
                return file.arrayBuffer();
            };
            await saveWbwBatch(await Promise.all(localWordMeaningLanguages.map(language => readBetaWordMeaningPack(language, readFile))));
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
