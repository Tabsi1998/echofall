import test from 'node:test'
import assert from 'node:assert/strict'
import {create,join,leave,pick,reload,move,fire,tick,blocked,balance,eye,MAP,ROUND,BODY,WEAPONS} from '../src/tdm.ts'
const run=(s,sec)=>{for(let i=0;i<Math.round(sec/.05);i++)tick(s,.05)}
// Blick von p auf die Körpermitte von q (yaw 0 = Norden, wie im Spiel)
const aimAt=(p,q,y=1.2)=>{const dx=q.x-p.x,dz=q.z-p.z;return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(q.y+y-eye(p),Math.hypot(dx,dz)),ads:true}}
// Zwei Gegner auf freier Fläche gegenüber, Startschutz vorbei
function duel(w='carbine'){
 const s=create(1);const a=join(s,'a','A'),b=join(s,'b','B')
 run(s,ROUND.shield+.1);pick(s,'a',w);a.next=w;a.weapon=w;a.mag=WEAPONS[w].mag
 Object.assign(a,{x:-3,z:-9.5});Object.assign(b,{x:-3,z:-2.5})
 return {s,a,b}
}
const shoot=(s,id,aim,n)=>{let k=0;for(let i=0;i<n;i++){s.players[id].gun=0;if(fire(s,id,aim))k++};return k}

