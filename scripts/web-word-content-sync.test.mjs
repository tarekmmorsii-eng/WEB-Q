import assert from 'node:assert/strict';
import test from 'node:test';
import { alignWords, compileWordMeanings, createSyncClient } from './web-word-content-sync.mjs';

const mutation = type => ({ type, resource_group: 'word_by_word_translations', resource_id: 555 });
const reply = (mutations, sync) => Response.json({ sync: { ...sync, mutations } });

test('follows publisher pages and returns only the final checkpoint', async () => {
    const urls = [];
    const client = createSyncClient('qa-client', 'qa-token', async url => {
        urls.push(url);
        if (urls.length === 1) return reply([mutation('ROW_UPDATE')], {
            has_more: true, next_page_url: '/api/v4/resources/sync?cursor=opaque',
        });
        return reply([mutation('RESOURCE_DELETE')], { has_more: false, next_sync_token: 'latest' });
    });
    assert.deepEqual(await client.changes('word_by_word_translations', 555, 'older'), {
        action: 'remove', token: 'latest',
    });
    assert.equal(urls[0].searchParams.get('sync_token'), 'older');
    assert.equal(urls[1].href, 'https://apis.quran.foundation/content/api/v4/resources/sync?cursor=opaque');
});

test('rebuilds a resource after an expired checkpoint and refuses a foreign cursor', async () => {
    const urls = [];
    const client = createSyncClient('qa-client', 'qa-token', async url => {
        urls.push(url);
        if (urls.length === 1) return new Response(null, { status: 410 });
        return reply([mutation('RESOURCE_CREATE')], { has_more: false, next_sync_token: 'fresh' });
    });
    assert.deepEqual(await client.changes('word_by_word_translations', 555, 'expired'), {
        action: 'snapshot', token: 'fresh',
    });
    assert.equal(urls[1].searchParams.get('bootstrap'), 'true');
    const invalid = createSyncClient('qa-client', 'qa-token', async () => reply([], {
        has_more: true, next_page_url: 'https://unrelated.invalid/api/v4/resources/sync?cursor=opaque',
    }));
    await assert.rejects(invalid.changes('word_by_word_translations', 555), /pagination path/);
});

test('counts only correctly positioned meanings in the requested language', () => {
    const base = { record_type: 'word', char_type_name: 'word', verse_key: '1:1' };
    const locations = alignWords({ '1:1:1': 'بِسْمِ', '1:1:2': 'ٱللَّهِ' }, [
        { ...base, id: 3, position: 1, location: '1:1:1', text_imlaei: 'بِسْمِ' },
        { ...base, id: 4, position: 2, location: '1:1:2', text_imlaei: 'مِنْ' },
    ]);
    const row = { resource_content_id: 555, resource_id: 555, language_name: 'turkish' };
    const pack = compileWordMeanings('tr', 2, locations, [
        { ...row, word_id: 3, text: 'fixture' },
        { ...row, word_id: 3, language_name: 'english', text: 'fallback' },
        { ...row, word_id: 4, text: 'misaligned' },
    ]);
    assert.deepEqual(JSON.parse(JSON.stringify(pack)), {
        languageCode: 'tr', data: { '1:1': { 1: { translation: 'fixture' } } },
        coverage: { translated: 1, total: 2 },
    });
});
