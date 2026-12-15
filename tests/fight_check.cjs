// Begegnung mit dem Wächter als Video plus Bilder: Warnung, Salve, Deckung hinter dem Wagen, Treffer, Impuls.
// node tests/fight_check.cjs <ausgabeordner>   (ECHOFALL_URL, PW_PATH wie bei tests/tour.cjs)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171'
const out=process.argv[2]||'fight';fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage(),log=[],errors=[],t0=Date.now() // Zeiten im Protokoll = Sekunden im Video
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 const shot=async n=>{const at=((Date.now()-t0)/1000).toFixed(2);await p.screenshot({path:path.join(out,n+'.png')});log.push(at+' s '+n+' '+JSON.stringify(await state()))}
 const state=()=>p.evaluate(()=>window.ECHODEV?.state?.())
 const until=async(f,ms=8000)=>{const t=Date.now();let s=await state();while(!f(s)&&Date.now()-t<ms){await p.waitForTimeout(20);s=await state()}return f(s)}
 const hold=async(k,ms)=>{await p.keyboard.down(k);await p.waitForTimeout(ms);await p.keyboard.up(k)}
 await p.goto(url+'/?dev=1');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForTimeout(4000)
 // Spieler im Gleisfeld knapp neben dem Nordende der abgestellten Wagen, Wächter nordöstlich davon (rund 10 m)
 const px=3.8,pz=-9.4,bx=12.6,bz=-14
 await p.evaluate(([px,pz,bx,bz])=>{const D=window.ECHODEV;D.bot(bx,bz,Math.atan2(px-bx,pz-bz),true);D.cam(px,pz,Math.atan2(-(bx-px),-(bz-pz)),.12)},[px,pz,bx,bz])
 log.push('Warnung beginnt: '+await until(s=>s.aim>.35));await shot('01-warnung')
 // Beim ersten Schuss seitlich hinter den Wagen: die restlichen Kugeln der Salve schlagen dort ein (Bild 02 zeigt den Moment danach)
 log.push('Salve: '+await until(s=>s.shot>=1,3000))
 await p.keyboard.down('ShiftLeft');await hold('KeyD',260);await p.keyboard.up('ShiftLeft')
 await shot('02-salve');await p.waitForTimeout(60);await shot('03-deckung')
 await p.waitForTimeout(250);await shot('04-deckung-funken')
 await p.waitForTimeout(2500);await shot('05-in-deckung')
 // Wieder hinaus ins Freie: neue Warnung, Salve, Treffer
 await hold('KeyA',500);log.push('zweite Warnung: '+await until(s=>s.aim>0,6000))
 const hp0=(await state()).hp
 log.push('Treffer: '+await until(s=>s.hp<hp0,8000));await p.waitForTimeout(30);await shot('06-treffer')
 // ECHO-Impuls: der Wächter erstarrt
 await p.waitForTimeout(800);await p.keyboard.press('KeyG');await p.waitForTimeout(700);await shot('07-impuls')
 await p.waitForTimeout(4600)
 // Seitenansicht: Testfigur im Freien als Ziel, Kamera abseits (für den Wächter unsichtbar)
 const dx=4,dz=-9.4,cx=3,cz=-20
 await p.evaluate(([bx,bz,dx,dz,cx,cz])=>{const D=window.ECHODEV;D.decoy(dx,dz);D.bot(bx,bz,Math.atan2(dx-bx,dz-bz),true);D.cam(cx,cz,Math.atan2(-(5.5-cx),-(-10.5-cz)),.1)},[bx,bz,dx,dz,cx,cz])
 log.push('Seite Warnung: '+await until(s=>s.aim>.45,8000));await shot('08-seite-warnung')
 const n0=(await state()).shot
 await until(s=>s.shot>n0,3000);for(let i=0;i<4;i++)await shot('09-seite-salve-'+i)
 // Nächste Salve: beim ersten Schuss springt die Figur hinter den Wagen, der Rest schlägt im Wagen ein
 await until(s=>s.aim>0,6000);const n1=(await state()).shot
 await until(s=>s.shot>n1,3000);await p.evaluate(()=>window.ECHODEV.decoy(5,-7.2))
 for(let i=0;i<4;i++)await shot('10-seite-deckung-'+i)
 await p.waitForTimeout(1500)
 log.push('Ende '+JSON.stringify(await state()))
 await ctx.close();await b.close()
 console.log(log.join('\n'));console.log('Video:',fs.readdirSync(out).filter(f=>f.endsWith('.webm')).join(', '));console.log('Fehler:',JSON.stringify(errors))
})()
