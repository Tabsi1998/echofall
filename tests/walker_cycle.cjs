// Video: Wächter läuft von der Seite gesehen durchs Bild (Schrittzyklus prüfen).
// node tests/walker_cycle.cjs <ausgabeordner> [profil]   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs; ffmpeg im PATH)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots',q=process.argv[3]||'hoch'
;(async()=>{
 fs.mkdirSync(out,{recursive:true})
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.goto(url+'/?dev=1&q='+q);await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.evaluate(()=>{window.ECHODEV.holdFlash(.4);window.ECHODEV.bot(1.8,-31,0);window.ECHODEV.cam(-6.5,-22,-Math.PI/2,.16)})
 await p.waitForTimeout(2500);const t0=Date.now()
 // 1,5 m/s entlang der Gleise, quer durchs Bild
 await p.evaluate(()=>new Promise(res=>{const t=performance.now();const f=()=>{const s=(performance.now()-t)/1000;window.ECHODEV.bot(1.8,-31+s*1.5,0);s<12?requestAnimationFrame(f):res()};f()}))
 await p.screenshot({path:path.join(out,'schritt-'+q+'.png')})
 const start=(t0-Date.now())/1000+12
 const video=p.video();await ctx.close();await b.close()
 const raw=await video.path(),final=path.join(out,'schrittzyklus-'+q+'.mp4')
 execFileSync('ffmpeg',['-v','error','-y','-sseof','-12.5','-i',raw,'-c:v','libx264','-crf','21','-pix_fmt','yuv420p','-an',final]);fs.unlinkSync(raw)
 console.log(errors.length?'FEHLER '+errors.join(' | '):'Video: '+final)
})()
