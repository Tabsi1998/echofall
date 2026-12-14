// Menü-Ton prüfen und als Video mit Ton aufnehmen: Musik in zwei Schichten, Regen, Funkstörung, Menü-Töne.
// node tests/menu_sound.cjs <ausgabeordner>   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs; ffmpeg im PATH)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
const START=Date.now()
const fail=[],ok=(name,cond,info)=>{console.log((cond?'OK     ':'FEHLER ')+name+(info!==undefined?'  '+JSON.stringify(info):''));if(!cond)fail.push(name)}
const db=v=>+(20*Math.log10(Math.max(v,1e-6))).toFixed(1)
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 p.setDefaultTimeout(60000)
 await p.goto(url+'/?dev=1&q=hoch');await p.locator('body.live').waitFor();await p.evaluate(()=>window.ECHODEV.holdFlash(0))
 const level=ms=>p.evaluate(ms=>new Promise(res=>{const a=window.ECHODEV.audio;let sum=0,n=0;const t=performance.now();const f=()=>{const l=a.dev.level();sum+=l.rms*l.rms;n++;performance.now()-t<ms?requestAnimationFrame(f):res(Math.sqrt(sum/n))};f()}),ms)
 const set=v=>p.evaluate(v=>window.ECHODEV.audio.volumes({master:.75,ambience:.75,sfx:.75,voice:1,music:.5,...v}),v)
 ok('Vor der ersten Eingabe bleibt es still (Browser-Regel)',await p.evaluate(()=>!window.ECHODEV.audio.dev.ctx))
 await p.keyboard.press('ArrowDown');await p.waitForFunction(()=>window.ECHODEV.menuSound.dev.playing())
 const t0=Date.now()
 await p.evaluate(()=>{const a=window.ECHODEV.audio,rec=new MediaRecorder(a.dev.capture(),{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000});window.CHUNKS=[];rec.ondataavailable=e=>window.CHUNKS.push(e.data);rec.start(500);window.REC=rec})
 const names=['music.menu.bed','music.menu.theme','radio.static','ui.move','ui.ok','ui.back']
 ok('Alle Menü-Klänge geladen',(await p.evaluate(n=>n.filter(x=>!window.ECHODEV.audio.dev.has(x)),names)).length===0)
 // Eine Runde hören lassen: Fläche, dann Thema, dann ein Fetzen Funkstörung
 await p.waitForTimeout(22000);await p.evaluate(()=>window.ECHODEV.audio.play('radio.static',{bus:'voice',gain:.3}));await p.waitForTimeout(8000)
 const all=await level(6000)
 await set({music:0});await p.waitForTimeout(1500);const rain=await level(5000)
 await set({ambience:0});await p.waitForTimeout(1500);const music=await level(6000)
 await set({ambience:0,music:0});await p.waitForTimeout(1500);const none=await level(2000)
 await set({})
 ok('Musik liegt hörbar über dem Regen, aber unter -18 dBFS',music>rain*1.3&&db(music)<-18,{gesamt:db(all),regen:db(rain),musik:db(music)})
 ok('Regler Musik und Umgebung auf 0: still',db(none)<-55,{rest:db(none)})
 // Menü-Töne beim Wählen und Bestätigen, dann eine Weile laufen lassen
 await p.waitForTimeout(1500)
 for(const k of ['ArrowDown','ArrowDown','ArrowUp','Enter']){await p.keyboard.press(k);await p.waitForTimeout(700)}
 await p.keyboard.press('ArrowDown');await p.waitForTimeout(500);await p.keyboard.press('Escape');await p.waitForTimeout(9000)
 // Start: Musik klingt aus, im Spiel läuft sie nicht; zurück im Menü kommt sie wieder
 await p.evaluate(()=>document.getElementById('solo').focus());await p.keyboard.press('Enter');await p.locator('#skip').waitFor();await p.waitForTimeout(3500)
 ok('Im Spiel läuft keine Menü-Musik',!(await p.evaluate(()=>window.ECHODEV.menuSound.dev.playing())))
 await p.click('#skip');await p.locator('#hud').waitFor();await p.waitForTimeout(2500)
 await p.keyboard.press('Escape');await p.getByText('Speichern und beenden').click();await p.waitForTimeout(6000)
 ok('Zurück im Menü läuft die Musik wieder',await p.evaluate(()=>window.ECHODEV.menuSound.dev.playing()))
 ok('Keine Fehler',errors.length===0,errors)
 const audioFile=path.join(out,'menue-ton.webm')
 const data=await p.evaluate(()=>new Promise(res=>{window.REC.onstop=async()=>{const buf=await new Blob(window.CHUNKS).arrayBuffer();let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));res(btoa(s))};window.REC.stop()}))
 fs.writeFileSync(audioFile,Buffer.from(data,'base64'))
 const offset=(t0-START)/1000,video=p.video();await ctx.close();await b.close()
 const raw=await video.path(),final=path.join(out,'menue-mit-ton.mp4')
 // Das Video läuft seit dem Öffnen der Seite, der Ton erst seit der ersten Eingabe
 execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-itsoffset',String(offset),'-i',audioFile,'-map','0:v','-map','1:a','-c:v','libx264','-crf','25','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest',final])
 fs.rmSync(raw,{force:true})
 console.log('Video:',final,'\n'+(fail.length?fail.length+' FEHLER':'Alles OK'));process.exit(fail.length?1:0)
})()
