import { expect, it } from 'vitest';
import { detailsSchema, readBody } from './input';

it('requires the named organizer fields and rejects data outside that contract', () => {
    const details = { fullName: 'Test Client', phone: '+1 555 0123', email: 'client@example.test', street: '123 Test St',
        city: 'Orem', region: 'UT', postalCode: '84058', filingStatus: 'Not sure', notes: '' };
    expect(detailsSchema.safeParse(details).success).toBe(true);
    expect(detailsSchema.safeParse({ ...details, email: 'not-email' }).success).toBe(false);
    expect(detailsSchema.safeParse({ ...details, filingStatus: '' }).success).toBe(false);
    expect(detailsSchema.safeParse({ ...details, ssn: 'synthetic' }).success).toBe(false);
});

it('enforces size limits on the streamed bytes without trusting Content-Length', async () => {
    const request = new Request('https://clients.example.test', { method: 'POST', body: new Uint8Array([1, 2, 3, 4]), headers: { 'Content-Length': '1' } });
    await expect(readBody(request, 3)).rejects.toMatchObject({ status: 413 });
    const exact = new Request('https://clients.example.test', { method: 'POST', body: new Uint8Array([1, 2, 3]) });
    await expect(readBody(exact, 3)).resolves.toEqual(Buffer.from([1, 2, 3]));
});
