import test from 'node:test'
import assert from 'node:assert/strict'
import {ELENA,elena,step,danger,quiet,stride} from '../src/elena.ts'
import {fromText,mouthAt,length,openness,VISEMES,RATE} from '../src/audio/lips.ts'
import {places} from '../src/sim.ts'
const run=(e,w,secs,dt=1/30,each=()=>{})=>{for(let t=0;t<secs;t+=dt){step(e,w,dt);each(e)}return e}
const far={x:-6,z:30},calmBot={x:5,z:-30,mode:'patrol'}

test('Elena: geht zum nächsten Wegpunkt, läuft weich an und hält genau dort',()=>{
 const e=elena();let top=0,jerk=0,last=0,arrived=0,was=false
 run(e,{player:far,bot:calmBot},30,1/30,x=>{top=Math.max(top,x.v);jerk=Math.max(jerk,Math.abs(x.v-last)*30);last=x.v
  if(was&&!x.walking){arrived++;const [px,pz]=ELENA.posts[x.post];assert.ok(Math.hypot(x.x-px,x.z-pz)<.05,'steht am Wegpunkt')}was=x.walking})
 assert.ok(top>ELENA.speed*.5,'sie geht wirklich: '+top)
 assert.ok(top<=ELENA.speed+1e-9)
 assert.ok(jerk<=Math.max(ELENA.accel,ELENA.brake)+1e-6,'Tempo ändert sich ohne Sprung: '+jerk)
 assert.ok(arrived>=1,'mindestens einen Wegpunkt erreicht')
})

test('Elena: bleibt im Gesprächsbereich um places.elena',()=>{
 const e=elena()
 run(e,{player:far,bot:calmBot},120,1/30,x=>assert.ok(Math.abs(x.x-places.elena[0])<.8&&Math.abs(x.z-places.elena[1])<.8,'x '+x.x+' z '+x.z))
})

test('Elena: steht still im Gespräch und wenn man nah ist, schaut einen an',()=>{
 const e=elena();e.wait=0
 run(e,{player:far,bot:calmBot},2.5) // erst drehen, dann anlaufen
 assert.ok(e.v>0)
 run(e,{player:far,bot:calmBot,talking:true},3)
 assert.equal(e.v,0,'im Gespräch bleibt sie stehen')
 const p={x:e.x+2,z:e.z};run(e,{player:p,bot:calmBot},5)
 assert.equal(e.v,0);assert.equal(e.look,'player')
 assert.ok(Math.abs(Math.atan2(Math.sin(e.h-Math.PI/2),Math.cos(e.h-Math.PI/2)))<.1,'dreht sich zum Spieler: '+e.h)
})

test('Elena: Wächter nah oder auf der Suche – sie duckt sich, wird leise, schaut zu ihm; danach steht sie wieder auf',()=>{
 const e=elena()
 assert.equal(danger(e,{x:e.x+30,z:e.z,mode:'hunt'}),false,'zu weit')
 assert.equal(danger(e,{x:e.x+18,z:e.z,mode:'search'}),true)
 assert.equal(danger(e,{x:e.x+18,z:e.z,mode:'patrol'}),false)
 assert.equal(danger(e,{x:e.x+8,z:e.z,mode:'patrol'}),true)
 assert.equal(danger(e,{x:e.x+5,z:e.z,mode:'down'}),false,'ausgeschaltet zählt nicht')
 const bot={x:e.x+10,z:e.z,mode:'patrol'}
 run(e,{player:far,bot},1)
 assert.equal(e.crouch,1);assert.ok(quiet(e)>=1);assert.equal(e.look,'bot');assert.equal(e.v,0)
 run(e,{player:far,bot:calmBot},ELENA.calm-.5)
 assert.equal(e.crouch,1,'bleibt nach der Gefahr noch kurz unten')
 run(e,{player:far,bot:calmBot},2)
 assert.equal(e.crouch,0);assert.equal(quiet(e),0)
 assert.equal(stride(e),Math.min(1,e.v/ELENA.speed))
})

test('Lippen: Spur aus dem Text hat die Sprechdauer, schließt bei Pausen, öffnet bei Vokalen',()=>{
 const tr=fromText('Mama, da!',2)
 assert.equal(tr.rate,RATE);assert.equal(tr.v.length,2*RATE);assert.equal(tr.a.length,tr.v.length);assert.ok(Math.abs(length(tr)-2)<1e-9)
 const forms=new Set(tr.v)
 for(const k of ['PP','aa','sil','DD'])assert.ok(forms.has(VISEMES.indexOf(k).toString(36)),k+' fehlt')
 assert.equal(tr.v.at(-1),'0','am Satzende geschlossen')
 const w=mouthAt(tr,.1);assert.equal(w.length,VISEMES.length);assert.ok(w.every(x=>x>=0&&x<=1))
 assert.ok(mouthAt(tr,5).every(x=>x===0),'nach der Spur zu');assert.ok(mouthAt(null,.2).every(x=>x===0))
 // Weiche Überblendung zwischen zwei Bildern
 const a=openness(mouthAt(tr,.5)),b=openness(mouthAt(tr,.5+.5/RATE)),c=openness(mouthAt(tr,.5+1/RATE))
 assert.ok(b>=Math.min(a,c)-1e-9&&b<=Math.max(a,c)+1e-9)
})

test('Lippen: alle Zeilen von Elena ergeben eine Spur mit offenem Mund',async()=>{
 const de=(await import('../src/text/de.ts')).default
 const keys=Object.keys(de).filter(k=>k.startsWith('line.elena.'))
 assert.ok(keys.length>3)
 for(const k of keys){const tr=fromText(de[k],3);assert.ok([...tr.a].some(x=>+x>=7),k)}
})

// Spur, wie sie tools/audio/build_voice.py aus einer Aufnahme rechnet (Probe einer TTS-Zeile, rund 3,5 s)
test('Lippen: Spur aus einer Aufnahme passt ins selbe Format',()=>{
 const tr={"rate": 30, "v": "0aaaa77007ad1777aaaddacbba6706adde1cdab1cdaadddd177aaa1ea1c00000cac7dad100adabbb1ca66ccabaddddaacc1000", "a": "057764200155212257877764343201798312785136788875324665222110000058726862004899962465332699999765542000"}
 assert.equal(tr.v.length,tr.a.length);assert.ok(length(tr)>2&&length(tr)<6)
 let open=0,shut=0
 for(let t=0;t<length(tr);t+=1/60){const o=openness(mouthAt(tr,t));if(o>.5)open++;if(o<.05)shut++}
 assert.ok(open>20&&shut>10,'Mund geht auf und zu: offen '+open+', zu '+shut)
 assert.ok(new Set(tr.v).size>=6,'mehrere Mundformen')
})
