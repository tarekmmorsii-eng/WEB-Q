import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import manifest from '../content/web-irab/v2/manifest.json';

const irabDirectory = 'data/ayah-irab/v2';

export function webIrabAssets(): Plugin {
    let root: string;
    let files: Map<string, string> | undefined;

    function load() {
        if (files) return files;
        const bytes = readFileSync(resolve(root, 'content/web-irab/v2/corpus.json.gz'));
        if (createHash('sha256').update(bytes).digest('hex') !== manifest.sha256) {
            throw new Error('The I’rab archive does not match its reviewed checksum.');
        }
        files = new Map(Object.entries(JSON.parse(gunzipSync(bytes).toString('utf8')) as Record<string, string>));
        if (files.size !== manifest.files || !files.has('catalog.json') ||
            JSON.parse(files.get('catalog.json')!).version !== manifest.version) {
            throw new Error('The I’rab archive does not match its catalog.');
        }
        return files;
    }

    return {
        name: 'web-irab-assets',
        configResolved(config) {
            root = config.root;
        },
        configureServer(server) {
            server.middlewares.use('/' + irabDirectory, (req, res, next) => {
                const name = req.url?.split('?')[0].replace(/^\//, '');
                if (!name || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
                const body = load().get(name);
                if (!body) return next();
                res.setHeader('Content-Type', name.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8');
                res.end(req.method === 'HEAD' ? undefined : body);
            });
        },
        generateBundle() {
            for (const [name, source] of load()) {
                this.emitFile({ type: 'asset', fileName: `${irabDirectory}/${name}`, source });
            }
        },
    };
}
