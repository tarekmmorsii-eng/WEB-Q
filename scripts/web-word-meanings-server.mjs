import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createGzip, gunzipSync } from 'node:zlib';
import { alignWords, compileWordMeanings, createSyncClient, oauthToken, resources } from './web-word-content-sync.mjs';

const day = 86_400_000;
const maximumAge = 7 * day;
const maximumCachedAssets = 2;
const languages = Object.keys(resources);

async function readJson(path) {
    try { return JSON.parse(await readFile(path, 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

async function writeAtomic(path, bytes) {
    const temporary = path + '.' + randomUUID() + '.tmp';
    try {
        await writeFile(temporary, bytes, { mode: 0o600, flag: 'wx' });
        await rename(temporary, path);
    } finally {
        await unlink(temporary).catch(() => {});
    }
}

export async function startWebWordMeanings({ directory, reference, getClient, siteOrigin, previewOrigin, port, host }) {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const checkpointPath = join(directory, 'web-word-sync.json');
    let state = await readJson(checkpointPath) ?? {};
    let pending;
    let retryAt = 0;
    const inMemory = new Map();
    const allowedOrigins = new Set([siteOrigin]);
    if (siteOrigin === 'https://mushafalmurajaa.com') {
        allowedOrigins.add('https://www.mushafalmurajaa.com');
    }
    if (previewOrigin) allowedOrigins.add(previewOrigin);
    const count = Object.keys(reference).length;

    const fresh = record => Boolean(record && Date.now() - record.syncedAt < day);
    const assetPath = (key, digest) => {
        if (!/^[a-f\d]{64}$/.test(digest)) throw new Error('Invalid private content checksum');
        return join(directory, key + '-' + digest + '.json');
    };

    async function saveCheckpoint(key, record) {
        const previous = state[key];
        const updated = { ...state, [key]: record };
        await writeAtomic(checkpointPath, JSON.stringify(updated));
        state = updated;
        if (previous?.digest && previous.digest !== record.digest) {
            inMemory.delete(key);
            await unlink(assetPath(key, previous.digest)).catch(() => {});
        }
    }

    async function refreshResource(client, key, group, id, transform, coreDigest) {
        const previous = state[key];
        const sameCore = previous?.coreDigest === coreDigest;
        if (fresh(previous) && sameCore) return;
        const change = await client.changes(group, id, previous?.token);
        const checkpoint = { token: change.token, syncedAt: Date.now(), coreDigest };

        if (change.action === 'remove') {
            await saveCheckpoint(key, { ...checkpoint, removed: true });
        } else if (change.action === 'keep' && sameCore && (previous?.digest || previous?.removed)) {
            await saveCheckpoint(key, { ...previous, ...checkpoint });
        } else {
            const value = await transform(await client.snapshot(group, id));
            const bytes = JSON.stringify(value);
            const digest = createHash('sha256').update(bytes).digest('hex');
            if (digest !== previous?.digest) await writeAtomic(assetPath(key, digest), bytes);
            await saveCheckpoint(key, { ...checkpoint, digest });
            if (key === 'core') rememberAsset(key, { digest, value: Promise.resolve(value) });
        }
    }

    function rememberAsset(key, asset) {
        inMemory.delete(key);
        inMemory.set(key, asset);
        if (inMemory.size > maximumCachedAssets) inMemory.delete(inMemory.keys().next().value);
    }

    function readAsset(key, digest) {
        const cached = inMemory.get(key);
        if (cached?.digest === digest) {
            rememberAsset(key, cached);
            return cached.value;
        }
        const value = readJson(assetPath(key, digest));
        rememberAsset(key, { digest, value });
        void value.catch(() => { if (inMemory.get(key)?.value === value) inMemory.delete(key); });
        return value;
    }

    function refresh() {
        if (pending) return pending;
        if (Date.now() < retryAt) return;
        const current = state.core;
        const languagesReady = !current?.digest || languages.every(code => (
            fresh(state[code]) && state[code].coreDigest === current.digest
        ));
        if (fresh(current) && languagesReady) return;
        retryAt = Date.now() + 60_000;

        pending = (async () => {
            const client = await getClient();
            await refreshResource(client, 'core', 'quran_core', 1, rows => alignWords(reference, rows));
            if (!state.core?.digest) return;
            const digest = state.core.digest;
            const locations = await readAsset('core', digest);
            if (!locations) throw new Error('Private Quran word alignment is unavailable');
            for (const code of languages) {
                try {
                    await refreshResource(client, code, 'word_by_word_translations', resources[code].id,
                        rows => compileWordMeanings(code, count, locations, rows), digest);
                } catch (error) {
                    console.error('Word meaning sync for %s failed: %s', code, error.message);
                }
            }
        })().catch(error => console.error('Quran Foundation sync failed:', error.message))
            .finally(() => { pending = undefined; });
        return pending;
    }

    const usable = record => record?.digest && record.coreDigest === state.core?.digest
        && Date.now() - record.syncedAt <= maximumAge;

    async function handle(request, response) {
        response.setHeader('Cache-Control', 'no-store');
        if (request.method === 'GET' && request.url === '/healthz') {
            response.writeHead(204).end();
            return;
        }
        const word = request.method === 'GET' &&
            /^\/reader\/word-meaning\/([a-z]{2})\/(\d{1,3})\/(\d{1,3})\/(\d{1,3})$/.exec(request.url ?? '');
        const download = request.method === 'GET' &&
            /^\/reader\/word-meanings\/([a-z]{2})(?:\?revision=([a-f\d]{64}))?$/.exec(request.url ?? '');
        const route = download || word;
        if (!route || !Object.hasOwn(resources, route[1])) {
            response.writeHead(404).end();
            return;
        }
        response.setHeader('Vary', download ? 'Origin, Accept-Encoding' : 'Origin');
        const sameOrigin = !request.headers.origin && request.headers['sec-fetch-site'] === 'same-origin';
        const origin = sameOrigin ? siteOrigin : request.headers.origin;
        if (!allowedOrigins.has(origin)) {
            response.writeHead(403).end();
            return;
        }
        response.setHeader('Access-Control-Allow-Origin', origin);
        const language = route[1];
        const location = word ? word.slice(2).join(':') : null;
        if (location && !Object.hasOwn(reference, location)) {
            response.writeHead(404).end();
            return;
        }

        const pendingSync = refresh();
        let record = state[language];
        if (download && pendingSync && !record?.removed && !state.core?.removed && !usable(record)) {
            await pendingSync;
            record = state[language];
        }
        if (record?.removed || state.core?.removed) {
            response.writeHead(download ? 410 : 404).end();
            return;
        }
        if (!usable(record)) {
            response.writeHead(503, { 'Retry-After': '30' }).end();
            return;
        }
        const pack = await readAsset(language, record.digest);
        if (!pack) {
            response.writeHead(503, { 'Retry-After': '30' }).end();
            return;
        }
        if (download) {
            if (download[2] === record.digest) {
                response.writeHead(204).end();
                return;
            }
            const bytes = JSON.stringify({ ...pack, revision: record.digest });
            const gzip = /(?:^|,)\s*gzip\s*(?:,|$)/i.test(request.headers['accept-encoding'] ?? '');
            const headers = { 'Content-Type': 'application/json; charset=utf-8' };
            if (gzip) {
                response.writeHead(200, { ...headers, 'Content-Encoding': 'gzip' });
                await pipeline(Readable.from([bytes]), createGzip(), response);
            } else {
                response.writeHead(200, headers).end(bytes);
            }
            return;
        }
        const [, , surah, ayah, position] = word;
        const meaning = pack.data[`${surah}:${ayah}`]?.[position]?.translation;
        if (!meaning) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
            .end(JSON.stringify({ language, location, meaning }));
    }

    const server = createServer((request, response) => {
        void handle(request, response).catch(error => {
            console.error('Word meaning request failed:', error.message);
            if (!response.headersSent) response.writeHead(503, { 'Retry-After': '30' });
            response.end();
        });
    });
    await new Promise((ready, failed) => {
        server.once('error', failed);
        server.listen(port, host, () => { server.off('error', failed); ready(); });
    });
    const timer = setInterval(refresh, 60 * 60 * 1000);
    server.on('close', () => clearInterval(timer));
    void refresh();
    return { server, refresh };
}

function setting(name) {
    const value = process.env[name]?.trim();
    if (!value) throw new Error('Missing server setting ' + name);
    return value;
}

async function main() {
    const siteOrigin = new URL(setting('MUSHAF_WEB_READER_ORIGIN')).origin;
    const rawPreview = process.env.MUSHAF_WEB_PREVIEW_ORIGIN?.trim();
    let previewOrigin;
    if (rawPreview) {
        const preview = new URL(rawPreview);
        if (preview.protocol !== 'http:' || preview.hostname !== '127.0.0.1' || !preview.port || preview.origin !== rawPreview) {
            throw new Error('The preview origin must be an explicit HTTP origin on 127.0.0.1');
        }
        previewOrigin = preview.origin;
    }
    const clientId = setting('MUSHAF_QF_CLIENT_ID');
    const clientSecret = setting('MUSHAF_QF_CLIENT_SECRET');
    const directory = resolve(setting('MUSHAF_QF_CACHE_DIR'));
    for (const webRoot of ['../public/', '../dist/']) {
        const inside = relative(fileURLToPath(new URL(webRoot, import.meta.url)), directory);
        if (!inside || (inside !== '..' && !inside.startsWith('..' + sep) && !isAbsolute(inside))) {
            throw new Error('The Content Sync cache must be outside the public website directories');
        }
    }
    const referencePath = process.env.MUSHAF_QF_WORD_REFERENCE?.trim()
        || fileURLToPath(new URL('../content/web-word-meanings/reference.json.gz', import.meta.url));
    const referenceBytes = await readFile(referencePath);
    const reference = JSON.parse(referencePath.endsWith('.gz') ? gunzipSync(referenceBytes) : referenceBytes);
    if (Object.keys(reference).length !== 77432) throw new Error('Unexpected Mushaf word reference count');

    const { server } = await startWebWordMeanings({
        directory, reference, siteOrigin, previewOrigin,
        port: Number(process.env.PORT ?? 18743),
        host: process.env.MUSHAF_QF_HOST ?? '0.0.0.0',
        getClient: async () => createSyncClient(clientId, await oauthToken(clientId, clientSecret)),
    });
    console.log('Word meaning service is listening on port', server.address().port);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await main();
}
