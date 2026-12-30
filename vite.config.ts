import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { webTafsirAssets } from './scripts/web-tafsir-assets';
import { webIrabAssets } from './scripts/web-irab-assets';

function visitorMetricsPreview(reportKey: string) {
  let total = 0;
  const active = new Map<string, { seen: number; day: string; device: string; country: string }>();
  const days = new Map<string, number>();
  const dailyDevices = new Map<string, Map<string, number>>();
  const dailyCountries = new Map<string, Map<string, number>>();
  const reportSessions = new Map<string, number>();
  const activeWindow = 24 * 60 * 60_000;
  const toDay = (date: Date) => date.toISOString().slice(0, 10);
  const shiftedDay = (now: Date, daysBack: number) => toDay(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysBack)));
  const shiftedMonth = (now: Date, monthsBack: number) => toDay(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, now.getUTCDate())));
  const readReport = (timestamp: number) => {
    const now = new Date(timestamp);
    const today = toDay(now);
    const sum = (start: string, end: string) => [...days.entries()].reduce((result, [day, count]) => result + (day >= start && day <= end ? count : 0), 0);
    const monthStart = toDay(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
    const period = (key: string) => {
      if (key === 'yesterday') return [shiftedDay(now, 1), shiftedDay(now, 1)];
      if (key === 'thisMonth') return [monthStart, today];
      const offsets: Record<string, number> = { last7Days: 6, last3Months: 90, last6Months: 180, lastYear: 365, last2Years: 730 };
      return [shiftedDay(now, offsets[key] ?? 6), today];
    };
    const [start, end] = period('last7Days');
    const aggregate = (source: Map<string, Map<string, number>>) => {
      const result: Record<string, number> = {};
      for (const [day, values] of source) if (day >= start && day <= end) for (const [key, count] of values) result[key] = (result[key] || 0) + count;
      return result;
    };
    return {
      last24Hours: [...active.values()].filter(entry => entry.seen >= timestamp - activeWindow).length,
      total,
      yesterday: days.get(shiftedDay(now, 1)) || 0,
      last7Days: sum(shiftedDay(now, 6), today),
      thisMonth: sum(monthStart, today),
      last3Months: sum(shiftedMonth(now, 3), today),
      last6Months: sum(shiftedMonth(now, 6), today),
      lastYear: sum(shiftedMonth(now, 12), today),
      last2Years: sum(shiftedMonth(now, 24), today),
      breakdown: { devices: aggregate(dailyDevices), countries: aggregate(dailyCountries) },
    };
  };
  const readReportForPeriod = (timestamp: number, selected: string) => {
    const report = readReport(timestamp);
    const now = new Date(timestamp);
    const today = toDay(now);
    const monthStart = toDay(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
    let start = shiftedDay(now, 6), end = today;
    if (selected === 'yesterday') start = end = shiftedDay(now, 1);
    else if (selected === 'thisMonth') start = monthStart;
    else if (selected === 'last3Months') start = shiftedMonth(now, 3);
    else if (selected === 'last6Months') start = shiftedMonth(now, 6);
    else if (selected === 'lastYear') start = shiftedMonth(now, 12);
    else if (selected === 'last2Years') start = shiftedMonth(now, 24);
    const aggregate = (source: Map<string, Map<string, number>>) => {
      const result: Record<string, number> = {};
      for (const [day, values] of source) if (day >= start && day <= end) for (const [key, count] of values) result[key] = (result[key] || 0) + count;
      return result;
    };
    report.breakdown = { devices: aggregate(dailyDevices), countries: aggregate(dailyCountries) };
    return report;
  };
  const respond = (response: import('node:http').ServerResponse, status: number, data: unknown) => {
    response.statusCode = status;
    response.setHeader('Content-Type', 'application/json; charset=UTF-8');
    response.setHeader('Cache-Control', 'no-store');
    response.end(JSON.stringify(data));
  };
  return {
    name: 'visitor-metrics-preview',
    configureServer(server: import('vite').ViteDevServer) {
      server.middlewares.use('/visitor-metrics.php', (request, response) => {
        if (request.method !== 'POST') return respond(response, 405, { code: 'method_not_allowed' });
        let body = '';
        request.on('data', chunk => {
          body += chunk.toString();
          if (body.length > 512) request.destroy();
        });
        request.on('end', () => {
          const input = new URLSearchParams(body);
          const action = input.get('action');
          const now = Date.now();
          if (action === 'pulse') {
            const visitor = input.get('visitor') || '';
            if (!/^[a-zA-Z0-9_-]{16,80}$/.test(visitor)) return respond(response, 400, { code: 'invalid_visitor' });
            for (const [id, entry] of active) if (entry.seen < now - activeWindow) active.delete(id);
            const day = toDay(new Date(now));
            const device = ['phone', 'tablet', 'computer'].includes(input.get('device') || '') ? input.get('device')! : 'unknown';
            const countryHeader = String(request.headers['cf-ipcountry'] || request.headers['cloudfront-viewer-country'] || '').toUpperCase();
            const country = /^[A-Z]{2}$/.test(countryHeader) && !['XX', 'T1'].includes(countryHeader) ? countryHeader : 'ZZ';
            const previous = active.get(visitor);
            if (!previous) {
              total += 1;
            }
            if (!previous || previous.day !== day) {
              days.set(day, (days.get(day) || 0) + 1);
            }
            if (!previous || previous.day !== day) {
              const deviceMap = dailyDevices.get(day) || new Map<string, number>(); deviceMap.set(device, (deviceMap.get(device) || 0) + 1); dailyDevices.set(day, deviceMap);
              const countryMap = dailyCountries.get(day) || new Map<string, number>(); countryMap.set(country, (countryMap.get(country) || 0) + 1); dailyCountries.set(day, countryMap);
            }
            active.set(visitor, { seen: now, day, device, country });
            const metrics = readReport(now);
            return respond(response, 200, { last24Hours: metrics.last24Hours, total: metrics.total });
          }

          const cookie = (request.headers.cookie || '').split(';').map(value => value.trim()).find(value => value.startsWith('mushaf_visitor_report='));
          const reportToken = cookie?.slice('mushaf_visitor_report='.length) || '';
          if (action === 'unlock') {
            if (!reportKey || reportKey.length < 32) return respond(response, 503, { code: 'setup_required' });
            if (input.get('key') !== reportKey) return respond(response, 403, { code: 'invalid_key' });
            const token = globalThis.crypto.randomUUID();
            reportSessions.set(token, now + 30 * 60_000);
            response.setHeader('Set-Cookie', `mushaf_visitor_report=${token}; Max-Age=1800; Path=/; HttpOnly; SameSite=Strict`);
            return respond(response, 200, { report: readReportForPeriod(now, input.get('period') || 'last7Days') });
          }
          if (action === 'report') {
            const expiry = reportSessions.get(reportToken) || 0;
            if (!expiry || expiry <= now) {
              reportSessions.delete(reportToken);
              return respond(response, 401, { code: 'locked' });
            }
            return respond(response, 200, { report: readReportForPeriod(now, input.get('period') || 'last7Days') });
          }
          if (action === 'lock') {
            reportSessions.delete(reportToken);
            response.setHeader('Set-Cookie', 'mushaf_visitor_report=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict');
            return respond(response, 200, { ok: true });
          }
          return respond(response, 400, { code: 'invalid_action' });
        });
        request.on('error', () => response.destroy());
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: '/',
    server: {
      port: 5174,
      host: '0.0.0.0',
    },
    plugins: [react(), webTafsirAssets(), webIrabAssets(), visitorMetricsPreview(env.MUSHAF_VISITOR_REPORT_KEY || '')],
    esbuild: {
      drop: ['console', 'debugger'],
    },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom']
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      minify: 'esbuild',
      target: 'esnext',
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-ui': ['lucide-react', 'clsx'],
            'vendor-swiper': ['swiper'],
            'vendor-firebase': ['firebase/app', 'firebase/messaging'],
          }
        }
      }
    }
  };
});

