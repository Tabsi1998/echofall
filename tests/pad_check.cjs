// Gamepad und freie Belegung (#50) im echten Spiel. Das Gamepad ist nachgebaut (navigator.getGamepads), gesteuert über window.PAD.
// node tests/pad_check.cjs <ausgabeordner>     PW_PATH auf Playwright, ECHOFALL_URL auf den Testserver. Exit-Code 1 bei Fehler.
// Ersetzt nicht das eigene Durchspielen mit echtem Gamepad (Abnahme #50), prüft aber Menü, Laufen, Umsehen, Tasten und Umbelegen.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:1600,height:900}})
 await p.addInitScript(()=>{
  const pad={connected:true,id:'Testpad',mapping:'standard',index:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}
  window.PAD={press(i,v=true){pad.buttons[i]={pressed:v,value:v?1:0}},axes(a){pad.axes=a}}
  navigator.getGamepads=()=>[pad]
 })
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(60000)
 await p.goto(url+'/?dev=1'+(env('Q')||''));await p.evaluate(()=>localStorage.clear())
 let bad=0
 const ok=(c,text)=>{console.log((c?'OK     ':'FEHLER ')+text);if(!c)bad++}
 const wait=ms=>p.waitForTimeout(ms),st=()=>p.evaluate(()=>ECHODEV.state())
 const tap=async(i,ms=120)=>{await p.evaluate(i=>PAD.press(i),i);await wait(ms);await p.evaluate(i=>PAD.press(i,false),i);await wait(120)}
 // Menü mit dem Gamepad: Kreuz runter bis „Einstellungen“, A öffnet, B schließt
 await wait(1500)
 for(let i=0;i<8&&!(await p.evaluate(()=>document.activeElement?.id==='settings'));i++)await tap(13)
 await tap(0);await wait(400)
 ok(await p.evaluate(()=>!document.getElementById('modal').hidden),'Einstellungen mit A geöffnet')
 // Umbelegen: Knopf „Springen“ in der Gamepad-Liste wählen, dann Y drücken
 await p.evaluate(()=>{const rows=[...document.querySelectorAll('.rows label')],i=rows.findIndex((l,n)=>l.textContent.startsWith('Springen')&&n>rows.length/2);const btn=rows[i].nextElementSibling;btn.focus();btn.click()})
 await wait(300);await tap(3);await wait(200)
 const pad=await p.evaluate(()=>ECHODEV.pad())
 ok(pad.jump===3&&pad.swap===0,'Springen auf Y, Waffenwechsel bekommt A (Tausch): '+JSON.stringify({jump:pad.jump,swap:pad.swap}))
 await p.screenshot({path:path.join(out,'pad-1-belegung.png')})
 await tap(1);await wait(300);ok(await p.evaluate(()=>document.getElementById('modal').hidden),'B schließt die Einstellungen')
 // Spiel starten (Maus für den Start), Zwischensequenz mit A überspringen
 await p.click('#solo');await p.locator('#skip').waitFor();await tap(0);await p.locator('#hud').waitFor();await wait(2500)
 await p.evaluate(()=>ECHODEV.cam(-6,18,0,0));await wait(300)
 let s=await st();const z0=s.z
 await p.evaluate(()=>PAD.axes([0,-1,0,0]));await wait(1200);await p.evaluate(()=>PAD.axes([0,0,0,0]));await wait(200);s=await st()
 ok(z0-s.z>1.5,'Linker Stick läuft vorwärts: '+(z0-s.z).toFixed(2)+' m')
 await p.evaluate(()=>PAD.axes([0,0,1,0]));await wait(500);await p.evaluate(()=>PAD.axes([0,0,0,0]));await wait(200)
 const turned=await p.evaluate(()=>Math.abs(ECHOSCENE.camera.rotation.y)>.3);ok(turned,'Rechter Stick dreht den Blick')
 await tap(1);s=await st();ok(s.duck,'B duckt');await tap(1)
 await tap(0);s=await st();ok(s.weapon==='gun','A wechselt nach dem Umbelegen die Waffe');await p.screenshot({path:path.join(out,'pad-2-pistole.png')})
 await p.evaluate(()=>PAD.press(6));await wait(400);await tap(7,60);s=await st();await p.evaluate(()=>PAD.press(6,false))
 ok(s.fired>=1,'LT zielt, RT schießt: Schüsse '+s.fired)
 await tap(9);await wait(300);ok((await st()).panel==='pause','Start pausiert');await tap(1);await wait(300)
 ok(!errors.length,'Keine Fehler '+JSON.stringify(errors.slice(0,3)))
 await b.close()
 console.log(bad?bad+' Fehler':'Alles OK');process.exit(bad?1:0)
})()
