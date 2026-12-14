// Prüft im Browser: vom Bahnsteig ins Gleisfeld fallen, ohne Sprung an der Kante hängen, mit Leertaste zurück.
// node tests/jump_check.cjs [ausgabeordner]   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const path=require('node:path'),fs=require('node:fs')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:1280,height:720}});const errors=[];p.on('pageerror',e=>errors.push(e.message))
 let fail=0;const ok=(name,good,info)=>{console.log((good?'OK   ':'FEHLER ')+name,JSON.stringify(info));if(!good)fail++}
 await p.goto(url+'/?dev=1&q=niedrig');await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 const st=()=>p.evaluate(()=>window.ECHODEV.state()),hold=async(keys,ms)=>{for(const k of keys)await p.keyboard.down(k);await p.waitForTimeout(ms);for(const k of keys)await p.keyboard.up(k);await p.waitForTimeout(500)}
 await p.evaluate(()=>window.ECHODEV.bot(12,-36,0))
 await p.evaluate(()=>window.ECHODEV.cam(-4.6,3,-Math.PI/2,0));await p.waitForTimeout(400)
 await hold(['KeyW'],1500);let s=await st();ok('vom Bahnsteig ins Gleisfeld gelaufen',s.x>-2.6&&s.y<-.7,s)
 if(out){fs.mkdirSync(out,{recursive:true});await p.screenshot({path:path.join(out,'auf-den-gleisen.png')})}
 await p.evaluate(()=>window.ECHODEV.cam(-2,3,Math.PI/2,0));await p.waitForTimeout(600)
 await hold(['KeyW'],1200);s=await st();ok('ohne Sprung hält die Kante auf',s.x>-3.3&&s.y<-.7,s)
 await hold(['KeyW','Space'],1500);s=await st();ok('mit Leertaste zurück auf den Bahnsteig',s.x<-3.4&&s.y>-.01,s)
 await p.keyboard.down('Space');let top=0;for(let i=0;i<12;i++){await p.waitForTimeout(40);top=Math.max(top,(await st()).y)}await p.keyboard.up('Space')
 ok('Sprung auf der Stelle hebt ab',top>.4&&top<1,{top})
 ok('keine Fehler, Spiel läuft weiter',errors.length===0&&await p.locator('#hud').isVisible(),errors)
 await b.close();console.log(fail?'FEHLER: '+fail:'Alles OK');process.exit(fail?1:0)
})()
