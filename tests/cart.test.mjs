import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,move,interact,near,action,CART,BED,height,sees,route} from '../src/sim.ts'
const step=(s,input,sec)=>{for(let i=0;i<Math.round(sec/.05);i++){for(const [id,p] of Object.entries(s.players))move(s,p,id==='a'?input:null,.05);tick(s,.05)}}
const setup=(bot={})=>{const s=initial(),p=s.players.a={...spawn(),x:CART.x-1.4,z:CART.z,y:BED};Object.assign(s.bot,{x:12.6,z:-36,hold:true},bot);return {s,p}}
const north={x:0,z:-1,yaw:0},none={x:0,z:0,yaw:0}

test('Aufsteigen und Absteigen: nur in der Naehe, danach steht man neben dem Gleis',()=>{
 const {s,p}=setup()
 assert.equal(near(s,p),'cart');assert.equal(action(s,p),'action.cart')
 assert.ok(interact(s,'a','cart'));assert.equal(s.cart.by,'a');assert.equal(action(s,p),'action.cart.leave')
 step(s,none,.1);assert.ok(Math.abs(p.z-s.cart.z)<.01);assert.ok(Math.abs(p.y-(BED+CART.deck))<.01,'steht auf dem Deck')
 assert.ok(interact(s,'a','cart'));assert.equal(s.cart.by,'');assert.ok(Math.abs(p.x-CART.x)>=1.4);assert.equal(p.y,height(p.x,p.z))
 const q=s.players.b={...spawn(),x:-6,z:20,y:0};assert.notEqual(near(s,q),'cart');assert.ok(!interact(s,'b','cart'),'zu weit weg')
})
test('Pumpen beschleunigt bis zur Hoechstgeschwindigkeit, ohne Pumpen rollt sie aus',()=>{
 const {s,p}=setup();interact(s,'a','cart')
 const z0=s.cart.z;step(s,north,2);assert.ok(s.cart.v<-2,'faehrt nach Norden: '+s.cart.v);assert.ok(s.cart.z<z0-2)
 step(s,north,2.5);assert.ok(Math.abs(s.cart.v)<=CART.top+1e-9);assert.ok(Math.abs(s.cart.v)>CART.top*.8,'nahe Hoechsttempo '+s.cart.v)
 assert.ok(Math.abs(p.z-s.cart.z)<.01,'Fahrer faehrt mit')
 const v=Math.abs(s.cart.v);step(s,none,3);assert.ok(Math.abs(s.cart.v)<v&&Math.abs(s.cart.v)>0,'rollt nach');step(s,none,30);assert.equal(s.cart.v,0)
})
test('Prellbock im Norden: dort ist Schluss, das Anstossen wird gezaehlt (Uebergang zur naechsten Region)',()=>{
 const {s}=setup();interact(s,'a','cart');step(s,north,30)
 assert.equal(s.cart.z,CART.min);assert.ok(s.cart.end>=1)
 step(s,{x:0,z:1,yaw:0},30);assert.equal(s.cart.z,CART.max,'Suedende')
})
test('Laut: auf Streife hoert der Waechter die fahrende Draisine und sieht nach',()=>{
 const {s}=setup({x:1.8,z:5,hold:false,mode:'patrol',h:Math.PI});s.cart.z=25;s.players.a.z=25
 assert.ok(interact(s,'a','cart'))
 step(s,none,.5);assert.equal(s.bot.mode,'patrol','stehend ist sie still')
 step(s,north,3);assert.equal(s.bot.mode,'search');assert.equal(s.cart.heard,1);assert.equal(s.bot.tx,CART.x)
})
test('Langsam und weit weg bleibt sie ungehoert',()=>{
 const {s}=setup({x:12.6,z:-36,hold:false,mode:'patrol'})
 interact(s,'a','cart');s.cart.push=0;s.cart.v=-.9;step(s,none,1);assert.equal(s.bot.mode,'patrol')
})
test('Der Waechter blockiert das Gleis: die Draisine stoesst an und bleibt stehen',()=>{
 const {s}=setup({x:CART.x,z:10,hold:true});interact(s,'a','cart')
 step(s,north,15);assert.ok(s.cart.z>10+CART.d/2+1.2,'nicht durch ihn hindurch: '+s.cart.z);assert.equal(s.cart.v,0)
})
test('Gehen: man laeuft nicht durch die Draisine, sie deckt nur geduckt',()=>{
 const {s,p}=setup();p.x=CART.x-3;p.z=CART.z
 step(s,{x:1,z:0,yaw:0},2);assert.ok(p.x<CART.x-CART.w/2,'bleibt davor: '+p.x)
 s.cart.z=p.z=-14;Object.assign(s.bot,{x:CART.x+6,z:-14,h:-Math.PI/2,mode:'patrol'})
 assert.ok(sees(s,{...p,duck:false}),'stehend sichtbar');assert.ok(!sees(s,{...p,x:CART.x-1.3,duck:true}),'geduckt dahinter gedeckt')
})
test('Patrouille bleibt nicht an einer abgestellten Draisine haengen; wer faellt, steigt ab',()=>{
 const s=initial();s.players.a={...spawn(),x:-12,z:-3,y:0} // im Wartungsraum, er sieht niemanden
 s.cart.z=route[6][1]
 let wps=new Set();for(let i=0;i<40;i++){step(s,none,5);wps.add(s.bot.wp)};assert.ok(wps.size>=4,'laeuft weiter: '+[...wps])
 const t=initial(),p=t.players.a={...spawn(),x:CART.x-1.4,z:CART.z,y:BED};interact(t,'a','cart');p.hp=1;t.bot.x=CART.x+2;t.bot.z=CART.z;t.bot.hold=false
 for(let i=0;i<100&&t.cart.by;i++)step(t,none,.05)
 assert.equal(t.cart.by,'');assert.ok(Math.hypot(p.x-spawn().x,p.z-spawn().z)<2,'wieder am Start')
})
test('Alte Spielstaende ohne Draisine laden',()=>{
 const s=initial();delete s.cart;s.players.a={...spawn()};tick(s,.05);assert.equal(s.cart.z,CART.z)
})
test('Koop: Mitspieler auf dem Gleis haelt die Draisine auf, er bleibt beweglich',()=>{
 const {s}=setup();interact(s,'a','cart')
 const q=s.players.b={...spawn(),x:CART.x,z:CART.z-6,y:BED}
 step(s,north,6);assert.ok(s.cart.z>q.z+CART.d/2,'faehrt nicht durch ihn hindurch: '+s.cart.z+' / '+q.z)
 const z=q.z;for(let i=0;i<20;i++){move(s,q,{x:0,z:-1,yaw:0},.05);tick(s,.05)};assert.ok(q.z<z-.5,'kann weggehen')
})
test('Fundstueck neben dem Gleis geht vor der Draisine',()=>{
 const {s,p}=setup();s.cart.z=4;Object.assign(p,{x:6.6,z:4.5,y:height(6.6,4.5)})
 assert.equal(near(s,p),'note')
})
