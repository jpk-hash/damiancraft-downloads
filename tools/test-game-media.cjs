// Validate catalog assets and decode every preview through the actual portal.
// Full-range JPEG-derived H.264 is reported as yuvj420p; both formats are 4:2:0.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'../docs'),ASSETS=path.join(ROOT,'site-assets'),BASE='https://jpk-hash.github.io/damiancraft-downloads/';
const games=JSON.parse(fs.readFileSync(path.join(ASSETS,'games.json'))).games,previewGames=games.filter(g=>g.preview);
for(const g of games){
 assert(/^covers-v[34567]\//.test(g.image));
 assert(fs.statSync(path.join(ASSETS,g.image)).size<230*1024,`${g.id}: logo size`);
 if(!g.preview){assert(g.external,`${g.id}: local games need gameplay previews`);assert(!g.previewLarge);continue;}
 for(const [key,width] of [['preview',640],['previewLarge',960]]){
  const file=path.join(ASSETS,g[key]);
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8'}));
  assert.equal(probe.streams.length,1,`${g.id}: silent video only`);
  const v=probe.streams[0];assert.equal(v.codec_name,'h264');assert.equal(v.width,width);assert.equal(v.height,width*9/16);assert.equal(v.avg_frame_rate,'30/1');assert(['yuv420p','yuvj420p'].includes(v.pix_fmt));if(v.pix_fmt==='yuvj420p')assert.equal(v.color_range,'pc');
  assert(Number(probe.format.duration)>=3.7&&Number(probe.format.duration)<=6.1,`${g.id}: duration ${probe.format.duration}`);
  assert(fs.statSync(file).size<1250*1024,`${g.id}: preview byte budget`);
  const bytes=fs.readFileSync(file);assert(bytes.indexOf(Buffer.from('moov'))<bytes.indexOf(Buffer.from('mdat')),`${g.id}: fast-start metadata`);
  const lines=execFileSync('ffmpeg',['-v','error','-i',file,'-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(l=>l&&!l.startsWith('#'));
  const unique=new Set(lines.map(l=>l.split(',').at(-1).trim()));assert(unique.size>lines.length*.8,`${g.id}: real moving frames`);
 }
}
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const p=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(BASE+'**',r=>r.fulfill({path:path.join(ROOT,new URL(r.request().url()).pathname.replace('/damiancraft-downloads/',''))}));
 await p.route('http://127.0.0.1:8791/**',r=>r.fulfill({path:ROOT+'/index.html',contentType:'text/html'}));
 await p.goto('http://127.0.0.1:8791/');await p.waitForFunction(()=>document.body.dataset.catalogReady==='1');await p.locator('.sidebar [data-filter="all"]').click();await p.mouse.move(0,0);
 for(const g of previewGames){
  const card=p.locator(`[data-game="${g.id}"]`);await card.scrollIntoViewIfNeeded();await card.locator('[data-preview]').dispatchEvent('click');
  await p.waitForFunction(id=>document.querySelector(`[data-game="${id}"]`).classList.contains('is-previewing'),g.id);
  // Let the first-frame transition settle, then measure sustained playback.
  await p.waitForTimeout(400);
  const baseline=await card.locator('video').evaluate(v=>{const q=v.getVideoPlaybackQuality();return{total:q.totalVideoFrames,dropped:q.droppedVideoFrames}});
  await p.waitForTimeout(2400);
  const playback=await card.locator('video').evaluate(v=>{const q=v.getVideoPlaybackQuality();return{width:v.videoWidth,time:v.currentTime,muted:v.muted,paused:v.paused,total:q.totalVideoFrames,dropped:q.droppedVideoFrames}});
  assert.equal(playback.width,640);assert(playback.muted&&!playback.paused&&playback.time>1.5&&playback.total>=50);assert((playback.dropped-baseline.dropped)/Math.max(1,playback.total-baseline.total)<.1,`${g.id}: dropped frames ${JSON.stringify(playback)}`);
  assert.equal(await p.locator('.is-previewing').count(),1);assert(await p.locator('video[src]').count()<=3);
  await card.locator('[data-preview]').dispatchEvent('click');console.log('PASS',g.id,JSON.stringify(playback));
 }
 await p.setViewportSize({width:1920,height:1080});await p.locator('.sidebar [data-filter="party"]').click();await p.mouse.move(0,0);
 const wide=p.locator('[data-game="fang-mich"]');await wide.locator('[data-preview]').dispatchEvent('click');
 await p.waitForFunction(()=>document.querySelector('[data-game="fang-mich"] video').videoWidth===960);
 await p.waitForTimeout(800);assert(await wide.locator('video').evaluate(v=>v.currentTime>.5&&!v.paused&&v.muted));
 console.log('PASS large cards select and play the 960-pixel version');
 assert.equal(errors.length,0);console.log(`${games.length} covers and ${previewGames.length*2} preview files verified; ${previewGames.length} portal videos decode smoothly, stay muted and obey the cache limit.`);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
