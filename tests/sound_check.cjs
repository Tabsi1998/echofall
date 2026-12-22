// Verdrahtung der Klänge im echten Spiel (#15, #19, #26, #41): Welche Klänge löst welche Handlung aus? Prüft die Auslösung, nicht den Höreindruck.
// node tests/sound_check.cjs     PW_PATH auf Playwright, ECHOFALL_URL auf den Testserver. Exit-Code 1 bei Fehler.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const url=env('URL')||'http://127.0.0.1:32171'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 await p.goto(url+'/?dev=1&q=niedrig');await p.evaluate(()=>localStorage.clear())
 await p.locator('body.live').waitFor();await p.evaluate(()=>ECHODEV.holdFlash(0))
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForFunction(()=>ECHODEV.ambience.dev.own().length===2);await p.waitForTimeout(1500)
 let bad=0
 const ok=(c,text)=>{console.log((c?'OK     ':'FEHLER ')+text);if(!c)bad++}
 const pull=async()=>{if(!await p.evaluate(()=>!!document.pointerLockElement)){await p.mouse.click(800,450);await p.waitForTimeout(120)}await p.mouse.click(800,450)} // Schuss: linke Maustaste bei gefangenem Zeiger
 const wait=ms=>p.waitForTimeout(ms),st=()=>p.evaluate(()=>ECHODEV.state())
 const heard=async()=>{const l=await p.evaluate(()=>{const l=ECHODEV.audio.dev.played();ECHODEV.audio.dev.forget();return l});return l}
 const has=(l,k)=>l.includes(k)
 const names=['player.cloth','player.land','gun.shell','gun.tail.open','gun.tail.roof','gun.tail.inside','walker.hydraulic','bot.alert','bot.search','bot.calm','player_breath','walker_hum','player.step.metal','player.step.water','gun.mech','gun.suppressed','music.explore','music.tension','music.combat']
 const missing=await p.evaluate(n=>n.filter(k=>!ECHODEV.audio.dev.has(k)),names)
 ok(!missing.length,'Alle neuen Klänge geladen '+JSON.stringify(missing))
 ok(JSON.stringify(await p.evaluate(()=>ECHODEV.ambience.dev.own().sort()))==='["breath","hum"]','Schleifen für Atem und Summen laufen')
 // Wächter weit weg und still
 await p.evaluate(()=>{ECHODEV.bot(12.6,-36,0);ECHODEV.cam(-6,20,0,0)});await wait(400);await heard()
 // Kleidung: Ducken, Aufstehen, Lehnen, Loslaufen
 await p.keyboard.press('KeyC');await wait(250);let l=await heard();ok(has(l,'player.cloth'),'Ducken raschelt')
 await p.keyboard.press('KeyC');await wait(250);l=await heard();ok(has(l,'player.cloth'),'Aufstehen raschelt')
 await p.keyboard.down('KeyE');await wait(250);await p.keyboard.up('KeyE');await wait(200);l=await heard();ok(l.filter(k=>k==='player.cloth').length===2,'Lehnen und Aufrichten rascheln je einmal: '+l.filter(k=>k==='player.cloth').length)
 await wait(400);await heard();await p.keyboard.down('KeyW');await wait(700);l=await heard();ok(has(l,'player.cloth')&&has(l,'player.step.stone'),'Loslaufen: Rascheln und Schritt auf Pflaster')
 // Atem: 6 s rennen (auch wenn der Akku leer ist, hält man die Taste und strengt sich an)
 ok(await p.evaluate(()=>ECHODEV.ambience.dev.effort)<.2,'Im Gehen keine Anstrengung')
 await p.keyboard.down('ShiftLeft');await wait(6200) // ECHODEV.cam würde die gehaltenen Tasten lösen, darum hier kein Umsetzen
 const e1=await p.evaluate(()=>ECHODEV.ambience.dev.effort);ok(e1>.9,'Nach 6 s Rennen außer Atem: '+e1.toFixed(2))
 await p.keyboard.up('ShiftLeft');await p.keyboard.up('KeyW');await p.evaluate(()=>{ECHODEV.me({energy:100});ECHODEV.cam(-6,20,0,0)});await wait(4000)
 const e2=await p.evaluate(()=>ECHODEV.ambience.dev.effort);ok(e2<e1-.4&&e2>.2,'Atem beruhigt sich langsam: '+e2.toFixed(2))
 // Landen: Sprung auf der Stelle, dann Fall vom Bahnsteig auf Schotter
 await heard();await p.keyboard.down('Space');await wait(120);await p.keyboard.up('Space');await wait(1100);l=await heard();ok(has(l,'player.land'),'Sprung landet hörbar')
 await p.evaluate(()=>ECHODEV.cam(-3.6,14,-Math.PI/2,0));await wait(200);await heard()
 await p.keyboard.down('KeyW');await wait(900);await p.keyboard.up('KeyW');l=await heard()
 ok(has(l,'player.land')&&has(l,'player.step.gravel'),'Fall ins Gleisbett: Aufsetzer auf Schotter')
 // Weitere Untergründe (#26): auf der Schiene entlang, in der Pfütze auf dem Bahnsteig, auf der Stahlplatte und dem Beton im Depot.
 // 600 ms Gehen (Schritt alle 445 ms, der erste sofort) bleiben auf jedem Stück: vor jedem Startpunkt liegen mindestens 2,2 m desselben Untergrunds.
 for(const [name,x,z,y,g] of [['Schiene',.7525,12,-.75,'metal'],['Pfütze',-5.6,-23.6,0,'water'],['Stahlplatte im Depot',-10,-44,0,'metal'],['Beton im Depot',-14,-46,0,'stone']]){
  await p.evaluate(a=>{ECHODEV.cam(a[0],a[1],0,0);ECHODEV.me({y:a[2]})},[x,z,y]);await wait(500);await heard()
  await p.keyboard.down('KeyW');await wait(600);await p.keyboard.up('KeyW');await wait(150);l=await heard()
  ok(has(l,'player.step.'+g),'Schritt '+name+': '+g+' '+JSON.stringify(l.filter(k=>k.startsWith('player.step'))))
 }
 // Schuss-Nachhall je Umgebung und Hülse
 await p.keyboard.press('Digit2');await wait(700)
 for(const [name,x,z,tail] of [['im Freien',5,14,'gun.tail.open'],['unter dem Dach',-6,14,'gun.tail.roof'],['im Depot',-10,-46,'gun.tail.inside']]){
  await p.evaluate(a=>ECHODEV.cam(a[0],a[1],0,.6),[x,z]);await wait(1200);await heard()
  await pull();await wait(300);l=await heard()
  ok(has(l,'gun.shot')&&has(l,'gun.mech')&&has(l,tail)&&has(l,'gun.shell'),'Schuss '+name+': Knall, Mechanik, Nachhall ('+tail+'), Hülse')
  ok(l.filter(k=>k.startsWith('gun.tail.')).length===1,'… und nur ein Nachhall')
 }
 // Dämpfer (#19): dumpfer Stoß statt Knall, Mechanik bleibt
 await p.evaluate(()=>{ECHODEV.silencer(true);ECHODEV.cam(5,14,0,.6)});await wait(500);await heard();await pull();await wait(300);l=await heard()
 ok(has(l,'gun.suppressed')&&!has(l,'gun.shot')&&has(l,'gun.mech'),'Schuss mit Dämpfer: eigener Klang, kein Knall '+JSON.stringify(l))
 await p.evaluate(()=>ECHODEV.silencer(false))
 // Wächter: Schritt mit Hydraulik, Zustandstöne
 await p.evaluate(()=>{ECHODEV.me({shield:1e9});ECHODEV.bot(5,-8,0,true);ECHODEV.cam(5,8,0,.05)});await wait(2500);l=await heard()
 ok(has(l,'walker.step')&&has(l,'walker.hydraulic'),'Schritt des Wächters mit Hydraulik')
 await p.evaluate(()=>{ECHODEV.bot(5,-2,0,true);ECHODEV.me({shield:0})});let n=0; // direkt vor ihm, 10 m
 while((await st()).bot!=='hunt'&&n++<40)await wait(100)
 await wait(300);l=await heard();ok(has(l,'bot.alert'),'Ziel erfasst: Signalhorn ('+(await st()).bot+')')
 await p.evaluate(()=>{ECHODEV.me({shield:1e9,hp:100})});n=0;while((await st()).bot!=='patrol'&&n++<300)await wait(100)
 await wait(300);l=await heard();ok(has(l,'bot.calm'),'Suche aufgegeben: Entwarnung ('+(await st()).bot+')')
 await p.keyboard.press('KeyT');await wait(600);l=await heard();ok(has(l,'bot.search'),'Scan lockt ihn von der Streife: Suchton')
 // Nach verlorener Jagd sucht er hörbar (oben mitgelaufen): der Suchton kam schon vor der Entwarnung
 // Pause: Atem und Summen verstummen sofort
 await p.evaluate(()=>{ECHODEV.bot(12.6,-36,0);ECHODEV.cam(-6,24,0,0)});await wait(300)
 await p.keyboard.down('KeyW');await p.keyboard.down('ShiftLeft');await wait(3000)
 ok(await p.evaluate(()=>ECHODEV.ambience.dev.effort)>.4,'Vor der Pause außer Atem')
 await p.keyboard.press('Escape');await wait(400);await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft')
 ok(await p.evaluate(()=>!document.getElementById('modal').hidden),'Pause ist offen')
 ok(await p.evaluate(()=>ECHODEV.ambience.dev.effort)===0,'In der Pause ist der Atem still')
 console.log('Fehler:',JSON.stringify(errors));if(errors.length)bad++
 console.log(bad?'NICHT BESTANDEN ('+bad+')':'BESTANDEN')
 await b.close();process.exit(bad?1:0)
})()
