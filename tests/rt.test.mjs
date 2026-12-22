import test from 'node:test'
import assert from 'node:assert/strict'
import {buildBVH,trace,hitTri} from '../src/render/bvh.ts'
// Zufall mit festem Startwert, damit die Prüfung immer gleich läuft
const rnd=(seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296})(36)
const soup=n=>{const p=new Float32Array(n*9);for(let i=0;i<n;i++){const c=[rnd()*80-40,rnd()*12,rnd()*80-40];for(let v=0;v<3;v++)for(let k=0;k<3;k++)p[i*9+v*3+k]=c[k]+(rnd()-.5)*3}return p}
const brute=(b,o,d)=>{let best=Infinity,tri=-1;for(let j=0;j<b.count;j++){const t=hitTri(b.tris,j*12,o,d);if(t>1e-4&&t<best){best=t;tri=j}}return{t:tri<0?-1:best,tri}}
const dir=()=>{const v=[rnd()-.5,rnd()-.5,rnd()-.5],l=Math.hypot(...v);return v.map(x=>x/l)}

test('BVH findet denselben nächsten Treffer wie die Suche über alle Dreiecke',()=>{
 const b=buildBVH(soup(3000))
 assert.equal(b.count,3000)
 assert.ok(b.nodeCount<2*3000,'höchstens 2n Knoten')
 let hits=0
 for(let i=0;i<400;i++){
  const o=[rnd()*100-50,rnd()*20-4,rnd()*100-50],d=dir()
  const a=trace(b,o,d),c=brute(b,o,d)
  assert.equal(a.tri<0,c.tri<0,'Treffer ja/nein gleich')
  if(c.tri>=0){hits++;assert.ok(Math.abs(a.t-c.t)<1e-4,`Abstand gleich (${a.t} / ${c.t})`)}
 }
 assert.ok(hits>40,'genug Strahlen treffen etwas')
})

test('Blätter und Knoten decken jedes Dreieck genau einmal ab',()=>{
 const b=buildBVH(soup(1000)),nu=new Uint32Array(b.nodes.buffer)
 const seen=new Uint8Array(b.count),st=[0]
 while(st.length){const q=st.pop()*8,c=nu[q+7],f=nu[q+3];if(!c){st.push(f,f+1);continue}for(let j=f;j<f+c;j++)seen[j]++}
 assert.ok(seen.every(v=>v===1))
})

test('Farbe und Rauheit wandern mit dem umsortierten Dreieck',()=>{
 const p=new Float32Array([0,0,0,1,0,0,0,1,0, 10,0,0,11,0,0,10,1,0, 20,0,0,21,0,0,20,1,0, 30,0,0,31,0,0,30,1,0, 40,0,0,41,0,0,40,1,0, 50,0,0,51,0,0,50,1,0])
 const col=new Uint32Array([1,2,3,4,5,6]),r=new Float32Array([.1,.2,.3,.4,.5,.6])
 const b=buildBVH(p,col,r),tu=new Uint32Array(b.tris.buffer)
 for(let j=0;j<6;j++){const x=Math.round(b.tris[j*12]/10);assert.equal(tu[j*12+3],x+1);assert.ok(Math.abs(b.tris[j*12+7]-(x+1)/10)<1e-6)}
 const h=trace(b,[30.2,.2,5],[0,0,-1])
 assert.ok(Math.abs(h.t-5)<1e-5);assert.equal(tu[h.tri*12+3],4)
})

test('Ebene: Strahl nach unten trifft, Strahl nach oben nicht',()=>{
 const b=buildBVH(new Float32Array([-50,0,-50,50,0,-50,-50,0,50, 50,0,-50,50,0,50,-50,0,50]))
 assert.ok(Math.abs(trace(b,[3,2,4],[0,-1,0]).t-2)<1e-5)
 assert.equal(trace(b,[3,2,4],[0,1,0]).t,-1)
 assert.equal(trace(b,[3,2,4],[0,-1,0],1.5).t,-1,'tmax begrenzt (Schattenstrahl)')
 assert.throws(()=>buildBVH(new Float32Array(0)))
})
