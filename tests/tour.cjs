// Echter Rundgang mit Tastatur und Maus, als Video aufgezeichnet. Prüft Laufen, Kollision,
// Gespräch mit Elena (E), Umsehen per Maus und den ECHO-Impuls (Q) gegen die Maschine.
// node tests/tour.cjs <ausgabeordner>
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171'
const out=process.argv[2]||'tour';fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage(),log=[],errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 const shot=async n=>{await p.screenshot({path:path.join(out,n+'.png')});log.push('Bild '+n)}
 const state=()=>p.evaluate(()=>{const g=window.ECHODEV;return g?.state?.()})
 const hold=async(k,ms)=>{await p.keyboard.down(k);await p.waitForTimeout(ms);await p.keyboard.up(k)}
 const look=async(dx,dy=0)=>{const c=p.locator('canvas').first(),bb=await c.boundingBox();const x=bb.x+bb.width/2,y=bb.y+bb.height/2
  await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=20;i++)await p.mouse.move(x+dx*i/20,y+dy*i/20);await p.mouse.up()}
 await p.goto(url+'/?dev=1');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.click('#solo');await p.locator('#skip').waitFor()
 // Intro-Kamerafahrt ansehen
 await p.waitForTimeout(9500);await shot('01-intro-ende')
 if(await p.locator('#skip').isVisible())await p.keyboard.press('Space')
 await p.locator('#hud').waitFor();await p.waitForTimeout(800)
 log.push('Start '+JSON.stringify(await state()))
 // Nach Norden zu Elena laufen
 await hold('KeyW',4300);log.push('Bei Elena '+JSON.stringify(await state()));await shot('02-bei-elena')
 await p.keyboard.press('KeyE');await p.waitForTimeout(1500)
 const dialog=await p.locator('#modal').isVisible();log.push('Dialog offen: '+dialog);await shot('03-gespraech')
 if(dialog){const t=await p.locator('#text').textContent();log.push('Text: '+t.slice(0,120));await p.locator('#choices button').first().click();await p.waitForTimeout(1500)}
 for(let i=0;i<3&&await p.locator('#modal').isVisible();i++){await shot('04-gespraech-'+i);await p.locator('#choices button').first().click();await p.waitForTimeout(1200)}
 log.push('Nach Gespräch '+JSON.stringify(await state()))
 // Nach rechts zum Gleis drehen und an die Bahnsteigkante gehen (Kante blockiert: Höhenstufe)
 await look(420);await p.waitForTimeout(400);await shot('05-blick-gleis')
 await hold('KeyW',1800);log.push('Am Gleis '+JSON.stringify(await state()))
 // Auf die Maschine warten und sie im Blick behalten. Sie schießt aus 8–14 m und kommt mit Sichtlinie nicht näher (#90):
 // sobald sie in Sichtweite ist, auf sie zugehen und unter 11 m den ECHO-Impuls auslösen
 const face=()=>p.evaluate(()=>{const b=window.ECHODEV.botpos();window.ECHODEV.face(b[0],b[1])})
 let st=await state()
 for(let i=0;i<120&&st.botDist>17;i++){await p.waitForTimeout(500);await face();st=await state()}
 log.push('Maschine in Sichtweite '+JSON.stringify(st))
 for(let i=0;i<60&&st.botDist>10.5;i++){for(let k=0;k<4;k++)await face();await hold('KeyW',250);st=await state()}
 log.push('Maschine nah '+JSON.stringify(st));await shot('06-maschine-nah')
 await p.waitForTimeout(800);await shot('07-maschine-sucht')
 await p.keyboard.press('KeyQ');await p.waitForTimeout(900);await shot('08-impuls')
 log.push('Nach Impuls '+JSON.stringify(await state()))
 await p.waitForTimeout(3000);await shot('09-nach-impuls')
 await p.waitForTimeout(2500)
 await ctx.close();await b.close()
 const vids=fs.readdirSync(out).filter(f=>f.endsWith('.webm'))
 console.log(log.join('\n'));console.log('Video:',vids.join(', '));console.log('Fehler:',JSON.stringify(errors))
 // Der Rundgang darf nicht am Wächter scheitern: ausgeschaltet oder Impuls ohne Wirkung zählt als Fehler
 const end=log.find(l=>l.startsWith('Nach Impuls'))||''
 if(/"hits":[1-9]/.test(end)||!/"freeze":[1-9]/.test(end)){console.log('FEHLER: Rundgang am Wächter gescheitert');process.exitCode=1}
})()
