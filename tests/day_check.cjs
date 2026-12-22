// Zeitraffer eines ganzen Tages (#39) plus Wetterwechsel als Video und Bilder, Blick vom Bahnsteig über Gleise, Wald, Ort und Berge.
// node tests/day_check.cjs <ausgabeordner>   (ECHOFALL_URL, PW_PATH wie bei tests/tour.cjs; ECHOFALL_DAY = Sekunden je Tag, Standard 96)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:3100'
const day=+(env('DAY')||96)
const out=process.argv[2]||'day';fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage(),log=[],errors=[],t0=Date.now() // Zeiten im Protokoll = Sekunden im Video
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 const sky=(h,k,d)=>p.evaluate(([h,k,d])=>window.ECHODEV.sky(h??undefined,k??undefined,d??undefined),[h,k,d])
 const shot=async n=>{const at=((Date.now()-t0)/1000).toFixed(2);await p.screenshot({path:path.join(out,n+'.png')});const w=await sky();log.push(at+' s '+n+' '+w.hour.toFixed(2)+' Uhr '+w.kind+' Regen '+w.rain.toFixed(2)+' Dunst '+w.fog.toFixed(2))}
 await p.goto(url+'/?dev=1');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForTimeout(4000)
 // Südende des Bahnsteigs, Blick nach Norden auf Ort und Kirchturm; Wächter steht still im Gleisfeld, der Spieler ist unsichtbar für ihn
 const look=()=>p.evaluate(()=>{const D=window.ECHODEV;D.me({shield:1e9});D.bot(1.8,-22,0);D.cam(-4.3,23.2,0,.05);D.lookAt(40,14,-120)})
 await look()
 // 1) Ein Tag im Zeitraffer ab Mitternacht, klar, damit man Sterne, Morgenrot, Tag, Abendrot sieht
 await sky(0,'clear',day)
 for(let h=0;h<24;h+=2){await p.waitForFunction(h=>{const w=window.ECHODEV.sky();return w.hour>=h&&w.hour<h+1.5},h,{timeout:day*1000});await look();await shot('tag-'+String(h).padStart(2,'0'))}
 // 2) Wetter nacheinander am Nachmittag, je ein Bild nach dem Übergang (Zeit läuft langsam weiter)
 await sky(15,'clear',2880*4)
 for(const k of ['clear','cloudy','rain','storm','fog']){await sky(undefined,k);await look();await p.waitForTimeout(2500);await shot('wetter-'+k)}
 // 3) Gewitter in der Dämmerung mit Blitz (Lichtwirkung auf Szene, Berge und Wolken)
 await sky(18.8,'storm');await look();await p.waitForTimeout(1500)
 await p.evaluate(()=>window.ECHODEV.strike(1));await p.waitForTimeout(60);await shot('blitz')
 await p.waitForTimeout(3000)
 // 4) Vergleichsbilder Wald (#38): Nadelbäume nah, Übergangsgürtel, Gleisbewuchs; Normalfall (Dämmerung, Regen)
 await sky(18.8,'rain',2880)
 for(const [n,x,z,tx,ty,tz] of [['wald-nah',18,-6,24,6,-14],['wald-rand',10,30,30,8,60],['gleisgras',4.5,10,4.5,-.6,0]]){
  await p.evaluate(([x,z,tx,ty,tz])=>{const D=window.ECHODEV;D.cam(x,z,0,0);D.lookAt(tx,ty,tz)},[x,z,tx,ty,tz]);await p.waitForTimeout(1500);await shot(n)
 }
 log.push('Leistung '+JSON.stringify(await p.evaluate(()=>window.ECHODEV.info())))
 await ctx.close();await b.close()
 console.log(log.join('\n'));console.log('Video:',fs.readdirSync(out).filter(f=>f.endsWith('.webm')).join(', '));console.log('Fehler:',JSON.stringify(errors))
 process.exitCode=errors.length?1:0
})()
