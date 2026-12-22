// Draisine im Browser (#51) als Video plus Bilder: aufsteigen, nach Norden pumpen, Wächter hört sie, Prellbock, absteigen.
// node tests/cart_check.cjs <ausgabeordner>   (Server muss laufen; ECHOFALL_URL, PW_PATH wie bei tests/tour.cjs)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171'
const out=process.argv[2]||'cart';fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage(),log=[],errors=[],t0=Date.now() // Zeiten im Protokoll = Sekunden im Video
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 let fail=0;const ok=(name,good,info)=>{console.log((good?'OK   ':'FEHLER ')+name,JSON.stringify(info));if(!good)fail++}
 const state=()=>p.evaluate(()=>window.ECHODEV?.state?.())
 const shot=async n=>{const at=((Date.now()-t0)/1000).toFixed(2);await p.screenshot({path:path.join(out,n+'.png')});log.push(at+' s '+n+' '+JSON.stringify(await state()))}
 const until=async(f,ms=8000)=>{const t=Date.now();let s=await state();while(!f(s)&&Date.now()-t<ms){await p.waitForTimeout(20);s=await state()}return f(s)}
 const heard=()=>p.evaluate(()=>{const l=ECHODEV.audio.dev.played();ECHODEV.audio.dev.forget();return l})
 await p.goto(url+'/?dev=1');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForTimeout(3000)
 // Wächter auf Streife weiter nördlich am Gleis, damit er die Fahrt hören kann
 await p.evaluate(()=>{ECHODEV.bot(8,-6,Math.PI,true)})
 // neben die Draisine stellen (Gleis 2 bei x 4,5, Draisine am Südende), Blick nach Norden
 await p.evaluate(()=>ECHODEV.cam(3.1,28,0,-.05));await p.waitForTimeout(600)
 let s=await state();ok('Hinweis zum Aufsteigen',/Draisine/i.test(s.prompt),s.prompt);await shot('01-neben-der-draisine')
 await p.keyboard.down('KeyF');await p.waitForTimeout(150);await p.keyboard.up('KeyF')
 ok('aufgestiegen',await until(s=>s.cart?.on,3000),(await state()).cart)
 await heard()
 await p.keyboard.down('KeyW');await p.waitForTimeout(3500);s=await state();await shot('02-fahrt')
 ok('fährt nach Norden',s.cart.v<-2&&s.cart.z<24,s.cart)
 const l=await heard();ok('Pumpen zu hören',l.includes('cart.pump'),l.filter(k=>k.startsWith('cart')))
 ok('Wächter hört die Fahrt',await until(s=>s.cart.heard>0||s.bot==='search',8000),await state())
 await shot('03-waechter-hoert')
 ok('Prellbock im Norden erreicht',await until(s=>s.cart.end>0,30000),(await state()).cart)
 await p.keyboard.up('KeyW');await p.waitForTimeout(800);await shot('04-prellbock')
 ok('Anstoßen zu hören',(await heard()).includes('cart.bump'),'')
 await p.keyboard.down('KeyF');await p.waitForTimeout(150);await p.keyboard.up('KeyF')
 ok('abgestiegen',await until(s=>!s.cart.on,3000),(await state()).cart);await p.waitForTimeout(800);await shot('05-abgestiegen')
 ok('keine Fehler',errors.length===0,errors)
 fs.writeFileSync(path.join(out,'protokoll.txt'),log.join('\n')+'\n')
 await ctx.close();await b.close();console.log(fail?'FEHLER: '+fail:'Alles OK');process.exit(fail?1:0)
})()
