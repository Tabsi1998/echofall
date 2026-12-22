import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,fire,near,action,sees,behind,places,GUN,CORE,CHIP,magSize,ECHO} from '../src/sim.ts'
import {RECIPES,IMPLANTS,TINKER,SCRAP,PARTS,effect} from '../src/gear.ts'
import {benchChoices,kitChoices,HOLD} from '../src/live.ts'
import de from '../src/text/de.ts'

const run=(s,sec)=>{for(let i=0;i<sec/.05;i++)tick(s,.05)}
const at=(s,p,k)=>Object.assign(p,{x:places[k][0],z:places[k][1],y:0})
// Spieler im Depot vor der Werkbank, Tor offen, Wächter weit weg und still
const depot=()=>{const s=Object.assign(initial(),{open:true,ammo:true}),p=s.players.a=spawn();at(s,p,'bench');Object.assign(s.bot,{hold:true});return {s,p}}

test('Material: jeder Fundort einmal, Wrack gibt ein Maschinenteil',()=>{
 const s=Object.assign(initial(),{open:true}),p=s.players.a=spawn()
 let scrap=0
 for(const k of Object.keys(SCRAP)){
  at(s,p,k);if(k==='toolbox')p.x-=1.2 // im Stellwerk vor dem Kasten
  assert.equal(near(s,p),k,k);assert.equal(interact(s,'a',k),true);scrap+=SCRAP[k]
  assert.equal(interact(s,'a',k),false,'nur einmal: '+k);assert.notEqual(near(s,p),k)
 }
 assert.equal(p.scrap,scrap);assert.equal(p.tech,1)
})
test('Kiste im Depot nur von innen und erst bei offenem Tor',()=>{
 const s=initial(),p=s.players.a=spawn();at(s,p,'crate')
 assert.equal(near(s,p),'');s.open=true;assert.equal(near(s,p),'crate')
})
test('Werkbank: bauen kostet Material und Teile, verbessern die nächste Stufe, ausgebaut ist Schluss',()=>{
 const {s,p}=depot()
 assert.equal(near(s,p),'bench');assert.equal(action(s,p),'action.bench')
 assert.equal(interact(s,'a','craft:damper'),false,'ohne Material')
 p.scrap=20;p.tech=10
 assert.equal(interact(s,'a','craft:damper'),true);assert.equal(p.parts.damper,1)
 assert.equal(p.scrap,20-RECIPES.damper[0].scrap);assert.equal(p.tech,10-RECIPES.damper[0].tech)
 assert.equal(interact(s,'a','craft:damper'),true);assert.equal(p.parts.damper,2)
 assert.equal(interact(s,'a','craft:damper'),false,'höchste Stufe')
 assert.equal(interact(s,'a','craft:gibtsnicht'),false)
 p.x+=20;assert.equal(interact(s,'a','craft:dot'),false,'nur an der Werkbank')
})
test('Live-Umbau: dauert, sperrt den Schuss, Welt läuft weiter, nur gebaute Teile',()=>{
 const s=initial(),p=s.players.a={...spawn(),x:5,z:10,y:-.75};s.bot.hold=true
 assert.equal(interact(s,'a','kit:muzzle:damper'),false,'nicht gebaut')
 assert.equal(interact(s,'a','kit:sight:damper'),false,'falscher Steckplatz')
 p.parts={damper:1,long:1}
 assert.equal(interact(s,'a','kit:muzzle:damper'),true)
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),false,'beim Umbau nicht schussbereit')
 assert.equal(interact(s,'a','kit:mag:long'),false,'eins nach dem anderen')
 const t0=s.time;run(s,TINKER.swap+.1);assert.ok(s.time>t0)
 assert.equal(p.kit.muzzle,'damper');assert.equal(p.tinker,null)
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),true)
 interact(s,'a','kit:mag:long');run(s,TINKER.swap+.1)
 assert.equal(magSize(p),PARTS.long.levels[0].mag)
 p.mag=12;p.rounds=0;interact(s,'a','kit:mag:');run(s,TINKER.swap+.1)
 assert.equal(p.mag,GUN.mag);assert.equal(p.rounds,4,'überzählige Patronen gehen in die Reserve')
 assert.equal(interact(s,'a','kit:mag:'),false,'schon eingebaut')
})
test('Schalldämpfer: der Wächter hört den Schuss nur aus der Nähe',()=>{
 const make=muzzle=>{const s=initial(),p=s.players.a={...spawn(),x:5,z:16,y:-.75,parts:{damper:1},kit:{muzzle}};Object.assign(s.bot,{x:5,z:-4,h:Math.PI,hold:true});return {s,p}}
 let {s}=make('');fire(s,'a',{yaw:Math.PI,pitch:0});assert.equal(s.bot.mode,'search','20 m: ohne Dämpfer gehört')
 ;({s}=make('damper'));fire(s,'a',{yaw:Math.PI,pitch:0});assert.equal(s.bot.mode,'patrol','20 m: mit Dämpfer nicht')
 assert.ok(effect({sight:'dot'},{dot:1}).ads<1)
})
test('Kern ziehen: nur von hinten, der Wächter erst eingefroren, danach bleibt er aus',()=>{
 const s=initial(),p=s.players.a={...spawn(),y:-.75};Object.assign(s.bot,{x:5,z:0,h:0,hold:true})
 Object.assign(p,{x:5,z:2.5});assert.notEqual(near(s,p),'core','vorn ist keine Klappe')
 Object.assign(p,{x:5,z:-2.5});assert.equal(near(s,p),'core');assert.equal(action(s,p),'action.core.locked')
 assert.equal(interact(s,'a','core'),false,'große Maschine: erst einfrieren')
 assert.equal(interact(s,'a','pulse'),true);assert.equal(action(s,p),'action.core')
 assert.equal(interact(s,'a','core'),true)
 assert.equal(p.cores,1);assert.equal(p.tech,CORE.tech);assert.equal(s.bot.mode,'down');assert.equal(s.bot.cored,true)
 delete s.bot.hold;run(s,GUN.down+5)
 assert.equal(s.bot.mode,'down','kein Neustart');assert.equal(sees(s,p),false)
 assert.equal(near(s,p),'','Kern ist schon raus');assert.ok(HOLD.core>0)
})
test('Gesperrte Klappe verdeckt keine Orte in der Nähe',()=>{
 const s=initial(),p=s.players.a={...spawn(),y:-.75},[x,z]=places.spare
 Object.assign(s.bot,{x,z:z+2,h:0,hold:true});Object.assign(p,{x,z})
 assert.ok(behind(s,p),'steht hinter dem wachen Wächter');assert.equal(near(s,p),'spare')
 s.freeze=5;assert.equal(near(s,p),'core','eingefroren: Klappe geht vor')
})
test('Ausgeschossener Wächter: Kern geht ohne Einfrieren, der Neustart fällt aus',()=>{
 const s=initial(),p=s.players.a={...spawn(),x:5,z:-2.5,y:-.75};Object.assign(s.bot,{x:5,z:0,h:0,mode:'down',down:30,hp:0})
 assert.equal(interact(s,'a','core'),true);run(s,40);assert.equal(s.bot.mode,'down')
})
test('Kerne gegen Implantate: kostet Kerne, nur einmal, wirkt',()=>{
 const {s,p}=depot()
 assert.equal(interact(s,'a','implant:cell'),false,'kein Kern')
 p.cores=3
 assert.equal(interact(s,'a','implant:cell'),true);assert.equal(p.cores,3-IMPLANTS.cell.cores)
 assert.equal(interact(s,'a','implant:cell'),false,'schon eingesetzt')
 assert.equal(interact(s,'a','implant:lens'),true);assert.equal(p.cores,0)
 p.energy=10;run(s,1);assert.ok(p.energy>10+6*1.4,'Schnellladung')
 // Scan-Linse: länger sichtbar
 Object.assign(p,{x:5,z:10,y:-.75,energy:100,scan:0});Object.assign(s.bot,{x:5,z:-10})
 interact(s,'a','scan');assert.ok(s.bot.scan>ECHO.show)
})
test('Leiser Schritt: aus 4 m hört er einen von hinten nicht mehr',()=>{
 const s=initial(),p=s.players.a={...spawn(),x:5,z:-4,y:-.75};Object.assign(s.bot,{x:5,z:0,h:0})
 assert.equal(sees(s,p),true);p.implants={stride:true};assert.equal(sees(s,p),false)
})
test('Gechippter Mensch: ECHO schaltet den Chip ab, kostet Energie, braucht Sichtlinie',()=>{
 const s=initial(),p=s.players.a={...spawn(),x:5,z:10,y:-.75};s.humans=[{x:5,z:5,chip:true}]
 p.energy=CHIP.cost-1;assert.equal(interact(s,'a','unchip'),false)
 p.energy=100;assert.equal(interact(s,'a','unchip'),true);assert.equal(s.humans[0].chip,false);assert.equal(p.energy,100-CHIP.cost)
 assert.equal(interact(s,'a','unchip'),false,'schon frei')
})
test('Ausrüstung bleibt beim Ausschalten, alte Spielstände bekommen leere Taschen',()=>{
 const s=initial(),p=s.players.a={...spawn(),x:5,z:-1.2,y:-.75,scrap:4,cores:2,parts:{dot:1},kit:{sight:'dot'}};Object.assign(s.bot,{x:5,z:0,h:Math.PI})
 p.hp=1;p.cool=0;run(s,.1)
 assert.equal(p.hits,1);assert.equal(p.scrap,4);assert.equal(p.cores,2);assert.equal(p.kit.sight,'dot')
 const old=initial(),q=old.players.a={...spawn(),x:5,z:10};delete q.parts;delete q.kit;delete q.scrap
 assert.equal(interact(old,'a','kit:sight:dot'),false);assert.deepEqual(q.parts,{});assert.equal(q.scrap,0)
})
test('Auswahl an Werkbank und Waffe: Texte vorhanden, Befehle passen',()=>{
 const p={...spawn(),scrap:3,tech:1,parts:{damper:1},kit:{muzzle:'damper'}}
 const b=benchChoices(p),k=kitChoices(p)
 assert.ok(b.some(c=>c.cmd==='craft:damper'&&c.text==='bench.upgrade'))
 assert.equal(b.find(c=>c.cmd==='craft:brake').ok,true);assert.equal(b.find(c=>c.cmd==='implant:lens').ok,false)
 assert.equal(k.length,3);assert.equal(k[0].cmd,'kit:muzzle:','vom Dämpfer zurück zur freien Mündung');assert.equal(k[1].cmd,undefined)
 for(const c of [...b,...k]){assert.ok(c.text in de,c.text);for(const v of Object.values(c.vars||{}))if(typeof v==='string')assert.ok(v in de,v)}
})
