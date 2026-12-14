import {Client} from '@colyseus/sdk'
import {initial,spawn,move,tick,action,near,interact,target,goal,places,machine,endings} from './sim'
import {scene,load,events as viewEvents} from './view'
import {draw} from './map'
import {menuScene} from './menu'
import {KEYS,migrate} from './store'
import * as audio from './audio/engine'
import * as ambience from './audio/ambience'
import {normalize,next,BUSES,LABELS} from './audio/mix'
const $=id=>document.getElementById(id)
try{migrate(localStorage)}catch{} // alte Spielstände (gig.*) einmalig übernehmen
const saveKey=KEYS.save
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
let intro=0,sceneLine=0
let view,room,s,id,active=false,busy=false,yaw=0,pitch=0,keys=new Set(),drag=false,panel='',radEnd=0,lastSave=0,lastStep=0,previous={},disconnected=false
const client=new Client(location.origin)
const stored=read(saveKey+'.options')
const opt=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{name:'',sense:2} // kaputte Einträge dürfen den Start nicht verhindern
opt.volumes=normalize(opt);delete opt.audio;delete opt.voice
// Flackern des Logos abschaltbar; „reduzierte Bewegung“ im System beruhigt es ohnehin
const logo=()=>{($('logo') as HTMLImageElement).src=opt.still?'logo-still.svg':'logo.svg'}
logo()
$('name').value=opt.name
// Die Welt lädt schon im Hauptmenü und läuft dort als Hintergrund. Schlägt das fehl, bleibt das Standbild und der Start versucht es erneut.
const menu=menuScene()
let booting=null,progress=''
function boot(){
 return booting||=(async()=>{
  await load((n,total)=>{progress='Grayford   /   '+n+' von '+total;if(busy)$('error').textContent=progress})
  view=scene();viewEvents.step.push(ambience.walkerStep);viewEvents.flash.push(k=>{if(active)ambience.thunder(k)}) // Blitze im Menü donnern nicht ins nächste Spiel
  document.body.classList.add('live')
 })().catch(e=>{booting=null;throw e})
}
boot().catch(e=>console.warn('Menü-Szene nicht verfügbar:',e))
function saved(){const v=read(saveKey);return v?.s?.players?.solo&&Number.isFinite(v.yaw)?v:null}
function refresh(){$('resume').hidden=!saved()}
refresh()
function save(){
 if(!room&&active&&id==='solo')if(!put(saveKey,{s,yaw,pitch}))$('mode').textContent='Speichern nicht möglich'
}
async function poll(){
 if(active)return
 try{
  const rooms=await (await fetch('/rooms',{signal:AbortSignal.timeout(3500)})).json()
  $('status').textContent='● LAN ONLINE'
  $('list').replaceChildren()
  if(!rooms.length)$('list').textContent='Noch kein Raum geöffnet.'
  for(const r of rooms){
   const b=document.createElement('button');b.textContent=r.leader+' · '+r.n+'/8'+(r.done?' · Beendet':' →');b.disabled=r.n>=8||r.done;b.onclick=()=>start(r.id);$('list').append(b)
  }
 }catch{$('status').textContent='LAN OFFLINE';$('list').textContent='Server nicht erreichbar.'}
}
poll();setInterval(poll,3200)
function closePanel(){panel='';$('modal').hidden=true;$('modal').classList.remove('world');view?.setTalking(false);keys.clear()}
function show(k,tag,title,text,choices){
 keys.clear();drag=false;document.exitPointerLock?.();panel=k
 $('modal').hidden=false;$('modal').classList.toggle('world',k==='talk');if(k==='talk')view?.setTalking(true);$('tag').textContent=tag;$('title').textContent=title;$('text').textContent=text;$('choices').replaceChildren()
 for(const [caption,fn] of choices){
  const b=document.createElement('button');b.textContent=caption;b.onclick=()=>{closePanel();fn?.()};$('choices').append(b)
 }
}
function settings(){
 // Lautstärke je Bus in Stufen von 25 %, wirkt sofort und wird gespeichert
 const volume=k=>[LABELS[k]+' · '+Math.round(opt.volumes[k]*100)+' %',()=>{opt.volumes[k]=next(opt.volumes[k]);audio.volumes(opt.volumes);put(saveKey+'.options',opt);settings()}]
 show('settings','ECHOFALL  /  OPTIONEN','Einstellungen','Lautstärken wirken sofort. Untertitel bleiben eingeblendet.',[
 ...['master',...BUSES].map(volume),
 ['Logo-Flackern · '+(opt.still?'Aus':'An'),()=>{opt.still=!opt.still;logo();put(saveKey+'.options',opt);settings()}],['Mausempfindlichkeit · '+opt.sense,()=>{opt.sense=opt.sense%4+1;put(saveKey+'.options',opt);settings()}],['Zurück']])
}
$('settings').onclick=settings
$('lan').onclick=()=>{$('start').hidden=true;$('rooms').hidden=false;poll()}
$('back').onclick=()=>{$('start').hidden=false;$('rooms').hidden=true}
$('solo').onclick=()=>saved()?show('confirm','SOLO','Neu beginnen?','Der bisherige Solo-Spielstand wird ersetzt.',[['Neue Geschichte',()=>start('')],['Abbrechen']]):start('')
$('resume').onclick=()=>start('',saved())
$('create').onclick=()=>start('+')
function stopIntro(){
 intro=0;$('intro').hidden=true;$('hud').hidden=false
 radio('Marcus','Elena hat Emma zuletzt gesehen. Geh zu ihr und drück E.')
}
$('skip').onclick=stopIntro
function exit(){
 intro=0;$('intro').hidden=true
 save();active=false;closePanel();audio.hush(true);document.exitPointerLock?.();const old=room;room=null;old?.leave()
 $('menu').hidden=false;$('hud').hidden=true;$('radio').hidden=true;refresh();poll()
}
function pause(){
 if(s.done)return finish()
 show('pause',room?'LAN   /   Die Welt läuft weiter':'SOLO   /   PAUSE','Letztes Signal','WASD laufen · Umschalt sprinten · Maus oder Pfeile umsehen · E interagieren · Q Impuls · H heilen · M Karte · J Journal',[
 ['Weiterspielen'],['Einstellungen',settings],[room?'Raum verlassen':'Speichern und beenden',exit]])
}
$('exit').onclick=pause
function radio(who,line){
 $('speaker').textContent=who.toUpperCase()+'   /   FUNK';$('line').textContent=line;$('radio').hidden=false
 radEnd=performance.now()+Math.max(6200,line.length*72);audio.play('ui.radio',{bus:'voice'})
}
async function start(code,v=null){
 if(busy||active)return
 busy=true;$('error').textContent=progress||'Grayford wird geladen …'
 try{
 audio.start(opt.volumes);audio.hush(false);const sounds=ambience.init();await boot()
 await sounds // sonst gingen die ersten Klänge (Funk, Tor) verloren, wenn die Grafik schon im Cache liegt
 s=v?.s||initial();yaw=v?.yaw||0;pitch=v?.pitch||0;id='solo';disconnected=false
 if(code){
  opt.name=$('name').value.trim().slice(0,16);put(saveKey+'.options',opt)
  const r=room=await(code==='+'?client.create('grayford02',{name:opt.name}):client.joinById(code,{name:opt.name}))
  id=r.sessionId
  r.onMessage('frame',f=>{if(room===r)s=f})
  r.onDrop(()=>{if(room===r)disconnected=true})
  r.onReconnect(()=>{if(room===r)disconnected=false})
  r.onLeave(()=>{if(room===r){exit();$('error').textContent='Raum verlassen.'}})
 }
 s.players[id]??=spawn()
 previous={...s,hp:s.players[id].hp,hits:s.players[id].hits}
 $('menu').hidden=true;$('hud').hidden=false;active=true;$('error').textContent=''
 if(s.done)finish()
 else if(!v&&!room){
  intro=.001;lastIntro=0;sceneLine=0;$('intro').hidden=false;$('hud').hidden=true
 }else if(!v)radio('Marcus','Das war Emmas Stimme. Elena wartet unter der Laterne.')
 save()
 }catch(e){exit();$('error').textContent='Start fehlgeschlagen · '+e.message;console.error(e)}
 finally{busy=false}
}
function send(cmd){if(room){if(!disconnected)room.send('use',cmd)}else if(interact(s,id,cmd))save()}
function dialogue(){
 const first='Jonas, die Schule läuft voll Wasser. Im Depot liegt noch eine Zelle. Sie reicht für die Pumpen oder für das Archiv mit Emmas Funkspruch.'
 const detail='Am Westgleis steht der letzte Zug. Vielleicht ist noch Reserve im Wartebereich. Die Maschine reagiert auf Nähe. Q friert sie kurz ein, solange du genug Energie hast.'
 show('talk','ELENA VOSS   /   SANITÄTERIN','„Du hast sie auch gehört?“',s.met?detail:first,s.met?[['Verstanden']]:[
 ['Gib mir den Zugang zum Depot.',()=>send('accept')],['Gibt es keine andere Möglichkeit?',()=>show('talk','ELENA VOSS   /   WESTGLEIS','Ein zweiter Weg',detail,[['Ich suche die Reserve.',()=>send('accept')],['Zurück',dialogue]])],['Später']])
}
function grid(){
 if(!s.owner)return radio('Elena','Erst die Zelle aus Depot 07. Das liegt nördlich von mir.')
 if(s.grid)return
 const options=s.spare?[['Beide Leitungen versorgen',()=>send('both')]]:[]
 show('grid','SCHALTWARTE   /   '+(s.spare?'02':'01')+' ZELLEN','Wohin mit dem Strom?',(room?'Die erste Wahl im Team gilt für alle. ':'')+'Nach dem Einschalten ist der Stromkreis versiegelt. '+(!s.spare?'Vielleicht liegt am Gütergleis noch eine Reservezelle.':''),[
 ...options,['Archiv · Emmas Signal retten',()=>send('archive')],['Pumpen · Die Schule retten',()=>send('water')],['Weiter erkunden']])
}
function use(){
 const k=near(s,s.players[id])
 if(k==='elena')return dialogue()
 if(k==='grid')return grid()
 if(k==='tower'&&!s.grid)return radio('Marcus','Schalte zuerst den Strom an der Schaltwarte im Nordosten ein.')
 if(k==='gate'&&!s.met)return radio('Marcus','Elena hat den Zugang. Du findest sie südlich vom Depot.')
 if(k)send(k)
}
function finish(){
 const [title,line]=endings[s.grid]
 const trophies=Number(s.tape)+Number(s.note)
 show('end','KAPITEL 01   /   ABGESCHLOSSEN',title,line+'\n\n'+trophies+' von 2 Spuren · '+Math.floor(s.time/60)+' min '+Math.floor(s.time%60)+' s · '+s.players[id].hits+' Rettungen\n\nNächste Spur   /   Blackwood Forest', [['Zum Hauptmenü',exit]])
}
function map(){
 show('map','M   /   GRAYFORD','Sektor 07','Gold · Ziel     Rot · Maschine     Grün · Du     Blau · Team',[['Zurück']])
 const c=document.createElement('canvas');c.width=c.height=640;$('text').prepend(c);draw(c,s,id,yaw,true)
}
function journal(){
 const notes=['Jonas Falk  /  2. Februar 2048','Emmas Stimme kam aus einem stillgelegten Zug. Warum heute?',goal(s)+' · '+places[target(s)][2]]
 if(s.met)notes.push('Elena hat Depot 07 freigegeben. Am Westgleis könnte eine zweite Zelle liegen.')
 if(s.note)notes.push('Zug 46 · Eintrag 04:17  /  Emma stieg an der Schule aus. Ihr Gepäck fuhr weiter.')
 if(s.tape)notes.push('Band 7 · „Papa, glaub der Stimme nicht, wenn sie zweimal ruft.“')
 if(s.grid)notes.push('Versorgung · '+({both:'Archiv und Schule',water:'Schule',archive:'Archiv'}[s.grid]))
 if(room)notes.push('Team · '+Object.values(s.players).map(p=>p.name).join(' / '))
 show('journal','J   /   '+(Number(s.note)+Number(s.tape))+' VON 2 SPUREN','Feldjournal',notes.join('\n\n'),[['Zurück'],['Karte',map]])
}
$('map').onclick=map;$('journal').onclick=journal
onkeydown=e=>{
 if(e.repeat)return
 if(intro){if(e.code==='Escape'||e.code==='Space')stopIntro();return}
 if(panel){if(panel!=='end'&&(e.code==='Escape'||(panel==='map'&&e.code==='KeyM')||(panel==='journal'&&e.code==='KeyJ')))closePanel();return}
 if(!active)return
 if(e.code==='Escape')return pause()
 if(e.code==='KeyM')return map()
 if(e.code==='KeyJ')return journal()
 keys.add(e.code)
 if(e.code==='KeyE')use()
 if(e.code==='KeyH')send('aid')
 if(e.code==='KeyQ'||e.code==='KeyG'){
  const p=s.players[id],m=machine(s)
  if(p.energy<50||Math.hypot(p.x-m[0],p.z-m[1])>=12)return radio('System',p.energy<50?'Impuls braucht 50 Energie.':'Maschine außerhalb der Reichweite von 12 Metern.')
  send('pulse');view?.arms?.pulse()
 }
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();drag=false;save()}
addEventListener('pagehide',save)
onmousedown=e=>{if(active&&!intro&&!panel&&e.target.tagName==='CANVAS'){drag=true;e.target.requestPointerLock?.()?.catch(()=>{})}}
onmouseup=()=>drag=false
onmousemove=e=>{if(!active)menu.point(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)
 if(active&&!panel&&(drag||document.pointerLockElement)){yaw-=e.movementX*.001*opt.sense;pitch=Math.max(-1.3,Math.min(1.3,pitch-e.movementY*.001*opt.sense))}}
