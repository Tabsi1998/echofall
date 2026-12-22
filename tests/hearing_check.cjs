// Hörhilfen (#44), Klangsprache der Maschinen (#43) und MORPHEUS (#42) im echten Spiel, mit Video und Ton.
// node tests/hearing_check.cjs <ausgabeordner>   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs; ffmpeg im PATH). Exit-Code 1 bei Fehler.
// Prüft: Optionen wirken sofort und bleiben nach dem Neuladen; Signal beim Entdecken, Ruf und Funk nach 2,6 s, MORPHEUS aus der Maschine
// und über die Bahnhofslautsprecher mit Untertitel; Geräusche-Anzeige mit Pfeil.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
const fail=[],ok=(name,cond,info)=>{console.log((cond?'OK     ':'FEHLER ')+name+(info!==undefined?'  '+JSON.stringify(info):''));if(!cond)fail.push(name)}
const START=Date.now()
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().startsWith('Ton fehlt'))errors.push(m.text())})
 p.setDefaultTimeout(60000)
 const wait=ms=>p.waitForTimeout(ms),st=()=>p.evaluate(()=>ECHODEV.state())
 const heard=()=>p.evaluate(()=>{const l=ECHODEV.audio.dev.played();ECHODEV.audio.dev.forget();return l})
 await p.goto(url+'/?dev=1&q=niedrig');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.locator('body.live').waitFor();await p.mouse.click(5,5) // erste Eingabe startet den Ton
 // Optionen im Menü: jede Wahl wirkt sofort
 const choose=async(group,label)=>{await p.click(`#text .seg[aria-label="${group}"] button:text-is("${label}")`);await wait(150)}
 await p.click('#settings')
 await choose('Dynamikumfang','Nacht');await choose('Ausgabe','Mono')
 await choose('Untertitel','Sehr groß');await choose('Untertitel-Hintergrund','Voll');await choose('Geräusche anzeigen','An')
 const now=()=>p.evaluate(()=>({ears:ECHODEV.audio.dev.ears,subs:document.body.dataset.subs,bg:document.body.dataset.subbg}))
 let o=await now()
 ok('Sofort: Nacht, Mono (1 Kanal), sehr große Untertitel, voller Hintergrund',o.ears.range==='night'&&o.ears.mono&&o.ears.channels===1&&o.subs==='huge'&&o.bg==='solid',o)
 await p.reload();await p.locator('body.live').waitFor();await p.mouse.click(5,5);await wait(300)
 o=await now()
 ok('Nach dem Neuladen gespeichert',o.ears.range==='night'&&o.ears.mono&&o.subs==='huge'&&o.bg==='solid',o)
 await p.click('#settings');await choose('Dynamikumfang','Kino');await choose('Ausgabe','Stereo');o=await now()
 ok('Zurück auf Kino und Stereo, sofort',o.ears.range==='cinema'&&!o.ears.mono&&o.ears.channels===2,o)
 await choose('Dynamikumfang','Normal');await p.keyboard.press('Escape');await wait(300)
 // Ins Spiel, Tonaufnahme läuft ab hier
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForFunction(()=>ECHODEV.ambience.dev.own().length===2);await wait(1200)
 const t0=Date.now()
 await p.evaluate(()=>{const rec=new MediaRecorder(ECHODEV.audio.dev.capture(),{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000});window.CHUNKS=[];rec.ondataavailable=e=>window.CHUNKS.push(e.data);rec.start(500);window.REC=rec})
 const need=['sig.walker.search','sig.walker.alert','sig.walker.call','sig.walker.calm','mech.radio','morpheus.station','morpheus.station2','morpheus.found','morpheus.search','morpheus.reboot']
 const missing=await p.evaluate(n=>n.filter(k=>!ECHODEV.audio.dev.has(k)),need)
 ok('Signale, Funk und MORPHEUS geladen',!missing.length,missing)
 // Durchsage über die Bahnhofslautsprecher, unter dem Dach
 await p.evaluate(()=>{ECHODEV.bot(12.6,-36,0);ECHODEV.cam(-6,4,0,0)});await wait(500);await heard()
 await p.evaluate(()=>ECHODEV.announce());await wait(400)
 let l=await heard(),who=await p.evaluate(()=>document.getElementById('speaker').textContent)
 ok('Durchsage: mehrere Lautsprecher nacheinander, Untertitel MORPHEUS',l.filter(k=>k==='morpheus.station').length>=3&&who.includes('MORPHEUS'),{l,who})
 await wait(7500)
 // Wächter entdeckt dich: Signal, MORPHEUS aus der Maschine, nach 2,6 s Ruf und Funk; Anzeige mit Pfeil
 await p.evaluate(()=>{ECHODEV.me({shield:1e9});ECHODEV.bot(5,-8,0,true);ECHODEV.cam(5,8,0,.05)});await wait(2500);await heard()
 await p.evaluate(()=>{ECHODEV.bot(5,-2,0,true);ECHODEV.me({shield:0})});let n=0
 while((await st()).bot!=='hunt'&&n++<40)await wait(100)
 await wait(400);l=await heard()
 ok('Entdeckt: Signal und MORPHEUS aus der Maschine',l.includes('sig.walker.alert')&&l.includes('morpheus.found'),l)
 const c=await p.evaluate(()=>ECHODEV.cues());ok('Anzeige: Signal mit Pfeil',c.some(x=>/^[↑↗→↘↓↙←↖] Signal: entdeckt$/.test(x)),c)
 await wait(3400);l=await heard()
 ok('Nach kurzer Zeit: Ruf nach Verstärkung und Funkverkehr',l.includes('sig.walker.call')&&l.includes('mech.radio'),l)
 await p.evaluate(()=>{ECHODEV.me({shield:1e9,hp:100})});n=0;while((await st()).bot!=='patrol'&&n++<300)await wait(100)
 await wait(300);l=await heard();ok('Zurück auf Streife: Entwarnung',l.includes('sig.walker.calm'),l)
 ok('Keine Fehler, keine fehlenden Dateien',errors.length===0,errors)
 const audioFile=path.join(out,'hoerhilfen-ton.webm')
 const data=await p.evaluate(()=>new Promise(res=>{window.REC.onstop=async()=>{const u=new Uint8Array(await new Blob(window.CHUNKS).arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));res(btoa(s))};window.REC.stop()}))
 fs.writeFileSync(audioFile,Buffer.from(data,'base64'))
 const video=p.video();await ctx.close();await b.close()
 const final=path.join(out,'maschinen-und-morpheus-mit-ton.mp4')
 execFileSync('ffmpeg',['-v','error','-y','-i',await video.path(),'-itsoffset',String((t0-START)/1000),'-i',audioFile,'-map','0:v','-map','1:a','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest',final])
 console.log('Video:',final,'\n'+(fail.length?fail.length+' FEHLER':'Alles OK'));process.exit(fail.length?1:0)
})()
