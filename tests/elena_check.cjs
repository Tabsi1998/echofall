// Elena im Browser (#21, #22): geht, bleibt stehen, spricht (Untertitel, Mund, Stimme), duckt sich vor dem Wächter.
// node tests/elena_check.cjs <ausgabeordner> [profil]   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs; ffmpeg im PATH)
// Ergebnis: elena.mp4 (mit Ton, falls ffmpeg vorhanden), Bilder je Abschnitt, Exit-Code 1 bei Fehlern.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process')
const url=env('URL')||'http://127.0.0.1:3100',out=process.argv[2]||'shots',q=process.argv[3]||'hoch'
;(async()=>{
 fs.mkdirSync(out,{recursive:true})
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage();const errors=[],fails=[];p.on('pageerror',e=>errors.push(e.message))
 const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'ok   ':'FEHLER ')+m)}
 await p.goto(url+'/?dev=1&q='+q);await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 // Ton mitschneiden (Stimme ist räumlich, also so, wie man sie im Spiel hört)
 await p.evaluate(()=>{const st=window.ECHODEV.audio.dev.capture(),r=new MediaRecorder(st),c=[];r.ondataavailable=e=>c.push(e.data);r.start();window.__rec={r,c}})
 const look=(x,z)=>p.evaluate(([x,z])=>{const e=window.ECHODEV.elena();window.ECHODEV.cam(x,z,Math.atan2(-(e.x-x),-(e.z-z)),-.08)},[x,z])
 const her=()=>p.evaluate(()=>window.ECHODEV.elena())
 // 1) Abstand 5 m: sie geht ihre Runde
 await p.evaluate(()=>{window.ECHODEV.holdFlash(.25);window.ECHODEV.bot(5.8,-34,0)})
 await look(-3.6,8.2);const a=await her();await p.waitForTimeout(15000);const a2=await her() // längste Pause 12 s
 ok(Math.hypot(a2.x-a.x,a2.z-a.z)>.3,'Elena geht zwischen Wegpunkten ('+Math.hypot(a2.x-a.x,a2.z-a.z).toFixed(2)+' m)')
 await p.screenshot({path:path.join(out,'elena-geht.png')})
 // 2) Näher heran: sie bleibt stehen und schaut her
 await look(-5.2,6.4);await p.waitForTimeout(2500);const c1=await her();await p.waitForTimeout(1500);const c2=await her()
 ok(Math.hypot(c2.x-c1.x,c2.z-c1.z)<.02,'bleibt stehen, wenn man nah ist')
 // 3) Gespräch: Untertitel mit Sprecher, Mund bewegt sich, Stimme (falls Aufnahme da)
 const t=await p.evaluate(()=>window.ECHODEV.talk());await p.waitForTimeout(600)
 ok(await p.locator('#ask').isVisible()&&(await p.locator('#askTag').textContent()).includes('ELENA'),'Untertitel mit Sprechername')
 const mouth=await p.evaluate(()=>{const m=[];window.ECHOSCENE.elena.root.traverse(o=>{if(o.morphTargetInfluences)m.push(Math.max(...o.morphTargetInfluences.slice(0,15)))});return Math.max(0,...m)})
 ok(mouth>.15,'Mundformen aktiv ('+mouth.toFixed(2)+')')
 if(t.voice)ok((await p.evaluate(()=>window.ECHODEV.audio.dev.played())).some(n=>n.startsWith('line.elena.')),'Stimme abgespielt')
 else console.log('hinweis Keine Sprachaufnahme (public/assets/audio/voice/index.json) – Mund folgt dem Text')
 await p.screenshot({path:path.join(out,'elena-spricht.png')});await p.waitForTimeout(6000)
 // 4) Wächter kommt nah: sie duckt sich, wird leise, flüstert
 await p.evaluate(()=>{window.ECHODEV.cam(-5.2,6.4,1.2,-.05);window.ECHODEV.bot(-1.6,1,-Math.PI/2)})
 await p.waitForTimeout(2500);const d=await her()
 ok(d.quiet>.9&&d.y<1.3,'duckt sich und wird leise (Kopf '+d.y.toFixed(2)+' m)')
 const w=await p.evaluate(()=>window.ECHODEV.talk('again'))
 ok(w.note.length>0,'Untertitel zeigt Flüstern');await p.waitForTimeout(800)
 await p.screenshot({path:path.join(out,'elena-duckt.png')});await p.waitForTimeout(4000)
 const audioFile=path.join(out,'elena-ton.webm')
 const buf=await p.evaluate(()=>new Promise(res=>{const {r,c}=window.__rec;r.onstop=async()=>{const b=new Blob(c);const a=new Uint8Array(await b.arrayBuffer());res(Array.from(a))};r.stop()}))
 fs.writeFileSync(audioFile,Buffer.from(buf))
 const video=p.video();await ctx.close();await b.close()
 const raw=await video.path(),final=path.join(out,'elena.mp4')
 try{execFileSync('ffmpeg',['-v','error','-y','-i',raw,'-i',audioFile,'-c:v','libx264','-crf','21','-pix_fmt','yuv420p','-c:a','aac','-shortest',final]);fs.unlinkSync(raw);console.log('Video: '+final)}catch(e){console.log('ffmpeg fehlt oder scheiterte, Rohvideo: '+raw)}
 if(errors.length)console.log('Seitenfehler: '+errors.join(' | '))
 process.exit(errors.length||fails.length?1:0)
})()
