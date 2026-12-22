import test from 'node:test'
import assert from 'node:assert/strict'
import {COVERS,AREA,coverAt,bake,bounceAt,linear} from '../src/render/gibake.ts'
import {zone} from '../src/audio/zones.ts'

// Indirektes Licht (#34): Karte für Dach- und Raumabdeckung und Rückstrahlung der Lampen
const at=(r,x,z)=>{const i=Math.floor((x-AREA.x)/AREA.w*r.n),j=Math.floor((z-AREA.z)/AREA.d*r.n),o=(j*r.n+i)*4;return {occl:r.cover[o]/255,top:r.cover[o+1]/255*10,b:[r.bounce[o],r.bounce[o+1],r.bounce[o+2]].map(v=>v/255*r.scale)}}
test('Abdeckung passt zum Grundriss der Hörzonen',()=>{
 for(const c of COVERS){const x=(c.x0+c.x1)/2,z=(c.z0+c.z1)/2;assert.equal(zone(x,z),c.room?'inside':'roof',c.name)}
 assert.equal(coverAt(10,10).occl,0,'im Freien keine Abdeckung')
 assert.ok(coverAt(-6,0).occl>.5,'Bahnsteigdach dämpft den Himmel')
 assert.ok(coverAt(-13,-3).occl>coverAt(-6,0).occl,'im Raum mehr als unter dem offenen Dach')
})
test('Zum offenen Dachrand hin nimmt die Abdeckung weich ab',()=>{
 const xs=[-2.55,-3,-3.5,-4,-5,-6]
 const v=xs.map(x=>coverAt(x,0).occl)
 for(let i=1;i<v.length;i++)assert.ok(v[i]>=v[i-1],v.join())
 assert.ok(v[0]<.1&&v[v.length-1]>.55)
})
test('Ohne Lampen nur Abdeckung, ohne Wirkung außerhalb',()=>{
 const r=bake([])
 assert.equal(at(r,30,30).occl,0);assert.equal(at(r,30,30).top,0)
 assert.ok(at(r,-6,0).occl>.5);assert.ok(Math.abs(at(r,-6,0).top-4.75)<.05)
 assert.ok(r.bounce.every((v,i)=>i%4===3||v===0))
})
test('Lampe strahlt mit Abstand schwächer zurück und nicht durch Wände',()=>{
 const lamp={x:-5.8,y:3.45,z:0,color:0xffb066,intensity:34,distance:16}
 assert.ok(bounceAt(lamp,-5.8,0)>bounceAt(lamp,-5.8,4)&&bounceAt(lamp,-5.8,4)>bounceAt(lamp,-5.8,12))
 assert.equal(bounceAt(lamp,-5.8,40),0)
 const r=bake([lamp,{x:-13,y:2.9,z:-3,color:0xbfe4ff,intensity:9,distance:9}])
 const under=at(r,-5.8,0).b,room=at(r,-13,-3).b,wall=at(r,-8.6,-3).b,inRoomFromOutside=at(r,-10,-3).b
 assert.ok(under[0]>under[2],'warme Lampe: mehr Rot als Blau')
 assert.ok(room[2]>room[0],'kalte Raumlampe: mehr Blau als Rot')
 assert.ok(wall[0]>0,'draußen vor der Wand kommt nur das Bahnsteiglicht an')
 assert.ok(inRoomFromOutside[2]>=inRoomFromOutside[0],'im Raum kein warmes Licht von draußen')
})
test('Farbumrechnung wie Three: sRGB nach linear',()=>{
 for(const v of linear(0xffffff))assert.ok(Math.abs(v-1)<1e-9);assert.deepEqual(linear(0),[0,0,0])
 assert.ok(Math.abs(linear(0x808080)[0]-.2158605)<1e-5)
})
