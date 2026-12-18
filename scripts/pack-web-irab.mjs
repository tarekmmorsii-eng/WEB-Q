import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const source = resolve(process.argv[2] ?? 'public/data/ayah-irab/v2');
const output = resolve('content/web-irab/v2');
const assetName = /^(catalog\.json|LICENSE-(Quranpedia\.md|Treebank\.txt)|ayahs\/\d+\.json|books\/\d+\/\d+\.json)$/;

async function collect(directory = '') {
    const entries = await readdir(join(source, directory), { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
        const name = directory ? `${directory}/${entry.name}` : entry.name;
        if (entry.isDirectory()) files.push(...await collect(name));
        else {
            assert.ok(entry.isFile() && assetName.test(name), `Unexpected I’rab asset ${name}`);
            files.push(name);
        }
    }
    return files;
}

const files = Object.create(null);
for (const name of (await collect()).sort()) files[name] = await readFile(join(source, name), 'utf8');
for (const name of ['LICENSE-Quranpedia.md', 'LICENSE-Treebank.txt']) assert.ok(files[name], name);
const catalog = JSON.parse(files['catalog.json']);
assert.match(catalog.version, /^\d{4}-\d{2}-\d{2}$/);
assert.equal(catalog.books.length, 5);
const ids = new Set(catalog.books.map(book => book.id));
assert.equal(ids.size, 5);
const quran = JSON.parse(await readFile('public/quran.json', 'utf8')).data;
let verses = 0;
for (const chapter of quran.surahs) {
    const rows = JSON.parse(files[`ayahs/${chapter.number}.json`]);
    const books = new Map();
    assert.equal(Object.keys(rows).length, chapter.ayahs.length, `Verse count for surah ${chapter.number}`);
    for (const { numberInSurah } of chapter.ayahs) {
        const row = rows[numberInSurah];
        assert.ok(row?.words?.length && row.bookIds?.length, `I’rab for verse ${chapter.number}:${numberInSurah}`);
        for (const id of row.bookIds) {
            assert.ok(ids.has(id), 'Catalog entry for book ' + id);
            if (!books.has(id)) books.set(id, JSON.parse(files[`books/${id}/${chapter.number}.json`]));
            const { ayahs, passages } = books.get(id);
            const section = ayahs[numberInSurah];
            assert.ok(section?.pages?.length, `Book ${id}, verse ${chapter.number}:${numberInSurah}`);
            assert.ok([...section.pages, ...section.grammar].every(index => (
                Number.isInteger(index) && index >= 0 && index < passages.length && passages[index].text
            )), `Passage index in book ${id}, verse ${chapter.number}:${numberInSurah}`);
        }
        verses++;
    }
}
assert.equal(verses, 6236);

const bytes = gzipSync(JSON.stringify(files), { level: 9 });
const manifest = {
    version: catalog.version,
    files: Object.keys(files).length,
    verses,
    sha256: createHash('sha256').update(bytes).digest('hex'),
};
await mkdir(output, { recursive: true });
await writeFile(join(output, 'corpus.json.gz'), bytes);
await writeFile(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(manifest);
