// Pistole im echten Spiel (#17, #18): Wechsel, Schuss, Nachladen, Trefferzonen, Ausfall des Wächters, Munitionsschachtel.
// Eingaben mit echten Tasten und Maus; nur Standort und Blickrichtung setzen die Entwicklerhaken (?dev=1).
// node tests/gun_check.cjs <ausgabeordner>     PW_PATH auf Playwright, ECHOFALL_URL auf den Testserver. Exit-Code 1 bei Fehler.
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
 const pull=async()=>{if(!await p.evaluate(()=>!!document.pointerLockElement)){await p.mouse.click(800,450);await p.waitForTimeout(120)}await p.mouse.click(800,450)} // Schuss: linke Maustaste bei gefangenem Zeiger
 const st=()=>p.evaluate(()=>ECHODEV.state()),shot=n=>p.screenshot({path:path.join(out,n+'.png')})
 const aim=(x,y,z)=>p.evaluate(a=>ECHODEV.lookAt(...a),[x,y,z])
 const hudText=id=>p.evaluate(i=>document.getElementById(i).textContent,id)
 // Maschine steht still im Gleisfeld und schaut nach Norden, der Spieler steht südlich hinter ihr
 await p.evaluate(()=>{ECHODEV.bot(3,2,Math.PI);ECHODEV.cam(2,13,0,0)})
 let s=await st()
 ok(s.weapon==='echo'&&s.mag===8&&s.rounds===16,'Start: Gerät in der Hand, 8 + 16 Patronen')
 await pull();await p.waitForTimeout(200);s=await st()
 ok(s.mag===8,'Linksklick mit dem Gerät in der Hand schießt nicht')
 await p.keyboard.press('Digit2');await p.waitForTimeout(700);s=await st()
 ok(s.weapon==='gun'&&/PISTOLE/.test(await hudText('ammo')),'Taste 2 zieht die Pistole, Anzeige '+JSON.stringify(await hudText('ammo')))
 await shot('gun-1-hand')
 // Kühler von hinten: drei Treffer legen ihn still
 await aim(3,-.75+3.83,2+1.6);await pull();await p.waitForTimeout(120);s=await st()
 ok(s.mag===7&&s.last==='cooler'&&s.botHp===66,'Schuss auf den Kühler: Magazin '+s.mag+', Zone '+s.last+', Panzerung '+s.botHp)
 ok(s.mark,'Trefferzeichen am Fadenkreuz');await shot('gun-2-kuehler')
 await p.waitForTimeout(320);await aim(3,-.75+3.83,2+1.6);await pull();await pull();await p.waitForTimeout(100);s=await st()
 ok(s.mag===6,'Schussfolge ist begrenzt: Doppeldruck zählt einmal (Magazin '+s.mag+')')
 await p.waitForTimeout(320);await aim(3,-.75+3.83,2+1.6);await pull()
 await p.waitForTimeout(300);s=await st()
 ok(s.bot==='down'&&s.botHp===0&&/außer Betrieb/.test(s.prompt),'Wächter fällt aus: '+s.bot+', Hinweis '+JSON.stringify(s.prompt))
 await p.waitForTimeout(2500);await shot('gun-3-ausfall')
 const hp=s.hp;await p.evaluate(()=>ECHODEV.cam(3,4.5,0,.5));await p.waitForTimeout(2500);s=await st()
 ok(s.hp===hp,'Vor der stillen Maschine: kein Tritt, kein Schuss')
 // Nachladen mit R
 await p.keyboard.press('KeyR');await p.waitForTimeout(300);s=await st()
 ok(s.reload>0&&/LÄDT/.test(await hudText('ammo')),'R lädt nach');await shot('gun-4-laden')
 await p.waitForTimeout(1800);s=await st()
 ok(s.mag===8&&s.rounds===13,'Nach dem Nachladen: '+s.mag+' / '+s.rounds)
 // Von vorn: Sensor blenden. Die Maschine läuft frei und schaut zum Spieler.
 await p.evaluate(()=>{ECHODEV.bot(3,-6,0,true);ECHODEV.cam(3,8,0,0)});await p.waitForTimeout(250)
 const [bx,bz]=await p.evaluate(()=>ECHODEV.botpos())
 await aim(bx+.55,-.75+3.95,bz+1.85);await pull();await p.waitForTimeout(150);s=await st()
 ok(s.last==='sensor'&&s.blind>0&&/geblendet/.test(s.prompt),'Sensor getroffen: Zone '+s.last+', blind '+s.blind+' s');await shot('gun-5-blind')
 const shots=s.shot;await p.waitForTimeout(2000);s=await st()
 ok(s.shot===shots,'Geblendet schießt er nicht')
 // Leeres Magazin: Klick, automatisch nachladen
 await p.evaluate(()=>{ECHODEV.bot(3,-30,Math.PI);ECHODEV.cam(-6,20,0,.9)});await p.waitForTimeout(400)
 for(let i=0;i<9;i++){await pull();await p.waitForTimeout(260)}
 s=await st();ok(s.mag===0&&s.reload>0&&s.last==='air','Magazin leer geschossen (in die Luft), der nächste Druck lädt nach')
 await p.waitForTimeout(1900);s=await st();ok(s.mag===8&&s.rounds===5,'Reserve nach dem Nachladen: '+s.mag+' / '+s.rounds)
 // Maus: erster Klick fängt den Zeiger, der zweite schießt, rechte Taste zielt (Zeiger vorher freigeben, die Schüsse oben haben ihn gefangen)
 await p.evaluate(()=>document.exitPointerLock());await p.waitForTimeout(300)
 await p.mouse.click(800,300);await p.waitForTimeout(400);ok((await st()).mag===8,'Erster Klick fängt nur den Zeiger')
 if(await p.evaluate(()=>!!document.pointerLockElement)){
  await p.mouse.click(800,300);await p.waitForTimeout(200);s=await st();ok(s.mag===7,'Linksklick schießt')
  await p.mouse.down({button:'right'});await p.waitForTimeout(500)
  ok(await p.evaluate(()=>ECHOSCENE.arms.ads>.9&&ECHOSCENE.camera.fov<60),'Rechtsklick zielt über Kimme und Korn');await shot('gun-6-zielen')
  await p.mouse.up({button:'right'});await p.keyboard.press('Escape');await p.waitForTimeout(300)
  if((await st()).panel)await p.keyboard.press('Escape')
 }else console.log('NICHT GEPRÜFT: Maus (der Browser gibt den Zeiger ohne Fenster nicht frei)')
 // Munitionsschachtel auf der Werkbank im Depot (Tor per Entwicklerhaken offen)
 await p.evaluate(()=>{ECHODEV.give({met:true,open:true});ECHODEV.cam(-6.9,-43.6,0,0);ECHODEV.weapon('echo')});await aim(-5.25,.97,-43.3);await p.waitForTimeout(900);s=await st()
 ok(/Munition/.test(s.prompt),'Hinweis an der Schachtel: '+JSON.stringify(s.prompt));await shot('gun-7-schachtel')
 const before=s.rounds;await p.keyboard.press('KeyF');await p.waitForTimeout(400);s=await st()
 ok(s.ammo&&s.rounds===before+8&&s.found,'E nimmt die Schachtel: Reserve '+before+' -> '+s.rounds+', Einblendung '+s.found)
 console.log('Fehler:',JSON.stringify(errors))
 if(errors.length)bad++
 console.log(bad?'NICHT BESTANDEN ('+bad+')':'BESTANDEN')
 await b.close();process.exit(bad?1:0)
})()
