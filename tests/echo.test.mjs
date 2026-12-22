import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,ECHO,BED} from '../src/sim.ts'
const start=(x,z,bot)=>{const s=initial(),p=s.players.a={...spawn(),x,z,y:BED};Object.assign(s.bot,bot);return {s,p}}
const run=(s,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)tick(s,.05)}

test('Scan: kostet Energie, zeigt den Waechter fuer einige Sekunden, auch durch Waende',()=>{
 const {s,p}=start(5,30,{x:5,z:-10,h:Math.PI,hold:true}) // 40 m entfernt, Wagen dazwischen
 assert.ok(interact(s,'a','scan'))
 assert.equal(p.energy,100-ECHO.scan);assert.equal(s.bot.scan,ECHO.show);assert.equal(s.scans,1);assert.deepEqual(s.scanAt,[5,30,1,s.time])
 run(s,ECHO.show-1);assert.ok(s.bot.scan>0&&s.bot.scan<1.1)
 run(s,1.2);assert.equal(s.bot.scan,0)
})

test('Scan: Abklingzeit und leerer Akku sperren',()=>{
 const {s,p}=start(5,30,{x:5,z:-10,hold:true})
 assert.ok(interact(s,'a','scan'));assert.ok(!interact(s,'a','scan'),'sofort noch einmal geht nicht')
 assert.equal(p.energy,100-ECHO.scan)
 run(s,ECHO.gap+.1);assert.ok(interact(s,'a','scan'))
 p.energy=ECHO.scan-1;p.scan=0;assert.ok(!interact(s,'a','scan'),'zu wenig Energie');assert.equal(s.scans,2)
 p.energy=NaN;assert.ok(!interact(s,'a','scan'))
})

test('Scan ausser Reichweite: Energie weg, nichts gefunden',()=>{
 const {s,p}=start(5,30,{x:5,z:-30,hold:true})
 assert.ok(interact(s,'a','scan'));assert.equal(p.energy,100-ECHO.scan);assert.ok(!s.bot.scan);assert.equal(s.scanAt[2],0)
})

