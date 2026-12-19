import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] ?? join(root, 'public/data/ayah-irab/v2'));
const cachedOnly = process.argv.includes('--cached', 3);
const sourceCache = join(root, 'artifacts/ayah-irab-sources');
const publisher = 'https://quranpedia.net/dumps/';
const ids = [1772, 309, 180, 316, 318];
const syntaxFile = 'syntax.json.gz';
const catalogFile = 'manifest.json';
const jadwalSupplement = JSON.parse(await readFile(new URL('./ayah-irab-jadwal-supplement.json', import.meta.url), 'utf8'));
const ayahMarker = /^\[\s*سورة [^\n\]]+?:\s*(?:آية|الآيات)\s*([٠-٩0-9]+)(?:\s*(?:إلى|الى|[-–])\s*([٠-٩0-9]+))?[^\n\]]*\]/u;
const grammarHeading = /^الإعراب\s*[:：]?$/u;
const subsequentHeading = /^(?:الصرف|البلاغة|الفوائد|اللغة|المفردات|الفائدة)\s*[:：]?$/u;

async function download(url) {
    if (cachedOnly) throw new Error('Use the reviewed local download cache.');
    const response = await fetch(url, { signal: AbortSignal.timeout(35000) });
    if (!response.ok) throw new Error(`${response.status} while retrieving ${url}`);
    return Buffer.from(await response.arrayBuffer());
}

async function getManifest() {
    try {
        const bytes = await download(publisher + catalogFile);
        const data = JSON.parse(bytes);
        assert.match(data.version, /^\d{4}-\d{2}-\d{2}$/);
        await writeFile(join(sourceCache, catalogFile), bytes);
        return data;
    } catch (error) {
        const data = JSON.parse(await readFile(join(sourceCache, catalogFile), 'utf8'));
        console.warn(`Using checked local manifest version ${data.version}: ${error.message}`);
        return data;
    }
}

async function checkedDump(file, manifest) {
    const entry = manifest.files[file] ?? manifest.files.find?.(row => row.name === file);
    assert.ok(entry?.sha256, `Missing publisher checksum for ${file}`);
    const path = join(sourceCache, file);
    const matches = bytes => bytes.length === entry.bytes && createHash('sha256').update(bytes).digest('hex') === entry.sha256;
    let bytes = await readFile(path).catch(() => null);
    if (!bytes || !matches(bytes)) {
        bytes = await download(publisher + file);
        assert.ok(matches(bytes), `Publisher checksum mismatch: ${file}`);
        await writeFile(path, bytes);
    }
    return JSON.parse(gunzipSync(bytes));
}

async function copyNotice(name, url) {
    const local = join(sourceCache, name);
    const bytes = await download(url).then(async content => {
        await writeFile(local, content);
        return content;
    }).catch(() => readFile(local));
    await writeFile(join(output, name), bytes);
}

function plain(html) {
    const entities = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", laquo: '«', raquo: '»', ndash: '–', mdash: '—' };
    return html
        .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\1\s*>/gi, '')
        .replace(/\\r\\n|\\[rn]|\r\n?/g, '\n')
        .replace(/<\/?(?:br|p|div|tr|table|li|h[1-6])\b[^>]*>/gi, '\n')
        .replace(/<\/?(?:td|th)\b[^>]*>/gi, ' ')
        .replace(/<[^>]*>/g, '')
        .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
            if (entity[0] !== '#') return entities[entity] ?? match;
            const radix = entity[1].toLowerCase() === 'x' ? 16 : 10;
            const number = parseInt(entity.slice(radix === 16 ? 2 : 1), radix);
            return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
        })
        .replace(/[^\S\n]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{2,}/g, '\n')
        .trim();
}

function numberFromArabic(value) {
    return Number(value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660)));
}

