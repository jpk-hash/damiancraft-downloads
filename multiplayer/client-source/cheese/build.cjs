const esbuild = require('esbuild');
const fs = require('fs');
esbuild.buildSync({entryPoints:['main.js'],bundle:true,minify:true,format:'iife',outfile:'inline.js'});
fs.writeFileSync('../../../docs/cheese-heist/index.html',fs.readFileSync('page','utf8').replace('FONT',fs.readFileSync(require.resolve('@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2')).toString('base64')).replace('APP',()=>fs.readFileSync('inline.js','utf8')));
