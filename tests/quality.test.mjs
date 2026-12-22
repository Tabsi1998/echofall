import test from 'node:test'
import assert from 'node:assert/strict'
import {classify,profiles,order,limiter,dynres,DYN} from '../src/render/quality.ts'

// Echte Zeilen aus WEBGL_debug_renderer_info (Chrome/Edge unter Windows über ANGLE, Firefox, Linux)
const cases={
 'ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164E) Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (AMD, Radeon RX Vega 11 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (AMD, AMD Radeon 780M Graphics (0x000015BF) Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (AMD, AMD Radeon(TM) 680M Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (AMD, AMD Radeon(TM) R7 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'AMD Radeon Graphics (radeonsi, renoir, LLVM 15.0.7, DRM 3.49, 6.1.0)':'niedrig',
 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'Mali-G78':'niedrig',
 'Adreno (TM) 650':'niedrig',
 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)':'sehrniedrig',
 'llvmpipe (LLVM 15.0.7, 256 bits)':'sehrniedrig',
 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)':'sehrniedrig',
 'ANGLE (NVIDIA, NVIDIA GeForce RTX 5080 (0x00002C02) Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (AMD, AMD Radeon RX 7800 XT (0x0000747E) Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (AMD, AMD Radeon RX 6700M Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (AMD, Radeon RX 580 Series Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (AMD, AMD Radeon Pro W6800 Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (Intel, Intel(R) Arc(TM) A370M Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (Intel, Intel(R) Arc(TM) B580 Graphics (0x0000E20B) Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (Intel, Intel(R) Arc(TM) Pro A60 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)':'hoch',
 'ANGLE (Intel, Intel(R) Arc(TM) Graphics (0x00007D55) Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'ANGLE (Intel, Intel(R) Arc(TM) 140V GPU (16GB) (0x000064A0) Direct3D11 vs_5_0 ps_5_0, D3D11)':'niedrig',
 'Apple M2':'hoch',
 '':'hoch',
}
test('Erkennung: Onboard-Grafik (auch AMD) startet niedrig, Software sehr niedrig, Karten hoch',()=>{
 for(const [name,want] of Object.entries(cases))assert.equal(classify(name),want,name)
})

test('Sehr niedrig: ohne Nachbearbeitung und Schatten, wenig Gras, Regen und Bäume',()=>{
 assert.equal(order[0],'sehrniedrig')
 const v=profiles.sehrniedrig,n=profiles.niedrig
 assert.equal(v.post,false);assert.equal(v.shadow,0);assert.equal(v.lampShadows,0);assert.equal(v.ao,false)
 for(const k of ['grass','rain','trees','scale','mist'])assert.ok(v[k]<n[k],k)
 for(const k of order){const p=profiles[k];assert.ok(p.minScale>0&&p.minScale<=p.scale,k);assert.ok(p.fps>0,k)}
})

test('Bildraten-Deckel: 30 von 60 und von 144 Hz, ohne Deckel jedes Bild',()=>{
 const run=(cap,hz,s=10)=>{const g=limiter(cap);let n=0;for(let i=0;i<hz*s;i++)if(g(i*1000/hz))n++;return n/s}
 assert.equal(run(30,60),30)
 const f=run(30,144);assert.ok(f>=28&&f<=30.5,String(f))
 assert.equal(run(60,60),60,'Deckel gleich Bildschirmtakt verliert kein Bild')
 assert.equal(run(0,144),144)
 // Zittern der Zeitstempel kostet keine Bilder
 const g=limiter(30);let n=0;for(let i=0;i<600;i++)if(g(i*1000/60+(i%2?1.2:-1.2)))n++
 assert.equal(n,300)
})

test('Dynamische Auflösung: sinkt bei Ruckeln bis zur Untergrenze und steigt wieder',()=>{
 const p={scale:1,minScale:.7,fps:60},d=dynres(p),feed=(ms,s)=>{const out=[];for(let t=0;t<s;t+=ms/1000){const v=d.update(ms/1000);if(v)out.push(v)}return out}
 assert.deepEqual(feed(1000/60,5),[],'flüssig: nichts ändert sich')
 const down=feed(40,6)
 assert.ok(down.length>=3);assert.equal(d.scale,.7,'nicht unter minScale')
 const up=feed(1000/60,40)
 assert.ok(up.length>0&&up.every((v,i)=>i===0||v>up[i-1]));assert.equal(d.scale,1,'zurück auf volle Auflösung')
 assert.deepEqual(feed(1000,3),[],'Pausen (Laden, Tab weg) zählen nicht')
})

test('Dynamische Auflösung: kippt es nach einem Anstieg, wartet der nächste länger',()=>{
 const d=dynres({scale:1,minScale:.5,fps:30}),tick=(ms,s)=>{let last=null;for(let t=0;t<s;t+=ms/1000){const v=d.update(ms/1000);if(v)last=v}return last}
 tick(50,1.01);assert.equal(d.scale,.9)
 tick(1000/30,DYN.up+1.5);assert.equal(d.scale,.95,'Anstieg nach Wartezeit')
 tick(50,1.01);assert.equal(d.scale,.85,'gleich wieder zu langsam')
 assert.equal(tick(1000/30,DYN.up+1.5),null,'jetzt doppelte Wartezeit')
 assert.equal(tick(1000/30,DYN.up+1),.9)
})
