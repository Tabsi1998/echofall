// ECHO-Modi 2 (#48) und geführte Sequenz (#63) im echten Spiel: Tonband löst die Sequenz aus (Kamera, Hände, Untertitel),
// sie schaltet den Schleier frei; die Energiezelle schaltet die Überlast frei. Zweiter Durchlauf: Sequenz überspringbar.
// node tests/echo2_check.cjs <ausgabeordner>     PW_PATH auf Playwright, ECHOFALL_URL auf den Testserver. Video in <ordner>/video.
// Exit-Code 1 bei Fehler.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1600,height:900},recordVideo:{dir:path.join(out,'video'),size:{width:1600,height:900}}})
 const p=await ctx.newPage()
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 let bad=0
 const ok=(c,text)=>{console.log((c?'OK     ':'FEHLER ')+text);if(!c)bad++}
 const st=()=>p.evaluate(()=>ECHODEV.state()),shot=n=>p.screenshot({path:path.join(out,n+'.png')}),wait=ms=>p.waitForTimeout(ms)
 const radio=()=>p.evaluate(()=>document.getElementById('radio').textContent)
 const begin=async()=>{await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor();await wait(2500)}
 await p.goto(url+'/?dev=1'+(env('Q')||''));await p.evaluate(()=>localStorage.clear())
 await begin()
 let s=await st();ok(JSON.stringify(s.modes)==='["pulse","scan"]','Start: nur Impuls und Scan frei '+JSON.stringify(s.modes))
 // Tonband im Wartungsraum: F hebt es auf, die Sequenz läuft
 await p.evaluate(()=>{ECHODEV.bot(12.6,31,Math.PI);ECHODEV.cam(-12.5,-5.5,0,-.2)});await wait(500)
 await p.keyboard.press('KeyF');await wait(400);s=await st()
 ok(s.tape&&s.seq==='tape'&&s.guided&&!s.skippable,'Band aufgehoben: Sequenz läuft, beim ersten Mal nicht überspringbar')
 const x0=s.x,z0=s.z
 await p.keyboard.down('KeyW');await wait(1200);await shot('seq-1-blick-zum-geraet');await p.keyboard.up('KeyW')
 const pitch=await p.evaluate(()=>ECHOSCENE.camera.rotation.x)
 s=await st();ok(Math.hypot(s.x-x0,s.z-z0)<.05,'Geführt: Jonas bleibt stehen ('+Math.hypot(s.x-x0,s.z-z0).toFixed(2)+' m)')
 ok(pitch<-.3,'Blick senkt sich zum Gerät ('+pitch.toFixed(2)+')');ok(/Papa/.test(await radio()),'Untertitel: Emmas Band')
 await wait(3200);await shot('seq-2-freigeschaltet');ok(/Schleier/.test(await radio()),'Untertitel: Schleier freigeschaltet')
 await wait(2400);s=await st();ok(!s.guided&&s.seq===''&&s.modes.includes('veil'),'Sequenz vorbei, Steuerung zurück, Schleier frei')
 // Schleier vor dem Wächter: er sieht einen nicht, kommt aber nachsehen
 // Schutz, bis der Schleier steht (sonst warnt er schon vorher)
 await p.evaluate(()=>{ECHODEV.me({energy:100,shield:60});ECHODEV.bot(5,-2,0,true);ECHODEV.cam(5,8,0,.05)});await wait(400)
 await p.keyboard.press('Digit1');await wait(150);await p.keyboard.press('Digit1');await wait(150);s=await st();ok(s.mode==='veil','Taste 1: Impuls → Scan → Schleier')
 await p.mouse.click(800,450);await wait(150);await p.mouse.click(800,450);await wait(400);s=await st()
 ok(s.veil>3&&s.energy<70,'Linksklick: Schleier aktiv ('+s.veil+' s, Energie '+Math.round(s.energy)+')');await shot('veil-1-aktiv')
 await p.evaluate(()=>ECHODEV.me({shield:0}));const w0=s.warn,h0=s.hits
 await wait(1500);s=await st();ok(s.hits===h0&&s.warn===w0,'Wächter sieht und warnt nicht');ok(/Schleier/.test(s.prompt),'Hinweiszeile: '+s.prompt)
 await wait(3000);s=await st();ok(s.veil===0,'Schleier vorbei')
 // Energiezelle: Überlast wird frei
 await p.evaluate(()=>{ECHODEV.bot(12.6,31,Math.PI);ECHODEV.give({open:true,met:true});ECHODEV.cam(-10,-45.3,0,-.42)});await wait(500)
 await p.keyboard.down('KeyF');await wait(1600);await p.keyboard.up('KeyF');await wait(7400)
 s=await st();ok(s.owner&&s.modes.includes('overload'),'Zelle genommen: Überlast frei');ok(/Überlast/.test(await radio()),'Meldung: Überlast frei')
 // Überlast: Pistole kommt in die Hand, Schuss trifft härter, danach heiß
 await p.evaluate(()=>{ECHODEV.me({energy:100,shield:60});ECHODEV.weapon('echo');ECHODEV.bot(5,0,Math.PI,false);ECHODEV.cam(5,6,0,.0)});await wait(500)
 await p.keyboard.press('Digit1');await wait(150);s=await st();ok(s.mode==='overload','Taste 1: Schleier → Überlast')
 await p.mouse.click(800,450);await wait(150);await p.mouse.click(800,450);await wait(500);s=await st()
 ok(s.boost>3&&s.weapon==='gun','Überlast aktiv, Pistole gezogen ('+s.boost+' s)');await shot('over-1-aktiv')
 await p.evaluate(()=>ECHODEV.lookAt(5,3.05,1.64));const hp0=(await st()).botHp
 await p.mouse.click(800,450);await wait(300);s=await st();ok(hp0-s.botHp>GUN_COOLER(),'Treffer am Kühler mit Überlast: '+(hp0-s.botHp).toFixed(1))
 await wait(5200);s=await st();ok(s.heat>0,'Danach zu heiß ('+s.heat+' s)');await shot('over-2-heiss')
 const fired=s.fired;await p.mouse.click(800,450);await wait(300);ok((await st()).fired===fired,'Heiße Waffe schießt nicht')
 // Zweiter Durchlauf: Sequenz ist jetzt überspringbar (auf diesem Rechner gesehen)
 await p.evaluate(()=>{localStorage.removeItem('echofall.grayford.03')});await p.goto(url+'/?dev=1'+(env('Q')||''));await begin()
 await p.evaluate(()=>{ECHODEV.bot(12.6,31,Math.PI);ECHODEV.cam(-12.5,-5.5,0,-.2)});await wait(500)
 await p.keyboard.press('KeyF');await wait(600);s=await st();ok(s.guided&&s.skippable&&/Leertaste/.test(s.prompt),'Zweites Mal: Hinweis Überspringen')
 await p.keyboard.press('Space');await wait(500);s=await st();ok(!s.guided&&/Schleier/.test(await radio()),'Leertaste überspringt, Freischaltung bleibt stehen')
 console.log('Fehler:',JSON.stringify(errors));if(errors.length)bad++
 console.log(bad?'NICHT BESTANDEN ('+bad+')':'BESTANDEN')
 await ctx.close();await b.close();process.exit(bad?1:0)
})()
// Schaden am Kühler ohne Überlast (GUN.cooler); mit Überlast muss mehr ankommen
function GUN_COOLER(){return 34}