const down=c=>Number(keys.has(c))
function input(){
 const a=down('KeyD')-down('KeyA'),b=down('KeyS')-down('KeyW')
 return {x:a*Math.cos(yaw)+b*Math.sin(yaw),z:b*Math.cos(yaw)-a*Math.sin(yaw),yaw,run:!!down('ShiftLeft')}
}
setInterval(()=>{if(active&&room&&!disconnected)room.send('move',input())},50)
function events(p){
 if(s.done&&panel!=='end')return finish()
 if(panel==='grid'&&s.grid||panel==='talk'&&s.met&&!previous.met)closePanel()
 if(s.met&&!previous.met)radio('Elena','Tor freigegeben. Bleib von der Maschine weg. Q stoppt sie für fünf Sekunden.')
 if(s.open&&!previous.open){audio.play('world.gate');radio('Marcus','Da drin ist ein altes Tonband. Rechts hinten. Nimm es mit, wenn du kannst.')}
 if(s.owner&&!previous.owner)radio('Elena','Zelle gesichert. Schaltwarte im Nordosten. Mit M siehst du die Karte.')
 if(s.note&&!previous.note)radio('Marcus','Laut Fahrtenbuch stieg Emma an der Schule aus. Ihr Gepäck fuhr weiter.')
 if(s.tape&&!previous.tape)radio('Emma','Papa, glaub der Stimme nicht, wenn sie zweimal ruft.')
 if(s.spare&&!previous.spare)radio('Elena','Eine zweite Zelle! Wir können beide Leitungen versorgen.')
 if(s.grid&&!previous.grid)radio('Marcus','Der Mast im Südosten ist online. Sende das Signal.')
 if(s.freeze&&!previous.freeze)audio.play('echo.pulse')
 if(p.hp<previous.hp)audio.play('player.hit')
 if(p.hits>previous.hits)radio('Elena','Ich habe dich zurück zum Bahnhof gebracht. Die Zellen sind sicher.')
 previous={...s,hp:p.hp,hits:p.hits}
}
let last=0,lastIntro=0
let devShot=null // nur mit ?dev=1: feste Einstellung fürs Menü, für Nahaufnahmen in Prüfbildern
function animate(ms){
 requestAnimationFrame(animate)
 const dt=Math.min(.09,(ms-last)/1000);last=ms
 if(!active||!s?.players[id]){
  // Hauptmenü: lebende Szene mit eigener Kamera
  if(view&&!active&&!document.hidden){menu.step(dt);view(menu.s,menu.id,0,0,ms/1000,false,0,false,devShot||menu.shot(ms/1000,dt*2.5))}
  return
 }
 yaw+=dt*1.6*(down('ArrowLeft')-down('ArrowRight'))
 const p=s.players[id],i=input(),walking=!!(i.x||i.z)
 if(intro){
  const n=intro<4.2?1:2
  if(sceneLine!==n){
   sceneLine=n
   const line=n===1?'Papa? Wenn du das hörst … ich bin schon auf der anderen Seite.':'Jonas, dieser Zug steht seit November still. Woher kommt das Signal?'
   $('subtitle').textContent=(n===1?'EMMA    /    ':'MARCUS    /    ')+line
  }
  view(s,id,0,0,ms/1000,false,intro)
  intro+=Math.min(.5,(ms-(lastIntro||ms))/1000);lastIntro=ms
  if(intro>=9){lastIntro=0;stopIntro()}
  return
 }
 if(!room&&!panel){for(let left=dt;left>0;left-=.025){const t=Math.min(left,.025);move(s,p,i,t);tick(s,t)}}
 if(ms-lastSave>2000){save();lastSave=ms}
 ambience.update(dt,p.x,p.z)
 events(p)
 if(panel==='end')return
 if(panel&&!room&&panel!=='map')return
 if(walking&&ms-lastStep>(i.run?265:445)){audio.play('player.step',{gain:i.run?.9:.6,vary:.12});lastStep=ms}
 const [x,z,name]=places[target(s)],dist=Math.hypot(p.x-x,p.z-z),bearing=Math.atan2(x-p.x,p.z-z)+yaw
 const degrees=Math.atan2(Math.sin(bearing),Math.cos(bearing))*180/Math.PI
 $('direction').textContent=Math.abs(degrees)<12?'◆  VORAUS':(degrees<0?'◀  LINKS':'RECHTS  ▶')+'   '+Math.round(Math.abs(degrees))+'°'
 $('mode').textContent=room?'KOOP   /   '+room.roomId:'01   /   GRAYFORD'
 $('goal').textContent=goal(s);$('range').textContent=name+'   /   '+Math.ceil(dist)+' m'
 const a=action(s,p),[mx,mz]=machine(s)
 $('prompt').textContent=a?'E   /   '+a:s.freeze?'Impuls   ·   '+Math.ceil(s.freeze)+' s':Math.hypot(mx-p.x,mz-p.z)<7?'Q   /   Impuls':s.time<10&&ms>radEnd?'WASD   /   Bewegen     ·     Klick   /   Umsehen':''
 $('people').textContent=disconnected?'VERBINDE …':room?Object.keys(s.players).length+' / 8 IM RAUM':'SOLO'
 $('hp').textContent='VITAL   '+p.hp;$('life').value=p.hp;$('power').textContent='ECHO   '+Math.floor(p.energy);$('energy').value=p.energy
 $('items').textContent='H  + '+p.aid+'   /   ZELLEN  '+(s.grid?0:Number(!!s.owner)+Number(s.spare))
 $('hud').classList.toggle('hit',p.cool>1&&p.hp<100)
 if(ms>radEnd)$('radio').hidden=true
 draw($('radar'),s,id,yaw)
 if(panel==='map')draw($('text').firstChild,s,id,yaw,true)
 $('hud').classList.toggle('calm',p.hp>=100&&p.energy>=99&&!s.freeze&&!a)
 // Im Gespräch wendet sich der Blick weich zum Gesicht der Gesprächspartnerin
 if(panel==='talk'){const ey=1.55-(p.y||0)-1.64,dx=places.elena[0]-p.x,dz=places.elena[1]-p.z,d=Math.hypot(dx,dz),wy=Math.atan2(-dx,-dz),wp=Math.atan2(ey,d)
  yaw+=Math.atan2(Math.sin(wy-yaw),Math.cos(wy-yaw))*.08;pitch+=(wp-pitch)*.08}
 view(s,id,yaw,pitch,ms/1000,walking,0,i.run&&walking)
}
requestAnimationFrame(animate)
// Entwicklerhaken nur mit ?dev=1: feste Kamerapunkte für reproduzierbare Vergleichsbilder.
if(new URLSearchParams(location.search).has('dev'))(window as any).ECHODEV={
 audio,ambience,menu,shot(v){devShot=v},strike:k=>view?.strike(k),holdFlash:v=>view?.holdFlash(v),walkerPos:()=>view?.walkerPos(),
 cam(x,z,y,pi){const p=s?.players?.[id];if(!p)return;p.x=x;p.z=z;yaw=y;pitch=pi;closePanel();radEnd=0;$('radio').hidden=true;return true},
 info:()=>(window as any).ECHOINFO?.(),
 state:()=>{const p=s?.players?.[id];return p&&{x:+p.x.toFixed(2),z:+p.z.toFixed(2),y:+p.y.toFixed(2),hp:p.hp,energy:p.energy,met:s.met,freeze:+s.freeze.toFixed(1),bot:s.bot.mode,botDist:+Math.hypot(p.x-s.bot.x,p.z-s.bot.z).toFixed(1),panel}},
 botpos:()=>[s.bot.x,s.bot.z],
 face(x,z){const p=s.players[id];const w=Math.atan2(-(x-p.x),-(z-p.z));yaw+=Math.atan2(Math.sin(w-yaw),Math.cos(w-yaw))*.35;pitch+=(.18-pitch)*.3},
 bot(x,z,h){if(!s?.bot)return;Object.assign(s.bot,{x,z,h,wp:1,mode:'patrol',hold:true});return true}
}
// Alte Namen der Entwicklerhaken gelten weiter, mit Hinweis in der Konsole
for(const [old,now] of [['GIGDEV','ECHODEV'],['GIGSCENE','ECHOSCENE'],['GIGTHREE','ECHOTHREE'],['GIGINFO','ECHOINFO']]){
 let told=false
 Object.defineProperty(window,old,{configurable:true,get(){if(!told){told=true;console.warn(old+' heißt jetzt '+now+'.')}return (window as any)[now]}})
}