test('Preis: in der Naehe bemerkt der Waechter das Signal und sieht am Sender nach',()=>{
 let {s}=start(5,20,{x:5,z:0,h:Math.PI,mode:'patrol'}) // 20 m, schaut weg
 assert.ok(interact(s,'a','scan'))
 assert.equal(s.bot.mode,'search');assert.equal(s.bot.tx,5);assert.equal(s.bot.tz,20);assert.ok(s.bot.look>=ECHO.look)
 // Weiter weg als `notice`: er bleibt auf Streife, wird aber angezeigt
 ;({s}=start(5,32,{x:5,z:0,h:Math.PI,mode:'patrol'}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.mode,'patrol');assert.equal(s.bot.scan,ECHO.show)
 // In der Jagd aendert der Scan nichts am Ziel
 ;({s}=start(5,20,{x:5,z:0,mode:'hunt',tx:1,tz:2}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.mode,'hunt');assert.equal(s.bot.tx,1)
 // Heruntergefahren: wird angezeigt, wacht davon nicht auf
 ;({s}=start(5,20,{x:5,z:0,mode:'down',down:30,hp:0}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.mode,'down');assert.equal(s.bot.scan,ECHO.show)
 // Laufende Suche wird nicht verkuerzt
 ;({s}=start(5,20,{x:5,z:0,mode:'search',look:11,tx:0,tz:0}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.look,11);assert.equal(s.bot.tz,20)
})

test('Impuls und Scan teilen sich den Akku',()=>{
 const {s,p}=start(5,8,{x:5,z:0,mode:'patrol'})
 assert.ok(interact(s,'a','scan'));assert.ok(interact(s,'a','pulse'));assert.equal(p.energy,100-ECHO.scan-ECHO.pulse);assert.equal(s.freeze,ECHO.freeze)
 run(s,ECHO.freeze+.1);p.scan=0;p.energy=ECHO.pulse-10
 assert.ok(!interact(s,'a','pulse'),'Akku reicht nicht fuer einen zweiten Impuls')
 assert.ok(interact(s,'a','scan'),'aber noch fuer einen Scan');assert.equal(p.energy,ECHO.pulse-10-ECHO.scan)
 run(s,3);assert.ok(Math.abs(p.energy-(ECHO.pulse-10-ECHO.scan+18))<.01,'laedt 6 je Sekunde: '+p.energy)
})

test('Alter Spielstand ohne Scan-Felder laeuft weiter',()=>{
 const {s,p}=start(5,30,{x:5,z:-10,hold:true})
 delete s.bot.scan;delete p.scan;delete s.scans;delete s.scanAt
 run(s,.2);assert.equal(s.bot.scan,0);assert.ok(interact(s,'a','scan'));assert.equal(s.scans,1)
})

// ECHO-Modi 2 (#48): Schleier und Überlast, Freischaltung über Tonband und Energiezelle
import {MODES,UNLOCK,unlocked,fire,sees,GUN} from '../src/sim.ts'

test('Freischaltung: Schleier mit dem Tonband, Überlast mit der Energiezelle',()=>{
 const {s,p}=start(5,30,{x:5,z:-10,hold:true})
 assert.deepEqual(MODES.filter(k=>unlocked(s,k)),['pulse','scan'])
 assert.ok(!interact(s,'a','veil'));assert.ok(!interact(s,'a','overload'));assert.equal(p.energy,100)
 s.tape=true;assert.ok(unlocked(s,'veil'));assert.ok(!unlocked(s,'overload'))
 s.owner='a';assert.deepEqual(MODES.filter(k=>unlocked(s,k)),[...MODES])
 assert.deepEqual(UNLOCK,{veil:'tape',overload:'owner'})
})

test('Schleier: Sensoren verlieren den Spieler, kostet Energie, lange Abklingzeit',()=>{
 const {s,p}=start(5,6,{x:5,z:0,h:0,mode:'patrol',hold:true}) // 6 m vor ihm, er schaut her
 s.tape=true;s.cut=['tape'];assert.ok(sees(s,p)) // Sequenz schon gesehen, sonst schützt sie ihn
 assert.ok(interact(s,'a','veil'));assert.equal(p.energy,100-ECHO.veil);assert.ok(!sees(s,p),'verloren')
 assert.ok(!interact(s,'a','veil'),'Abklingzeit');run(s,ECHO.hide+.1);assert.equal(p.veil,0);assert.ok(sees(s,p),'nach dem Schleier wieder sichtbar')
 run(s,ECHO.veilGap-ECHO.hide);p.energy=ECHO.veil-1;assert.ok(!interact(s,'a','veil'),'zu wenig Energie')
 p.energy=100;assert.ok(interact(s,'a','veil'))
})

test('Schleier: die Salve verliert ihr Ziel, der Wächter sieht am Ort nach; eigener Schuss beendet ihn',()=>{
 const {s,p}=start(5,8,{x:5,z:0,h:0,mode:'hunt',burst:3,target:'a',aim:.5})
 s.tape=true;assert.ok(interact(s,'a','veil'))
 assert.equal(s.bot.burst,0);assert.equal(s.bot.aim,0);assert.equal(s.bot.mode,'search');assert.equal(s.bot.tz,8)
 const shots=s.bot.shot;run(s,2);assert.equal(s.bot.shot,shots,'er schießt nicht auf den Verschleierten')
 assert.ok(fire(s,'a',{yaw:Math.PI,pitch:0}));assert.equal(p.veil,0)
})

test('Überlast: Pistole trifft härter und lauter, danach ist sie heiß',()=>{
 // Kühler am Rücken: er schaut weg, Schuss von hinten auf das Gitter
 const shotAt=(over)=>{
  const {s,p}=start(5,-6,{x:5,z:0,h:Math.PI,mode:'patrol',hold:true});s.owner='a';s.seed=7
  if(over)assert.ok(interact(s,'a','overload'))
  const y=(-.75+3.8)-(p.y+GUN.eye),d=Math.hypot(0,6-1.64)
  assert.ok(fire(s,'a',{yaw:Math.PI,pitch:Math.atan2(y,d),ads:true}))
  return {s,p,k:s.fire.at(-1).k,lost:GUN.hp-s.bot.hp}
 }
 const a=shotAt(false),b=shotAt(true)
 assert.equal(a.k,b.k);assert.ok(a.lost>0);assert.ok(Math.abs(b.lost-a.lost*ECHO.power)<1e-9,a.lost+' / '+b.lost)
 assert.ok(b.s.fire.at(-1).over&&!a.s.fire.at(-1).over)
 assert.equal(b.p.energy,100-ECHO.over)
 assert.ok(!interact(b.s,'a','overload'),'läuft schon')
 // Nach der Überlast: heiß, schießt nicht, kühlt ab
 run(b.s,ECHO.boost+.1);assert.equal(b.p.boost,0);assert.ok(b.p.heat>0)
 assert.ok(!fire(b.s,'a',{yaw:Math.PI,pitch:0}),'zu heiß');assert.ok(!interact(b.s,'a','overload'))
 run(b.s,ECHO.heat);assert.equal(b.p.heat,0);assert.ok(fire(b.s,'a',{yaw:Math.PI,pitch:0}))
})

test('Überlast ist laut: der Wächter hört den Schuss von weiter weg',()=>{
 const far=GUN.loud+8 // außerhalb der normalen Hörweite, innerhalb der verstärkten
 assert.ok(far<GUN.loud*ECHO.loud)
 for(const over of [false,true]){
  const {s}=start(5,far,{x:5,z:0,h:Math.PI,mode:'patrol',hold:true});s.owner='a'
  if(over)interact(s,'a','overload')
  assert.ok(fire(s,'a',{yaw:0,pitch:.3}))
  assert.equal(s.bot.mode,over?'search':'patrol')
 }
})
