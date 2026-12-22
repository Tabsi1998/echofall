import {Client} from '@colyseus/sdk'
import {initial,spawn,move,tick,action,near,interact,target,goal,places,machine,grounded,fire,GUN,ECHO} from './sim'
import {t} from './text/index'
import {texturesReady,sharpen} from './render/materials'
import {scene,load,events as viewEvents} from './view'
import {draw} from './map'
import {menuScene,approach} from './menu'
import {parse} from './ui/markdown'
import * as nav from './ui/nav'
import {order,remember} from './render/quality'
import {KEYS,migrate} from './store'
import * as audio from './audio/engine'
import * as ambience from './audio/ambience'
import * as menuSound from './audio/menu'
import {CAMERA} from './menu'
import {normalize,BUSES} from './audio/mix'
import {HOLD,holdStep,idle,choiceKey,TALK,opening,gridChoices,speakTime,FOUND} from './live'
import * as ctl from './controls'
import {implant,step as implantStep,flicker} from './implant'
const $=id=>document.getElementById(id)
// Feste Texte der Seite: data-t (Inhalt), data-t-label (aria-label), data-t-hint (Platzhalter)
for(const e of document.querySelectorAll<HTMLElement>('[data-t]'))e.textContent=t(e.dataset.t)
for(const e of document.querySelectorAll<HTMLElement>('[data-t-label]'))e.setAttribute('aria-label',t(e.dataset.tLabel))
for(const e of document.querySelectorAll<HTMLInputElement>('[data-t-hint]'))e.placeholder=t(e.dataset.tHint)
try{migrate(localStorage)}catch{} // alte Spielstände (gig.*) einmalig übernehmen
const saveKey=KEYS.save
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
let intro=0,sceneLine=0
let view,room,s,id,active=false,busy=false,yaw=0,pitch=0,keys=new Set(),drag=false,panel='',radEnd=0,lastSave=0,lastStep=0,wasGround=true,fallV=0,lastY=0,lastPose=-1,wasWalking=false,previous={},disconnected=false
const client=new Client(location.origin)
const stored=read(saveKey+'.options')
const opt=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{name:'',sense:2} // kaputte Einträge dürfen den Start nicht verhindern
opt.volumes=normalize(opt);delete opt.audio;delete opt.voice
if(opt.still){opt.motion='reduced';delete opt.still} // alter Schalter „Logo-Flackern aus“
opt.sense=Number.isFinite(opt.sense)?Math.min(4,Math.max(.5,opt.sense)):2
// Steuerung und Darstellung (#50), Anzeige des Implantats (#59). Unbrauchbare Werte fallen auf den Standard zurück.
const HUD_PARTS=['goal','direction','radar','vitals','gear','items','prompt','cross','glitch'],HUD_OFF=['gear']
opt.keys=ctl.keymap(opt.keys);opt.pad=ctl.padmap(opt.pad)
opt.padSense=Number.isFinite(opt.padSense)?Math.min(3,Math.max(.3,opt.padSense)):1
opt.invert=opt.invert===true;opt.padInvert=opt.padInvert===true;opt.blur=opt.blur===true
opt.fov=Number.isFinite(opt.fov)?Math.min(100,Math.max(60,Math.round(opt.fov))):72
if(!['full','low','off'].includes(opt.shake))opt.shake='full'
if(!['normal','deutan','tritan'].includes(opt.color))opt.color='normal'
if(!['normal','big','huge'].includes(opt.font))opt.font='normal'
opt.hud=Object.fromEntries(HUD_PARTS.map(k=>[k,typeof opt.hud?.[k]==='boolean'?opt.hud[k]:!HUD_OFF.includes(k)]))
// Reduzierte Bewegung: per Einstellung oder vom System. Dann steht das Logo still, das Menü fährt nicht, Übergänge sind kurz.
const system=matchMedia('(prefers-reduced-motion: reduce)')
const calm=()=>opt.motion==='reduced'||system.matches
function look(){
 document.body.classList.toggle('calm',opt.motion==='reduced');document.body.classList.toggle('bigsubs',opt.subs==='big')
 for(const k of ['deutan','tritan'])document.body.classList.toggle('cb-'+k,opt.color===k)
 for(const k of ['big','huge'])document.body.classList.toggle('font-'+k,opt.font===k)
 for(const k of HUD_PARTS)$('hud').classList.toggle('no-'+k,!opt.hud[k])
 const src=calm()?'logo-still.svg':'logo.svg',img=$('logo') as HTMLImageElement;if(img.getAttribute('src')!==src)img.src=src
}
look();system.onchange=look
$('name').value=opt.name
// Die Welt lädt schon im Hauptmenü und läuft dort als Hintergrund. Schlägt das fehl, bleibt das Standbild und der Start versucht es erneut.
const menu=menuScene()
let booting=null,progress=''
function boot(){
 return booting||=(async()=>{
  await load((n,total)=>{progress=t('load.progress',{n,total});if(busy)$('error').textContent=progress})
  view=scene();viewEvents.step.push(ambience.walkerStep);viewEvents.flash.push(k=>ambience.thunder(k));viewEvents.fight.push(ambience.fight) // das Gewitter läuft im Menü und im Spiel durch
  // Erst zeigen, wenn alle Texturen da sind: bei langsamer Leitung stünde man sonst in einer weißen Welt
  await texturesReady((n,total)=>{progress=t('load.textures',{n,total});if(busy)$('error').textContent=progress})
  document.body.classList.add('live')
  if(view.profile==='hoch'||view.profile==='ultra')sharpen() // scharfe Texturen kommen im Hintergrund nach
 })().catch(e=>{booting=null;throw e})
}
boot().catch(e=>console.warn('Menü-Szene nicht verfügbar:',e))
// Ton im Menü: Browser erlauben Klang erst nach der ersten Eingabe. Dann laufen Regen, Musik und Funkstörungen.
let sound=false
function wake(){
 if(sound)return
 sound=true;audio.start(opt.volumes);ambience.init();if(!active)menuSound.enter()
}
addEventListener('pointerdown',wake,true);addEventListener('keydown',wake,true)
// Menü-Töne: Wählen (Fokus wandert), Bestätigen (Knopf), Zurück
document.addEventListener('focusin',e=>{if(sound&&scope()?.contains(e.target as Node))menuSound.ui('move')})
document.addEventListener('click',e=>{if(sound&&(e.target as HTMLElement).closest?.('button'))menuSound.ui('ok')},true)
function saved(){const v=read(saveKey);return v?.s?.players?.solo&&Number.isFinite(v.yaw)?v:null}
function refresh(){const v=saved();$('resume').hidden=!v;if(v)$('resumeInfo').textContent=t('menu.resume.info',{min:Math.floor((v.s.time||0)/60)})}
refresh()
const first=()=>nav.items($('menu'))[0]?.focus()
first()
function save(){
 if(!room&&active&&id==='solo')if(!put(saveKey,{s,yaw,pitch}))$('mode').textContent=t('save.failed')
}
async function poll(){
 if(active)return
 try{
  const rooms=await (await fetch('/rooms',{signal:AbortSignal.timeout(3500)})).json()
  $('status').textContent=t('net.online')
  $('list').replaceChildren()
  if(!rooms.length)$('list').textContent=t('rooms.none')
  for(const r of rooms){
   const b=document.createElement('button');b.textContent=t(r.done?'rooms.entry.done':'rooms.entry',{leader:r.leader,n:r.n});b.disabled=r.n>=8||r.done;b.onclick=()=>start(r.id);$('list').append(b)
  }
 }catch{$('status').textContent=t('net.offline');$('list').textContent=t('rooms.unreachable')}
}
poll();setInterval(poll,3200)
// Fenster: Der Fokus wandert hinein und beim Schließen zurück zum Auslöser. back = wohin „Zurück“/Esc führt (sonst nur schließen).
let panelBack=null,opener=null
function closePanel(){
 if(capture)stopListen() // Umbelegen endet mit dem Fenster
 panel='';panelBack=null;$('modal').hidden=true;$('modal').classList.remove('wide');($('menu') as any).inert=($('hud') as any).inert=false;keys.clear()
 if(!active)opener?.isConnected&&opener.offsetParent?opener.focus():first()
 opener=null
}
function show(k,tag,title,text,choices,back=null){
 keys.clear();dropHold();drag=false;document.exitPointerLock?.();if(!panel)opener=document.activeElement;panel=k;panelBack=back;
 ($('menu') as any).inert=($('hud') as any).inert=true; // nichts hinter dem Fenster ist erreichbar
 $('text').className='';$('modal').classList.toggle('wide',k==='settings'||k==='credits')
 $('modal').hidden=false;$('tag').textContent=tag;$('title').textContent=title;$('text').textContent=text;$('choices').replaceChildren()
 for(const [caption,fn] of choices){
  const b=document.createElement('button');b.textContent=caption;b.onclick=()=>{closePanel();fn?.()};$('choices').append(b)
 }
 $('choices').querySelector('button')?.focus()
}
function settings(){
 const back=active?pause:null
 show('settings',t('settings.tag'),t('settings.title'),'',[[t('back'),back]],back)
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
 head(t('settings.graphics'))
 const now=view?.profile||read(KEYS.graphics)||'hoch'
 pick(t('settings.quality'),order.map(k=>[k,t('quality.'+k)]),now,k=>{remember(k);apply.hidden=k===now},t('settings.quality.note'))
 head(t('settings.sound'))
 for(const k of ['master',...BUSES])range(t('volume.'+k),0,100,5,Math.round(opt.volumes[k]*100),v=>t('percent',{v}),v=>{opt.volumes[k]=v/100;audio.volumes(opt.volumes)})
 head(t('settings.controls'))
 const dec=v=>v.toFixed(2).replace('.',t('decimal')),onOff=[['off',t('settings.off')],['on',t('settings.on')]]
 const flag=(name,get,set,note='')=>pick(name,onOff,get()?'on':'off',k=>{set(k==='on');look()},note)
 range(t('settings.sense'),.5,4,.25,opt.sense,dec,v=>{opt.sense=v})
 flag(t('settings.invert'),()=>opt.invert,v=>{opt.invert=v})
 range(t('settings.pad.sense'),.3,3,.1,opt.padSense,dec,v=>{opt.padSense=v})
 flag(t('settings.pad.invert'),()=>opt.padInvert,v=>{opt.padInvert=v})
 pick(t('settings.duck'),[['toggle',t('settings.duck.toggle')],['hold',t('settings.duck.hold')]],opt.duck==='hold'?'hold':'toggle',k=>{opt.duck=k;duckOn=false})
 // Belegung: Knopf zeigt die Taste, Auswählen wartet auf die neue (Tastatur/Maus bzw. Gamepad)
 const labels=[]
 const relabel=()=>{for(const [b,kind,a] of labels)b.textContent=kind==='key'?keyName(opt.keys[a]):padName(opt.pad[a])}
 const binds=(kind,list,note)=>{
  head(t(kind==='key'?'settings.keys':'settings.pad'));const n=document.createElement('small');n.textContent=note;n.className='full';box.append(n)
  for(const a of list){const b=document.createElement('button');b.className='bind';b.onclick=()=>listen(kind,a,b,()=>{relabel();keep()});labels.push([b,kind,a]);row(t('bind.'+a),b)}
  const reset=document.createElement('button');reset.className='bind';reset.textContent=t('settings.reset')
  reset.onclick=()=>{if(kind==='key')opt.keys={...ctl.KEYS};else opt.pad={...ctl.PAD};relabel();keep()};row('',reset)
 }
 binds('key',ctl.ACTIONS,t('settings.keys.note'))
 binds('pad',ctl.PAD_ACTIONS,t('settings.pad.note'))
 relabel()
 head(t('settings.display'))
 range(t('settings.fov'),60,100,1,opt.fov,v=>v+'°',v=>{opt.fov=v})
 pick(t('settings.shake'),['full','low','off'].map(k=>[k,t('settings.shake.'+k)]),opt.shake,k=>{opt.shake=k})
 flag(t('settings.blur'),()=>opt.blur,v=>{opt.blur=v},t('settings.blur.note'))
 pick(t('settings.color'),['normal','deutan','tritan'].map(k=>[k,t('settings.color.'+k)]),opt.color,k=>{opt.color=k;look()},t('settings.color.note'))
 pick(t('settings.font'),['normal','big','huge'].map(k=>[k,t('settings.font.'+k)]),opt.font,k=>{opt.font=k;look()})
 pick(t('settings.subs'),[['normal',t('settings.subs.normal')],['big',t('settings.subs.big')]],opt.subs==='big'?'big':'normal',k=>{opt.subs=k;look()})
 pick(t('settings.motion'),[['system',t('settings.motion.system')],['reduced',t('settings.motion.reduced')]],opt.motion==='reduced'?'reduced':'system',k=>{opt.motion=k;look()},t('settings.motion.note'))
 head(t('settings.hud'));{const n=document.createElement('small');n.textContent=t('settings.hud.note');n.className='full';box.append(n)}
 for(const k of HUD_PARTS)flag(t('settings.hud.'+k),()=>opt.hud[k],v=>{opt.hud[k]=v},k==='glitch'?t('settings.hud.glitch.note'):'')
 // Neues Grafikprofil gilt erst nach dem Neuladen; ein ?q= in der Adresse würde die Wahl sonst überstimmen
 const apply=document.createElement('button');apply.textContent=t('settings.apply');apply.hidden=true
 apply.onclick=()=>{save();const u=new URL(location.href);u.searchParams.delete('q');location.href=u.href};$('choices').prepend(apply)
 nav.items(box)[0]?.focus()
}
// Umbelegen: Der nächste Tastendruck (oder Mausklick) bzw. die nächste Gamepad-Taste gilt. Esc bzw. Start bricht ab.
let capture=null,swallow=false
function keyName(c){
 if(!c)return t('key.none')
 if(/^Key[A-Z]$/.test(c))return c.slice(3)
 if(/^Digit\d$/.test(c))return c.slice(5)
 if(/^Numpad\d$/.test(c))return t('key.numpad',{n:c.slice(6)})
 const k='key.'+c,v=t(k);return v===k?c:v
}
const padName=i=>i>=0?t('pad.'+i):t('key.none')
function listen(kind,a,b,done){
 if(capture)stopListen()
 capture={kind,a,b,done,at:performance.now()};b.textContent=t('settings.press');b.classList.add('wait')
}
function stopListen(){if(!capture)return;capture.b.classList.remove('wait');const c=capture;capture=null;c.done()}
function bind(code){
 if(!capture)return
 if(capture.kind==='key')opt.keys=ctl.rebind(opt.keys,capture.a,code)
 else opt.pad=ctl.rebind(opt.pad,capture.a,code)
 stopListen()
}
// Zuletzt benutztes Gerät: danach richten sich die Tastennamen in den Hinweisen
let usingPad=false
const keyOf=a=>usingPad?padName(opt.pad[a]):keyName(opt.keys[a])
async function credits(){
 show('credits',t('credits.tag'),t('credits.title'),t('credits.loading'),[[t('back')]])
 let blocks
 try{const r=await fetch('CREDITS.md');if(!r.ok)throw new Error(String(r.status));blocks=parse(await r.text())}
 catch{if(panel==='credits')$('text').textContent=t('credits.failed');return}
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
$('solo').onclick=()=>saved()?show('confirm',t('confirm.tag'),t('confirm.title'),t('confirm.text'),[[t('menu.new'),()=>start('')],[t('cancel')]]):start('')
$('resume').onclick=()=>start('',saved())
$('create').onclick=()=>start('+')
function stopIntro(){
 intro=0;$('intro').hidden=true;$('hud').hidden=false
 radio('marcus','line.marcus.find_elena',{key:keyOf('use')})
}
$('skip').onclick=stopIntro
function exit(){
 intro=0;$('intro').hidden=true
 save();active=false;closePanel();endAsk();dropHold();$('found').hidden=true;endAt=0;weapon='echo';ads=false;duckOn=false;echoMode='pulse';pingAt=0;lastPose=-1;imp=implant((Math.random()*1e9)|0);$('dream').hidden=true;$('ghost').hidden=true;$('hud').style.opacity='';$('hud').style.translate='';ambience.quiet();menuSound.enter();document.exitPointerLock?.();const old=room;room=null;old?.leave()
 $('menu').hidden=false;$('hud').hidden=true;$('radio').hidden=true;refresh();poll();first()
}
// Hilfe in der Pause: Tastennamen laut aktueller Belegung, am Gamepad die Knöpfe
function helpText(){
 const k={};for(const a of ctl.ACTIONS)k[a]=keyOf(a)
 return t('pause.help',{...k,move:usingPad?t('pad.move'):['forward','left','back','right'].map(keyOf).join(''),look:usingPad?t('pad.look'):t('pause.look')})
}
function pause(){
 if(s.done)return finish()
 show('pause',room?t('pause.tag.coop'):t('pause.tag.solo'),t('chapter.01.title'),helpText(),[
 [t('pause.resume')],[t('settings.title'),settings],[room?t('pause.leave'):t('pause.quit'),exit]])
}
$('exit').onclick=pause
// who und key sind IDs: Sprecher aus who.*, Zeile aus line.* (dieselbe ID bekommt später die Tonaufnahme)
function radio(who,key,vars={}){
 const line=t(key,vars)
 $('speaker').textContent=t('radio.tag',{who:t('who.'+who).toUpperCase()});$('line').textContent=line;$('radio').hidden=false
 radEnd=performance.now()+Math.max(6200,line.length*72);audio.play('ui.radio',{bus:'voice'})
}
async function start(code,v=null){
 if(busy||active)return
 busy=true;$('error').textContent=progress||t('load.start')
 try{
 wake();audio.hush(false);const sounds=ambience.init();await boot()
 await sounds // sonst gingen die ersten Klänge (Funk, Tor) verloren, wenn die Grafik schon im Cache liegt
 s=v?.s||initial();yaw=v?.yaw||0;pitch=v?.pitch||0;id='solo';disconnected=false
 if(code){
  opt.name=$('name').value.trim().slice(0,16);put(saveKey+'.options',opt)
  const r=room=await(code==='+'?client.create('grayford02',{name:opt.name}):client.joinById(code,{name:opt.name}))
  id=r.sessionId
  r.onMessage('frame',f=>{if(room===r)s=f})
  r.onDrop(()=>{if(room===r){disconnected=true;endAsk();dropHold()}}) // ohne Verbindung käme kein Befehl mehr an
  r.onReconnect(()=>{if(room===r)disconnected=false})
  r.onLeave(()=>{if(room===r){exit();$('error').textContent=t('rooms.left')}})
 }
 s.players[id]??=spawn()
 previous={...s,hp:s.players[id].hp,hits:s.players[id].hits,reload:s.players[id].reload,botMode:s.bot.mode,boots:s.bot.boots||0};lastFire=s.fired||0
 $('error').textContent='';await leaveMenu()
 if(code&&!room)return // Raum wurde während des Übergangs geschlossen, exit() hat schon aufgeräumt
 $('menu').hidden=true;$('hud').hidden=false;active=true
 if(s.done)finish()
 else if(!v&&!room){
  intro=.001;lastIntro=0;sceneLine=0;$('intro').hidden=false;$('hud').hidden=true
 }else if(!v)radio('marcus','line.marcus.coop_start')
 save()
 }catch(e){exit();$('error').textContent=t('start.failed',{reason:e.message});console.error(e)}
 finally{busy=false;leaveAt=0;document.body.classList.remove('leaving')}
}
// Übergang ins Spiel: Das Menü weicht, die Kamera fährt an Jonas heran, kurz vor ihm wird es schwarz.
let leaveAt=0
const LEAVE=1250
async function leaveMenu(){
 const ms=calm()?300:LEAVE
 menuSound.leave(ms/1000+.8) // Musik klingt über den Übergang hinaus aus
 if(!view||document.hidden)return
 leaveAt=performance.now();document.body.style.setProperty('--leave',ms+'ms');document.body.classList.add('leaving')
 await new Promise(r=>setTimeout(r,ms+80)) // kleine Reserve, damit die Blende sicher ganz schwarz ist
}
function send(cmd){if(room){if(!disconnected)room.send('use',cmd)}else if(interact(s,id,cmd))save()}
// In der Hand: ECHO-Gerät (1) oder Pistole (2). Linksklick benutzt, was man hält: Impuls bzw. Schuss. Rechtsklick zielt, R lädt nach.
// Munition, Schussfolge und Treffer rechnet sim.ts (solo) bzw. der Server; hier nur Eingabe, Rückstoß und Klang.
let weapon='echo',ads=false,devAds=false,gunCool=0,lastFire=0,gunTold=false,markEnd=0,swapAt=0
function swapTo(w){
 if(weapon===w||!active||intro)return
 weapon=w;ads=false;swapAt=performance.now();audio.play('gun.draw')
 if(w==='gun'&&!gunTold){gunTold=true;radio('marcus','line.marcus.gun_hint')}
}
function pulse(){
 const p=s.players[id],m=machine(s)
 if(s.bot.mode==='down')return
 if(p.energy<ECHO.pulse||Math.hypot(p.x-m[0],p.z-m[1])>=ECHO.reach)return radio('system',p.energy<ECHO.pulse?'line.system.no_energy':'line.system.out_of_range')
 send('pulse');view?.arms?.pulse()
}
// ECHO-Modi (#25): Impuls und Scan aus einem Akku. Linksklick löst den gewählten Modus aus, Taste 1 (Gerät schon in der Hand)
// oder das Mausrad wechseln ihn; T scannt direkt, auch mit der Pistole in der Hand. Regeln in sim.ts (ECHO).
let echoMode='pulse',pingAt=0
function setMode(m){if(echoMode===m)return;echoMode=m;audio.play('echo.mode')}
function scan(){
 const p=s.players[id]
 if(!active||intro||panel||s.done||p.scan>0)return
 if(p.energy<ECHO.scan)return radio('system','line.system.no_scan')
 send('scan');view?.arms?.pulse()
}
function shoot(){
 if(!active||intro||panel||ask||s.done)return
 if(weapon!=='gun')return echoMode==='scan'?scan():pulse()
 const p=s.players[id],now=performance.now()
 if(p.reload>0||now<gunCool||now-swapAt<330)return // erst ziehen, dann schießen
 if(!(p.mag>0)){gunCool=now+260;audio.play('gun.empty');view?.dry();if(p.rounds>0)send('reload');else radio('system','line.system.no_ammo');return}
 const aim={yaw,pitch,ads}
 if(room){if(disconnected)return;room.send('fire',aim)}else if(!fire(s,id,aim))return
 gunCool=now+GUN.gap*1000;audio.play('gun.shot',{vary:.05});ambience.shotTail(true,0,p.x,p.z);view?.shot()
 pitch=Math.min(1.3,pitch+(ads?.006:.011));yaw+=(Math.random()-.5)*.006 // die Mündung steigt, man zieht selbst nach
}
function mark(k){const m=$('hitmark');m.className=k==='plate'?'plate':'';m.hidden=true;void m.offsetWidth;m.hidden=false;markEnd=performance.now()+300}
// Live-Interaktion (Regeln in sim.ts, Abläufe in live.ts): Gespräch und Wahl stehen als Auswahl im HUD, Tor, Zellen, Schaltwarte
// und Mast werden mit gehaltenem F bedient (Ring ums Fadenkreuz). Kein Fenster, die Welt läuft weiter.
let askSel=0,ask=null,hold=idle(),holdV=0,holdLoop=null,speakEnd=0,foundEnd=0,endAt=0,turnUntil=0
function offer(kind,tag,line,choices,note=''){
 ask={kind,choices};askSel=0
 $('askTag').textContent=tag;$('askLine').textContent=line;$('askNote').textContent=note
 $('askChoices').replaceChildren(...choices.map((c,i)=>{const li=document.createElement('li'),k=document.createElement('kbd');k.textContent=String(i+1);li.append(k,t(c.text));li.classList.toggle('sel',!i);return li}))
 $('askHint').textContent=choices.length?t('hud.ask',{n:choices.length,key:keyOf('use')}):''
 $('ask').hidden=false;$('hud').classList.add('asking')
}
function endAsk(){if(!ask)return;ask=null;speakEnd=0;$('ask').hidden=true;$('hud').classList.remove('asking');view?.setTalking(false)}
// Elena spricht die Zeile (Untertitel, Mundbewegung); Antworten bleiben stehen, bis man wählt oder weggeht
function speak(tag,key,choices){const line=t(key);offer('talk',t(tag),line,choices);view?.setTalking(true);speakEnd=performance.now()+speakTime(line)*1000}
const talk=node=>speak(TALK[node].tag,TALK[node].line,TALK[node].choices)
function choose(i){
 const c=ask.choices[i];menuSound.ui('ok')
 if(c.next)return talk(c.next)
 endAsk();if(c.cmd)send(c.cmd)
}
// Schaltwarte nach dem Hochfahren: Wohin mit dem Strom?
function gridAsk(){
 offer('grid',t('grid.tag',{n:s.spare?'02':'01'}),t('grid.title'),gridChoices(s),[room&&t('grid.team'),t('grid.sealed'),!s.spare&&t('grid.hint')].filter(Boolean).join(' '))
}
function dropHold(){hold=idle();holdV=0;holdLoop?.stop(.12);holdLoop=null;$('ring').hidden=true}
// Fundstück: Einblendung am rechten Rand, nachlesen im Journal
function foundCard(k){
 const f=FOUND[k],c=$('found')
 $('foundTitle').textContent=t(f.title);$('foundText').textContent=t(f.text,{key:keyOf('aid')});$('foundMore').textContent=t('found.journal',{key:keyOf('journal')});$('foundMore').hidden=!f.journal
 c.hidden=true;void c.offsetWidth;c.hidden=false;foundEnd=performance.now()+7000 // neu einblenden, auch wenn noch eine Karte steht
}
function use(){
 const k=near(s,s.players[id])
 if(k==='elena'){turnUntil=performance.now()+900;return talk(opening(s))} // kurz zu Elena drehen, Maus übernimmt sofort
 if(k==='grid'&&!s.owner)return radio('elena','line.elena.cell_first')
 if(k==='tower'&&!s.grid)return radio('marcus','line.marcus.power_first')
 if(k==='gate'&&!s.met)return radio('marcus','line.marcus.ask_elena')
 if(k&&!(k in HOLD))send(k) // Haltbares läuft über holdStep im Bild-Takt
}
function finish(){
 const title=t('ending.'+s.grid+'.title'),line=t('ending.'+s.grid+'.text')
 const trophies=Number(s.tape)+Number(s.note)
 show('end',t('end.tag'),title,line+'\n\n'+t('end.stats',{found:trophies,min:Math.floor(s.time/60),sec:Math.floor(s.time%60),hits:s.players[id].hits})+'\n\n'+t('end.next'),[[t('end.menu'),exit]])
}
function map(){
 show('map',t('map.tag'),t('map.title'),t('map.legend'),[[t('back')]])
 const c=document.createElement('canvas');c.width=c.height=640;$('text').prepend(c);draw(c,s,id,yaw,true)
}
function journal(){
 const notes=[t('journal.head'),t('journal.start'),t(goal(s))+' · '+t('place.'+target(s))]
 if(s.met)notes.push(t('journal.met'))
 if(s.note)notes.push(t('journal.note'))
 if(s.tape)notes.push(t('journal.tape'))
 if(s.grid)notes.push(t('journal.grid',{what:t('journal.grid.'+s.grid)}))
 if(room)notes.push(t('journal.team',{names:Object.values(s.players).map(p=>p.name).join(' / ')}))
 show('journal',t('journal.tag',{found:Number(s.note)+Number(s.tape)}),t('journal.title'),notes.join('\n\n'),[[t('back')],[t('journal.map'),map]])
}
$('map').onclick=map;$('journal').onclick=journal
// Zurück: Zwischensequenz überspringen, Fenster schließen, im Menü eine Ebene hoch, im Spiel pausieren
function back(){
 if(leaveAt)return // während des Übergangs ins Spiel ist das Menü gesperrt
 if(intro)return stopIntro()
 if(panel){if(panel!=='end'){const b=panelBack;closePanel();menuSound.ui('back');b?.()}return}
 if(active)return pause()
 if(!$('rooms').hidden){$('back').click();menuSound.ui('back')}
}
const scope=()=>leaveAt?null:panel?$('modal'):active?null:$('menu')
function menuMove(dir){
 const sc=scope();if(!sc)return
 if(panel==='credits')return $('modal').firstElementChild.scrollBy({top:dir*140,behavior:calm()?'auto':'smooth'}) // Credits blättern statt Fokus
 nav.move(sc,dir)
}
onkeydown=e=>{
 if(capture){if(capture.kind==='key'||e.code==='Escape'){e.preventDefault();if(e.code==='Escape')stopListen();else bind(e.code)}return}
 usingPad=false
 if(scope()&&!intro){
  if(e.code==='ArrowDown'||e.code==='ArrowUp'){e.preventDefault();return menuMove(e.code==='ArrowDown'?1:-1)}
  if((e.code==='ArrowLeft'||e.code==='ArrowRight')&&!(document.activeElement instanceof HTMLInputElement)){if(nav.side(e.code==='ArrowRight'?1:-1))e.preventDefault();return}
 }
 if(e.repeat)return
 if(intro){if(e.code==='Escape'||e.code==='Space')stopIntro();return}
 const acts=ctl.actionsOf(opt.keys,e.code)
 if(panel){if(e.code==='Escape')back();else if((panel==='map'&&acts.includes('map'))||(panel==='journal'&&acts.includes('journal')))closePanel();return}
 if(!active){if(e.code==='Escape')back();return}
 if(e.code==='Space'||acts.length)e.preventDefault()
 if(e.code==='Escape')return pause()
 keys.add(e.code)
 // Antworten: Ziffern direkt, Pfeile hoch/runter wählen, Benutzen nimmt die gewählte
 if(ask){
  if(ask.choices.length&&(e.code==='ArrowUp'||e.code==='ArrowDown'))return pickAsk(e.code==='ArrowDown'?1:-1)
  const i=acts.includes('use')?(ask.choices.length?askSel:-1):/^(Digit|Numpad)/.test(e.code)?choiceKey(e.code,ask.choices.length):-1
  if(i>=0)return choose(i)
 }
 for(const a of acts)press(a)
}
// Eine Aktion auslösen, egal ob von Tastatur, Maus oder Gamepad. Gehaltenes (Laufen, Ducken halten, Lehnen, Zielen, F halten) liest held().
function press(a){
 if(imp.death>0)return
 if(a==='map')return map()
 if(a==='journal')return journal()
 if(a==='use')use()
 else if(a==='aid')send('aid')
 else if(a==='pulse')pulse()
 else if(a==='scan')scan()
 else if(a==='fire')shoot()
 else if(a==='duck'){if(opt.duck!=='hold')duckOn=!duckOn}
 else if(!ask){
  if(a==='echo'){if(weapon==='echo')setMode(echoMode==='scan'?'pulse':'scan');else swapTo('echo')}
  if(a==='gun')swapTo('gun')
  if(a==='swap')swapTo(weapon==='gun'?'echo':'gun')
  if(a==='mode'){setMode(echoMode==='scan'?'pulse':'scan');swapTo('echo')}
  if(a==='reload'&&weapon==='gun')send('reload')
 }
}
function pickAsk(d){
 const n=ask.choices.length;askSel=(askSel+d+n)%n;menuSound.ui('move')
 ;[...$('askChoices').children].forEach((li,i)=>li.classList.toggle('sel',i===askSel))
}
// Leertaste springt: im Spiel darf sie keinen Knopf auslösen, der noch den Fokus hat
onkeyup=e=>{keys.delete(e.code);if(e.code==='Space'&&active&&!panel)e.preventDefault()}
onblur=()=>{keys.clear();dropHold();drag=false;ads=false;save()}
addEventListener('pagehide',save)
// Erster Klick fängt die Maus, danach schießt die linke Taste; die rechte zielt (auch ohne gefangene Maus)
onmousedown=e=>{
 if(capture?.kind==='key'&&performance.now()-capture.at>150){e.preventDefault();swallow=true;return bind('Mouse'+e.button)} // Maustaste belegen, der Klick löst sonst nichts aus
 usingPad=false
 if(!active||intro||panel||e.target.tagName!=='CANVAS')return
 const code='Mouse'+e.button
 if(e.button===0&&!document.pointerLockElement){drag=true;e.target.requestPointerLock?.()?.catch(()=>{});return} // erster Klick fängt die Maus
 keys.add(code)
 // wie an der Tastatur: im Gespräch nimmt Benutzen die Antwort, alles andere (auch Schießen) geht über press()
 const acts=ctl.actionsOf(opt.keys,code)
 if(ask?.choices.length&&acts.includes('use'))return choose(askSel)
 for(const a of acts)press(a)
}
addEventListener('click',e=>{if(swallow){swallow=false;e.stopPropagation();e.preventDefault()}},true)
onmouseup=e=>{keys.delete('Mouse'+e.button);if(e.button===0)drag=false}
oncontextmenu=e=>{if(active)e.preventDefault()}
// Mausrad wechselt zwischen Gerät und Pistole
let wheelAt=0
// Mausrad: Impuls -> Scan -> Pistole und zurück
onwheel=e=>{
 if(!active||panel||ask||intro||e.timeStamp-wheelAt<=350)return
 wheelAt=e.timeStamp
 const order=['pulse','scan','gun'],i=(order.indexOf(weapon==='gun'?'gun':echoMode)+(e.deltaY<0?2:1))%3
 if(order[i]==='gun')swapTo('gun');else{setMode(order[i]);swapTo('echo')}
}
onmousemove=e=>{if(!active)menu.point(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)
 if(active&&!panel&&(drag||document.pointerLockElement)){const k=.001*opt.sense*(ads&&weapon==='gun'?.6:1);turnUntil=0;yaw-=e.movementX*k;pitch=Math.max(-1.3,Math.min(1.3,pitch-e.movementY*k*(opt.invert?-1:1)))}}
const down=c=>Number(keys.has(c))
// Gehalten: Taste/Maustaste laut Belegung oder Gamepad-Taste (padHeld wird je Bild gefüllt)
const padHeld=new Set()
let padAxes=[0,0,0,0]
const held=a=>Number(keys.has(opt.keys[a])||padHeld.has(a))
// Ducken mit C: umschalten (Standard) oder halten, je nach Einstellung. Sprung und Sprint richten einen auf. Lehnen: Q links, E rechts.
// Benutzen und Halten liegt auf F, der Impuls auf G, geschossen wird nur mit der linken Maustaste.
let duckOn=false
function input(){
 if(imp.death>0)return {x:0,z:0,yaw,run:false,jump:false,duck:false,lean:0} // Traumbild nach dem Ausschalten: Jonas ist kurz weg
 const clamp=v=>Math.max(-1,Math.min(1,v))
 const a=clamp(held('right')-held('left')+padAxes[0]),b=clamp(held('back')-held('forward')+padAxes[1])
 const run=!!held('run'),jump=!!held('jump')
 if(jump||run)duckOn=false
 return {x:a*Math.cos(yaw)+b*Math.sin(yaw),z:b*Math.cos(yaw)-a*Math.sin(yaw),yaw,run,jump,duck:opt.duck==='hold'?!!held('duck')&&!run&&!jump:duckOn,lean:held('leanR')-held('leanL')}
}
// Gamepad im Spiel (#50): linker Stick läuft, rechter sieht um, Tasten laut Belegung. In Menüs bedient nav.ts.
const padWas=[]
function padFrame(){
 padHeld.clear();padAxes=[0,0,0,0]
 const gp=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected);if(!gp)return null
 const b=i=>!!gp.buttons[i]?.pressed||(gp.buttons[i]?.value||0)>.5,live=active&&!panel&&!intro&&!capture
 const ax=[...ctl.stick(gp.axes[0]||0,gp.axes[1]||0),gp.axes[2]||0,gp.axes[3]||0]
 if(gp.buttons.some((x,i)=>i!==9&&b(i))||ax.some(v=>Math.abs(v)>.3))usingPad=true
 if(!live){for(let i=0;i<gp.buttons.length;i++)padWas[i]=b(i);return gp}
 padAxes=ax
 const answer=i=>!!ask?.choices.length&&(i===0||i===12||i===13||i===opt.pad.use) // im Gespräch wählen diese Tasten nur die Antwort (A springt dann nicht)
 for(const a of ctl.PAD_ACTIONS){const i=opt.pad[a];if(i>=0&&b(i)&&!answer(i))padHeld.add(a)}
 for(let i=0;i<gp.buttons.length;i++){
  const p=b(i),edge=p&&!padWas[i];padWas[i]=p
  if(!edge)continue
  if(ask&&ask.choices.length){ // Antworten: Kreuz hoch/runter wählt, A oder Benutzen nimmt
   if(i===12||i===13){pickAsk(i===13?1:-1);continue}
   if(i===0||opt.pad.use===i){choose(askSel);continue}
  }
  for(const a of ctl.actionsOf(opt.pad,i))press(a)
 }
 return gp
}
// Umbelegen am Gamepad: erste neu gedrückte Taste (Start bricht ab). Vergleich mit padWas aus padFrame, das jedes Bild nachgeführt wird.
function padCapture(){
 const gp=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected);if(!gp)return
 for(let i=0;i<gp.buttons.length;i++){
  if(capture?.kind!=='pad'||performance.now()-capture.at<=200)return
  const p=!!gp.buttons[i]?.pressed||(gp.buttons[i]?.value||0)>.5
  if(p&&!padWas[i]){if(i===9)stopListen();else bind(i)}
 }
}
setInterval(()=>{if(active&&room&&!disconnected)room.send('move',input())},50)
function events(p){
 // Am Mast: erst das Senden sehen und hören, dann das Ende
 if(s.done&&!previous.done){audio.play('int.transmit');endAt=performance.now()+(calm()?300:1800);endAsk();dropHold()}
 if(s.done&&panel!=='end'&&performance.now()>=endAt)return finish()
 if(ask?.kind==='grid'&&s.grid)endAsk()
 // Zusage: Elena antwortet im Gespräch selbst, sonst (Mitspieler, weiter weg) per Funk
 if(s.met&&!previous.met){if(ask?.kind==='talk'||near(s,p)==='elena')speak('talk.elena.tag','line.elena.gate_open',[]);else radio('elena','line.elena.gate_open')}
 if(s.open&&!previous.open){audio.play('world.gate');radio('marcus','line.marcus.tape_hint')}
 if(s.owner&&!previous.owner){audio.play('int.latch');radio('elena','line.elena.cell_taken')}
 for(const k of ['note','tape','bag','ammo'])if(s[k]&&!previous[k]){audio.play('int.pickup');foundCard(k)}
 if(s.note&&!previous.note)radio('marcus','line.marcus.logbook')
 if(s.tape&&!previous.tape)radio('emma','line.emma.tape')
 if(s.spare&&!previous.spare){audio.play('int.latch');radio('elena','line.elena.spare')}
 if(s.grid&&!previous.grid){audio.play('int.switch');radio('marcus','line.marcus.tower')}
 if(s.freeze&&!previous.freeze)audio.play('echo.pulse')
 // Scan: Welle hören; hat sie etwas gefunden, meldet sich das Gerät, sobald sie dort ankommt
 if((s.scans||0)>(previous.scans||0)&&!(s.time-(s.scanAt?.[3]??s.time)>1)){
  const at=s.scanAt||[p.x,p.z,0],own=Math.hypot(at[0]-p.x,at[1]-p.z)<1.5
  audio.play('echo.scan',{gain:own?1:.45})
  if(at[2])pingAt=performance.now()+300+Math.hypot(at[0]-s.bot.x,at[1]-s.bot.z)*22
  else if(own)radio('system','line.system.scan_empty')
 }
 if(pingAt&&performance.now()>pingAt){pingAt=0;audio.play('echo.ping')}
 if(p.hp<previous.hp){audio.play('player.hit');hurt(p);hurtNow=true}
 if(!coverTold&&s.bot.aim>0&&s.bot.aim<.3){coverTold=true;radio('marcus','line.marcus.cover',{key:keyOf('pulse')})} // einmal: was die Warnung bedeutet
 if(p.hits>previous.hits)deadNow=true // ausgeschaltet: Traumbild und Stimme, Elena meldet sich danach (animate)
 // Pistole: Nachladen hören, eigene Treffer am Fadenkreuz sehen, Ausfall und Neustart des Wächters über Funk
 if(p.reload>0&&!(previous.reload>0))audio.play('gun.reload')
 if((s.fired||0)<lastFire)lastFire=0
 for(const q of s.fire||[]){if(q.n<=lastFire)continue;lastFire=q.n;if(q.by===id&&s.time-q.t<.5&&['sensor','joint','cooler','plate'].includes(q.k))mark(q.k)}
 if(s.bot.mode==='down'&&previous.botMode!=='down')radio('marcus','line.marcus.bot_down')
 if((s.bot.boots||0)>previous.boots)radio('marcus','line.marcus.bot_back')
 previous={...s,hp:p.hp,hits:p.hits,reload:p.reload,botMode:s.bot.mode,boots:s.bot.boots||0}
}
// Treffer: roter Rand auf der Seite, von der geschossen wurde
let hurtUntil=0,coverTold=false,hurtNow=false,deadNow=false
// Implantat (#59): Störung, falsche Ziele, Traumbilder, Tod. Regeln in implant.ts.
let imp=implant((Math.random()*1e9)|0),lastFreeze=0,glitchAt=0,dreamWas=0
function hurt(p){
 const rel=Math.atan2(s.bot.x-p.x,p.z-s.bot.z)+yaw
 $('hud').style.setProperty('--hx',(50-40*Math.sin(rel)).toFixed(0)+'%');hurtUntil=performance.now()+420
}
let last=0,lastIntro=0
// Gamepad: Steuerkreuz/Stick wählen, A bestätigt, B geht zurück, Start pausiert
const pad={move:menuMove,side:d=>{if(scope()&&!intro)nav.side(d)},back:()=>{if(scope()||intro)back()},menu:()=>{if(active&&!panel&&!intro)pause()},
 ok(){if(intro)return stopIntro();const sc=scope(),e=document.activeElement as HTMLElement;if(sc)sc.contains(e)?e.click():nav.move(sc,1)}}
