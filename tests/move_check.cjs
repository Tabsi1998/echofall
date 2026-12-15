// Bewegung im echten Spiel (#16): Ducken, Lehnen, Hochziehen an der Bahnsteigkante, Landen. Echte Tasten; Standort per Entwicklerhaken (?dev=1).
// node tests/move_check.cjs <ausgabeordner>     PW_PATH auf Playwright, ECHOFALL_URL auf den Testserver. Exit-Code 1 bei Fehler.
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
 // Wächter weit weg und still, Spieler auf dem Bahnsteig mit Blick nach Norden
 await p.evaluate(()=>{ECHODEV.bot(12.6,-36,0);ECHODEV.cam(-6,20,0,0)});await wait(600)
 let s=await st();ok(Math.abs(s.eye-1.64)<.05&&!s.duck,'Stehend: Augenhöhe '+s.eye)
 // Ducken (umschalten)
 await p.keyboard.press('KeyC');await wait(700);s=await st()
 ok(s.duck&&Math.abs(s.eye-1.05)<.06,'C duckt: Augenhöhe '+s.eye);await shot('move-1-geduckt')
 ok(/GEDUCKT/.test(await p.evaluate(()=>document.getElementById('items').textContent)),'Anzeige GEDUCKT')
 let z0=s.z;await p.keyboard.down('KeyW');await wait(1000);await p.keyboard.up('KeyW');s=await st()
 ok(z0-s.z>1.5&&z0-s.z<2.4,'Geduckt langsam: '+(z0-s.z).toFixed(2)+' m in 1 s')
 await p.keyboard.press('KeyC');await wait(600);s=await st();ok(!s.duck&&s.eye>1.58,'C richtet wieder auf')
 await p.keyboard.press('KeyC');await wait(300);await p.keyboard.down('Space');await wait(120);await p.keyboard.up('Space');await wait(900);s=await st();ok(!s.duck,'Sprung richtet auf')
 // Lehnen: E rechts, Q links
 await p.evaluate(()=>ECHODEV.cam(-6,14,0,0));await wait(400)
 await p.keyboard.down('KeyE');await wait(600);s=await st()
 let cx=await p.evaluate(()=>ECHOSCENE.camera.position.x)
 ok(s.lean===1&&cx-s.x>.38&&s.roll<-.06,'E lehnt nach rechts: Versatz '+(cx-s.x).toFixed(2)+' m, Neigung '+s.roll);await shot('move-2-rechts')
 await p.keyboard.up('KeyE');await p.keyboard.down('KeyQ');await wait(600);s=await st();cx=await p.evaluate(()=>ECHOSCENE.camera.position.x)
 ok(s.lean===-1&&cx-s.x<-.38&&s.roll>.06,'Q lehnt nach links: Versatz '+(cx-s.x).toFixed(2)+' m');await p.keyboard.up('KeyQ');await wait(500)
 s=await st();ok(s.lean===0&&Math.abs(s.roll)<.02,'Loslassen richtet auf')
 // An der Stütze (x -4,1 z 12): nach links ist kein Platz für den vollen Versatz... rechts an der Stütze vorbei sehen
 // Vom Bahnsteig ins Gleisbett fallen: Landung federt
 await p.evaluate(()=>ECHODEV.cam(-3.6,14,-Math.PI/2,0));await wait(300)
 await p.keyboard.down('KeyW');let dip=0;for(let i=0;i<14;i++){await wait(50);const q=await st();if(q.y<-.7)dip=Math.max(dip,1.64-q.eye)}
 await p.keyboard.up('KeyW');s=await st()
 ok(s.y===-.75&&s.x>-3,'Vom Bahnsteig ins Gleisbett gefallen');ok(dip>.03,'Landung federt ein: '+dip.toFixed(3)+' m')
 // Zurück: an die Kante gehen, W + Leertaste zieht hoch
 await p.evaluate(()=>ECHODEV.cam(-2.4,14,Math.PI/2,0));await wait(300)
 await p.keyboard.down('KeyW');await wait(400);s=await st();ok(s.y===-.75&&s.x>-3.05,'Kante hält ohne Sprung auf, x='+s.x)
 await p.keyboard.down('Space');await wait(120);await p.keyboard.up('Space');let seen=false,top=-1
 for(let i=0;i<5;i++){await wait(60);const q=await st();seen=seen||q.climb;top=Math.max(top,q.y);if(i===2)await shot('move-3-hochziehen')}
 await wait(700);await p.keyboard.up('KeyW');s=await st()
 ok(seen,'Leertaste an der Kante: hochziehen');ok(s.y===0&&s.x<-3.2&&top<=.01,'Oben auf dem Bahnsteig ohne Hopser: x='+s.x+', höchster Punkt '+top)
 // Q/E lehnen nur: neben der Maschine kein Impuls, nichts benutzt
 await p.evaluate(()=>ECHODEV.bot(-6,8,Math.PI,true));await wait(300);await p.keyboard.down('KeyQ');await wait(300);await p.keyboard.up('KeyQ');await p.keyboard.down('KeyE');await wait(300);await p.keyboard.up('KeyE');await wait(200);s=await st()
 ok(s.freeze===0&&s.energy>90,'Q/E neben der Maschine: kein Impuls ('+s.freeze+', '+s.energy+')')
 console.log('Fehler:',JSON.stringify(errors));if(errors.length)bad++
 console.log(bad?'NICHT BESTANDEN ('+bad+')':'BESTANDEN')
 await b.close();process.exit(bad?1:0)
})()
