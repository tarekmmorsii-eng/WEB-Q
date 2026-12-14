export const RECITATION_DELETE_NOTICE_MS = 3500;

const storageUnits = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

export function formatStorageSize(bytes: number, language: string): string {
    const unitIndex = bytes > 0 ? Math.min(Math.floor(Math.log10(bytes) / 3), storageUnits.length - 1) : 0;
    return new Intl.NumberFormat(language, {
        style: 'unit', unit: storageUnits[unitIndex], maximumFractionDigits: 1,
    }).format(bytes / (1000 ** unitIndex));
}
