// Abnahme-Video mit Ton für #19 und #26: Schritte über alle Untergründe, Schuss in drei Umgebungen, Dämpfer.
// node tests/klang_tour.cjs <ausgabeordner>   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs; ffmpeg im PATH)
// Schreibt klang-tour.mp4 und klang-ton.webm. Prüft nebenbei, dass die erwarteten Klänge fallen; den Höreindruck prüft nur das Video.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
const START=Date.now()
const fail=[],ok=(name,cond,info)=>{console.log((cond?'OK     ':'FEHLER ')+name+(info!==undefined?'  '+JSON.stringify(info):''));if(!cond)fail.push(name)}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().startsWith('Ton fehlt'))errors.push(m.text())})
 p.setDefaultTimeout(90000)
 await p.goto(url+'/?dev=1&q=niedrig');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.locator('body.live').waitFor();await p.evaluate(()=>ECHODEV.holdFlash(0))
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForFunction(()=>ECHODEV.ambience.dev.own().length===2);await p.waitForTimeout(1000)
 const t0=Date.now()
 await p.evaluate(()=>{const rec=new MediaRecorder(ECHODEV.audio.dev.capture(),{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000});window.CHUNKS=[];rec.ondataavailable=e=>CHUNKS.push(e.data);rec.start(500);window.REC=rec})
 const wait=ms=>p.waitForTimeout(ms)
 const heard=()=>p.evaluate(()=>{const l=ECHODEV.audio.dev.played();ECHODEV.audio.dev.forget();return l})
 const pull=async()=>{if(!await p.evaluate(()=>!!document.pointerLockElement)){await p.mouse.click(800,450);await wait(120)}await p.mouse.click(800,450)}
 // Wächter weit weg auf Streife, damit nur die eigenen Geräusche zu hören sind
 await p.evaluate(()=>{ECHODEV.me({shield:1e9});ECHODEV.bot(12.6,-36,0)})
 // 1. Schritte (#26): je Untergrund erst gehen, dann rennen, dann geduckt. Vor jedem Startpunkt liegen mindestens 2,2 m desselben Untergrunds.
 const grounds=[['Pflaster',-7.5,20,0,'stone'],['Schotter',6.6,14,-.75,'gravel'],['Schiene',.7525,14,-.75,'metal'],['Pfütze',-5.6,-23.6,0,'water'],['Holz im Wartungsraum',-12,-1,0,'wood'],['Stahlplatte im Depot',-10,-44,0,'metal'],['Beton im Depot',-14,-46,0,'stone']]
 for(const [name,x,z,y,g] of grounds){
  for(const [how,keys,ms] of [['gehen',['KeyW'],1400],['rennen',['ShiftLeft','KeyW'],900],['geduckt',['KeyW'],1800]]){
   await p.evaluate(a=>{ECHODEV.cam(a[0],a[1],0,.25);ECHODEV.me({y:a[2],energy:100})},[x,z,y]);await wait(600)
   if(how==='geduckt'){await p.keyboard.press('KeyC');await wait(300)}
   await heard()
   for(const k of keys)await p.keyboard.down(k)
   await wait(ms)
   for(const k of [...keys].reverse())await p.keyboard.up(k)
   if(how==='geduckt'){await p.keyboard.press('KeyC');await wait(300)}
   const l=await heard();ok('Schritt '+name+' ('+how+'): '+g,l.includes('player.step.'+g),l.filter(k=>k.startsWith('player.step')))
  }
  await wait(500)
 }
 // Landen auf Schotter: vom Bahnsteig ins Gleisbett
 await p.evaluate(()=>ECHODEV.cam(-3.6,14,-Math.PI/2,0));await wait(400);await heard()
 await p.keyboard.down('KeyW');await wait(900);await p.keyboard.up('KeyW');let l=await heard()
 ok('Landen im Gleisbett',l.includes('player.land'),l)
 // Atem nach dem Rennen
 await p.evaluate(()=>ECHODEV.cam(-6,24,Math.PI,0));await wait(300)
 await p.keyboard.down('ShiftLeft');await p.keyboard.down('KeyW');await wait(5500);await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft');await wait(3500)
 // 2. Schuss (#19): je Umgebung drei Schüsse mit Pause für den Nachhall, dann gedämpft
 await p.keyboard.press('Digit2');await wait(800)
 const shots=[['im Freien',5,14,'gun.tail.open'],['unter dem Dach',-6,14,'gun.tail.roof'],['im Depot',-10,-46,'gun.tail.inside']]
 for(const [name,x,z,tail] of shots){
  await p.evaluate(a=>{ECHODEV.me({mag:8,rounds:16});ECHODEV.cam(a[0],a[1],0,.6)},[x,z]);await wait(1200);await heard()
  for(let i=0;i<3;i++){await pull();await wait(1600)}
  l=await heard();ok('Schuss '+name+': Knall, Mechanik, Nachhall, Hülse',l.includes('gun.shot')&&l.includes('gun.mech')&&l.includes(tail)&&l.includes('gun.shell'),l.filter(k=>k.startsWith('gun.')))
 }
 await p.evaluate(()=>{ECHODEV.silencer(true);ECHODEV.me({mag:8});ECHODEV.cam(5,14,0,.6)});await wait(1000);await heard()
 for(let i=0;i<3;i++){await pull();await wait(1400)}
 l=await heard();ok('Schuss mit Dämpfer',l.includes('gun.suppressed')&&!l.includes('gun.shot'),l.filter(k=>k.startsWith('gun.')))
 await p.evaluate(()=>ECHODEV.silencer(false));await wait(1500)
 ok('Keine Fehler, keine fehlenden Dateien',errors.length===0,errors)
 const audioFile=path.join(out,'klang-ton.webm')
 const data=await p.evaluate(()=>new Promise(res=>{REC.onstop=async()=>{const buf=await new Blob(CHUNKS).arrayBuffer();let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));res(btoa(s))};REC.stop()}))
 fs.writeFileSync(audioFile,Buffer.from(data,'base64'))
 const video=p.video();await ctx.close();await b.close()
 const raw=await video.path(),final=path.join(out,'klang-tour.mp4')
 // Das Video läuft seit dem Öffnen der Seite, der Ton erst seit Spielbeginn: Ton um die Differenz verzögern
 execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-itsoffset',String((t0-START)/1000),'-i',audioFile,'-map','0:v','-map','1:a','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest',final])
 console.log('Video:',final,'\n'+(fail.length?fail.length+' FEHLER':'Alles OK'));process.exit(fail.length?1:0)
})()
