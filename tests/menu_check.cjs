// Hauptmenü als lebende Szene: Bilder je Profil, FPS, Wetterleuchten, optional Video.
// node tests/menu_check.cjs <ausgabeordner>   (Server muss laufen; PW_PATH, ECHOFALL_URL, ECHOFALL_SIZE, ECHOFALL_UNCAP wie bei shots.cjs; ECHOFALL_VIDEO=1 nimmt 30 s auf)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
const [W,H]=(env('SIZE')||'1600x900').split('x').map(Number),uncap=!!env('UNCAP')
fs.mkdirSync(out,{recursive:true})
const fail=[],ok=(name,cond,info)=>{console.log((cond?'OK     ':'FEHLER ')+name+(info!==undefined?'  '+JSON.stringify(info):''));if(!cond)fail.push(name)}
;(async()=>{
 const args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...(uncap?['--disable-frame-rate-limit','--disable-gpu-vsync']:[])]
 const b=await chromium.launch({channel:'chrome',headless:true,args})
 const report={viewport:W+'x'+H,uncapped:uncap,profiles:{}}
 for(const q of (env('PROFILES')||'niedrig,mittel,hoch,ultra').split(',')){
  const video=env('VIDEO')&&q==='hoch'
  const ctx=await b.newContext({viewport:{width:W,height:H},...(video?{recordVideo:{dir:out,size:{width:W,height:H}}}:{})})
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000)
  const t0=Date.now()
  await p.goto(url+'/?dev=1&q='+q)
  await p.screenshot({path:path.join(out,'menu-laden.png')})
  await p.locator('body.live').waitFor()
  const loadMs=Date.now()-t0
  await p.waitForTimeout(2500)
  const fps=await p.evaluate(()=>new Promise(res=>{let n=0,worst=0,last=performance.now();const t=last;const f=now=>{n++;worst=Math.max(worst,now-last);last=now;now-t<4000?requestAnimationFrame(f):res({fps:+(n/(now-t)*1000).toFixed(1),worstMs:+worst.toFixed(1)})};requestAnimationFrame(f)}))
  await p.screenshot({path:path.join(out,'menu-'+q+'.png')})
  const info=await p.evaluate(()=>window.ECHODEV.info())
  report.profiles[q]={loadMs,...fps,calls:info.calls,tris:info.tris}
  ok('Menü-Szene läuft, Profil '+q,info.profile===q&&fps.fps>=30&&errors.length===0,{...fps,loadMs,errors})
  if(q==='hoch'){
   // Wächter bewegt sich, Kamera fährt, Maus verschiebt den Blick
   const pos=()=>p.evaluate(()=>({bot:window.ECHODEV.menu.s.bot.z,cam:window.ECHOSCENE.camera.position.toArray(),rot:window.ECHOSCENE.camera.rotation.y}))
   const a=await pos();await p.mouse.move(W*.95,H*.5);await p.waitForTimeout(2000);const c=await pos()
   ok('Wächter läuft',Math.abs(c.bot-a.bot)>1,{von:+a.bot.toFixed(1),nach:+c.bot.toFixed(1)})
   ok('Maus rechts dreht den Blick nach rechts',c.rot<a.rot-.01,{von:+a.rot.toFixed(3),nach:+c.rot.toFixed(3)})
   await p.mouse.move(W*.5,H*.5)
   // Logo, Tab-Symbol und Schalter fürs Flackern
   const brand=await p.evaluate(async()=>{const i=document.getElementById('logo');const get=async u=>(await fetch(u)).status;return {title:document.title,src:i.getAttribute('src'),w:i.naturalWidth,box:Math.round(i.getBoundingClientRect().width),fav:await get('favicon.svg'),png:await get('icons/icon-192.png'),manifest:(await (await fetch('site.webmanifest')).json()).name}})
   ok('Logo und Symbole sind da',brand.title==='ECHOFALL'&&brand.src==='logo.svg'&&brand.w>0&&brand.box>300&&brand.fav===200&&brand.png===200&&brand.manifest==='ECHOFALL',brand)
   // Hauptmenü nur mit der Tastatur: Pfeile wandern, Enter öffnet, Esc schließt und gibt den Fokus zurück
   const focus=()=>p.evaluate(()=>{const e=document.activeElement;return e.id||e.getAttribute('aria-label')||e.textContent})
   const options=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('echofall.grayford.03.options')))
   ok('Beim Öffnen ist der erste Eintrag gewählt',await focus()==='solo',await focus())
   await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');const third=await focus()
   await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');const wrapped=await focus()
   ok('Pfeiltasten wandern durchs Menü und springen am Ende um',third==='settings'&&wrapped==='credits',{third,wrapped})
   await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await p.waitForTimeout(350)
   const opened=await p.evaluate(()=>({title:document.getElementById('title').textContent,inert:document.getElementById('menu').inert,on:document.activeElement.getAttribute('aria-checked'),text:document.activeElement.textContent}))
   ok('Enter öffnet die Einstellungen, Fokus liegt auf der ersten Auswahl',opened.title==='Einstellungen'&&opened.inert&&opened.on==='true'&&opened.text==='Hoch',opened)
   // Regler mit Pfeiltasten: Gesamt 75 → 80 %, sofort gespeichert
   await p.keyboard.press('ArrowDown');const onMaster=await focus();await p.keyboard.press('ArrowRight')
   const vol=await p.evaluate(()=>document.activeElement.nextElementSibling.textContent)
   ok('Lautstärke per Tastatur verstellbar und gespeichert',onMaster==='Gesamt'&&vol==='80 %'&&(await options()).volumes.master===.8,{onMaster,vol})
   await p.keyboard.press('ArrowLeft')
   // Bewegung → Reduziert: Logo steht, Menükamera steht, gespeichert
   await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');const onMotion=await focus();await p.keyboard.press('ArrowRight')
   const calm=await p.evaluate(()=>({now:document.activeElement.textContent,body:document.body.classList.contains('calm'),src:document.getElementById('logo').getAttribute('src')}))
   await p.keyboard.press('Escape');await p.waitForTimeout(300)
   const c1=await pos();await p.mouse.move(W*.2,H*.3);await p.waitForTimeout(600);const c2=await pos();await p.mouse.move(W*.5,H*.5)
   ok('Reduzierte Bewegung: Logo ruhig, Kamera steht, gespeichert',onMotion==='Wie System'&&calm.now==='Reduziert'&&calm.body&&calm.src==='logo-still.svg'&&(await options()).motion==='reduced'&&c1.cam.every((v,i)=>v===c2.cam[i])&&c1.rot===c2.rot,{onMotion,calm})
   ok('Esc schließt und gibt den Fokus an „Einstellungen“ zurück',await focus()==='settings'&&await p.locator('#modal').isHidden()&&!(await p.evaluate(()=>document.getElementById('menu').inert)),await focus())
   await p.keyboard.press('Enter');await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowLeft');await p.keyboard.press('Escape')
   ok('Bewegung wieder „Wie System“',(await options()).motion==='system'&&!(await p.evaluate(()=>document.body.classList.contains('calm'))))
   // Gamepad (nachgestellt): Steuerkreuz wählt, A öffnet die Credits, Steuerkreuz blättert, B schließt
   await p.evaluate(()=>{window.pad={connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0,0,0]};navigator.getGamepads=()=>[window.pad]})
   const press=async i=>{await p.evaluate(i=>{window.pad.buttons[i].pressed=true},i);await p.waitForTimeout(90);await p.evaluate(i=>{window.pad.buttons[i].pressed=false},i);await p.waitForTimeout(90)}
   await press(13);const padFocus=await focus();await press(0);await p.locator('#text table').first().waitFor()
   const cred=await p.evaluate(()=>({title:document.getElementById('title').textContent,tables:document.querySelectorAll('#text table').length,text:document.getElementById('text').textContent,markup:document.getElementById('text').innerHTML.includes('<script')}))
   ok('Gamepad: Steuerkreuz wählt, A öffnet die Credits aus CREDITS.md',padFocus==='credits'&&cred.title==='Credits'&&cred.tables>=3&&cred.text.includes('Poly Haven')&&cred.text.includes('Sonniss')&&!cred.markup,{padFocus,tables:cred.tables})
   if(video){await p.waitForTimeout(1500)}
   await press(13);await press(13);await p.waitForTimeout(500);const scrolled=await p.evaluate(()=>document.querySelector('#modal article').scrollTop)
   await press(1);await p.waitForTimeout(250)
   ok('Gamepad: Steuerkreuz blättert, B schließt',scrolled>100&&await p.locator('#modal').isHidden()&&await focus()==='credits',{scrolled})
   await p.evaluate(()=>{navigator.getGamepads=()=>[]})
   // Jonas steht im Bild, vollständig ausgestattet, und sein Kopf folgt dem Wächter
   const hero=await p.evaluate(()=>{const h=window.ECHOSCENE.hero,T=window.ECHOTHREE,cam=window.ECHOSCENE.camera;let meshes=0;h.root.traverse(o=>{if(o.isMesh)meshes++});const head=new T.Vector3();h.root.getObjectByName('Bip01_Head').getWorldPosition(head);const ndc=head.clone().project(cam);const fwd=new T.Vector3(0,0,1).applyQuaternion(h.root.getObjectByName('Bip01_Head').getWorldQuaternion(new T.Quaternion()));return {visible:h.root.visible,meshes,x:+ndc.x.toFixed(2),y:+ndc.y.toFixed(2),inFront:ndc.z<1,headY:+head.y.toFixed(2)}})
   ok('Jonas steht rechts im Bild, mit Ausstattung',hero.visible&&hero.meshes>30&&hero.inFront&&hero.x>.1&&hero.x<.9&&Math.abs(hero.y)<.9&&hero.headY>1.5&&hero.headY<1.9,hero)
   // Wetterleuchten: Bild wird kurz deutlich heller und danach wieder dunkel
   const luma=async()=>{const buf=await p.screenshot({clip:{x:W*.5,y:0,width:W*.5,height:H*.35}});return p.evaluate(async d=>{const img=await createImageBitmap(await (await fetch('data:image/png;base64,'+d)).blob());const c=new OffscreenCanvas(64,32),g=c.getContext('2d');g.drawImage(img,0,0,64,32);const px=g.getImageData(0,0,64,32).data;let s=0;for(let i=0;i<px.length;i+=4)s+=px[i]+px[i+1]+px[i+2];return +(s/px.length*4/3).toFixed(1)},buf.toString('base64'))}
   const hold=async v=>{await p.evaluate(v=>window.ECHODEV.holdFlash(v),v);await p.waitForTimeout(150)}
   await hold(0);const dark=await luma()
   await hold(1);await p.screenshot({path:path.join(out,'menu-blitz.png')});const bright=await luma()
   await hold(0);const after=await luma();await hold(-1)
   // Der echte Ablauf: Blitz auslösen, nach 3 s ist er vorbei
   await p.evaluate(()=>window.ECHODEV.strike(1));await p.waitForTimeout(3000);const over=await luma()
   ok('Ausgelöster Blitz ist nach 3 s abgeklungen',Math.abs(over-dark)<dark*.15,{dark,over})
   ok('Wetterleuchten hellt den Himmel auf und klingt ab',bright>dark*1.25&&Math.abs(after-dark)<dark*.15,{dark,bright,after})
   // Spielstart aus dem Menü und zurück
   // Übergang: Menü weicht, Kamera fährt an Jonas heran, dann beginnt das Spiel
   await p.evaluate(()=>document.getElementById('solo').focus());await p.keyboard.press('Enter');await p.waitForTimeout(700)
   const ride=await p.evaluate(()=>({leaving:document.body.classList.contains('leaving'),fov:+window.ECHOSCENE.camera.fov.toFixed(1),z:+window.ECHOSCENE.camera.position.z.toFixed(2),menu:getComputedStyle(document.getElementById('menu')).opacity}))
   ok('Übergang ins Spiel: Kamera fährt an Jonas heran, Menü ist ausgeblendet',ride.leaving&&ride.fov<56&&ride.z<22.6&&ride.z>20.9&&+ride.menu<.2,ride)
   await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.keyboard.press('Escape')
   ok('Während des Übergangs ist das Menü gesperrt',await p.locator('#modal').isHidden())
   await p.locator('#skip').waitFor();ok('Nach dem Übergang ist die Blende wieder weg',!(await p.evaluate(()=>document.body.classList.contains('leaving'))))
   await p.click('#skip');await p.locator('#hud').waitFor();await p.waitForTimeout(800)
   const fov=await p.evaluate(()=>window.ECHOSCENE.camera.fov)
   const gap=await p.evaluate(()=>{const [x,z]=window.ECHODEV.botpos(),b=window.ECHODEV.walkerPos();return +Math.hypot(b.x-x,b.z-z).toFixed(2)})
   ok('Wächter steht im Spiel sofort an seinem Platz',gap<1.5,{gap})
   ok('Im Spiel ist Jonas ausgeblendet',!(await p.evaluate(()=>window.ECHOSCENE.hero.root.visible)))
   ok('Im Spiel wieder Spielkamera',fov===72&&!!(await p.evaluate(()=>window.ECHODEV.state())),{fov})
   await p.screenshot({path:path.join(out,'menu-danach-spiel.png')})
   await p.keyboard.press('Escape');await p.getByText('Speichern und beenden').click();await p.locator('#menu').waitFor();await p.waitForTimeout(800)
   ok('Zurück im Menü läuft die Szene weiter',(await p.evaluate(()=>window.ECHOSCENE.camera.fov))===58&&!(await p.locator('#resume').isHidden()))
   await p.screenshot({path:path.join(out,'menu-zurueck.png')})
   // Alte Spielstände (gig.*, Einzelstand ohne Umschlag aus der Zeit vor #49) werden beim Start übernommen
   await p.evaluate(()=>{const auto=JSON.parse(localStorage.getItem('echofall.grayford.03.auto'));localStorage.setItem('gig.grayford.03',JSON.stringify(auto.data));for(const k of ['','.auto','.check','.camp1','.camp2','.camp3'])localStorage.removeItem('echofall.grayford.03'+k);localStorage.setItem('gig.grayford.03.options',localStorage.getItem('echofall.grayford.03.options'));localStorage.removeItem('echofall.grayford.03.options');localStorage.setItem('gig.grafik','"hoch"');localStorage.removeItem('echofall.grafik')})
   await p.reload();await p.locator('body.live').waitFor()
   const moved=await p.evaluate(()=>({save:!!JSON.parse(localStorage.getItem('echofall.grayford.03'))?.s?.players?.solo,grafik:localStorage.getItem('echofall.grafik'),alt:localStorage.getItem('gig.grayford.03')!==null,resume:!document.getElementById('resume').hidden}))
   ok('Alter Spielstand übernommen, Fortsetzen sichtbar',moved.save&&moved.grafik==='"hoch"'&&moved.alt&&moved.resume,moved)
   const alias=await p.evaluate(()=>window.GIGDEV===window.ECHODEV&&!!window.GIGSCENE.camera)
   ok('Alte Namen der Entwicklerhaken gelten weiter',alias)
   if(video)await p.waitForTimeout(24000)
  }
  ok('Keine Seitenfehler, Profil '+q,errors.length===0,errors)
  const v=p.video();await ctx.close();if(v)fs.renameSync(await v.path(),path.join(out,'menu.webm'))
 }
 fs.writeFileSync(path.join(out,'menu-report.json'),JSON.stringify(report,null,1))
 await b.close();console.log(fail.length?fail.length+' FEHLER':'Alles OK');process.exit(fail.length?1:0)
})()
