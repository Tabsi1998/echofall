import test from 'node:test'
import assert from 'node:assert/strict'
import {room,REVERB,impulse,air,occlusion,echo,botGround,botState,STATE} from '../src/audio/space.ts'
import {places,spawn,tracks} from '../src/sim.ts'

test('Räume für den Hall passen zum Grundriss',()=>{
 const p=spawn()
 assert.equal(room(p.x,p.z),'platform')
 assert.equal(room(places.tape[0],places.tape[1]),'maintenance')
 assert.equal(room(places.cell[0],places.cell[1]),'depot')
 assert.equal(room(places.grid[0]+2,places.grid[1]),'signal')
 assert.equal(room(1.8,-14),'open')
 assert.ok(REVERB.depot.seconds>REVERB.platform.seconds&&REVERB.platform.seconds>REVERB.maintenance.seconds,'Depot hallt am längsten, der kleine Raum am kürzesten')
})
test('Impulsantwort: richtige Länge, zwei Kanäle, klingt ab, keine Übersteuerung',()=>{
 let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
 for(const r of Object.keys(REVERB)){
  const [l,rr]=impulse(r,8000,rnd)
  assert.equal(l.length,Math.round(REVERB[r].seconds*8000));assert.equal(rr.length,l.length)
  const e=(a,b)=>{let s=0;for(let i=a;i<b;i++)s+=l[i]*l[i];return s}
  const q=Math.floor(l.length/4)
  assert.ok(e(0,q)>e(3*q,l.length)*20,r+': Anfang deutlich lauter als das Ende')
  assert.ok(Math.max(...l.map(Math.abs))<=1.0001&&l.every(Number.isFinite))
  assert.notDeepEqual(l,rr,'die Kanäle sind verschieden (Breite)')
 }
})
test('Luftdämpfung: je weiter, desto dumpfer, mit Untergrenze',()=>{
 assert.ok(air(0)>15000);assert.ok(air(10)>air(40));assert.ok(air(40)>air(120));assert.equal(air(1e4),1400)
})
test('Verdeckung: Wände dämpfen, offene Türen lassen durch',()=>{
 // freie Sicht im Gleisfeld
 assert.deepEqual(occlusion(1.8,-14,6,-14),{walls:0,gain:1,cutoff:22000})
 // Wartungsraum durch die Außenwand ins Gleisfeld (nicht durch die Tür bei z -2)
 const wall=occlusion(-13,-6,1.8,-6)
 assert.ok(wall.walls>=1&&wall.gain<.5&&wall.cutoff<2500,'Wand dazwischen: leiser und dumpfer')
 // Durch die Tür des Wartungsraums auf den Bahnsteig
 assert.equal(occlusion(-12,-2,-6,-2).walls,0,'Tür offen: kein Hindernis')
 // Depot: Tor zu dämpft, Tor offen nicht
 const shut=occlusion(-10,-45,-10,-35,false),open=occlusion(-10,-45,-10,-35,true)
 assert.ok(shut.walls===1&&shut.gain<1);assert.equal(open.walls,0)
 // Wagen dämpfen weniger als eine Wand
 const car=occlusion(6,12,12,12)
 assert.ok(car.gain<1&&car.gain>wall.gain)
 // zwei Wände dämpfen stärker als eine
 assert.ok(occlusion(-13,-6,-14,-47).walls===2&&occlusion(-13,-6,-14,-47).gain<wall.gain)
})
test('Echo von den Bergen nur im Freien, spät und leise',()=>{
 assert.equal(echo(20,'depot'),null);assert.equal(echo(20,'maintenance'),null)
 const e=echo(20,'open')
 assert.ok(e.delay>1&&e.gain<.5&&e.cutoff<2000)
 assert.ok(echo(20,'open').gain>echo(20,'platform').gain,'unter dem Dach leiser')
 assert.ok(echo(200,'open').delay<echo(10,'open').delay,'ferne Quelle: Echo folgt knapper')
})
test('Untergrund des Wächters: Schiene, Schotter, Beton',()=>{
 assert.equal(botGround(tracks[0]+.72,-14),'rail');assert.equal(botGround(tracks[1]-.72,0),'rail')
 assert.equal(botGround(tracks[0]+2.2,-14),'gravel')
 assert.equal(botGround(-6,0),'stone');assert.equal(botGround(18,-27),'stone')
})
test('Zustände des Wächters hörbar verschieden',()=>{
 assert.equal(botState({mode:'patrol'}),'patrol')
 assert.equal(botState({mode:'hunt',seen:5}),'sight')
 assert.equal(botState({mode:'hunt',seen:2,aim:.3}),'sight','zielt: Sicht')
 assert.equal(botState({mode:'hunt',seen:2}),'hunt','ohne Sicht nachrücken: Jagd')
 assert.equal(botState({mode:'search'}),'search')
 assert.equal(botState({mode:'patrol'},3),'frozen')
 assert.equal(botState({mode:'down'},3),'down','ausgefallen geht vor eingefroren')
 // jeder hörbare Zustand unterscheidet sich in Schleife oder Tonhöhe von jedem anderen
 const sig=k=>`${STATE[k].layer}|${STATE[k].rate}`,live=['patrol','sight','hunt','search','frozen']
 assert.equal(new Set(live.map(sig)).size,live.length)
 assert.equal(STATE.down.hum,0);assert.equal(STATE.frozen.servo,0,'eingefroren bewegt sich nichts')
})
