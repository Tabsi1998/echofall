import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,move,tick,fire,sees,leanOffset,grounded,BED,STANCE,FIGHT,GUN} from '../src/sim.ts'
const start=(x,z,y=0)=>{const s=initial(),p=s.players.a={...spawn(),x,z,y};return {s,p}}
const go=(s,p,input,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)move(s,p,{x:0,z:0,yaw:0,...input},.05)}

test('Ducken: langsamer, kein Sprint, Aufstehen beim Loslassen',()=>{
 let {s,p}=start(-6,20)
 go(s,p,{z:-1},1);const walk=20-p.z
 ;({s,p}=start(-6,20));go(s,p,{z:-1,duck:true},1);const duck=20-p.z
 assert.ok(p.duck);assert.ok(Math.abs(walk-STANCE.walk)<.01&&Math.abs(duck-STANCE.duck)<.01,'gehen '+walk+', geduckt '+duck)
 const e=p.energy;go(s,p,{z:-1,duck:true,run:true},1)
 assert.equal(p.energy,e,'geduckt kein Sprint');assert.ok(Math.abs(20-p.z-2*STANCE.duck)<.01)
 go(s,p,{},.05);assert.equal(p.duck,false)
 go(s,p,{duck:true,jump:true},.05);assert.ok(!p.duck&&p.y>0,'Sprung hebt das Ducken auf')
})

test('Geduckt: spaeter gesehen, spaeter gehoert, Bank deckt',()=>{
 const {s,p}=start(5,14,BED)
 Object.assign(s.bot,{x:5,z:0,h:0}) // schaut zum Spieler, 14 m
 assert.ok(sees(s,p),'stehend auf 14 m gesehen')
 p.duck=true;assert.ok(!sees(s,p),'geduckt erst ab '+STANCE.sight+' m')
 p.z=11;assert.ok(sees(s,p))
 // Von hinten: stehend ab 6 m gehoert, geduckt erst ab 3 m, rennend schon auf 9 m
 s.bot.h=Math.PI;p.z=5;p.duck=false;assert.ok(sees(s,p));p.duck=true;assert.ok(!sees(s,p));p.z=2.5;assert.ok(sees(s,p))
 p.duck=false;p.z=8;assert.ok(!sees(s,p));p.v=6;assert.ok(sees(s,p),'wer rennt, ist weiter zu hoeren')
 // Bank auf dem Bahnsteig (x -7,6 z 9,5): geduckt dahinter unsichtbar, stehend sichtbar
 Object.assign(s.bot,{x:0,z:9.5,h:-Math.PI/2});Object.assign(p,{x:-8.6,z:9.5,y:0,v:0,duck:false})
 assert.ok(sees(s,p));p.duck=true;assert.ok(!sees(s,p),'Bank deckt den Geduckten')
})

test('Geduckt hinter der Bank trifft die Salve nicht',()=>{
 const {s,p}=start(-8.6,9.5)
 Object.assign(s.bot,{x:0,z:9.5,h:-Math.PI/2,mode:'hunt',burst:4,target:'a',gap:0});p.duck=true
 for(let i=0;i<20;i++){p.duck=true;tick(s,.05)}
 assert.ok(s.bot.shot>=4);assert.equal(p.hp,100);assert.ok(s.bot.shots.every(q=>q.k!=='hit'))
})

test('Hochziehen: aus dem Gleisbett auf den Bahnsteig, ohne Eingabe zu Ende',()=>{
 const {s,p}=start(-2.5,0,BED)
 go(s,p,{x:-1},.3);assert.ok(p.x>-3.01&&p.y===BED,'Kante haelt ohne Sprung auf, x='+p.x)
 move(s,p,{x:-1,z:0,yaw:0,jump:true},.05)
 assert.ok(p.climb,'Kante voraus: hochziehen statt springen')
 let high=p.y,steps=0
 while(p.climb&&steps<40){move(s,p,null,.05);high=Math.max(high,p.y);steps++}
 assert.ok(Math.abs(steps*.05-STANCE.climb)<.06,'dauert rund '+STANCE.climb+' s: '+steps*.05)
 assert.equal(p.y,0);assert.ok(p.x<-3.2,'steht oben auf dem Bahnsteig, x='+p.x);assert.ok(high<=.001,'kein Hopser ueber die Kante hinaus')
 assert.ok(grounded(p))
})

