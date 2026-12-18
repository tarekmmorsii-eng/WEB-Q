import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { isLoopbackAddress, localWordMeaningLanguages } from '../services/localWordMeaningPreview';
import { readBetaWordMeaningPack } from './beta-word-meaning-pack';

async function start() {
    const directory = process.env.MUSHAF_LOCAL_WORD_DIRECTORY;
    const port = Number(process.env.MUSHAF_LOCAL_WORD_PORT);
    const reader = new URL(process.env.MUSHAF_LOCAL_WORD_READER ?? '');
    if (!directory || !isAbsolute(directory) || !Number.isInteger(port) || port < 1 || port > 65535
        || reader.protocol !== 'http:' || !reader.port || !isLoopbackAddress(reader.hostname)) {
        throw new Error('Expected an absolute Beta file path and a loopback preview address.');
    }

    const address = '127.0.0.1';
    const allowedOrigins = new Set([`http://${address}:${reader.port}`, `http://localhost:${reader.port}`]);
    const endpoints = new Map(await Promise.all(localWordMeaningLanguages.map(async language => {
        const pack = await readBetaWordMeaningPack(language, async filename =>
            Uint8Array.from(await readFile(join(directory, filename))).buffer);
        return [`/word-meanings/${language}`, JSON.stringify(pack)] as const;
    })));

    const server = createServer((request, response) => {
        const origin = request.headers.origin;
        const body = endpoints.get(request.url ?? '');
        if (request.method !== 'GET' || request.headers.host !== `${address}:${port}`
            || !origin || !allowedOrigins.has(origin) || !body) {
            response.writeHead(404, { 'Cache-Control': 'no-store' }).end();
            return;
        }
        response.writeHead(200, {
            'Access-Control-Allow-Origin': origin,
            'Cache-Control': 'no-store',
            'Content-Type': 'application/json; charset=utf-8',
            'Vary': 'Origin',
            'X-Content-Type-Options': 'nosniff',
        }).end(body);
    });
    server.listen(port, address, () => console.log(`Local Beta word meanings on http://${address}:${port}`));
}

void start().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
