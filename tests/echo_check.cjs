// ECHO-Modi im echten Spiel (#25): Scan mit T und über den Gerätemodus, Marken und Sichtkegel, Preis, gemeinsamer Akku.
// node tests/echo_check.cjs <ausgabeordner>     PW_PATH auf Playwright, ECHOFALL_URL auf den Testserver. Exit-Code 1 bei Fehler.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:1600,height:900}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 await p.goto(url+'/?dev=1'+(env('Q')||''));await p.evaluate(()=>localStorage.clear())
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor();await p.waitForTimeout(3000)
 let bad=0
 const ok=(c,text)=>{console.log((c?'OK     ':'FEHLER ')+text);if(!c)bad++}
 const st=()=>p.evaluate(()=>ECHODEV.state()),shot=n=>p.screenshot({path:path.join(out,n+'.png')}),wait=ms=>p.waitForTimeout(ms)
 const hud=()=>p.evaluate(()=>document.getElementById('ammo').textContent)
 const klang=await p.evaluate(()=>['echo.scan','echo.ping','echo.mode'].filter(k=>!ECHODEV.audio.dev.has(k)))
 ok(!klang.length,'Klänge geladen '+JSON.stringify(klang))
 // Wächter steht still im Gleisbett, 16 m vor dem Spieler, schaut zur Seite; Spieler im Gleisbett mit Blick auf ihn
 await p.evaluate(()=>{ECHODEV.bot(5,-2,Math.PI/2);ECHODEV.cam(5,14,0,.08)});await wait(600)
 let s=await st();ok(s.mode==='pulse'&&/IMPULS/.test(await hud()),'Start: Modus Impuls ('+await hud()+')')
 await shot('echo-1-vorher')
 // T scannt direkt; der zweite Druck gleich danach fällt in die Abklingzeit
 await p.keyboard.press('KeyT');await wait(120);await p.keyboard.press('KeyT');await wait(130);s=await st()
 ok(s.scans===1&&s.energy<83&&s.energy>79,'T scannt einmal, Abklingzeit sperrt den zweiten Druck: Energie '+s.energy.toFixed(1));await shot('echo-2-welle')
 await wait(900);s=await st()
 ok(s.scan>6&&s.shown>.9,'Marken sichtbar, sobald die Welle da ist (noch '+s.scan+' s)');await shot('echo-3-marken')
 ok(/Scan/.test(s.prompt)&&/16 m/.test(s.prompt),'Hinweiszeile: '+s.prompt)
 const marks=await p.evaluate(()=>{let n=0;ECHOSCENE.scene.traverse(o=>{if(o.isSprite&&o.renderOrder===30&&o.visible)n++});return n})
 ok(marks===5,'Fünf Marken (Sensor, Kühler, zwei Gelenke, Wiederfinde-Marke): '+marks)
 // Hinter dem Wagen: Marken bleiben durch die Wand sichtbar
 await p.evaluate(()=>ECHODEV.cam(10.5,14,.33,.1));await wait(500);await shot('echo-4-durch-den-wagen')
 await wait(7000);s=await st();ok(s.scan===0&&s.shown<.05,'Nach 8 s wieder aus')
 // Modus am Gerät: Taste 1 wechselt, Linksklick löst aus
 await p.evaluate(()=>ECHODEV.cam(5,14,0,.08));await wait(300)
 await p.keyboard.press('Digit1');await wait(300);s=await st();ok(s.mode==='scan'&&/SCAN/.test(await hud()),'Taste 1 wechselt auf Scan ('+await hud()+')')
 await shot('echo-5-geraet-scan')
 await p.mouse.click(800,450);await wait(300);await p.mouse.click(800,450);await wait(1300);s=await st()
 ok(s.scans===2&&s.scan>5,'Linksklick im Scan-Modus scannt (Scans '+s.scans+')')
 await p.keyboard.press('Digit1');await wait(200);ok((await st()).mode==='pulse','Taste 1 wechselt zurück auf Impuls')
 await p.mouse.wheel(0,120);await wait(450);ok((await st()).mode==='scan','Mausrad: Impuls → Scan')
 await p.mouse.wheel(0,120);await wait(450);ok((await st()).weapon==='gun','Mausrad: Scan → Pistole')
 await p.mouse.wheel(0,-120);await wait(450);s=await st();ok(s.weapon==='echo'&&s.mode==='scan','Mausrad zurück: Pistole → Scan')
 // Akku leer: Hinweis statt Scan
 await p.evaluate(()=>ECHODEV.me({energy:5}));await wait(100)
 await p.keyboard.press('KeyT');await wait(300);s=await st();ok(s.scans===2,'Leerer Akku: kein Scan')
 ok(/20 Energie/.test(await p.evaluate(()=>document.getElementById('radio').textContent)),'Hinweis auf fehlende Energie')
 // Preis: der freie Wächter auf Streife kommt nachsehen
 await p.evaluate(()=>{ECHODEV.me({energy:100,shield:60});ECHODEV.bot(5,-6,Math.PI,true);ECHODEV.cam(5,14,0,.08)});await wait(1700)
 await p.keyboard.press('KeyT');await wait(400);s=await st()
 ok(s.bot==='search'||s.bot==='hunt','Der Wächter bemerkt den Scan: '+s.bot);await wait(1500);await shot('echo-6-er-kommt')
 console.log('Fehler:',JSON.stringify(errors));if(errors.length)bad++
 console.log(bad?'NICHT BESTANDEN ('+bad+')':'BESTANDEN')
 await b.close();process.exit(bad?1:0)
})()
