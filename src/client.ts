import {Client} from '@colyseus/sdk'
import {initial,spawn,move,tick,action,near,interact,target,goal,places,machine,endings} from './sim'
import {scene,load,events as viewEvents} from './view'
import {draw} from './map'
import {menuScene,approach} from './menu'
import {parse} from './ui/markdown'
import * as nav from './ui/nav'
import {profiles,order,remember} from './render/quality'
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
if(opt.still){opt.motion='reduced';delete opt.still} // alter Schalter „Logo-Flackern aus“
opt.sense=Number.isFinite(opt.sense)?Math.min(4,Math.max(.5,opt.sense)):2
// Reduzierte Bewegung: per Einstellung oder vom System. Dann steht das Logo still, das Menü fährt nicht, Übergänge sind kurz.
const system=matchMedia('(prefers-reduced-motion: reduce)')
const calm=()=>opt.motion==='reduced'||system.matches
function look(){
 document.body.classList.toggle('calm',opt.motion==='reduced');document.body.classList.toggle('bigsubs',opt.subs==='big')
 const src=calm()?'logo-still.svg':'logo.svg',img=$('logo') as HTMLImageElement;if(img.getAttribute('src')!==src)img.src=src
}
look();system.onchange=look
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
function refresh(){const v=saved();$('resume').hidden=!v;if(v)$('resumeInfo').textContent='Grayford · '+Math.floor((v.s.time||0)/60)+' min'}
refresh()
const first=()=>nav.items($('menu'))[0]?.focus()
first()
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
// Fenster: Der Fokus wandert hinein und beim Schließen zurück zum Auslöser. back = wohin „Zurück“/Esc führt (sonst nur schließen).
let panelBack=null,opener=null
function closePanel(){
 panel='';panelBack=null;$('modal').hidden=true;$('modal').classList.remove('world','wide');($('menu') as any).inert=($('hud') as any).inert=false;view?.setTalking(false);keys.clear()
 if(!active)opener?.isConnected&&opener.offsetParent?opener.focus():first()
 opener=null
}
function show(k,tag,title,text,choices,back=null){
 keys.clear();drag=false;document.exitPointerLock?.();if(!panel)opener=document.activeElement;panel=k;panelBack=back;
 ($('menu') as any).inert=($('hud') as any).inert=true; // nichts hinter dem Fenster ist erreichbar
 $('text').className='';$('modal').classList.toggle('wide',k==='settings'||k==='credits')
 $('modal').hidden=false;$('modal').classList.toggle('world',k==='talk');if(k==='talk')view?.setTalking(true);$('tag').textContent=tag;$('title').textContent=title;$('text').textContent=text;$('choices').replaceChildren()
 for(const [caption,fn] of choices){
  const b=document.createElement('button');b.textContent=caption;b.onclick=()=>{closePanel();fn?.()};$('choices').append(b)
 }
 $('choices').querySelector('button')?.focus()
}
function settings(){
 const back=active?pause:null
 show('settings','ECHOFALL   /   OPTIONEN','Einstellungen','',[['Zurück',back]],back)
 const box=$('text');box.className='rows'
 const keep=()=>put(saveKey+'.options',opt)
 const head=t=>{const h=document.createElement('h4');h.textContent=t;box.append(h)}
 const row=(name,control,note='')=>{const l=document.createElement('label');l.textContent=name;box.append(l,control);if(note){const n=document.createElement('small');n.textContent=note;box.append(n)}}
 // Regler: wirkt beim Ziehen sofort und wird gespeichert
 const range=(name,min,max,by,value,text,set)=>{
  const w=document.createElement('div'),i=document.createElement('input'),o=document.createElement('output')
  w.className='range';i.type='range';i.min=min;i.max=max;i.step=by;i.value=value;i.setAttribute('aria-label',name);o.textContent=text(+i.value)
  i.oninput=()=>{o.textContent=text(+i.value);set(+i.value);keep()};w.append(i,o);row(name,w)
 }
 // Auswahl: eine Option ist aktiv, links/rechts wechselt
 const pick=(name,options,value,set,note='')=>{
  const g=document.createElement('div');g.className='seg';g.setAttribute('role','radiogroup');g.setAttribute('aria-label',name)
  for(const [key,label] of options){
   const b=document.createElement('button'),mark=on=>{b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1}
   b.textContent=label;b.setAttribute('role','radio');mark(key===value);(b as any).mark=mark
   b.onclick=()=>{for(const o of g.children)(o as any).mark(o===b);b.focus();set(key);keep()};g.append(b)
  }
  row(name,g,note)
 }
 head('GRAFIK')
 const now=view?.profile||read(KEYS.graphics)||'hoch'
 pick('Qualität',order.map(k=>[k,profiles[k].name]),now,k=>{remember(k);apply.hidden=k===now},'Wirkt nach dem Neuladen. Der Solo-Spielstand bleibt erhalten.')
 head('TON')
 for(const k of ['master',...BUSES])range(LABELS[k],0,100,5,Math.round(opt.volumes[k]*100),v=>v+' %',v=>{opt.volumes[k]=v/100;audio.volumes(opt.volumes)})
 head('BEDIENUNG')
 range('Mausempfindlichkeit',.5,4,.25,opt.sense,v=>v.toFixed(2).replace('.',','),v=>{opt.sense=v})
 head('DARSTELLUNG')
 pick('Untertitel',[['normal','Normal'],['big','Groß']],opt.subs==='big'?'big':'normal',k=>{opt.subs=k;look()})
 pick('Bewegung',[['system','Wie System'],['reduced','Reduziert']],opt.motion==='reduced'?'reduced':'system',k=>{opt.motion=k;look()},'Reduziert: kein Flackern, keine Kamerafahrt im Menü, kurze Übergänge.')
 // Neues Grafikprofil gilt erst nach dem Neuladen; ein ?q= in der Adresse würde die Wahl sonst überstimmen
 const apply=document.createElement('button');apply.textContent='Neu laden und anwenden';apply.hidden=true
 apply.onclick=()=>{save();const u=new URL(location.href);u.searchParams.delete('q');location.href=u.href};$('choices').prepend(apply)
 nav.items(box)[0]?.focus()
}
async function credits(){
 show('credits','ECHOFALL   /   CREDITS','Credits','Lade …',[['Zurück']])
 let blocks
 try{const r=await fetch('CREDITS.md');if(!r.ok)throw new Error(String(r.status));blocks=parse(await r.text())}
 catch{if(panel==='credits')$('text').textContent='Die Credits konnten nicht geladen werden.';return}
 if(panel!=='credits')return
 const box=$('text');box.className='doc';box.replaceChildren()
 // Text kommt immer als Textknoten ins Dokument, nie als Markup
 const el=(tag,spans=[])=>{const e=document.createElement(tag);for(const sp of spans){if(sp.href){const a=document.createElement('a');a.href=sp.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=sp.text;e.append(a)}else e.append(sp.text)}return e}
 for(const b of blocks){
  if(b.type==='h'){if(b.level>1)box.append(el('h4',b.spans))}
  else if(b.type==='p')box.append(el('p',b.spans))
  else if(b.type==='ul'){const u=el('ul');for(const i of b.items)u.append(el('li',i));box.append(u)}
  else{const t=el('table'),h=el('tr');for(const c of b.head)h.append(el('th',c));t.append(h);for(const r of b.rows){const tr=el('tr');for(const c of r)tr.append(el('td',c));t.append(tr)}box.append(t)}
 }
}
$('settings').onclick=settings;$('credits').onclick=credits
// Die Auswahl folgt der Maus: ein Eintrag ist markiert, egal womit man bedient
$('start').onmouseover=$('choices').onmouseover=e=>(e.target as HTMLElement).closest?.('button')?.focus()
$('lan').onclick=()=>{$('start').hidden=true;$('rooms').hidden=false;poll();$('name').focus()}
$('back').onclick=()=>{$('start').hidden=false;$('rooms').hidden=true;$('lan').focus()}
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
 $('menu').hidden=false;$('hud').hidden=true;$('radio').hidden=true;refresh();poll();first()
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
 $('error').textContent='';await leaveMenu()
 if(code&&!room)return // Raum wurde während des Übergangs geschlossen, exit() hat schon aufgeräumt
 $('menu').hidden=true;$('hud').hidden=false;active=true
 if(s.done)finish()
 else if(!v&&!room){
  intro=.001;lastIntro=0;sceneLine=0;$('intro').hidden=false;$('hud').hidden=true
 }else if(!v)radio('Marcus','Das war Emmas Stimme. Elena wartet unter der Laterne.')
 save()
 }catch(e){exit();$('error').textContent='Start fehlgeschlagen · '+e.message;console.error(e)}
 finally{busy=false;leaveAt=0;document.body.classList.remove('leaving')}
}
// Übergang ins Spiel: Das Menü weicht, die Kamera fährt an Jonas heran, kurz vor ihm wird es schwarz.
let leaveAt=0
const LEAVE=1250
async function leaveMenu(){
 if(!view||document.hidden)return
 const ms=calm()?300:LEAVE
 leaveAt=performance.now();document.body.style.setProperty('--leave',ms+'ms');document.body.classList.add('leaving')
 await new Promise(r=>setTimeout(r,ms+80)) // kleine Reserve, damit die Blende sicher ganz schwarz ist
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
// Zurück: Zwischensequenz überspringen, Fenster schließen, im Menü eine Ebene hoch, im Spiel pausieren
function back(){
 if(leaveAt)return // während des Übergangs ins Spiel ist das Menü gesperrt
 if(intro)return stopIntro()
 if(panel){if(panel!=='end'){const b=panelBack;closePanel();b?.()}return}
 if(active)return pause()
 if(!$('rooms').hidden)$('back').click()
}
const scope=()=>leaveAt?null:panel?$('modal'):active?null:$('menu')
function menuMove(dir){
 const sc=scope();if(!sc)return
 if(panel==='credits')return $('modal').firstElementChild.scrollBy({top:dir*140,behavior:calm()?'auto':'smooth'}) // Credits blättern statt Fokus
 nav.move(sc,dir)
}
onkeydown=e=>{
 if(scope()&&!intro){
  if(e.code==='ArrowDown'||e.code==='ArrowUp'){e.preventDefault();return menuMove(e.code==='ArrowDown'?1:-1)}
  if((e.code==='ArrowLeft'||e.code==='ArrowRight')&&!(document.activeElement instanceof HTMLInputElement)){if(nav.side(e.code==='ArrowRight'?1:-1))e.preventDefault();return}
 }
 if(e.repeat)return
 if(intro){if(e.code==='Escape'||e.code==='Space')stopIntro();return}
 if(panel){if(e.code==='Escape')back();else if((panel==='map'&&e.code==='KeyM')||(panel==='journal'&&e.code==='KeyJ'))closePanel();return}
 if(!active){if(e.code==='Escape')back();return}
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
// Gamepad: Steuerkreuz/Stick wählen, A bestätigt, B geht zurück, Start pausiert
const pad={move:menuMove,side:d=>{if(scope()&&!intro)nav.side(d)},back:()=>{if(scope()||intro)back()},menu:()=>{if(active&&!panel&&!intro)pause()},
 ok(){if(intro)return stopIntro();const sc=scope(),e=document.activeElement as HTMLElement;if(sc)sc.contains(e)?e.click():nav.move(sc,1)}}
let devShot=null // nur mit ?dev=1: feste Einstellung fürs Menü, für Nahaufnahmen in Prüfbildern
function animate(ms){
 requestAnimationFrame(animate)
 const dt=Math.min(.09,(ms-last)/1000);last=ms
 nav.gamepad(ms,pad)
 if(!active||!s?.players[id]){
  // Hauptmenü: lebende Szene mit eigener Kamera
  if(view&&!active&&!document.hidden){
   menu.step(dt);let sh=devShot||menu.shot(ms/1000,dt*2.5,calm())
   if(leaveAt&&!calm())sh=approach(sh,(ms-leaveAt)/LEAVE)
   view(menu.s,menu.id,0,0,ms/1000,false,0,false,sh)
  }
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
