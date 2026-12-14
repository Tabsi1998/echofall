// Rundgang mit Ton: prüft, dass alle Klänge geladen sind und die Zonen umschalten, und nimmt ein Video mit Ton auf.
// node tests/audio_tour.cjs <ausgabeordner>   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs; ffmpeg im PATH)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
const fail=[],ok=(name,cond,info)=>{console.log((cond?'OK     ':'FEHLER ')+name+(info!==undefined?'  '+JSON.stringify(info):''));if(!cond)fail.push(name)}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().startsWith('Ton fehlt'))errors.push(m.text())})
 p.setDefaultTimeout(60000)
 await p.goto(url+'/?dev=1&q=hoch');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForFunction(()=>window.ECHODEV.ambience.dev.layers().length===5)
 const t0=Date.now()
 await p.evaluate(()=>{const a=window.ECHODEV.audio,rec=new MediaRecorder(a.dev.capture(),{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000});window.CHUNKS=[];rec.ondataavailable=e=>window.CHUNKS.push(e.data);rec.start(500);window.REC=rec})
 const names=['player.step.stone','player.step.gravel','player.step.wood','drip','amb_wire','thunder','bell.far','walker.step','walker.servo','echo.pulse','ui.radio','world.gate','player.hit','amb_rain_open','amb_rain_roof','amb_rain_inside','amb_wind']
 const missing=await p.evaluate(n=>n.filter(x=>!window.ECHODEV.audio.dev.has(x)),names)
 ok('Alle Klänge geladen',missing.length===0,missing)
 const level=ms=>p.evaluate(ms=>new Promise(res=>{const a=window.ECHODEV.audio;let sum=0,n=0;const t=performance.now();const f=()=>{sum+=a.dev.level().rms;n++;performance.now()-t<ms?setTimeout(f,40):res(+(sum/n).toFixed(4))};f()}),ms)
 const stop=async(name,cam,ms,expect)=>{await p.evaluate(v=>window.ECHODEV.cam(...v),cam);await p.waitForTimeout(1500);const rms=await level(ms),zone=await p.evaluate(()=>window.ECHODEV.ambience.dev.zone);ok(name+': Zone '+expect+', hörbar',zone===expect&&rms>.003,{zone,rms});return rms}
 const roof=await stop('Bahnsteig unter dem Dach',[-6,20,0,0],6000,'roof')
 const open=await stop('Rampe im Freien',[-6,29,.4,.05],5000,'open')
 await p.evaluate(()=>window.ECHODEV.audio.play('thunder',{bus:'ambience',gain:.9}));await p.waitForTimeout(9000)
 // Zum Wächter: er läuft Patrouille, in der Nähe hört man Schritte und Antrieb
 const [bx,bz]=await p.evaluate(()=>window.ECHODEV.botpos())
 await stop('Gleisfeld beim Wächter',[Math.max(bx,-1.5),bz+15,0,.1],4000,'open')
 await p.evaluate(()=>window.ECHODEV.audio.play('echo.pulse'));await p.waitForTimeout(3500)
 const inside=await stop('Wartungsraum',[-12.5,-4,1.2,0],6000,'inside')
 await stop('Zurück auf den Bahnsteig',[-6,4,0,0],4000,'roof')
 ok('Drinnen ist es leiser als draußen',inside<open&&inside<roof,{roof,open,inside})
 ok('Keine Fehler, keine fehlenden Dateien',errors.length===0,errors)
 const audioFile=path.join(out,'rundgang-ton.webm')
 const data=await p.evaluate(()=>new Promise(res=>{window.REC.onstop=async()=>{const buf=await new Blob(window.CHUNKS).arrayBuffer();let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));res(btoa(s))};window.REC.stop()}))
 fs.writeFileSync(audioFile,Buffer.from(data,'base64'))
 const offset=(t0-START)/1000
 const video=p.video();await ctx.close();await b.close()
 const raw=await video.path(),final=path.join(out,'rundgang-mit-ton.mp4')
 // Das Video läuft seit dem Öffnen der Seite, der Ton erst seit Spielbeginn: Ton um die Differenz verzögern
 execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-itsoffset',String(offset),'-i',audioFile,'-map','0:v','-map','1:a','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest',final])
 console.log('Video:',final,'\n'+(fail.length?fail.length+' FEHLER':'Alles OK'));process.exit(fail.length?1:0)
})()
const START=Date.now()
