import assert from 'node:assert/strict';
import { mkdtemp, readdir, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { resources } from './web-word-content-sync.mjs';
import { startWebWordMeanings } from './web-word-meanings-server.mjs';

test('serves only a requested, aligned word in the selected language', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'mushaf-word-meanings-test-'));
    const siteOrigin = 'https://mushafalmurajaa.com';
    const texts = { tr: 'Hamd', fr: 'Louange', fa: 'ستایش' };
    const synced = [];
    const source = {
        async changes(group, id) {
            synced.push([group, id]);
            return { action: 'snapshot', token: `fixture-${id}` };
        },
        async snapshot(group, id) {
            if (group === 'quran_core') return [{
                record_type: 'word', char_type_name: 'word', id: 7, verse_key: '1:2',
                position: 1, location: '1:2:1', text_imlaei: 'الحمد',
            }];
            const language = Object.keys(resources).find(code => resources[code].id === id);
            return [{ resource_id: id, resource_content_id: id, word_id: 7,
                language_name: resources[language].names[0], text: texts[language] }];
        },
    };
    const { server, refresh } = await startWebWordMeanings({
        directory, siteOrigin, port: 0, host: '127.0.0.1',
        getClient: async () => source,
        reference: { '1:2:1': 'الْحَمْدُ', '1:2:2': 'لِلَّهِ' },
    });
    try {
        await refresh();
        const address = `http://127.0.0.1:${server.address().port}`;
        const request = (path, origin = siteOrigin) => fetch(address + path, { headers: { Origin: origin } });
        assert.deepEqual(synced, [
            ['quran_core', 1], ['word_by_word_translations', 555],
            ['word_by_word_translations', 806], ['word_by_word_translations', 552],
        ]);
        for (const [language, meaning] of Object.entries(texts)) {
            const response = await request(`/reader/word-meaning/${language}/1/2/1`);
            assert.equal(response.headers.get('cache-control'), 'no-store');
            assert.equal(response.headers.get('access-control-allow-origin'), siteOrigin);
            assert.deepEqual(await response.json(), { language, location: '1:2:1', meaning });
        }
        assert.equal((await request('/reader/word-meaning/tr/1/2/2')).status, 404);
        assert.equal((await request('/reader/word-meaning/tr/1/2/9')).status, 404);
        assert.equal((await request('/word-meanings/tr')).status, 404);
        assert.equal((await request('/reader/word-meaning/tr/1/2/1', 'https://other.invalid')).status, 403);
    } finally {
        await new Promise((ready, failed) => server.close(error => error ? failed(error) : ready()));
        for (const file of await readdir(directory)) await unlink(join(directory, file));
        await rmdir(directory);
    }
});
