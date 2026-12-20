const { buildSync } = require('esbuild'),
  fs = require('fs')
let read = (f) => fs.readFileSync(f, 'utf8'),
  fonts = '',
  icons = {}
for (let [name, p] of [
  ['Title', '@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal'],
  ['Game', '@fontsource/lilita-one/files/lilita-one-latin-400-normal'],
  ['Text', '@fontsource-variable/nunito/files/nunito-latin-wght-normal'],
]) {
  fonts +=
    '@font-face{font-family:' +
    name +
    ';font-weight:' +
    (name === 'Text' ? '200 1000' : '400') +
    ';src:url(data:font/woff2;base64,' +
    fs.readFileSync('node_modules/' + p + '.woff2').toString('base64') +
    ') format("woff2")}'
}
for (let i of 'shopping-cart play users-round store settings volume-2 volume-x maximize minimize pencil trophy gamepad-2 calendar-check x chevron-right chevron-left arrow-left minus plus check crown shirt badge-check music music-2 globe refresh-cw copy zap timer gift star rocket banana magnet shield ghost expand shuffle moon snowflake gauge sparkles apple move-up circle-dollar-sign pause log-out keyboard medal party-popper circle-help audio-lines lock-keyhole circle-user-round shopping-basket target wifi bolt mouse-pointer-2 camera flag route wrench'.split(
  ' ',
)) {
  let path = 'node_modules/lucide-static/icons/' + i + '.svg'
  if (!fs.existsSync(path)) {
    console.log('missing', i)
    continue
  }
  icons[i] = read(path)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace('stroke-width="2"', 'stroke-width="2.65"')
}
let js = buildSync({
  entryPoints: ['main.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'inline',
}).outputFiles[0].text
let html = read('index.tpl')
  .replace('FONTS', () => fonts)
  .replace('STYLES', () => read('style.css'))
  .replace('ICONS', () => JSON.stringify(icons))
  .replace('GAME', () => js.replace(/<\/script/gi, '<\\/script'))
let notices = [
  'three',
  'ws',
  'lucide-static',
  '@fontsource/luckiest-guy',
  '@fontsource/lilita-one',
  '@fontsource-variable/nunito',
]
  .map((n) => n + '\n\n' + read('node_modules/' + n + '/LICENSE'))
  .join('\n\n')
fs.writeFileSync('../../../docs/shopping-cart-chaos/THIRD-PARTY.txt', notices)
fs.writeFileSync(
  '../../../docs/shopping-cart-chaos/index.html',
  html.replace('</html>', () => '<!--\n' + notices.replaceAll('-->', '-- >') + '\n--></html>'),
)
buildSync({
  entryPoints: ['server.js'],
  bundle: true,
  platform: 'node',
  target: 'node18',
  outfile: '../../games/cart/server.cjs',
  external: ['bufferutil', 'utf-8-validate'],
})
