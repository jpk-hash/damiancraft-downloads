const fs=require('fs'),esbuild=require('esbuild');
const root=require('path').resolve(__dirname,'../../..');
esbuild.buildSync({entryPoints:['src/account.js'],bundle:true,minify:true,format:'esm',target:'es2020',legalComments:'eof',outfile:root+'/site-assets/account-v1.js'});
fs.copyFileSync('src/account.css',root+'/site-assets/account-v1.css');