function printedPassages(content, ayah) {
    const pages = content.map(item => ({
        part: String(item.part ?? ''), page: Number(item.page) || 0, text: plain(item.text ?? ''),
    })).filter(item => item.text);
    const lines = pages.flatMap((page, pageIndex) => page.text.split('\n').map(text => ({ pageIndex, text })));
    const boundary = lines.map(({ text }) => ayahMarker.exec(text));
    const exactStart = boundary.findIndex(match => match && !match[0].includes('الآيات') && numberFromArabic(match[1]) === ayah);
    const sharedStart = boundary.findIndex(match => match?.[2] && numberFromArabic(match[1]) <= ayah && numberFromArabic(match[2]) >= ayah);
    const start = exactStart >= 0 ? exactStart : sharedStart;
    let finish = lines.length;
    if (start >= 0) {
        const next = boundary.findIndex((match, index) => match && index > start);
        if (next >= 0) finish = next;
    }

    function group(from, to) {
        const grouped = new Map();
        for (const { pageIndex, text } of lines.slice(from, to)) {
            if (!grouped.has(pageIndex)) grouped.set(pageIndex, []);
            grouped.get(pageIndex).push(text);
        }
        return Array.from(grouped, ([index, texts]) => ({ ...pages[index], text: texts.join('\n').trim() }))
            .filter(page => page.text);
    }

    const full = start >= 0 ? group(start, finish) : pages;
    const grammarStart = start >= 0 ? lines.findIndex(({ text }, index) => index > start && index < finish && grammarHeading.test(text)) : -1;
    let grammar = [];
    if (grammarStart >= 0) {
        const end = lines.findIndex(({ text }, index) => index > grammarStart && index < finish && subsequentHeading.test(text));
        grammar = group(grammarStart + 1, end >= 0 ? end : finish);
    }
    return { full, grammar, scoped: exactStart >= 0 };
}

function equivalentSpellings(value) {
    const text = value.normalize('NFKD').replace(/ٱ/gu, 'ا');
    const strip = spelling => spelling.replace(/ى/gu, 'ي').replace(/[\p{M}\p{Cf}\sـء]/gu, '');
    const expanded = text.replace(/[وى][\p{M}]*ٰ/gu, 'ا').replace(/ٰ/gu, 'ا');
    return [strip(text), strip(expanded)];
}

const basmala = equivalentSpellings('بسم الله الرحمن الرحيم')[0];
function matchCanonicalWords(text, sourceWords, surah, ayah) {
    const canonical = text.trim().split(/\s+/u).filter(token => /\p{L}/u.test(token));
    if (surah !== 1 && ayah === 1 && equivalentSpellings(canonical.slice(0, 4).join(' ')).includes(basmala)) {
        canonical.splice(0, 4);
    }
    const matched = [];
    let cursor = 0;
    for (const word of sourceWords) {
        const keys = equivalentSpellings(word.text);
        let width = 0;
        for (let span = 1; span <= 3 && cursor + span <= canonical.length; span++) {
            if (equivalentSpellings(canonical.slice(cursor, cursor + span).join(' ')).some(spelling => keys.includes(spelling))) {
                width = span;
                break;
            }
        }
        if (!width) return null;
        matched.push(canonical.slice(cursor, cursor + width).join(' '));
        cursor += width;
    }
    return cursor === canonical.length ? matched : null;
}

function projectWords(row, text) {
    const byPosition = new Map();
    for (const sentence of row.syntax?.sentences ?? []) {
        for (const word of sentence.words) {
            if (word.number > 0 && word.text) byPosition.set(word.number, word);
        }
    }
    const sourceWords = Array.from(byPosition.values()).sort((a, b) => a.number - b.number);
    assert.ok(sourceWords.length, `Missing syntax at ${row.surah}:${row.ayah}`);
    const canonicalWords = matchCanonicalWords(text, sourceWords, row.surah, row.ayah);
    const words = sourceWords.map(({ number, text, tokens }, index) => {
        const details = new Set();
        const links = new Map();
        for (const token of tokens) {
            const label = [token.pos, token.rel_ar].filter(Boolean).join(' · ');
            if (label) details.add(tokens.length > 1 ? `«${token.text}» ${label}` : label);
            const head = token.head;
            if (head?.surah === row.surah && head.ayah === row.ayah && head.word !== number &&
                byPosition.has(head.word) && token.rel_ar) {
                links.set(`${head.word}:${token.rel_ar}`, { position: head.word, label: token.rel_ar });
            }
        }
        return { position: number, text: canonicalWords?.[index] ?? text, details: [...details], relations: [...links.values()] };
    });
    return { words, sourceSpelling: !canonicalWords };
}

async function save(relative, data) {
    const path = join(output, relative);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(data));
}

