import React, { useEffect, useRef, useState } from 'react';
import { LockKeyhole, Users, X } from 'lucide-react';

type PeriodKey = 'yesterday' | 'last7Days' | 'thisMonth' | 'last3Months' | 'last6Months' | 'lastYear' | 'last2Years';
type VisitorMetrics = { last24Hours: number; total: number };
type VisitorReport = VisitorMetrics & Record<PeriodKey, number> & { breakdown: { devices: Record<string, number>; countries: Record<string, number> } };

const SESSION_KEY = 'mushaf-web-visitor-session-v1';
const PERIODS: { key: PeriodKey; ar: string; en: string }[] = [
    { key: 'yesterday', ar: 'أمس', en: 'Yesterday' },
    { key: 'last7Days', ar: 'آخر 7 أيام', en: 'Last 7 days' },
    { key: 'thisMonth', ar: 'هذا الشهر', en: 'This month' },
    { key: 'last3Months', ar: 'آخر 3 أشهر', en: 'Last 3 months' },
    { key: 'last6Months', ar: 'آخر 6 أشهر', en: 'Last 6 months' },
    { key: 'lastYear', ar: 'آخر سنة', en: 'Last year' },
    { key: 'last2Years', ar: 'آخر سنتين', en: 'Last 2 years' },
];

