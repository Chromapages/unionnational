import { createServer, type AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { scanDocument } from './scanner';

it.each([
    ['stream: OK\0', 'clean'], ['stream: Synthetic FOUND\0', 'rejected'], ['stream: size limit exceeded. ERROR\0', 'unavailable'],
] as const)('recognizes the clamd response %j without failing open', async (reply, expected) => {
    const document = Buffer.from('%PDF-1.7 synthetic');
    const frame = Buffer.alloc(4);
    frame.writeUInt32BE(document.length);
    const wire = Buffer.concat([Buffer.from('zINSTREAM\0'), frame, document, Buffer.alloc(4)]);
    let actual = Buffer.alloc(0);
    const server = createServer((socket) => socket.on('data', (data) => {
        actual = Buffer.concat([actual, data]);
        if (actual.length >= wire.length) socket.end(reply);
    }));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
        await expect(scanDocument((server.address() as AddressInfo).port, document)).resolves.toBe(expected);
        expect(actual).toEqual(wire);
    } finally { await new Promise<void>((resolve) => server.close(() => resolve())); }
});
