import assert from 'node:assert/strict';
import { mkdtemp, readdir, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { resources } from './web-word-content-sync.mjs';
import { startWebWordMeanings } from './web-word-meanings-server.mjs';

test('serves aligned lookups and updates installed reader copies for the configured site', async t => {
    const directory = await mkdtemp(join(tmpdir(), 'mushaf-word-meanings-test-'));
    const siteOrigin = 'https://mushafalmurajaa.com';
    const previewOrigin = 'http://127.0.0.1:5282';
    const texts = {
        tr: 'Hamd', fr: 'Louange', fa: 'ستایش', sq: 'Lavdërimi', zh: '一切赞颂', ur: 'تمام تعریف', hi: 'सब प्रशंसा',
    };
    const synced = [];
    let withdrawn;
    const source = {
        async changes(group, id) {
            synced.push([group, id]);
            if (group === 'word_by_word_translations' && id === withdrawn) {
                return { action: 'remove', token: `removed-${id}` };
            }
            return { action: 'snapshot', token: `fixture-${id}` };
        },
        async snapshot(group, id) {
            if (group === 'quran_core') return [{
                record_type: 'word', char_type_name: 'word', id: 7, verse_key: '1:2',
                position: 1, location: '1:2:1', text_imlaei: 'الحمد',
            }];
            const language = Object.keys(resources).find(code => resources[code].id === id);
            return [{ resource_id: id, resource_content_id: id, word_id: 7,
                language_name: language === 'zh' ? 'Chinese (Simplified)' : resources[language].names[0], text: texts[language] }];
        },
    };
    const { server, refresh } = await startWebWordMeanings({
        directory, siteOrigin, previewOrigin, port: 0, host: '127.0.0.1',
        getClient: async () => source,
        reference: { '1:2:1': 'الْحَمْدُ', '1:2:2': 'لِلَّهِ' },
    });
    try {
        const address = `http://127.0.0.1:${server.address().port}`;
        const request = (path, origin = siteOrigin) => fetch(address + path, { headers: { Origin: origin } });
        const preview = await fetch(address + '/reader/word-meanings/tr', {
            headers: { Origin: previewOrigin, 'Accept-Encoding': 'gzip' },
        });
        assert.equal(preview.status, 200);
        assert.equal(preview.headers.get('access-control-allow-origin'), previewOrigin);
        assert.equal(preview.headers.get('content-encoding'), 'gzip');
        assert.equal((await preview.json()).data['1:2'][1].translation, texts.tr);
        assert.deepEqual(synced, [
            ['quran_core', 1], ['word_by_word_translations', 555],
            ['word_by_word_translations', 806], ['word_by_word_translations', 552],
            ['word_by_word_translations', 1011], ['word_by_word_translations', 1012],
            ['word_by_word_translations', 104], ['word_by_word_translations', 551],
        ]);
        for (const [language, meaning] of Object.entries(texts)) {
            const response = await request(`/reader/word-meaning/${language}/1/2/1`);
            assert.equal(response.headers.get('cache-control'), 'no-store');
            assert.equal(response.headers.get('access-control-allow-origin'), siteOrigin);
            assert.deepEqual(await response.json(), { language, location: '1:2:1', meaning });
            const download = await request(`/reader/word-meanings/${language}`);
            assert.equal(download.status, 200);
            assert.equal(download.headers.get('cache-control'), 'no-store');
            assert.equal(download.headers.get('access-control-allow-origin'), siteOrigin);
            const { revision, ...pack } = await download.json();
            assert.match(revision, /^[a-f\d]{64}$/);
            assert.deepEqual(pack, {
                languageCode: language, data: { '1:2': { 1: { translation: meaning } } },
                coverage: { translated: 1, total: 2 },
            });
            assert.equal((await request(`/reader/word-meanings/${language}?revision=${revision}`)).status, 204);
            assert.equal((await request(`/reader/word-meanings/${language}?revision=${'0'.repeat(64)}`)).status, 200);
        }
        assert.equal((await request('/reader/word-meaning/tr/1/2/2')).status, 404);
        assert.equal((await request('/reader/word-meaning/tr/1/2/9')).status, 404);
        assert.equal((await request('/word-meanings/tr')).status, 404);
        assert.equal((await request('/reader/word-meanings/en')).status, 404);
        assert.equal((await request('/reader/word-meaning/en/1/2/1')).status, 404);
        const publicAlias = 'https://www.mushafalmurajaa.com';
        const aliasDownload = await request('/reader/word-meanings/tr', publicAlias);
        assert.equal(aliasDownload.status, 200);
        assert.equal(aliasDownload.headers.get('access-control-allow-origin'), publicAlias);
        assert.equal((await aliasDownload.json()).data['1:2'][1].translation, texts.tr);
        assert.equal((await request('/reader/word-meaning/tr/1/2/1', 'https://other.invalid')).status, 403);
        assert.equal((await request('/reader/word-meanings/tr', 'https://other.invalid')).status, 403);
        assert.equal((await request('/reader/word-meanings/tr', 'http://127.0.0.1:5283')).status, 403);
        assert.equal((await fetch(address + '/reader/word-meanings/tr')).status, 403);

        // Withdrawals remove installed copies; an ordinary lookup continues to report no meaning.
        withdrawn = resources.tr.id;
        const later = Date.now() + 2 * 86_400_000;
        t.mock.method(Date, 'now', () => later);
        await refresh();
        assert.equal((await request('/reader/word-meanings/tr')).status, 410);
        assert.equal((await request('/reader/word-meaning/tr/1/2/1')).status, 404);
        assert.equal((await request('/reader/word-meanings/fr')).status, 200);
    } finally {
        await new Promise((ready, failed) => server.close(error => error ? failed(error) : ready()));
        for (const file of await readdir(directory)) await unlink(join(directory, file));
        await rmdir(directory);
    }
});
