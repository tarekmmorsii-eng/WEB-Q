const contentOrigin = 'https://apis.quran.foundation';
const apiPrefix = '/content/api/v4';
const syncPath = apiPrefix + '/resources/sync';
const tokenUrl = 'https://oauth2.quran.foundation/oauth2/token';
const userAgent = 'RevisionMushaf/1.10 (Content Sync)';

export const resources = Object.freeze({
    tr: { id: 555, names: ['turkish'] },
    fr: { id: 806, names: ['french'] },
    fa: { id: 552, names: ['persian'] },
    sq: { id: 1011, names: ['albanian'] },
    zh: { id: 1012, names: ['chinese', 'chinese (simplified)'] },
    ur: { id: 104, names: ['urdu'] },
    hi: { id: 551, names: ['hindi'] },
});

export async function oauthToken(clientId, clientSecret, request = fetch) {
    const authorization = Buffer.from(clientId + ':' + clientSecret).toString('base64');
    const response = await request(tokenUrl, {
        method: 'POST',
        headers: { Authorization: 'Basic ' + authorization, 'User-Agent': userAgent },
        body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'content.sync.read' }),
        signal: AbortSignal.timeout(15000),
        redirect: 'error',
    });
    if (!response.ok) throw new Error('Quran Foundation OAuth HTTP ' + response.status);
    const { access_token: token } = await response.json();
    if (typeof token !== 'string' || !token) throw new Error('Missing Quran Foundation access token');
    return token;
}

function paginationUrl(nextPage) {
    if (typeof nextPage !== 'string' || !nextPage.startsWith('/api/v4/resources/sync?')) {
        throw new Error('Invalid Content Sync pagination path');
    }
    const next = new URL('/content' + nextPage, contentOrigin);
    if (next.origin !== contentOrigin || next.pathname !== syncPath || !next.searchParams.has('cursor')) {
        throw new Error('Invalid Content Sync cursor');
    }
    return next;
}

export function createSyncClient(clientId, token, request = fetch) {
    const headers = { 'x-client-id': clientId, 'x-auth-token': token, 'User-Agent': userAgent };
    const get = (url, timeout) => request(url, { headers, signal: AbortSignal.timeout(timeout), redirect: 'error' });

    async function changes(group, id, previousToken) {
        let url = new URL(syncPath, contentOrigin);
        url.searchParams.set('resources', group + ':' + id);
        url.searchParams.set('per_page', '100');
        if (previousToken) url.searchParams.set('sync_token', previousToken);
        else url.searchParams.set('bootstrap', 'true');
        let action = previousToken ? 'keep' : 'remove';
        const visited = new Set();
        for (;;) {
            if (visited.has(url.href)) throw new Error('Repeated Content Sync cursor');
            visited.add(url.href);
            const response = await get(url, 25000);
            if (response.status === 410 && previousToken) return changes(group, id);
            if (!response.ok) throw new Error('Content Sync HTTP ' + response.status);
            const { sync, mutations } = await response.json();
            if (!sync || !Array.isArray(mutations) || typeof sync.has_more !== 'boolean') {
                throw new Error('Unexpected Content Sync response');
            }
            for (const change of mutations) {
                if (change.resource_group !== group || Number(change.resource_id) !== id) {
                    throw new Error('Unexpected Content Sync resource');
                }
                switch (change.type) {
                    case 'RESOURCE_DELETE': action = 'remove'; break;
                    case 'RESOURCE_CREATE':
                    case 'RESOURCE_INVALIDATE': action = 'snapshot'; break;
                    case 'ROW_CREATE':
                    case 'ROW_UPDATE':
                    case 'ROW_DELETE':
                        if (action !== 'remove') action = 'snapshot';
                        break;
                    case 'RESOURCE_UPDATE': break;
                    default: throw new Error('Unexpected Content Sync mutation');
                }
            }
            if (!sync.has_more) {
                if (typeof sync.next_sync_token !== 'string' || !sync.next_sync_token) {
                    throw new Error('Missing Content Sync checkpoint');
                }
                return { action, token: sync.next_sync_token };
            }
            url = paginationUrl(sync.next_page_url);
        }
    }

    async function snapshot(group, id) {
        const url = new URL(apiPrefix + '/resources/snapshots/' + group + '/' + id, contentOrigin);
        const response = await get(url, 90000);
        if (!response.ok) throw new Error('Snapshot HTTP ' + response.status);
        const body = await response.json();
        if (body.resource_group !== group || Number(body.resource_id) !== id || !Array.isArray(body.records)) {
            throw new Error('Unexpected Quran Foundation snapshot');
        }
        return body.records;
    }

    return { changes, snapshot };
}

function spellingVariants(word) {
    let variants = [''];
    for (const letter of word.replaceAll('\u0653', '').normalize('NFC')) {
        if (letter === '\u0670') {
            variants = [...variants, ...variants.map(prefix => prefix + 'ا')];
        } else if (letter === 'ٱ') {
            variants = variants.map(prefix => prefix + 'ا');
        } else if (/\p{L}/u.test(letter) && !'ـۥۦ'.includes(letter)) {
            variants = variants.map(prefix => prefix + letter);
        }
    }
    return new Set(variants.filter(Boolean));
}

export function alignWords(reference, rows) {
    const locations = Object.create(null);
    const assigned = new Set();
    for (const row of rows) {
        if (row.record_type !== 'word' || row.char_type_name !== 'word') continue;
        const location = row.verse_key + ':' + row.position;
        const referenceWord = reference[location];
        if (!referenceWord || row.location !== location) continue;
        const forms = spellingVariants(referenceWord);
        const matches = [row.text_qpc_hafs, row.text_indopak_nastaleeq, row.text_imlaei, row.text_uthmani_tajweed]
            .some(text => typeof text === 'string' && [...spellingVariants(text)].some(form => forms.has(form)));
        if (!matches) continue;
        if (locations[row.id] || assigned.has(location)) throw new Error('Duplicate Quran word location');
        locations[row.id] = location;
        assigned.add(location);
    }
    if (assigned.size === 0) throw new Error('No aligned Quran words');
    return locations;
}

export function compileWordMeanings(languageCode, wordCount, locations, rows) {
    const resource = resources[languageCode];
    const data = Object.create(null);
    let translated = 0;
    for (const row of rows) {
        if (Number(row.resource_id) !== resource.id || Number(row.resource_content_id) !== resource.id) {
            throw new Error('Unexpected translation resource');
        }
        if (!resource.names.includes(row.language_name?.trim().toLowerCase())) continue;
        const location = locations[row.word_id];
        if (!location || typeof row.text !== 'string' || !row.text.trim()) continue;
        const end = location.lastIndexOf(':');
        const verse = data[location.slice(0, end)] ??= Object.create(null);
        const position = location.slice(end + 1);
        if (Object.hasOwn(verse, position)) throw new Error('Duplicate translated word location');
        verse[position] = { translation: row.text };
        translated++;
    }
    if (!translated || translated > wordCount) throw new Error('Invalid aligned word coverage');
    return { languageCode, data, coverage: { translated, total: wordCount } };
}
