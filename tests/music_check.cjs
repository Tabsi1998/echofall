// Dynamische Musik im echten Spiel (#41): Erkunden → Spannung → Kampf → Ruhe → Stille, mit Video und Ton.
// node tests/music_check.cjs <ausgabeordner>   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs; ffmpeg im PATH)
// Prüft die Stufen und dass jeder Wechsel auf einer Schlaggrenze liegt. Den Höreindruck prüft nur das Video.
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
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await p.waitForFunction(()=>ECHODEV.music.dev.playing())
 const t0=Date.now()
 await p.evaluate(()=>{const rec=new MediaRecorder(ECHODEV.audio.dev.capture(),{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000});window.CHUNKS=[];rec.ondataavailable=e=>CHUNKS.push(e.data);rec.start(500);window.REC=rec})
 // Stufen mitschreiben; jeder Wechsel muss auf einer Schlaggrenze ab Start der Schleifen liegen
 const seen=[],offbeat=[]
 const poll=setInterval(async()=>{try{const m=await p.evaluate(()=>{const d=ECHODEV.music.dev;return {l:d.level,t0:d.t0,at:d.lastAt,mode:ECHODEV.state().bot}});
  if(seen[seen.length-1]?.l!==m.l){seen.push(m);const k=(m.at-m.t0)/.625;if(m.l!==0&&Math.abs(k-Math.round(k))>.01)offbeat.push(k)}}catch{}},200)
 const wait=ms=>p.waitForTimeout(ms),level=()=>p.evaluate(()=>ECHODEV.music.dev.level)
 const reach=async(l,ms)=>{const end=Date.now()+ms;while(Date.now()<end){if(await level()===l)return true;await p.evaluate(()=>ECHODEV.me({hp:100}));await wait(200)}return false}
 // 1. Erkunden: Wächter weit weg auf Streife, nach kurzer Stille setzt die Musik ein
 await p.evaluate(()=>{ECHODEV.bot(12.6,-36,0);ECHODEV.cam(-6,10,0,0)})
 ok('Zum Start erst Stille',await level()===0)
 ok('Erkunden setzt ein',await reach(1,12000));await wait(10000)
 // 2. Spannung: Scan in 20 m Abstand lockt ihn, er sucht
 await p.evaluate(()=>{ECHODEV.bot(5,-14,Math.PI,true);ECHODEV.cam(-6,4,0,0)});await wait(300);await p.keyboard.press('KeyT')
 ok('Suche: Spannung',await reach(2,3000),await p.evaluate(()=>ECHODEV.state().bot));await wait(4000)
 // 3. Kampf: direkt vor ihm, ohne Schutz
 await p.evaluate(()=>{ECHODEV.me({shield:0});ECHODEV.bot(5,-2,0,true);ECHODEV.cam(5,8,0,.05)})
 ok('Jagd: Kampf',await reach(3,6000),await p.evaluate(()=>ECHODEV.state().bot))
 for(let i=0;i<60;i++){await p.evaluate(()=>ECHODEV.me({hp:100}));await wait(200)}
 // 4. Ruhe: unsichtbar machen, er verliert die Spur, sucht, gibt auf; das Erkunden klingt nach, dann Stille
 await p.evaluate(()=>{ECHODEV.me({shield:1e9,hp:100});ECHODEV.cam(-6,10,0,0)})
 ok('Ziel verloren: zurück zur Spannung',await reach(2,9000))
 ok('Entwarnung: Ruhe mit Erkunden',await reach(1,40000))
 ok('Danach Stille',await reach(0,40000))
 await wait(3000);clearInterval(poll)
 ok('Reihenfolge der Stufen',/1.*2.*3.*2.*1.*0/.test(seen.map(m=>m.l).join('')),seen.map(m=>m.l+':'+m.mode))
 ok('Wechsel liegen auf Schlaggrenzen',!offbeat.length,offbeat)
 // Pause: Musik schweigt
 await p.evaluate(()=>{ECHODEV.me({shield:0});ECHODEV.bot(5,-2,0,true);ECHODEV.cam(5,8,0,.05)});await reach(3,6000)
 await p.keyboard.press('Escape');await wait(500);ok('Pause: Musik schweigt',await level()===0)
 ok('Keine Fehler, keine fehlenden Dateien',errors.length===0,errors)
 const audioFile=path.join(out,'musik-ton.webm')
 const data=await p.evaluate(()=>new Promise(res=>{REC.onstop=async()=>{const buf=await new Blob(CHUNKS).arrayBuffer();let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));res(btoa(s))};REC.stop()}))
 fs.writeFileSync(audioFile,Buffer.from(data,'base64'))
 const video=p.video();await ctx.close();await b.close()
 const raw=await video.path(),final=path.join(out,'musik-wechsel.mp4')
 // Das Video läuft seit dem Öffnen der Seite, der Ton erst seit Spielbeginn: Ton um die Differenz verzögern
 execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-itsoffset',String((t0-START)/1000),'-i',audioFile,'-map','0:v','-map','1:a','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest',final])
 console.log('Video:',final,'\n'+(fail.length?fail.length+' FEHLER':'Alles OK'));process.exit(fail.length?1:0)
})()
