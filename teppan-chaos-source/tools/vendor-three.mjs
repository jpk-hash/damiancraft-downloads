// Copies the three.js build files we need into ./vendor (run after `npm install`), minified with esbuild
// (whitespace/identifiers only, still plain ES modules: three.module.js keeps importing ./three.core.js).
// The minified files are committed, so deploying stays a plain upload with no build step.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'three');
const out = join(root, 'vendor');
mkdirSync(out, { recursive: true });
let esbuild = null;
try { esbuild = await import('esbuild'); } catch (_) { console.warn('esbuild not installed: copying unminified files'); }
for (const f of ['three.module.js', 'three.core.js']) {
  const code = readFileSync(join(src, 'build', f), 'utf8');
  if (esbuild) {
    const r = await esbuild.transform(code, { minify: true, format: 'esm', target: 'es2020', legalComments: 'inline' });
    writeFileSync(join(out, f), r.code);
    console.log('minified', 'build/' + f, '->', 'vendor/' + f, `(${Math.round(code.length / 1024)} -> ${Math.round(r.code.length / 1024)} KB)`);
  } else {
    copyFileSync(join(src, 'build', f), join(out, f));
    console.log('copied', 'build/' + f, '->', 'vendor/' + f);
  }
}
copyFileSync(join(src, 'LICENSE'), join(out, 'LICENSE-three.txt'));
