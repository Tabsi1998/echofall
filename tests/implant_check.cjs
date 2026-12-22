// Anzeige über das Implantat (#59) im echten Spiel: Vergleichsbilder, Störung, falsches Ziel, Traumbild, Tod als Video.
// node tests/implant_check.cjs <ausgabeordner> [präfix]     PW_PATH auf Playwright, ECHOFALL_URL auf den Testserver. Exit-Code 1 bei Fehler.
// Vergleich altes/neues HUD: einmal auf main (Präfix „alt“, macht nur die Grundbilder) und einmal auf dem Zweig (Präfix „neu“) laufen lassen.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots',pre=process.argv[3]||'neu'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
 const ctx=await b.newContext({viewport:{width:1600,height:900},recordVideo:{dir:out,size:{width:1600,height:900}}})
 const p=await ctx.newPage()
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 await p.goto(url+'/?dev=1'+(env('Q')||''));await p.evaluate(()=>localStorage.clear())
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor();await p.waitForTimeout(3000)
 let bad=0
 const ok=(c,text)=>{console.log((c?'OK     ':'FEHLER ')+text);if(!c)bad++}
 const shot=n=>p.screenshot({path:path.join(out,pre+'-'+n+'.png')}),wait=ms=>p.waitForTimeout(ms)
 // Grundbilder für den Vergleich: Bahnsteig mit Ziel, mit Pistole, nah am Wächter
 await p.evaluate(()=>ECHODEV.cam(-6,18,0,.02));await wait(800);await shot('1-bahnsteig')
 await p.evaluate(()=>ECHODEV.weapon('gun'));await wait(900);await shot('2-pistole')
 await p.evaluate(()=>{ECHODEV.weapon('echo');ECHODEV.bot(5,-2,Math.PI/2);ECHODEV.cam(5,10,0,.08)});await wait(900);await shot('3-waechter')
 const neu=await p.evaluate(()=>typeof ECHODEV.noise==='function')
 if(!neu){console.log('Altes HUD (ohne Implantat): nur Grundbilder.');await ctx.close();await b.close();process.exit(errors.length?1:0)}
 const klang=await p.evaluate(()=>['implant.glitch','implant.dream','voice.morpheus.1','voice.morpheus.2','voice.morpheus.3'].filter(k=>!ECHODEV.audio.dev.has(k)))
 ok(!klang.length,'Klänge geladen '+JSON.stringify(klang))
 // Störung: Wächter jagt aus der Nähe, die Anzeige flackert, ein falsches Ziel erscheint
 await p.evaluate(()=>{ECHODEV.bot(5,2,0,true);ECHODEV.cam(5,9,0,.05);ECHODEV.noise(1)})
 let seen=false,flick=false
 for(let i=0;i<40;i++){
  await wait(100)
  const r=await p.evaluate(()=>({g:!!ECHODEV.implant().ghost,o:document.getElementById('hud').style.opacity,glitch:document.getElementById('hud').classList.contains('glitch')}))
  if(r.g&&!seen){seen=true;await shot('4-falsches-ziel')}
  if(r.o&&+r.o<.9)flick=true
  if(i===5)await shot('5-stoerung')
 }
 ok(seen,'Falsches Ziel erscheint bei starker Störung');ok(flick,'Anzeige flackert')
 // Tod: Traumbild mit Zeile und Stimme, danach wieder am Kontrollpunkt
 await p.evaluate(()=>ECHODEV.die());await wait(1500)
 const d=await p.evaluate(()=>({shown:!document.getElementById('dream').hidden,line:document.getElementById('dreamLine').textContent,played:ECHODEV.audio.dev.played?.().slice(-6)}))
 ok(d.shown&&d.line.length>10,'Traumbild mit Zeile: '+d.line);await shot('6-tod')
 ok(JSON.stringify(d.played||[]).includes('voice.morpheus'),'Stimme von MORPHEUS gespielt')
 await wait(3200)
 const after=await p.evaluate(()=>({dream:!document.getElementById('dream').hidden,radio:!document.getElementById('radio').hidden}))
 ok(!after.dream&&after.radio,'Danach zurück im Spiel, Elena meldet sich');await shot('7-zurueck')
 // Elemente einzeln abschalten
 await p.evaluate(()=>{for(const k of ['radar','goal','direction'])document.getElementById('hud').classList.add('no-'+k)});await wait(300);await shot('8-reduziert')
 ok(!errors.length,'Keine Fehler '+JSON.stringify(errors.slice(0,3)))
 await ctx.close();await b.close()
 console.log(bad?bad+' Fehler':'Alles OK','· Bilder und Video in',out);process.exit(bad?1:0)
})()
