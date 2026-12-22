import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,near,action,places,blocked,BED,height,ECHO,fire} from '../src/sim.ts'
import {ITEMS,CHALLENGES,MACHINES,CHALLENGE,empty,clean,record,results,percent,count,unlocked,SKINS} from '../src/collect.ts'
import {FOUND} from '../src/live.ts'
import de from '../src/text/de.ts'
const run=(s,sec)=>{for(let i=0;i<Math.round(sec/.05);i++)tick(s,.05)}
// Spieler neben das Stück stellen (freie Stelle in Reichweite suchen)
function beside(s,k){
 const [x,z]=places[k]
 for(let r=.6;r<2.4;r+=.2)for(let a=0;a<6.3;a+=.3){const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;if(!blocked(s,px,pz))return s.players.a={...spawn(),x:px,z:pz,y:height(px,pz)}}
 throw new Error('kein Platz bei '+k)
}

test('Jedes Sammelstueck ist erreichbar, hat Texte und liegt nicht im Weg eines anderen Ortes',()=>{
 const s=Object.assign(initial(),{open:true,met:true})
 for(const i of ITEMS){
  assert.ok(places[i.k],i.k)
  for(const [k,[x,z]] of Object.entries(places))if(k!==i.k)assert.ok(Math.hypot(x-i.at[0],z-i.at[1])>=2.4,i.k+' zu nah an '+k)
  const p=beside(s,i.k);assert.equal(near(s,p),i.k);assert.equal(action(s,p),'action.'+i.k)
  for(const key of ['place.'+i.k,'action.'+i.k,FOUND[i.k].text,'collect.kind.'+i.kind])assert.ok(key in de,key)
 }
})
test('Aufheben: alle Stuecke einsammeln ergibt im Archiv alle Fundstuecke',()=>{
 const s=Object.assign(initial(),{open:true,met:true})
 for(const i of ITEMS){beside(s,i.k);assert.ok(interact(s,'a',i.k),i.k);assert.equal(s[i.k],true);assert.ok(!interact(s,'a',i.k),'nur einmal')}
 const a=record(empty(),s);assert.deepEqual(count(a),[ITEMS.length,ITEMS.length])
})
test('Zeichnung im Depot nur von innen, bei geschlossenem Tor gar nicht',()=>{
 const s=initial(),p=s.players.a={...spawn(),x:-12.5,z:-52.2,y:0}
 assert.notEqual(near(s,p),'drawing2')
 s.open=true;p.z=-48;assert.equal(near(s,p),'drawing2')
})
test('Herausforderungen: gesehen werden, Waechter ausschalten und Zeit zaehlen',()=>{
 const s=initial();s.players.a={...spawn(),x:1.8,z:-22,y:BED} // vor ihm auf dem Gleis
 assert.deepEqual(results(s).map(c=>c.ok),[true,true,true])
 run(s,.2);assert.equal(s.spotted,true,'erfasst');assert.equal(results(s)[0].ok,false)
 s.bot.hp=1;s.bot.h=Math.PI;s.players.a={...spawn(),x:s.bot.x+.55,z:s.bot.z-6,y:BED}
 // Schuss auf den Sensorkopf von vorn
 const p=s.players.a,dx=s.bot.x+.55*Math.cos(s.bot.h)+1.85*Math.sin(s.bot.h)-p.x,dz=s.bot.z-.55*Math.sin(s.bot.h)+1.85*Math.cos(s.bot.h)-p.z
 const yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(BED+3.95-(BED+1.58),Math.hypot(dx,dz))
 let shots=0;while(s.bot.mode!=='down'&&shots<8){p.gun=0;fire(s,'a',{yaw,pitch,ads:true});shots++}
 assert.equal(s.bot.mode,'down');assert.equal(s.downs,1);assert.equal(results(s)[1].ok,false)
 s.time=CHALLENGE.fast+1;assert.equal(results(s)[2].ok,false)
})
test('Archiv: Herausforderungen zaehlen erst am Ende, Bestzeit ist die kuerzeste, Aussehen wird frei',()=>{
 let a=empty()
 const s=Object.assign(initial(),{time:300,spotted:false,downs:0})
 a=record(a,s);assert.deepEqual(a.done,{},'vor dem Ende nichts')
 s.done=true;a=record(a,s);assert.deepEqual(Object.keys(a.done).sort(),['fast','spare','unseen']);assert.equal(a.best.grayford,300)
 a=record(a,Object.assign(initial(),{done:true,time:900,spotted:true,downs:2}));assert.equal(a.best.grayford,300);assert.ok(a.done.unseen,'einmal geschafft bleibt')
 for(const c of CHALLENGES)assert.ok(unlocked(a).includes(c.skin)&&SKINS[c.skin])
 assert.equal(unlocked(empty()).length,2,'ohne Herausforderung nur die Standardfarben')
})
test('Maschinen-Archiv fuellt sich durch Scannen',()=>{
 const s=initial();s.players.a={...spawn(),x:5,z:30,y:BED};Object.assign(s.bot,{x:5,z:-10,hold:true})
 for(let i=0;i<3;i++){assert.ok(interact(s,'a','scan'));s.players.a.scan=0;s.players.a.energy=100}
 assert.equal(s.scanned.walker,3)
 s.bot.z=-30;interact(s,'a','scan');assert.equal(s.scanned.walker,3,'ausser Reichweite zaehlt nicht')
 assert.equal(record(empty(),s).scans.walker,3)
 for(const m of MACHINES)for(let i=0;i<=m.need;i++)assert.ok('machine.'+m.k+'.'+i in de)
})
test('Grayford zeigt 100 % erst, wenn alles gefunden ist',()=>{
 const s=Object.assign(initial(),{open:true,met:true,time:400,scanned:{walker:3}})
 for(const i of ITEMS)s[i.k]=true
 let a=record(empty(),s);assert.ok(percent(a)<100,'Herausforderungen fehlen noch: '+percent(a))
 s.done=true;a=record(a,s);assert.equal(percent(a),100)
 const b=clean(JSON.parse(JSON.stringify(a)));delete b.found.trace3;assert.ok(percent(b)<100&&percent(b)>=90,'ein Stueck fehlt: nicht aufgerundet')
 assert.equal(percent(empty()),0)
})
test('Kaputte Archiv-Eintraege: leeres Archiv statt Fehler, fremde Schluessel und gesperrte Farben fallen weg',()=>{
 for(const bad of [null,'x',[],{found:[1]},{found:{foo:true},scans:{walker:'x'},skin:{echo:'echo.night'}}]){const a=clean(bad);assert.equal(percent(a),0);assert.equal(a.skin.echo,'echo.standard')}
 assert.equal(clean({done:{unseen:true},skin:{echo:'echo.night',gun:'echo.night'}}).skin.echo,'echo.night')
 assert.equal(clean({done:{unseen:true},skin:{gun:'echo.night'}}).skin.gun,'gun.standard')
})