test('Hochziehen nur an einer Kante: sonst normaler Sprung, Waende bleiben zu',()=>{
 let {s,p}=start(5,0,BED)
 move(s,p,{x:-1,z:0,yaw:0,jump:true},.05);assert.ok(!p.climb&&p.vy>0,'freies Gleisfeld: Sprung')
 ;({s,p}=start(-8.6,0))
 move(s,p,{x:-1,z:0,yaw:0,jump:true},.05);assert.ok(!p.climb,'Wand ist keine Kante')
 ;({s,p}=start(-2.5,0,BED))
 move(s,p,{x:0,z:0,yaw:0,jump:true},.05);assert.ok(!p.climb&&p.vy>0,'ohne Richtung: Sprung auf der Stelle')
})

test('Lehnen: Versatz zur Seite, nicht in Waende, Schuss kommt von dort',()=>{
 const {s,p}=start(5,10,BED)
 go(s,p,{lean:1},.05);assert.equal(p.lean,1)
 let [x,z]=leanOffset(s,p);assert.ok(Math.abs(x-STANCE.lean)<1e-9&&Math.abs(z)<1e-9,'yaw 0: rechts ist +x')
 go(s,p,{lean:-1,yaw:Math.PI/2},.05);[x,z]=leanOffset(s,p);assert.ok(Math.abs(z-STANCE.lean)<1e-9,'yaw 90°: links ist +z')
 go(s,p,{lean:7},.05);assert.equal(p.lean,0,'nur -1, 0, 1')
 // Neben dem Wagen (Kante x 7,5): nach rechts ist kein Platz
 Object.assign(p,{x:7.1,z:10});go(s,p,{lean:1},.05);[x]=leanOffset(s,p);assert.ok(x<STANCE.lean&&p.x+x<7.4,'gekuerzt: '+x)
 // Hinter der Stuetze (x -4,1 z 0) stehend ist die Schussbahn zu, gelehnt frei
 const {s:t,p:q}=start(-4.1,1.2)
 fire(t,'a',{yaw:0,pitch:0,ads:true});assert.equal(t.fire.at(-1).k,'cover')
 for(let i=0;i<6;i++)move(t,q,{x:0,z:0,yaw:0,lean:1},.05)
 tick(t,.3);fire(t,'a',{yaw:0,pitch:0,ads:true});assert.notEqual(t.fire.at(-1).k,'cover','gelehnt an der Stuetze vorbei')
 // Gelehnt geht man langsamer
 const {s:u,p:r}=start(-6,20);go(u,r,{z:-1,lean:1},1);assert.ok(Math.abs(20-r.z-STANCE.walk*.6)<.01)
})

test('Geduckt schiesst man aus niedrigerer Hoehe und ruhiger',()=>{
 const {s,p}=start(5,10,BED)
 go(s,p,{duck:true},.05)
 fire(s,'a',{yaw:0,pitch:-.2,ads:true})
 const q=s.fire.at(-1),reach=Math.hypot(q.x-5,q.z-10)
 assert.equal(q.k,'ground');assert.ok(Math.abs(reach-(GUN.eye-(STANCE.eye-STANCE.duckEye))/Math.tan(.2))<.6,'Einschlag naeher als im Stehen: '+reach)
})

test('Nach dem Ausfall steht man wieder normal',()=>{
 const {s,p}=start(5,-1,BED)
 Object.assign(s.bot,{x:5,z:-2,h:0});Object.assign(p,{hp:1,duck:true,lean:1,climb:{t:0,x:5,y:BED,z:-1,tx:5,ty:BED,tz:-1}})
 for(let i=0;i<20;i++)tick(s,.05)
 assert.equal(p.hits,1);assert.equal(p.duck,false);assert.equal(p.lean,0);assert.equal(p.climb,null)
})