test('Bis 8 Spieler, Teams wechseln sich ab und bleiben ausgeglichen',()=>{
 const s=create()
 for(let i=0;i<8;i++)assert.ok(join(s,'p'+i,'P'+i))
 assert.equal(join(s,'p8'),null,'der neunte kommt nicht rein')
 const n=t=>Object.values(s.players).filter(p=>p.team===t).length
 assert.equal(n(0),4);assert.equal(n(1),4)
 leave(s,'p0');leave(s,'p2');leave(s,'p4') // drei aus Team 0
 assert.ok(Math.abs(n(0)-n(1))<=1,'nach dem Gehen ausgeglichen: '+n(0)+':'+n(1))
})
test('Startplaetze liegen frei und auf der eigenen Seite, Startschutz haelt kurz',()=>{
 for(const [t,list] of MAP.spawns.entries())for(const [x,z] of list){assert.ok(!blocked(x,z),x+','+z);assert.ok(t===0?z<-10:z>10)}
 const s=create(),a=join(s,'a'),b=join(s,'b')
 assert.notEqual(a.team,b.team);assert.equal(a.shield,ROUND.shield)
 Object.assign(b,{x:a.x,z:a.z+4});const hp=b.hp
 shoot(s,'a',aimAt(a,b),3);assert.equal(b.hp,hp,'Startschutz: kein Schaden')
})
test('Treffer, Abschuss, Punkte und Wiedereinstieg nach 3 s',()=>{
 const {s,a,b}=duel('carbine')
 let shots=0;while(b.dead===0&&shots<30){a.gun=0;fire(s,'a',aimAt(a,b));shots++}
 assert.ok(b.dead>0,'abgeschossen nach '+shots);assert.ok(shots>=7,'nicht mit einem Schuss: '+shots)
 assert.deepEqual(s.score,[a.team===0?1:0,a.team===1?1:0]);assert.equal(a.kills,1);assert.equal(b.deaths,1);assert.equal(s.feed.at(-1).to,'b')
 assert.ok(!fire(s,'b',{yaw:0,pitch:0}),'tot schiesst man nicht');move(s,b,{x:1,z:0,yaw:0},.05);assert.equal(b.x,-3,'tot laeuft man nicht')
 run(s,ROUND.respawn+.1);assert.equal(b.dead,0);assert.equal(b.hp,100);assert.ok(MAP.spawns[b.team].some(([x,z])=>x===b.x&&z===b.z))
})
test('Kopftreffer zaehlt mehr, Deckung haelt, Kisten decken nur Geduckte',()=>{
 let {s,a,b}=duel('pistol');shoot(s,'a',aimAt(a,b,1.68),1);assert.equal(b.hp,100-WEAPONS.pistol.damage*BODY.headshot)
 ;({s,a,b}=duel('pistol'));shoot(s,'a',aimAt(a,b,1),1);assert.equal(b.hp,100-WEAPONS.pistol.damage)
 // hinter dem Wagen (x -9): kein Treffer
 ;({s,a,b}=duel('pistol'));Object.assign(a,{x:-13,z:0});Object.assign(b,{x:-5,z:0});shoot(s,'a',aimAt(a,b),4);assert.equal(b.hp,100);assert.equal(s.shots.at(-1).k,'cover')
 // Kiste bei (0,-5): stehend darüber sichtbar, geduckt gedeckt
 ;({s,a,b}=duel('pistol'));Object.assign(a,{x:0,z:-9});Object.assign(b,{x:0,z:-3.6})
 shoot(s,'a',aimAt(a,b,1.5),1);assert.ok(b.hp<100,'stehend getroffen')
 ;({s,a,b}=duel('pistol'));Object.assign(a,{x:0,z:-9});Object.assign(b,{x:0,z:-3.6,duck:true});a.duck=true
 shoot(s,'a',aimAt(a,b,.6),3);assert.equal(b.hp,100,'geduckt hinter der Kiste')
})
test('Kein Teambeschuss und kein Treffer auf sich selbst',()=>{
 const s=create(2);const a=join(s,'a'),b=join(s,'b'),c=join(s,'c');run(s,ROUND.shield+.1)
 const mate=a.team===c.team?c:b;Object.assign(a,{x:-3,z:-9});Object.assign(mate,{x:-3,z:-4})
 shoot(s,'a',aimAt(a,mate),3);assert.equal(mate.hp,100)
})
test('Server rechnet Munition, Schussfolge und Nachladen; kaputte Eingaben aendern nichts',()=>{
 const {s,a}=duel('pistol')
 for(const bad of [null,{},{yaw:'x',pitch:0},{yaw:NaN,pitch:0},{yaw:0,pitch:Infinity}])assert.ok(!fire(s,'a',bad))
 assert.equal(a.mag,WEAPONS.pistol.mag)
 assert.ok(fire(s,'a',{yaw:0,pitch:0}));assert.ok(!fire(s,'a',{yaw:0,pitch:0}),'Schussfolge');assert.equal(a.mag,WEAPONS.pistol.mag-1)
 assert.equal(shoot(s,'a',{yaw:0,pitch:.5},40),WEAPONS.pistol.mag-1,'nicht mehr als das Magazin')
 assert.ok(reload(s,'a'));assert.ok(!reload(s,'a'));run(s,WEAPONS.pistol.reload+.1);assert.equal(a.mag,WEAPONS.pistol.mag)
 assert.ok(!pick(s,'a','railgun'));assert.ok(!pick(s,'a',{}))
 const x=a.x;for(const bad of [null,{x:NaN,z:0,yaw:0},{x:0,z:0},{x:'1',z:0,yaw:0}])move(s,a,bad,.05);assert.equal(a.x,x)
 move(s,a,{x:1e6,z:0,yaw:0},.05);assert.ok(a.x-x<=BODY.walk*.05+1e-9,'Riesenwerte werden auf Gehtempo begrenzt: '+(a.x-x))
 move(s,a,{x:0,z:0,yaw:0},1e6);assert.equal(a.x,x+BODY.walk*.05)
})
test('Niemand laeuft durch Wagen oder aus der Halle',()=>{
 const s=create(),a=join(s,'a');Object.assign(a,{x:-13,z:0})
 for(let i=0;i<200;i++)move(s,a,{x:1,z:0,yaw:0,run:true},.05);assert.ok(a.x<-9-1.4,'vor dem Wagen: '+a.x)
 Object.assign(a,{x:0,z:0});for(let i=0;i<400;i++)move(s,a,{x:0,z:-1,yaw:0},.05);assert.ok(Math.abs(a.z)<MAP.z,'in der Halle')
})
test('Waffenwahl: im Startschutz sofort, sonst beim naechsten Einstieg',()=>{
 const s=create(),a=join(s,'a');assert.ok(pick(s,'a','shotgun'));assert.equal(a.weapon,'shotgun');assert.equal(a.mag,WEAPONS.shotgun.mag)
 run(s,ROUND.shield+.1);pick(s,'a','pistol');assert.equal(a.weapon,'shotgun');assert.equal(a.next,'pistol')
 a.dead=.01;run(s,.1);assert.equal(a.weapon,'pistol')
})
test('Flinte: mehrere Kugeln, stark aus der Naehe, schwach von weit weg',()=>{
 let {s,a,b}=duel('shotgun');Object.assign(b,{x:-3,z:-6.5});shoot(s,'a',aimAt(a,b),1);const near=100-b.hp
 ;({s,a,b}=duel('shotgun'));Object.assign(a,{x:-3,z:-14});Object.assign(b,{x:-3,z:6});shoot(s,'a',aimAt(a,b),1);const far=100-b.hp
 assert.ok(near>=WEAPONS.shotgun.damage*5,'nah: '+near);assert.ok(far<near,'weit: '+far)
})
test('Runde endet bei 30 Punkten oder nach Ablauf der Zeit, danach neue Runde mit null Punkten',()=>{
 const s=create(),a=join(s,'a'),b=join(s,'b');s.score[a.team]=ROUND.score-1
 run(s,ROUND.shield+.1);Object.assign(a,{x:-3,z:-9.5});Object.assign(b,{x:-3,z:-2.5,hp:1})
 shoot(s,'a',aimAt(a,b),1);assert.equal(s.phase,'end');assert.equal(s.winner,a.team)
 assert.ok(!fire(s,'a',{yaw:0,pitch:0}),'Pause: kein Schuss')
 run(s,ROUND.pause+.1);assert.equal(s.phase,'play');assert.deepEqual(s.score,[0,0]);assert.equal(s.round,2);assert.equal(a.kills,0);assert.equal(b.hp,100)
 s.left=.1;run(s,.2);assert.equal(s.phase,'end');assert.equal(s.winner,-1,'Gleichstand')
})
test('Teams nach Ende ausgleichen: hoechstens einer Unterschied',()=>{
 const s=create();for(let i=0;i<6;i++)join(s,'p'+i);for(const id of ['p1','p3','p5'])s.players[id].team=0
 const moved=balance(s);const n=t=>Object.values(s.players).filter(p=>p.team===t).length
 assert.ok(Math.abs(n(0)-n(1))<=1);assert.ok(moved.length>=2)
})
test('Achter-Runde mit Zufallsspielern laeuft stabil bis zum Ende',()=>{
 const s=create(8);for(let i=0;i<8;i++)join(s,'p'+i)
 let r=8,rnd=()=>(r=(r*1103515245+12345)%2147483648)/2147483648
 for(let i=0;i<20*60*12&&s.round===1;i++){
  for(const [id,p] of Object.entries(s.players)){
   const foe=Object.values(s.players).find(q=>q.team!==p.team&&q.dead===0)
   move(s,p,{x:rnd()*2-1,z:(p.team===0?1:-1)*rnd(),yaw:p.yaw,run:rnd()<.5},.05)
   if(foe&&rnd()<.3)fire(s,id,{...aimAt(p,foe),yaw:aimAt(p,foe).yaw+(rnd()-.5)*.1});if(p.mag===0)reload(s,id)
  }
  tick(s,.05)
  for(const p of Object.values(s.players)){assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.hp>=0&&p.hp<=100);assert.ok(!blocked(p.x,p.z,BODY.r-1e-6)||p.dead>0)}
 }
 assert.ok(s.round>=2||s.phase==='end','Runde ist zu Ende gekommen');assert.ok(s.kills>=10,'es wurde gekaempft: '+s.kills)
})
test('Verbindung weg: nicht treffbar, nach der Rueckkehr frisch am Start',async()=>{
 const {away}=await import('../src/tdm.ts')
 const s=create(5);join(s,'a','A');join(s,'b','B');tick(s,ROUND.shield+.1)
 const a=s.players.a,b=s.players.b;Object.assign(a,{x:0,z:6,shield:0});Object.assign(b,{x:0,z:0,shield:0,hp:100})
 away(s,'a',true);for(let i=0;i<20;i++){a.gun=0;fire(s,'b',{yaw:Math.PI,pitch:0,ads:true})}
 assert.equal(a.hp,100,'kein Treffer auf Abwesende');assert.ok(!fire(s,'a',{yaw:0,pitch:0,ads:true}),'Abwesende schiessen nicht')
 away(s,'a',false);assert.ok(!a.away);assert.ok(a.shield>0,'Startschutz nach Rueckkehr')
})
test('Aus der Huefte streut es mehr als beim Zielen',()=>{
 const spread=ads=>{const s=create(9);join(s,'a','A');const p=s.players.a;Object.assign(p,{x:0,z:0,shield:0,weapon:'carbine'});let sum=0
  for(let i=0;i<200;i++){p.mag=30;p.gun=0;p.reload=0;fire(s,'a',{yaw:0,pitch:.3,ads});const h=s.shots.at(-1);sum+=Math.abs(h.x)};return sum}
 assert.ok(spread(false)>spread(true)*1.4)
})