const VisitorCounter = ({ t, language }: { t: any; language: string }) => {
    const [metrics, setMetrics] = useState<VisitorMetrics | null>(null);
    const [reportOpen, setReportOpen] = useState(false);
    const [report, setReport] = useState<VisitorReport | null>(null);
    const [reportKey, setReportKey] = useState('');
    const [reportBusy, setReportBusy] = useState(false);
    const [reportError, setReportError] = useState('');
    const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>('last7Days');
    const sessionId = useRef<string | null>(null);
    const isArabic = language.toLowerCase().startsWith('ar');
    const labels = {
        last24Hours: isArabic ? 'آخر 24 ساعة' : 'Last 24 hours',
        title: isArabic ? 'إحصائيات زوار الموقع' : 'Website visitor statistics',
        access: isArabic ? 'هذه الإحصائيات خاصة. أدخل مفتاح الوصول.' : 'These statistics are private. Enter the access key.',
        password: isArabic ? 'مفتاح الوصول' : 'Access key',
        unlock: isArabic ? 'عرض الإحصائيات' : 'View statistics',
        total: isArabic ? 'الإجمالي منذ تشغيل العداد' : 'Total since the counter started',
        unavailable: isArabic ? 'لوحة الإحصائيات غير مفعلة على الخادم بعد.' : 'The statistics report is not configured on the server yet.',
        invalid: isArabic ? 'مفتاح الوصول غير صحيح.' : 'The access key is incorrect.',
        failed: isArabic ? 'تعذر تحميل الإحصائيات. حاول مرة أخرى.' : 'Could not load the statistics. Try again.',
        close: isArabic ? 'إغلاق' : 'Close',
        privacy: isArabic ? 'الأعداد تقريبية حسب جلسات المتصفح، ولا تستخدم عنوان IP. الفترات محسوبة بتوقيت UTC.' : 'Counts are approximate browser sessions and do not use IP addresses. Date ranges use UTC.',
        deviceTitle: isArabic ? 'حسب نوع الجهاز' : 'By device',
        countryTitle: isArabic ? 'حسب الدولة' : 'By country',
        devices: isArabic ? { phone: 'هاتف', tablet: 'جهاز لوحي', computer: 'كمبيوتر', unknown: 'غير معروف' } : { phone: 'Phone', tablet: 'Tablet', computer: 'Computer', unknown: 'Unknown' },
        unknownCountry: isArabic ? 'غير معروف' : 'Unknown',
    };

    useEffect(() => {
        let disposed = false;
        let controller: AbortController | null = null;
        const getSessionId = () => {
            if (sessionId.current) return sessionId.current;
            try {
                const saved = sessionStorage.getItem(SESSION_KEY);
                if (saved) {
                    sessionId.current = saved;
                    return saved;
                }
            } catch { /* Use a memory-only session when browser storage is disabled. */ }
            const created = globalThis.crypto?.randomUUID?.()
                ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
            sessionId.current = created;
            try { sessionStorage.setItem(SESSION_KEY, created); } catch { /* Keep the ID for this page lifetime. */ }
            return created;
        };

        const pulse = async () => {
            controller?.abort();
            controller = new AbortController();
            try {
                const response = await fetch(new URL('/visitor-metrics.php', window.location.origin), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: new URLSearchParams({ action: 'pulse', visitor: getSessionId(), device: deviceCategory() }),
                    cache: 'no-store', credentials: 'same-origin', signal: controller.signal
                });
                if (!response.ok) throw new Error(`Visitor metrics returned ${response.status}`);
                const next = await response.json() as VisitorMetrics;
                if (!disposed && Number.isFinite(next.last24Hours) && Number.isFinite(next.total)) setMetrics(next);
            } catch (error) {
                if (!disposed && !(error instanceof DOMException && error.name === 'AbortError')) {
                    // The reader remains usable if the counter endpoint is unavailable.
                }
            }
        };

        void pulse();
        const interval = window.setInterval(() => { void pulse(); }, 60_000);
        const onVisibilityChange = () => { if (document.visibilityState === 'visible') void pulse(); };
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            disposed = true;
            controller?.abort();
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, []);

    useEffect(() => {
        if (!reportOpen || !report) return;
        let disposed = false;
        const refresh = async () => {
            try {
                const { response, data } = await post({ action: 'report', period: selectedPeriod });
                if (!disposed && response.ok) setReport(data.report as VisitorReport);
            } catch { /* Keep the last successful private report visible. */ }
        };
        const interval = window.setInterval(() => { void refresh(); }, 60_000);
        return () => { disposed = true; window.clearInterval(interval); };
    }, [reportOpen, report !== null, selectedPeriod]);

    const formatter = new Intl.NumberFormat(language || undefined);
    const deviceCategory = () => {
        const ua = navigator.userAgent;
        if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
        if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'phone';
        return 'computer';
    };
    const format = (value: number | null | undefined) => value === null || value === undefined ? '—' : formatter.format(value);
    const post = async (values: Record<string, string>) => {
        const response = await fetch(new URL('/visitor-metrics.php', window.location.origin), {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: new URLSearchParams(values), cache: 'no-store', credentials: 'same-origin'
        });
        const data = await response.json().catch(() => ({}));
        return { response, data };
    };

    const openReport = () => {
        setReportOpen(true);
        setReport(null);
        setReportKey('');
        setReportError('');
    };
    const closeReport = () => {
        if (report) void post({ action: 'lock' }).catch(() => undefined);
        setReportOpen(false);
        setReport(null);
        setReportKey('');
        setReportError('');
    };
    const unlockReport = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!reportKey || reportBusy) return;
        setReportBusy(true);
        setReportError('');
        try {
            const { response, data } = await post({ action: 'unlock', key: reportKey });
            setReportKey('');
            if (!response.ok) setReportError(data?.code === 'setup_required' ? labels.unavailable : data?.code === 'invalid_key' ? labels.invalid : labels.failed);
            else { setSelectedPeriod('last7Days'); setReport(data.report as VisitorReport); }
        } catch {
            setReportError(labels.failed);
        } finally {
            setReportBusy(false);
        }
    };

    return (
        <>
            <div className="fixed bottom-3 left-3 z-[70] max-w-[calc(100vw-24px)] pointer-events-none" style={{ bottom: 'calc(12px + env(safe-area-inset-bottom))' }}>
                <button type="button" onClick={openReport}
                    aria-label={`${t.visitorCounter}: ${labels.last24Hours} ${format(metrics?.last24Hours)}, ${t.totalVisitors} ${format(metrics?.total)}`}
                    dir={document.documentElement.dir || 'rtl'}
                    className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] px-3 py-2 text-[var(--text-primary)] shadow-lg hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-600">
                    <Users size={18} className="shrink-0 text-amber-700" aria-hidden="true" />
                    <span className="flex items-center gap-3 text-xs sm:text-sm">
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                            <strong>{format(metrics?.last24Hours)}</strong><span>{labels.last24Hours}</span>
                        </span>
                        <span className="h-5 w-px bg-[var(--border-primary)]" aria-hidden="true" />
                        <span className="flex items-center gap-1.5 whitespace-nowrap">
                            <strong>{format(metrics?.total)}</strong><span>{t.totalVisitors}</span>
                        </span>
                    </span>
                </button>
            </div>

            {reportOpen && (
                <div className="app-modal fixed inset-0 z-[100000] flex items-center justify-center bg-black/55 p-3 sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget) closeReport(); }}>
                    <section role="dialog" aria-modal="true" aria-labelledby="visitor-report-title" dir={document.documentElement.dir || 'rtl'} className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-4 text-[var(--text-primary)] shadow-2xl sm:p-6">
                        <header className="mb-5 flex items-center justify-between gap-3">
                            <h2 id="visitor-report-title" className="flex items-center gap-2 text-lg font-bold"><Users size={20} className="text-amber-700" />{labels.title}</h2>
                            <button type="button" aria-label={labels.close} onClick={closeReport} className="rounded-lg p-2 hover:bg-black/5"><X size={20} /></button>
                        </header>
                        {!report ? (
                            <form onSubmit={unlockReport} className="space-y-4">
                                <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><LockKeyhole size={18} />{labels.access}</div>
                                <label className="block text-sm font-semibold" htmlFor="visitor-report-key">{labels.password}</label>
                                <input id="visitor-report-key" type="password" autoComplete="current-password" value={reportKey} onChange={event => setReportKey(event.target.value)} className="w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-3" />
                                {reportError && <p role="alert" className="text-sm text-red-700">{reportError}</p>}
                                <button type="submit" disabled={reportBusy || !reportKey} className="w-full rounded-xl bg-amber-700 px-4 py-3 font-bold text-white disabled:opacity-50">{reportBusy ? '…' : labels.unlock}</button>
                            </form>
                        ) : (
                            <>
                                <p className="mb-4 text-sm opacity-70">{labels.privacy}</p>
                                <div className="mb-4 grid grid-cols-2 gap-3">
                                    <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3"><div className="text-xs opacity-70">{labels.last24Hours}</div><div className="mt-1 text-2xl font-black">{format(report.last24Hours)}</div></div>
                                    <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3"><div className="text-xs opacity-70">{labels.total}</div><div className="mt-1 text-2xl font-black">{format(report.total)}</div></div>
                                </div>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {PERIODS.map(period => <button type="button" key={period.key} onClick={async () => { setSelectedPeriod(period.key); setReportBusy(true); try { const { response, data } = await post({ action: 'report', period: period.key }); if (response.ok) setReport(data.report as VisitorReport); } catch { setReportError(labels.failed); } finally { setReportBusy(false); } }} className={`rounded-xl border p-3 text-start ${selectedPeriod === period.key ? 'border-amber-600 bg-amber-50/70' : 'border-[var(--border-primary)]'}`}><div className="text-xs opacity-70">{isArabic ? period.ar : period.en}</div><div className="mt-1 text-xl font-black">{format(report[period.key])}</div></button>)}
                                </div>
                                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                    <div className="rounded-xl border border-[var(--border-primary)] p-3"><h3 className="mb-2 font-bold">{labels.deviceTitle}</h3>{Object.entries(report.breakdown?.devices || {}).map(([key, value]) => <div key={key} className="flex justify-between py-1 text-sm"><span>{labels.devices[key as keyof typeof labels.devices] || labels.devices.unknown}</span><strong>{format(value)}</strong></div>)}</div>
                                    <div className="rounded-xl border border-[var(--border-primary)] p-3"><h3 className="mb-2 font-bold">{labels.countryTitle}</h3>{Object.entries(report.breakdown?.countries || {}).map(([code, value]) => { let name = labels.unknownCountry; if (code !== 'ZZ') { try { name = new Intl.DisplayNames([language || 'en'], { type: 'region' }).of(code) || code; } catch { name = code; } } return <div key={code} className="flex justify-between py-1 text-sm"><span>{name}</span><strong>{format(value)}</strong></div>; })}</div>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            )}
        </>
    );
};

export default VisitorCounter;