const quran = JSON.parse(await readFile(join(root, 'public/quran.json'), 'utf8')).data.surahs;
const verses = new Map(quran.flatMap(surah => surah.ayahs.map(ayah => [`${surah.number}:${ayah.numberInSurah}`, ayah.text])));
await mkdir(sourceCache, { recursive: true });
await mkdir(output, { recursive: true });
const manifest = await getManifest();
assert.ok(ids.every(id => !(manifest.removed_books ?? []).some(book => Number(book.id ?? book) === id)));
const bookFiles = ids.map(id => `e3rab-book-${id}.json.gz`);
const [syntax, ...books] = await Promise.all([syntaxFile, ...bookFiles].map(name => checkedDump(name, manifest)));
const chapters = quran.map(() => ({}));
const catalog = books.map(({ book }, index) => ({ id: ids[index], title: book.name, author: book.author?.ar_name ?? book.author?.full_name ?? '' }));
assert.ok(catalog.every(book => book.title && book.author), 'Missing publisher book credits');

for (const row of syntax.data) {
    const key = `${row.surah}:${row.ayah}`;
    assert.ok(verses.has(key), `Unknown syntax verse ${key}`);
    const text = verses.get(key);
    assert.ok(!chapters[row.surah - 1][row.ayah], `Duplicate syntax verse ${key}`);
    chapters[row.surah - 1][row.ayah] = { ...projectWords(row, text), bookIds: [] };
}

const counts = [];
for (let index = 0; index < books.length; index++) {
    const id = ids[index];
    const bySurah = quran.map(() => ({ ayahs: {}, passages: [], interned: new Map() }));
    const publisherAyahs = books[index].ayahs;
    const publisherKeys = new Set(publisherAyahs.map(({ surah, ayah }) => `${surah}:${ayah}`));
    const missingAyahs = id === 1772
        ? jadwalSupplement.filter(({ surah, ayah }) => !publisherKeys.has(`${surah}:${ayah}`))
        : [];
    let count = 0;
    for (const { surah, ayah, content, reviewedGrammar, sourceUrl } of [...publisherAyahs, ...missingAyahs]) {
        const holder = bySurah[surah - 1];
        const chapterEntry = chapters[surah - 1][ayah];
        assert.ok(chapterEntry, `Book ${id} references unknown verse ${surah}:${ayah}`);
        const { full, grammar, scoped } = reviewedGrammar
            ? { full: reviewedGrammar, grammar: reviewedGrammar, scoped: true }
            : printedPassages(content, ayah);
        if (!full.length) continue;
        assert.ok(!holder.ayahs[ayah], `Duplicate book location ${id} ${surah}:${ayah}`);
        const indexes = pages => pages.map(page => {
            const key = JSON.stringify(page);
            if (!holder.interned.has(key)) {
                holder.interned.set(key, holder.passages.length);
                holder.passages.push(page);
            }
            return holder.interned.get(key);
        });
        holder.ayahs[ayah] = { pages: indexes(full), grammar: indexes(id === 1772 ? grammar : []), scoped, sourceUrl };
        chapterEntry.bookIds.push(id);
        count += 1;
    }
    counts.push(count);
    await Promise.all(bySurah.map(({ ayahs, passages }, index) =>
        passages.length ? save(`books/${id}/${index + 1}.json`, { ayahs, passages }) : null));
}
const entries = chapters.flatMap(chapter => Object.values(chapter));
assert.equal(entries.length, verses.size, 'Syntax verse coverage differs from the bundled Mushaf');
assert.ok(entries.every(entry => entry.bookIds.length), 'A bundled verse has no documented book passage');
assert.equal(counts[0], verses.size, 'The default Jadwal reference must cover every verse');
await Promise.all([
    ...chapters.map((chapter, index) => save(`ayahs/${index + 1}.json`, chapter)),
    save('catalog.json', { version: manifest.version, books: catalog }),
    copyNotice('LICENSE-Quranpedia.md', publisher + 'LICENSE.md'),
    copyNotice('LICENSE-Treebank.txt', 'https://raw.githubusercontent.com/NoorBayan/Quranic/main/LICENSE'),
]);
console.log(`I'rab release ${manifest.version}: ${entries.length} verses; book coverage ${counts.join(', ')}; ${entries.filter(entry => entry.sourceSpelling).length} word views use source spelling.`);