const NOPAD={move(){},side(){},ok(){},back(){},menu(){}} // beim Umbelegen löst das Gamepad im Menü nichts aus
let devShot=null // nur mit ?dev=1: feste Einstellung fürs Menü, für Nahaufnahmen in Prüfbildern
function animate(ms){
 requestAnimationFrame(animate)
 const dt=Math.min(.09,(ms-last)/1000);last=ms
 if(capture){padCapture();nav.gamepad(ms,NOPAD)}else nav.gamepad(ms,pad)
 padFrame()
 if(!active||!s?.players[id]){
  // Hauptmenü: lebende Szene mit eigener Kamera
  if(view&&!active&&!document.hidden){
   menu.step(dt);if(sound){ambience.update(dt,CAMERA.pos[0],CAMERA.pos[2]);ambience.quiet();menuSound.update(dt)}
   let sh=devShot||menu.shot(ms/1000,dt*2.5,calm())
   if(leaveAt&&!calm())sh=approach(sh,(ms-leaveAt)/LEAVE)
   view(menu.s,menu.id,0,0,ms/1000,false,0,false,sh)
  }
  return
 }
 yaw+=dt*1.6*(down('ArrowLeft')-down('ArrowRight'))
 if(!panel&&!intro&&imp.death<=0){const [dy,dp]=ctl.look(padAxes[2],padAxes[3],opt.padSense*(ads&&weapon==='gun'?.6:1),opt.padInvert,dt);if(dy||dp){turnUntil=0;yaw+=dy;pitch=Math.max(-1.3,Math.min(1.3,pitch+dp))}}
 ads=weapon==='gun'&&!panel&&(!!held('aim')||devAds)
 const p=s.players[id],i=input(),walking=!!(i.x||i.z)
 if(intro){
  const n=intro<4.2?1:2
  if(sceneLine!==n){
   sceneLine=n
   const who=n===1?'emma':'marcus'
   $('subtitle').textContent=t('intro.tag',{who:t('who.'+who).toUpperCase(),line:t('intro.'+who)})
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
 if(panel==='end'||(panel&&!room&&panel!=='map')||disconnected){ambience.quiet();lastPose=-1;if(!disconnected||panel==='end')return} // Pause, Ende, Verbindung weg: eigene Schleifen still
 const onGround=grounded(p)
 if(onGround&&!wasGround&&!p.climb){ambience.land(p.x,p.z,-fallV);lastStep=ms} // Landung: je tiefer der Fall, desto lauter
 if(!onGround)fallV=(p.y-lastY)/Math.max(dt,1e-3)
 wasGround=onGround;lastY=p.y
 // Eigene Geräusche (#26): Atem nach dem Rennen, Kleidung bei Haltungswechsel und beim Loslaufen
 if(!disconnected)ambience.exert(dt,!!i.run&&walking&&!p.duck)
 const pose=(p.duck?1:0)+(p.lean||0)*2+(p.climb?8:0)
 if(lastPose<0)lastPose=pose // Spielstand geladen oder Pause vorbei: die Haltung ist kein Wechsel
 if(pose!==lastPose||(walking&&!wasWalking&&onGround)){ambience.cloth(pose!==lastPose?1:.55);lastPose=pose}
 wasWalking=walking
 if(!disconnected)ambience.walkerHum(Math.hypot(p.x-s.bot.x,p.z-s.bot.z),s.bot.mode)
 if(walking&&onGround&&ms-lastStep>(p.duck?720:i.run?265:445)){ambience.playerStep(p.x,p.z,i.run,!!p.duck);lastStep=ms} // geduckt leise und langsam
 const [x,z]=places[target(s)],name=t('place.'+target(s)),dist=Math.hypot(p.x-x,p.z-z),bearing=Math.atan2(x-p.x,p.z-z)+yaw
 const degrees=Math.atan2(Math.sin(bearing),Math.cos(bearing))*180/Math.PI
 $('direction').textContent=Math.abs(degrees)<12?t('hud.ahead'):t(degrees<0?'hud.left':'hud.right',{deg:Math.round(Math.abs(degrees))})
 $('mode').textContent=room?t('hud.mode.coop',{room:room.roomId}):t('hud.mode.solo')
 $('goal').textContent=t(goal(s));$('range').textContent=t('hud.range',{name,m:Math.ceil(dist)})
 const a=action(s,p),[mx,mz]=machine(s),k=near(s,p),free=!ask&&!s.done&&!!a&&!a.endsWith('.locked')
 // Halten: E gedrückt, Ziel im Blick und frei. Der Befehl geht erst am Ende los, die Regeln prüft sim.ts.
 const r=holdStep(hold,free&&k in HOLD?k:'',!panel&&!!held('use')&&imp.death<=0,dt);hold=r.h;holdV=r.v
 if(r.done){if(k==='grid')gridAsk();else send(k)}
 if(holdV>0&&!holdLoop)holdLoop=audio.loop('int.hold',{bus:'sfx',gain:.8,fade:.15})
 else if(!holdV&&holdLoop){holdLoop.stop(.12);holdLoop=null}
 $('ring').hidden=!holdV;if(holdV)$('ringFill').style.strokeDashoffset=String(1-holdV)
 const gunOut=weapon==='gun'
 if(view.act)Object.assign(view.act,{focus:free?k:'',hold:ask?.kind==='grid'?'grid':holdV?hold.k:'',v:ask?.kind==='grid'?1:holdV,reach:holdV,calm:calm(),gun:gunOut,ads:ads&&gunOut&&!ask,mode:echoMode,fov:opt.fov,shake:calm()?0:opt.shake==='off'?0:opt.shake==='low'?.35:1,blur:opt.blur&&!calm()})
 // Gespräch: Sprechzeit, reine Sprechzeilen blenden aus, Weggehen beendet es
 if(ask){
  if(speakEnd&&performance.now()>speakEnd){view?.setTalking(false);speakEnd=0;if(!ask.choices.length)endAsk()}
  if(ask&&k!==(ask.kind==='talk'?'elena':'grid'))endAsk()
 }
 if(foundEnd&&performance.now()>foundEnd){$('found').hidden=true;foundEnd=0}
 // Hinweis am Objekt: Name und Taste über dem Ziel, sonst an der üblichen Stelle
 const spot=free&&view.project?.(k),pr=$('prompt')
 pr.classList.toggle('at',!!spot);if(spot){pr.style.setProperty('--x',Math.min(88,Math.max(12,spot[0]*100))+'%');pr.style.setProperty('--y',Math.min(76,Math.max(18,spot[1]*100))+'%')}
 pr.textContent=ask?'':a?t(free&&k in HOLD?'hud.hold':'hud.use',{what:t(a),key:keyOf('use')}):s.bot.mode==='down'?(Math.hypot(mx-p.x,mz-p.z)<30?t('hud.down',{s:Math.ceil(s.bot.down)}):''):s.freeze?t('hud.frozen',{s:Math.ceil(s.freeze)}):s.bot.blind>0?t('hud.blind',{s:Math.ceil(s.bot.blind)}):view.scan.shown>.5?t('hud.scan',{m:Math.round(Math.hypot(mx-p.x,mz-p.z)),s:Math.ceil(s.bot.scan||0)}):Math.hypot(mx-p.x,mz-p.z)<7?t('hud.pulse',{key:keyOf('pulse')}):s.time<10&&ms>radEnd?t('hud.move',{move:usingPad?t('pad.move'):['forward','left','back','right'].map(keyOf).join(''),look:usingPad?t('pad.look'):t('hud.look.mouse'),gun:keyOf(usingPad?'swap':'gun')}):''
 $('people').textContent=disconnected?t('net.connecting'):room?t('hud.people',{n:Object.keys(s.players).length}):t('hud.solo')
 $('hp').textContent=t('hud.hp',{n:p.hp});$('life').value=p.hp;$('power').textContent=t('hud.energy',{n:Math.floor(p.energy)});$('energy').value=p.energy
 for(const k of ['journal','map']){const b=$(k),v=t('hud.'+k,{key:keyOf(k)});if(b.textContent!==v)b.textContent=v} // Tastenname folgt Belegung und Gerät
 $('items').textContent=(p.duck?t('hud.duck')+'     ·     ':'')+t('hud.items',{key:keyOf('aid'),aid:p.aid,cells:s.grid?0:Number(!!s.owner)+Number(s.spare)})
 $('ammo').textContent=gunOut?p.reload>0?t('hud.reloading'):t('hud.ammo',{mag:p.mag??GUN.mag,rounds:p.rounds??GUN.rounds}):t('hud.echo',{mode:t('hud.mode.'+echoMode),modekey:keyOf(usingPad?'mode':'echo'),gun:keyOf(usingPad?'swap':'gun')});$('ammo').classList.toggle('low',gunOut&&!(p.mag>2))
 $('hud').classList.toggle('ads',gunOut&&ads);if(markEnd&&performance.now()>markEnd){$('hitmark').hidden=true;markEnd=0}
 $('hud').classList.toggle('hit',p.cool>1&&p.hp<100||ms<hurtUntil);$('hud').style.setProperty('--hurt',Math.max(0,(hurtUntil-ms)/420).toFixed(2))
 if(ms>radEnd)$('radio').hidden=true
 draw($('radar'),s,id,yaw,false,imp.ghost)
 implantFrame(p,dt,ms)
 if(panel==='map')draw($('text').firstChild,s,id,yaw,true)
 $('hud').classList.toggle('calm',p.hp>=100&&p.energy>=99&&!s.freeze&&!a&&!ask&&!gunOut&&!p.duck)
 // Zu Beginn des Gesprächs wendet sich der Blick weich zum Gesicht, danach ist Umsehen frei
 if(ask?.kind==='talk'&&performance.now()<turnUntil){const ey=1.55-(p.y||0)-1.64,dx=places.elena[0]-p.x,dz=places.elena[1]-p.z,d=Math.hypot(dx,dz),wy=Math.atan2(-dx,-dz),wp=Math.atan2(ey,d)
  yaw+=Math.atan2(Math.sin(wy-yaw),Math.cos(wy-yaw))*.08;pitch+=(wp-pitch)*.08}
 view(s,id,yaw,pitch,ms/1000,walking,0,i.run&&walking&&!p.duck)
}
// Implantat je Bild: Störung lässt die Anzeige flackern und versetzen, falsche Ziele stehen im Bild und auf dem Radar,
// Traumbilder blitzen auf. Beim Ausschalten: Traumbild, Stimme von MORPHEUS, dann wieder am Kontrollpunkt.
function implantFrame(p,dt,ms){
 const startDeath=deadNow&&imp.death<=0,wasDeath=imp.death>0
 implantStep(imp,{dist:Math.hypot(p.x-s.bot.x,p.z-s.bot.z),mode:s.bot.mode,hurt:hurtNow,freeze:s.freeze>0&&!(lastFreeze>0),dead:deadNow,x:p.x,z:p.z,on:opt.hud.glitch&&!calm()},dt)
 hurtNow=deadNow=false;lastFreeze=s.freeze
 const d=$('dream'),h=$('hud')
 if(startDeath){
  d.className='death k'+imp.kind;$('dreamLine').textContent=t('line.morpheus.death_'+imp.line);d.hidden=false
  audio.play('implant.dream',{bus:'sfx'});audio.play('voice.morpheus.'+imp.line,{bus:'voice',vary:0,delay:.35});endAsk();dropHold()
 }
 if(wasDeath&&imp.death<=0){d.hidden=true;radio('elena','line.elena.rescued')}
 if(imp.death<=0){
  if(imp.dream>0&&!dreamWas){d.className='flash k'+imp.kind;$('dreamLine').textContent='';d.hidden=false;audio.play('implant.dream',{bus:'sfx',gain:.6})}
  if(!imp.dream&&dreamWas)d.hidden=true
 }
 dreamWas=imp.dream
 const f=flicker(imp,Math.random(),Math.random())
 h.style.setProperty('--noise',imp.noise.toFixed(2));h.style.opacity=f.alpha<1?f.alpha.toFixed(2):'';h.style.translate=f.shift?f.shift.toFixed(1)+'px 0':''
 h.classList.toggle('glitch',imp.noise>.08)
 if(f.alpha<.5&&ms>glitchAt){glitchAt=ms+1400;audio.play('implant.glitch',{gain:.5+imp.noise*.4})}
 // Falsches Ziel im Bild: Lage aus der Richtung zum Blick, nur wenn es vor einem liegt
 const g=imp.ghost,gm=$('ghost')
 if(g){
  const rel=Math.atan2(g.x-p.x,p.z-g.z)+yaw,deg=Math.atan2(Math.sin(rel),Math.cos(rel))*180/Math.PI,half=opt.fov*innerWidth/innerHeight/2
  gm.hidden=Math.abs(deg)>half*.9;gm.style.setProperty('--x',(50+deg/half*50).toFixed(1)+'%');gm.textContent=t('hud.ghost')+'   '+Math.round(Math.hypot(g.x-p.x,g.z-p.z))+' m'
 }else gm.hidden=true
}
requestAnimationFrame(animate)
// Entwicklerhaken nur mit ?dev=1: feste Kamerapunkte für reproduzierbare Vergleichsbilder.
if(new URLSearchParams(location.search).has('dev'))(window as any).ECHODEV={
 audio,ambience,menu,menuSound,shot(v){devShot=v},strike:k=>view?.strike(k),holdFlash:v=>view?.holdFlash(v),walkerPos:()=>view?.walkerPos(),
 cam(x,z,y,pi){const p=s?.players?.[id];if(!p)return;p.x=x;p.z=z;yaw=y;pitch=pi;closePanel();endAsk();dropHold();radEnd=0;$('radio').hidden=true;return true},
 info:()=>(window as any).ECHOINFO?.(),
 state:()=>{const p=s?.players?.[id];return p&&{x:+p.x.toFixed(2),z:+p.z.toFixed(2),y:+p.y.toFixed(2),hp:p.hp,energy:p.energy,met:s.met,freeze:+s.freeze.toFixed(1),bot:s.bot.mode,botDist:+Math.hypot(p.x-s.bot.x,p.z-s.bot.z).toFixed(1),panel,
  time:+s.time.toFixed(2),open:s.open,owner:!!s.owner,spare:s.spare,grid:s.grid,done:s.done,note:s.note,tape:s.tape,bag:s.bag,ask:ask?.kind||'',choices:ask?.choices.length||0,hold:+holdV.toFixed(2),found:!$('found').hidden,prompt:$('prompt').textContent,hits:p.hits,shot:s.bot.shot,warn:s.bot.warn,aim:+(s.bot.aim||0).toFixed(2),weapon,mag:p.mag,rounds:p.rounds,reload:+(p.reload||0).toFixed(2),fired:s.fired,last:s.fire?.at(-1)?.k||'',botHp:s.bot.hp,blind:+(s.bot.blind||0).toFixed(1),slow:+(s.bot.slow||0).toFixed(1),down:+(s.bot.down||0).toFixed(1),boots:s.bot.boots,ammo:s.ammo,mark:!$('hitmark').hidden,scan:+(s.bot.scan||0).toFixed(1),scans:s.scans||0,mode:echoMode,shown:+(view?.scan?.shown||0).toFixed(2),duck:!!p.duck,lean:p.lean||0,climb:!!p.climb,eye:+(view?ECHOSCENE.camera.position.y-p.y:0).toFixed(2),roll:+(view?ECHOSCENE.camera.rotation.z:0).toFixed(3)}},
 // Pistole in Prüfskripten: Wechsel, Schuss in Blickrichtung, Zielen, Blick auf einen Punkt in der Welt
 weapon:w=>swapTo(w),fire:()=>shoot(),ads:v=>{devAds=!!v},give:o=>{Object.assign(s,o)},me:o=>{Object.assign(s.players[id],o)},
 lookAt(x,y,z){const p=s.players[id];yaw=Math.atan2(-(x-p.x),-(z-p.z));pitch=Math.atan2(y-(p.y+GUN.eye),Math.hypot(x-p.x,z-p.z));return [yaw,pitch]},
 botpos:()=>[s.bot.x,s.bot.z],
 // Implantat in Prüfskripten: Störung setzen (0…1), Tod auslösen, Zustand lesen
 noise:v=>{imp.noise=v;imp.kick=v;imp.ghostIn=0;imp.dreamIn=0},die:()=>{const p=s?.players?.[id];if(p)Object.assign(p,spawn(),{hits:p.hits+1,aid:p.aid,mag:p.mag,rounds:p.rounds,cool:4,shield:4})} /* wie hurt() in sim.ts bei 0 Vitalwerten */,implant:()=>({...imp}),keys:()=>({...opt.keys}),pad:()=>({...opt.pad}),
 face(x,z){const p=s.players[id];const w=Math.atan2(-(x-p.x),-(z-p.z));yaw+=Math.atan2(Math.sin(w-yaw),Math.cos(w-yaw))*.35;pitch+=(.18-pitch)*.3},
 // Prüfbilder von der Seite: Testfigur als Ziel, der eigene Spieler wird für den Wächter unsichtbar (nur Zuschauer)
 decoy(x,z,y=-.75){if(!s?.players?.[id])return;s.players[id].shield=1e9;s.players.decoy=Object.assign(s.players.decoy||{...spawn(),name:'Test'},{x,z,y});return true},
 bot(x,z,h,free=false){if(!s?.bot)return;Object.assign(s.bot,{x,z,h,wp:1,mode:'patrol',hold:!free,hp:GUN.hp,down:0,blind:0,slow:0,stagger:0});return true} // free: Maschine läuft und kämpft von dort weiter
}
// Alte Namen der Entwicklerhaken gelten weiter, mit Hinweis in der Konsole
for(const [old,now] of [['GIGDEV','ECHODEV'],['GIGSCENE','ECHOSCENE'],['GIGTHREE','ECHOTHREE'],['GIGINFO','ECHOINFO']]){
 let told=false
 Object.defineProperty(window,old,{configurable:true,get(){if(!told){told=true;console.warn(old+' heißt jetzt '+now+'.')}return (window as any)[now]}})
}
