import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,sees,fire,newGamePlus,ends,fightOf,route,places,ENDINGS,FIGHT,PLUS,GUN} from '../src/sim.ts'
import {gridChoices} from '../src/live.ts'
// Beendeter Solo-Spielstand mit gewählter Versorgung
const finished=(grid='water',extra={})=>Object.assign(initial(),{met:true,open:true,owner:'solo',grid,done:true,players:{solo:{...spawn(),mag:3,rounds:30,aid:2}}},extra)
const at=(s,k)=>Object.assign(s.players.solo,{x:places[k][0],z:places[k][1],y:0})

test('Neues Spiel+ startet nur aus einem beendeten Spielstand',()=>{
 assert.equal(newGamePlus(initial()),null)
 assert.equal(newGamePlus(Object.assign(finished(),{done:false})),null)
 assert.equal(newGamePlus(null),null)
 const s=newGamePlus(finished())
 assert.equal(s.plus,1);assert.equal(s.done,false);assert.equal(s.grid,'');assert.equal(s.met,false);assert.equal(s.open,false)
 assert.deepEqual(s.ends,['water'])
})
test('Ausrüstung bleibt, Enden werden über Durchläufe gesammelt',()=>{
 const s=newGamePlus(finished('water'))
 const p=s.players.solo
 assert.equal(p.aid,2);assert.equal(p.mag,GUN.mag);assert.equal(p.rounds,3+30-GUN.mag);assert.equal(p.hp,100)
 Object.assign(s,{grid:'archive',done:true})
 const t=newGamePlus(s)
 assert.equal(t.plus,2);assert.deepEqual(t.ends,['archive','water'])
 assert.deepEqual(ends(t),['archive','water'],'laufender Durchlauf zählt erst nach dem Ende')
})
test('Maschine ist härter, startet woanders und läuft andersherum',()=>{
 const s=newGamePlus(finished()),b=s.bot
 assert.equal(fightOf(initial()),FIGHT)
 const F=fightOf(s)
 assert.ok(F.sight>FIGHT.sight&&F.warn<FIGHT.warn&&F.damage>FIGHT.damage&&F.shots>FIGHT.shots)
 assert.equal(b.hp,PLUS.hp);assert.ok(b.hp>GUN.hp)
 assert.deepEqual([b.x,b.z],route[PLUS.start]);assert.notDeepEqual([b.x,b.z],[initial().bot.x,initial().bot.z])
 // Sieht weiter als im ersten Durchlauf: Ziel 19 m genau vor dem Sensor
 const p={...spawn(),x:b.x+Math.sin(b.h)*19,z:b.z+Math.cos(b.h)*19,y:-.75}
 const one=Object.assign(initial(),{bot:{...initial().bot,x:b.x,z:b.z,h:b.h}})
 assert.equal(sees(one,p),false);assert.equal(sees(s,p),true)
 // Rückwärts: Ziel ist der vorige Wegpunkt, danach der davor
 Object.assign(s.players.solo,{x:-20,z:40});b.hold=false
 const first=b.wp
 for(let i=0;i<20*60&&b.wp===first;i++)tick(s,.05)
 assert.equal(b.wp,(first+route.length-1)%route.length)
})
test('Mehr Panzerung, kürzerer Ausfall, Neustart mit mehr Panzerung',()=>{
 const s=newGamePlus(finished()),b=s.bot,p=s.players.a={...spawn(),x:5,z:10,y:-.75,rounds:99}
 delete s.players.solo
 Object.assign(b,{x:5,z:-2,h:Math.PI,hold:true}) // dreht den Rücken (Kühler) zum Spieler
 const aim={yaw:Math.atan2(0,12),pitch:Math.atan2(-.75+3.75-(p.y+GUN.eye),12-1.55),ads:true}
 const run=t=>{for(let i=0;i<t/.05;i++)tick(s,.05)}
 let n=0
 while(b.mode!=='down'&&n<20){fire(s,'a',aim);run(GUN.gap+.05);n++;if(p.mag===0){interact(s,'a','reload');run(GUN.reload+.1)}}
 assert.equal(n,Math.ceil(PLUS.hp/GUN.cooler),'braucht mehr Treffer als im ersten Durchlauf')
 assert.equal(b.mode,'down')
 b.hold=false;Object.assign(p,{x:-6,z:20,y:0})
 run(PLUS.down+.2)
 assert.notEqual(b.mode,'down');assert.equal(b.hp,PLUS.back);assert.equal(b.boots,1)
})
test('Viertes Ende nur im Neuen Spiel+, alle vier erreichbar',()=>{
 assert.equal(ENDINGS.length,4)
 const one=Object.assign(initial(),{met:true,open:true,owner:'solo'});one.players.solo=spawn();at(one,'grid')
 assert.ok(!gridChoices(one).some(c=>c.cmd==='echo'))
 assert.equal(interact(one,'solo','echo'),false)
 for(const k of ENDINGS){
  const s=newGamePlus(finished());Object.assign(s,{met:true,open:true,owner:'solo',spare:true});at(s,'grid')
  assert.ok(gridChoices(s).some(c=>c.cmd===k),k+' steht zur Wahl')
  assert.equal(interact(s,'solo',k),true,k);at(s,'tower')
  assert.equal(interact(s,'solo','tower'),true);assert.equal(s.done,true);assert.ok(ends(s).includes(k))
 }
})

test('Vorspann: Sprecher und Schlüssel passen zusammen und gibt es alle', async () => {
 const {introLine} = await import('../src/live.ts')
 const de = (await import('../src/text/de.ts')).default
 assert.deepEqual(introLine(1, true), {who: 'emma', key: 'intro.plus.emma'})
 assert.deepEqual(introLine(4, true), {who: 'morpheus', key: 'intro.plus.morpheus'})
 assert.deepEqual(introLine(7, true), {who: 'marcus', key: 'intro.marcus'})
 assert.deepEqual(introLine(1, false), {who: 'emma', key: 'intro.emma'})
 assert.deepEqual(introLine(5, false), {who: 'marcus', key: 'intro.marcus'})
 for (const dream of [false, true]) for (let x = 0; x < 9; x += .25) {const {who, key} = introLine(x, dream); assert.ok(de[key], key); assert.ok(de['who.' + who], who)}
})
