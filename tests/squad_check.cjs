// Schleich- und Alarmszene (#46, #47) als Video plus Bilder.
// Schleichen: Jonas lenkt den Wächter mit einem Stein (V) ab und geht hinter ihm vorbei.
// Alarm: die Drohne erfasst ihn im Lichtkreis, meldet ihn, der Wächter kommt als Verstärkung; zwei Schüsse auf einen Rotor.
// node tests/squad_check.cjs <ausgabeordner>   (ECHOFALL_URL, PW_PATH wie bei tests/tour.cjs). Exit-Code 1 bei Fehlern.
// Alle Wartezeiten zählen Spielzeit (s.time), damit die Prüfung auch auf langsamer Grafik gilt.
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171'
const out=process.argv[2]||'squad';fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const ctx=await b.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}})
 const p=await ctx.newPage(),log=[],errors=[],fails=[],t0=Date.now()
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 const state=()=>p.evaluate(()=>window.ECHODEV?.state?.())
 const shot=async n=>{const at=((Date.now()-t0)/1000).toFixed(2);await p.screenshot({path:path.join(out,n+'.png')});log.push(at+' s '+n+' '+JSON.stringify(await state()))}
 // Spielzeit statt Uhrzeit: ms meint Millisekunden im Spiel
 const until=async(f,ms=8000)=>{let s=await state();const t=s.time;while(!f(s)&&s.time-t<ms/1000){await p.waitForTimeout(20);s=await state()}return f(s)}
 const wait=ms=>until(()=>false,ms)
 const expect=async(name,f,ms)=>{const ok=await until(f,ms);log.push(name+': '+ok);if(!ok)fails.push(name)}
 const hold=async(k,ms)=>{await p.keyboard.down(k);await wait(ms);await p.keyboard.up(k)}
 // Kurzer Tastendruck, der kein Bild verpasst: halten, bis das Spiel ihn gesehen hat
 const tap=async(k,f)=>{await p.keyboard.down(k);await until(f,1000);await p.keyboard.up(k);await wait(100)}
 await p.goto(url+'/?dev=1');await p.evaluate(()=>localStorage.clear());await p.reload()
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
 await wait(2000)
 // Schleichszene: Jonas am Nordende der Wagen (Gleis 2), der Wächter steht 12 m nördlich und schaut von ihm weg nach Norden
 await tap('KeyC',s=>s.duck) // ducken
 await p.evaluate(()=>{const D=window.ECHODEV;D.bot(5.8,-22,Math.PI,true);D.calm();D.cam(5.4,-10,Math.PI*.5,.05)})
 await expect('Start unentdeckt',s=>s.duck&&s.bot==='patrol'&&s.alert===0,1000)
 await shot('01-schleichen-start')
 // Blick nach Nordwesten: der Stein landet gut 8 m links vom Wächter, weit weg von Jonas' Weg (Hörweite NOISE.stone 16 m)
 await p.evaluate(()=>window.ECHODEV.cam(5.4,-10,.64,.05))
 await tap('KeyV',s=>s.tosses===1)
 await expect('Stein geworfen',s=>s.tosses===1,500)
 await expect('Wächter hört den Stein',s=>s.bot==='search'&&s.alert===1,2000)
 await wait(1500);await shot('02-wachter-dreht-zum-stein')
 await wait(5000);await shot('03-wachter-sucht')
 // Hinter ihm durch nach Norden
 await p.evaluate(()=>window.ECHODEV.cam(11.8,-14,0,0)) // Blick nach Norden, geduckt rechts hinter dem Wächter vorbei
 await hold('KeyW',3500);await shot('04-vorbei')
 await expect('nicht entdeckt',s=>s.bot!=='hunt',500)
 // Alarmszene: Zelle gilt als genommen, die Drohne fliegt über dem Gleisfeld auf Jonas zu
 await tap('KeyC',s=>!s.duck)
 await p.evaluate(()=>{const D=window.ECHODEV;D.give({owner:'solo'});D.bot(5.8,-40,0,true);D.calm();D.drone(13,-20,0);D.cam(13,-8,0,.35)})
 await expect('Drohne erfasst',s=>s.drone==='track',14000);await shot('05-im-licht')
 await expect('Meldung',s=>s.reports>=1,4000);await shot('06-meldung')
 await expect('Alarm im Gebiet',s=>s.alert===2,500)
 await expect('Wächter kommt',s=>s.bot==='hunt',500)
 // Auf einen Rotor schießen
 await p.evaluate(()=>window.ECHODEV.weapon('gun'));await wait(600)
 for(let i=0;i<4;i++){await p.evaluate(()=>{const D=window.ECHODEV,[x,y,z]=D.dronepos();D.lookAt(x+.6,y+.1,z+.6);D.ads(true);D.fire()});await wait(450);await shot('07-schuss-'+i)}
 await wait(3000);await shot('08-ende')
 log.push('Ende '+JSON.stringify(await state()))
 await ctx.close();await b.close()
 console.log(log.join('\n'));console.log('Video:',fs.readdirSync(out).filter(f=>f.endsWith('.webm')).join(', '));console.log('Fehler:',JSON.stringify(errors),'Nicht erfüllt:',JSON.stringify(fails))
 process.exit(errors.length||fails.length?1:0)
})()
