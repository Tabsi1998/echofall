// Echter Rundgang mit Tastatur und Maus, als Video aufgezeichnet: spielt Kapitel 01 bis zum Ende.
// Prüft das Live-Gespräch mit Elena (Untertitel, Antworten 1/2/3 und E, die Welt läuft weiter), Laufen, Umsehen,
// den ECHO-Impuls (Q) gegen die Maschine und die Halte-Aktionen (E halten) an Tor, Zellen, Schaltwarte und Mast.
// Zwischen den Stationen versetzt ECHODEV.cam den Spieler, die Bedienung selbst läuft über echte Tasten.
// node tests/tour.cjs <ausgabeordner>      Exit-Code 1, wenn eine Prüfung fehlschlägt.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171'
const out=process.argv[2]||'tour';fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage(),log=[],errors=[],failed=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 const start=Date.now(),shot=async n=>{await p.screenshot({path:path.join(out,n+'.png')});log.push('Bild '+n+'  (Video '+((Date.now()-start)/1000).toFixed(1)+' s)')}
 const state=()=>p.evaluate(()=>window.ECHODEV?.state?.())
 const check=(ok,what)=>{log.push((ok?'OK     ':'FEHLER ')+what);if(!ok)failed.push(what)}
 const hold=async(k,ms)=>{await p.keyboard.down(k);await p.waitForTimeout(ms);await p.keyboard.up(k)}
 const look=async(dx,dy=0)=>{const c=p.locator('canvas').first(),bb=await c.boundingBox();const x=bb.x+bb.width/2,y=bb.y+bb.height/2
  await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=20;i++)await p.mouse.move(x+dx*i/20,y+dy*i/20);await p.mouse.up()}
 const cam=(x,z,yaw,pitch)=>p.evaluate(a=>window.ECHODEV.cam(...a),[x,z,yaw,pitch])
 const modal=()=>p.locator('#modal').isVisible()
 // Station mit gehaltenem E: Mitte des Haltens als Bild, danach muss der Zustand stimmen
 const station=async(name,ms,mid,done)=>{
  await p.waitForTimeout(500)
  const before=await state();check(/halten/i.test(before.prompt),name+': Hinweis „F halten“ ('+before.prompt+')')
  await p.keyboard.down('KeyF');await p.waitForTimeout(mid)
  const during=await state();check(during.hold>0&&during.hold<1&&!await modal(),name+': Ring läuft ohne Fenster ('+during.hold+')')
  await shot(name+'-halten')
  await p.waitForTimeout(ms-mid);await p.keyboard.up('KeyF');await p.waitForTimeout(400)
  const after=await state();check(done(after),name+': erledigt')
  return after
 }
 await p.goto(url+'/?dev=1');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.click('#solo');await p.locator('#skip').waitFor()
 // Intro-Kamerafahrt ansehen
 await p.waitForTimeout(9500);await shot('01-intro-ende')
 if(await p.locator('#skip').isVisible())await p.keyboard.press('Space')
 await p.locator('#hud').waitFor();await p.waitForTimeout(800)
 log.push('Start '+JSON.stringify(await state()))
 const sounds=await p.evaluate(()=>['int.hold','int.latch','int.switch','int.transmit','int.pickup'].filter(k=>!window.ECHODEV.audio.dev.has(k)))
 check(!sounds.length,'Klänge der Live-Interaktion geladen '+JSON.stringify(sounds))
 // Bewegung (#16) im Video: ducken, nach beiden Seiten lehnen, wieder aufrichten – ohne den Platz zu verlassen
 await p.keyboard.press('KeyC');await p.waitForTimeout(700);check((await state()).duck,'Bewegung: C duckt');await shot('01b-geduckt')
 await p.keyboard.press('KeyC');await p.waitForTimeout(500);await hold('KeyE',600);await hold('KeyQ',600);await p.waitForTimeout(450)
 {const m=await state();check(!m.duck&&m.lean===0&&Math.abs(m.roll)<.03,'Bewegung: nach Lehnen wieder aufrecht')}
 // Nach Norden zu Elena laufen und ansprechen: Gespräch im HUD, die Welt läuft weiter
 await hold('KeyW',4300);log.push('Bei Elena '+JSON.stringify(await state()));await shot('02-bei-elena')
 await p.keyboard.press('KeyF');await p.waitForTimeout(1200)
 let st=await state(),bot0=await p.evaluate(()=>window.ECHODEV.botpos())
 check(st.ask==='talk'&&st.choices===3&&!await modal(),'Gespräch als HUD-Auswahl ohne Fenster')
 log.push('Zeile: '+(await p.locator('#askLine').textContent()).slice(0,90));await shot('03-gespraech')
 await p.waitForTimeout(1500)
 const t0=st.time;st=await state();const bot1=await p.evaluate(()=>window.ECHODEV.botpos())
 check(st.time>t0+1&&Math.hypot(bot1[0]-bot0[0],bot1[1]-bot0[1])>.3,'Welt läuft im Gespräch weiter (Zeit +'+(st.time-t0).toFixed(1)+' s, Maschine bewegt sich)')
 // Umsehen bleibt möglich, das Gespräch bleibt offen
 await look(-260,40);await p.waitForTimeout(500);await shot('04-gespraech-umsehen');check((await state()).ask==='talk','Umsehen beendet das Gespräch nicht')
 await look(260,-40);await p.waitForTimeout(400)
 await p.keyboard.press('Digit2');await p.waitForTimeout(900)
 st=await state();check(st.ask==='talk'&&st.choices===2&&!st.met,'Taste 2: zweite Zeile mit eigener Auswahl')
 await shot('05-gespraech-zweiter-weg')
 await p.keyboard.press('KeyF');await p.waitForTimeout(900)
 st=await state();check(st.met,'E nimmt die erste Antwort, Zugang erteilt')
 await shot('06-elena-antwortet');log.push('Antwort: '+(await p.locator('#askLine').textContent()).slice(0,90))
 // Nach rechts zum Gleis drehen und an die Bahnsteigkante gehen (Kante blockiert: Höhenstufe)
 await look(420);await p.waitForTimeout(400);await shot('07-blick-gleis')
 await hold('KeyW',1800);log.push('Am Gleis '+JSON.stringify(await state()))
 check((await state()).ask==='','Weggehen beendet das Gespräch')
 // Auf die Maschine warten und sie im Blick behalten. Sie schießt aus 8–14 m und kommt mit Sichtlinie nicht näher (#90):
 // sobald sie in Sichtweite ist, auf sie zugehen und unter 11 m den ECHO-Impuls auslösen
 const face=()=>p.evaluate(()=>{const b=window.ECHODEV.botpos();window.ECHODEV.face(b[0],b[1])})
 st=await state()
 for(let i=0;i<120&&st.botDist>17;i++){await p.waitForTimeout(500);await face();st=await state()}
 for(let i=0;i<60&&st.botDist>10.5;i++){for(let k=0;k<4;k++)await face();await hold('KeyW',250);st=await state()}
 log.push('Maschine nah '+JSON.stringify(st));await shot('08-maschine-nah')
 await p.keyboard.press('KeyG');await p.waitForTimeout(900);await shot('09-impuls')
 st=await state();log.push('Nach Impuls '+JSON.stringify(st));check(st.freeze>0,'ECHO-Impuls friert die Maschine ein');check(!st.hits,'Jonas wird am Wächter nicht ausgeschaltet')
 // Für die Stationen die Maschine fern im Süden festhalten
 await p.evaluate(()=>window.ECHODEV.bot(12.6,31,Math.PI))
 // Depot 07: Tor hochhalten
 await cam(-10,-38.1,0,.02)
 await station('10-tor',1900,800,s=>s.open)
 await p.waitForTimeout(1600);await shot('11-tor-offen')
 // Energiezelle im Depot
 await cam(-10,-45.3,0,-.42)
 await station('12-zelle',1500,700,s=>s.owner)
 // Fundstücke: kurz E, Einblendung am Rand, kein Fenster
 for(const [k,x,z,yaw,pitch] of [['note',6.6,5.7,0,-.75],['tape',-12.5,-5.5,0,-.55],['bag',-8.2,14.5,0,-.65]]){
  await cam(x,z,yaw,pitch);await p.waitForTimeout(500)
  await p.keyboard.press('KeyF');await p.waitForTimeout(700)
  st=await state();check(st[k]&&st.found&&!await modal(),'Fundstück '+k+': Einblendung ohne Fenster')
  if(k==='note')await shot('13-fundstueck')
 }
 // Reservezelle am Güterwagen
 await cam(12,-19.4,0,-.5)
 await station('14-reserve',1500,700,s=>s.spare)
 // Schaltwarte: hochfahren (halten), dann Wahl im HUD
 await cam(15.1,-27,-Math.PI/2,-.12)
 st=await station('15-schaltwarte',1300,500,s=>s.ask==='grid'&&s.choices===4)
 await shot('16-schaltwarte-wahl')
 await p.keyboard.press('Digit1');await p.waitForTimeout(1100)
 st=await state();check(st.grid==='both'&&st.ask===''&&!await modal(),'Taste 1: beide Leitungen versorgt, Auswahl geschlossen')
 await shot('17-schaltwarte-hebel')
 // Funkmast: senden (halten), danach das Ende als Fenster
 await cam(16.5,16.2,Math.atan2(-(17.4-16.5),-(17.28-16.2)),-.32)
 await station('18-mast',2400,1100,s=>s.done)
 await p.waitForTimeout(2600)
 st=await state();check(st.panel==='end','Ende erscheint nach dem Senden');await shot('19-ende')
 await ctx.close();await b.close()
 const vids=fs.readdirSync(out).filter(f=>f.endsWith('.webm'))
 console.log(log.join('\n'));console.log('Video:',vids.join(', '));console.log('Fehler:',JSON.stringify(errors))
 if(failed.length||errors.length){console.log('NICHT BESTANDEN: '+[...failed,...errors].join(' | '));process.exit(1)}
 console.log('BESTANDEN')
})()
