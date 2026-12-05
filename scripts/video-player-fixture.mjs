// Local component proof only; this does not add a website route or load .env files.
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const root = process.cwd();
const server = await createServer({
    configFile: false,
    envDir: false,
    root: path.join(root, 'scripts/fixtures/video-player'),
    plugins: [react()],
    resolve: { alias: { '@': path.join(root, 'src') } },
    css: { postcss: { plugins: [] } },
    server: { host: '127.0.0.1', port: 3027, strictPort: true, fs: { allow: [root] } },
});
await server.listen();
console.log('Synthetic VideoPlayer fixture: http://127.0.0.1:3027');
