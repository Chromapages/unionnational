import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import path from 'node:path';

test('canonical checking excludes preview declarations even after Next adds their include paths', () => {
    const root = process.cwd();
    const config = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile);
    assert.equal(config.error, undefined);
    config.config.include.push('.next-unt-preview-3019/dev/types/**/*.ts', 'next-env.d.ts');
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
    assert.equal(parsed.errors.length, 0);
    assert.ok(parsed.fileNames.some(file => file.endsWith('/src/next-types.d.ts')));
    assert.ok(parsed.fileNames.some(file => file.endsWith('/next.config.ts')));
    for (const name of ['routes.d.ts', 'validator.ts', 'root-params.d.ts']) {
        assert.ok(parsed.fileNames.some(file => file.endsWith(`/.next/types/${name}`)),
            `Missing canonical ${name}; run npm run typecheck first`);
    }
    assert.ok(!parsed.fileNames.some(file => /\/\.next-[^/]+\//.test(file) || file.endsWith('/next-env.d.ts') || file.includes('/.next/dev/')));
});
