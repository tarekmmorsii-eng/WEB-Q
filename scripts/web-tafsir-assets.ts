import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import catalog from '../constants/webTafsirEditions.json';

const directory = 'data/guide-tafsir/v2';
const publicEditions = new Set(['ar', 'en']);

export function webTafsirAssets(): Plugin {
    let root: string;
    let publicDir: string;
    return {
        name: 'web-tafsir-assets',
        apply: 'build',
        configResolved(config) {
            root = config.root;
            publicDir = config.publicDir;
        },
        generateBundle() {
            for (const { language, sha256 } of catalog) {
                const fileName = `${directory}/${language}.json`;
                const inPublic = publicEditions.has(language);
                const source = inPublic
                    ? readFileSync(resolve(publicDir, fileName))
                    : gunzipSync(readFileSync(resolve(root, 'content/web-tafsir/v2', `${language}.json.gz`)));

                if (createHash('sha256').update(source).digest('hex') !== sha256) {
                    this.error(`Tafsir edition ${language} does not match the reviewed catalog.`);
                }
                if (!inPublic) this.emitFile({ type: 'asset', fileName, source });
            }

            this.emitFile({
                type: 'asset',
                fileName: `${directory}/local-editions.json`,
                source: JSON.stringify(catalog.map(edition => edition.language)),
            });
        },
    };
}
