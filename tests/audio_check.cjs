// Prüft die Audio-Engine im echten Browser: Signal kommt an, Regler wirken und bleiben gespeichert, Schleifen knacksen nicht.
// node tests/audio_check.cjs   (Server muss laufen; PW_PATH und ECHOFALL_URL wie bei shots.cjs)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const url=env('URL')||'http://127.0.0.1:32171'
const fail=[],ok=(name,cond,info)=>{console.log((cond?'OK     ':'FEHLER ')+name+(info!==undefined?'  '+JSON.stringify(info):''));if(!cond)fail.push(name)}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(60000)
 const enter=async()=>{
  // Wetterleuchten aus: sein Donner würde in die Pegelmessungen fallen
  await p.locator('body.live').waitFor();await p.evaluate(()=>window.ECHODEV.holdFlash(0))
  await p.click('#solo, #resume:not([hidden])');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor()
  // Die Klangkulisse würde die Pegelmessungen stören
  await p.waitForFunction(()=>window.ECHODEV.ambience.dev.layers().length===4);await p.evaluate(()=>window.ECHODEV.ambience.stop());await p.waitForTimeout(3000)} // bereits ausgelöste Wächter-Schritte klingen bis 2,4 s nach
 await p.goto(url+'/?dev=1&q=niedrig');await p.evaluate(()=>localStorage.clear());await p.reload();await enter()
 // Testtöne im Browser erzeugen: Sinus mit krummer Frequenz (harte Schleife würde knacksen) und mit glatter (nahtlos).
 await p.evaluate(()=>{
  const a=window.ECHODEV.audio,c=a.dev.ctx,tone=f=>{const buf=c.createBuffer(1,c.sampleRate,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=.5*Math.sin(2*Math.PI*f*i/c.sampleRate);return buf}
  a.register('test.rough',tone(220.25));a.register('test.smooth',tone(220));a.register('test.shot',tone(440),tone(660))
 })
 // Pegel über eine Zeitspanne beobachten: größter Effektivwert und größter Sprung zwischen zwei Abtastwerten
 const watch=ms=>p.evaluate(ms=>new Promise(res=>{const a=window.ECHODEV.audio;let rms=0,jump=0,min=1;const t0=performance.now();const f=()=>{const l=a.dev.level();rms=Math.max(rms,l.rms);min=Math.min(min,l.rms);jump=Math.max(jump,l.jump);performance.now()-t0<ms?setTimeout(f,20):res({rms:+rms.toFixed(4),min:+min.toFixed(4),jump:+jump.toFixed(4)})};f()}),ms)
 ok('Kontext läuft',await p.evaluate(()=>window.ECHODEV.audio.dev.ctx.state)==='running')
 ok('Stille ohne Quelle',(await watch(300)).rms<1e-4)
 ok('Unbekannter Klang wird still übergangen',await p.evaluate(()=>window.ECHODEV.audio.play('gibt.es.nicht'))===false)

 await p.evaluate(()=>{window.L=window.ECHODEV.audio.loop('test.rough',{bus:'ambience',gain:1,fade:.1,cross:.25})})
 await p.waitForTimeout(600)
 const rough=await watch(3200) // überstreicht mehrere Übergänge der Schleife
 // Ein 220-Hz-Sinus ändert sich zwischen zwei Abtastwerten um höchstens ~3 % seiner Amplitude; ein Knackser wäre ein Vielfaches.
 ok('Überblendete Schleife: Signal da, kein Knackser, kein Loch',rough.rms>.05&&rough.jump<.02&&rough.min>.03,rough)
 const before=rough.rms
 await p.evaluate(()=>{const a=window.ECHODEV.audio;a.volumes({master:.75,ambience:.25,sfx:.75,voice:1,music:.5})})
 await p.waitForTimeout(500);const quiet=await watch(400)
 ok('Bus-Regler senkt den Pegel',quiet.rms<before*.25,{before,after:quiet.rms})
 await p.evaluate(()=>window.ECHODEV.audio.volumes({master:0,ambience:.75,sfx:.75,voice:1,music:.5}))
 await p.waitForTimeout(500);ok('Gesamt 0 % ist still',(await watch(300)).rms<1e-3)
 await p.evaluate(()=>window.ECHODEV.audio.volumes({master:.75,ambience:.75,sfx:.75,voice:1,music:.5}))
 await p.evaluate(()=>window.L.stop(.2));await p.waitForTimeout(900)
 ok('Schleife stoppt sauber',(await watch(300)).rms<1e-3)

 await p.evaluate(()=>{window.L=window.ECHODEV.audio.loop('test.smooth',{fade:.1})});await p.waitForTimeout(500)
 const smooth=await watch(2400)
 ok('Nahtlose Schleife ohne Überblenden: kein Knackser',smooth.rms>.05&&smooth.jump<.02,smooth)
 await p.evaluate(()=>window.L.stop(.1));await p.waitForTimeout(600)

 // Gegenprobe: dieselbe krumme Aufnahme ohne Überblenden muss knacksen, sonst misst die Prüfung nichts
 await p.evaluate(()=>{window.L=window.ECHODEV.audio.loop('test.rough',{fade:.1})});await p.waitForTimeout(500)
 const hard=await watch(2400)
 ok('Gegenprobe: harte Schleife knackst messbar',hard.jump>.05,hard)
 await p.evaluate(()=>window.L.stop(.1));await p.waitForTimeout(600)

 await p.evaluate(()=>window.ECHODEV.audio.play('test.shot',{vary:0}));const shot=await watch(250)
 ok('Einzelklang spielt',shot.rms>.05,shot)
 await p.evaluate(()=>{const a=window.ECHODEV.audio;for(let i=0;i<40;i++)a.play('test.shot',{vary:0})});const loud=await watch(300)
 ok('Begrenzer hält 40 gleichzeitige Klänge im Rahmen',loud.rms<1&&loud.rms>.05,loud)
 await p.waitForTimeout(1200)

 // Einstellungsmenü: Regler klicken, Wert bleibt nach Neuladen
 await p.keyboard.press('Escape');await p.getByRole('button',{name:'Einstellungen'}).last().click()
 const label=()=>p.locator('#choices button').filter({hasText:'Musik'}).textContent()
 const first=await label();await p.locator('#choices button').filter({hasText:'Musik'}).click();const second=await label()
 ok('Regler im Menü schaltet weiter',first.includes('50 %')&&second.includes('75 %'),{first,second})
 const names=await p.locator('#choices button').allTextContents()
 ok('Alle fünf Regler sichtbar',['Gesamt','Umgebung','Effekte','Stimmen','Musik'].every(n=>names.some(t=>t.startsWith(n))),names)
 await p.reload();await p.click('#settings')
 ok('Wert bleibt nach Neuladen',(await label()).includes('75 %'),await label())
 // Alter Spielstand mit „Ton aus“ wird übernommen
 await p.evaluate(()=>localStorage.setItem('echofall.grayford.03.options',JSON.stringify({name:'',audio:false,voice:true,sense:2})));await p.reload();await p.click('#settings')
 const old=await p.locator('#choices button').filter({hasText:'Gesamt'}).textContent()
 ok('Alter Schalter „Ton aus“ wird zu Gesamt 0 %',old.includes('0 %')&&!old.includes('50 %')&&!old.includes('100 %'),old)
 // Kaputter Eintrag im Speicher darf den Start nicht verhindern
 for(const junk of ['true','"x"','42','[]']){await p.evaluate(j=>localStorage.setItem('echofall.grayford.03.options',j),junk);await p.reload();await p.click('#settings');ok('Start trotz kaputtem Speicher '+junk,(await p.locator('#choices button').filter({hasText:'Gesamt'}).textContent()).includes('75 %'));}
 // Stumm bleibt stumm, auch wenn im Menü ein Regler bewegt wird; laden vor/nach Fehlern wird nicht festgeschrieben
 await p.evaluate(()=>localStorage.clear());await p.reload();await enter()
 const r=await p.evaluate(async()=>{const a=window.ECHODEV.audio,c=a.dev.ctx,buf=c.createBuffer(1,c.sampleRate,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=.5*Math.sin(2*Math.PI*220*i/c.sampleRate)
  a.register('t',buf);const l=a.loop('t',{fade:.05});await new Promise(r=>setTimeout(r,400));a.hush(true);await new Promise(r=>setTimeout(r,900));a.volumes({master:1,ambience:1,sfx:1,voice:1,music:1});await new Promise(r=>setTimeout(r,600))
  const hushed=a.dev.level().rms;a.hush(false);await new Promise(r=>setTimeout(r,700));const back=a.dev.level().rms;l.stop(.05)
  let neg='ok';try{a.loop('t',{cross:-.1}).stop(.05)}catch(e){neg=String(e)}
  await a.load('fehlt','/gibt-es-nicht.ogg');const cached=a.dev.has('fehlt');await a.load('fehlt','/gibt-es-nicht.ogg')
  return {hushed,back,neg,cached,requests:performance.getEntriesByType('resource').filter(e=>e.name.includes('gibt-es-nicht')).length}})
 ok('Stumm bleibt stumm bei Reglerbewegung, danach wieder hörbar',r.hushed<1e-3&&r.back>.05,r)
 ok('Negatives Überblenden wirft keinen Fehler',r.neg==='ok',r.neg)
 ok('Fehlgeschlagenes Laden wird erneut versucht',!r.cached&&r.requests===2,r)
 ok('Keine Seitenfehler',errors.length===0,errors)
 await b.close()
 console.log(fail.length?'\n'+fail.length+' FEHLER':'\nAlles OK');process.exit(fail.length?1:0)
})()
