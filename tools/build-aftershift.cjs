// Static ESM release of the user's AFTERSHIFT 0.7.1 upload; no runtime CDN.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'multiplayer/client-source/aftershift');
const out = path.join(root, 'docs/aftershift');
fs.mkdirSync(path.join(out, 'src'), {recursive:true});
fs.cpSync(path.join(source, 'public'), out, {recursive:true});
for (const file of fs.readdirSync(path.join(source, 'src'))) {
  let text = fs.readFileSync(path.join(source, 'src', file), 'utf8');
  if (file === 'main.js') text = text.replace("import './style.css';\n", '');
  if (file === 'style.css') text = text.replace(/url\((['"]?)\//g, 'url($1../');
  text = text.replace(/import\.meta\.env\.BASE_URL/g, "new URL('../', import.meta.url).href")
    .replace(/import\.meta\.env\.VITE_SOLO_PREVIEW/g, "'false'")
    .replace(/import\.meta\.env\.VITE_WEBSITE_KIT/g, "'false'");
  fs.writeFileSync(path.join(out, 'src', file), text);
}
const map = {imports:{three:'./vendor/three/build/three.module.js','three/addons/':'./vendor/three/examples/jsm/'}};
const html = fs.readFileSync(path.join(source, 'index.html'), 'utf8')
  .replace('href="/mark.svg"', 'href="./mark.svg"')
  .replace('src="/src/main.js"', 'src="./src/main.js?v=071"')
  .replace('</head>', `<link rel="stylesheet" href="./src/style.css?v=071"><script type="importmap">${JSON.stringify(map)}</script></head>`);
fs.writeFileSync(path.join(out, 'index.html'), html);
const serverSource = path.join(root, 'multiplayer/games/aftershift/src');
for (const file of ['simulation.js','world.js','house-plans.js','navigation.js','operation.js','campaign.js'])
  fs.copyFileSync(path.join(source, 'src', file), path.join(serverSource, file));
console.log('Built AFTERSHIFT 0.7.1 static client and matching authoritative simulation.');
