import { createConnection } from 'node:net';

let inProgress = 0;

/** A private loopback clamd instance is required; no files leave the portal host for scanning. */
export async function scanDocument(port: number, bytes: Uint8Array): Promise<'clean' | 'rejected' | 'unavailable'> {
    if (inProgress >= 4) return 'unavailable';
    inProgress++;
    try {
        const { promise, resolve } = Promise.withResolvers<'clean' | 'rejected' | 'unavailable'>();
        const socket = createConnection({ host: '127.0.0.1', port });
        let answer = '';
        const deadline = setTimeout(() => finish('unavailable'), 15_000);
        function finish(result: 'clean' | 'rejected' | 'unavailable') {
            clearTimeout(deadline);
            socket.destroy();
            resolve(result);
        }
        socket.on('error', () => finish('unavailable'));
        socket.once('close', () => finish('unavailable'));
        socket.on('data', (chunk: Buffer) => {
            if (answer.length + chunk.length > 1024) return finish('unavailable');
            answer += chunk.toString('utf8');
            if (!answer.endsWith('\0')) return;
            if (answer === 'stream: OK\0') finish('clean');
            else finish(/^stream: [^\0]+ FOUND\0$/.test(answer) ? 'rejected' : 'unavailable');
        });
        socket.once('connect', () => {
            socket.write('zINSTREAM\0');
            for (let start = 0; start < bytes.length; start += 65536) {
                const block = bytes.subarray(start, start + 65536);
                const size = Buffer.alloc(4);
                size.writeUInt32BE(block.length);
                socket.write(size);
                socket.write(block);
            }
            socket.write(Buffer.alloc(4));
        });
        return await promise;
    } finally { inProgress--; }
}
