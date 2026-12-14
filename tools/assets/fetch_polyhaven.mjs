// Lädt Poly-Haven-Assets (CC0) nach assets-src/polyhaven und schreibt Herkunftsdaten für CREDITS.
// node tools/assets/fetch_polyhaven.mjs
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
const root='assets-src/polyhaven'
const textures={
 square_concrete_pavers:'2k',rocky_gravel:'2k',rusty_metal_02:'2k',rusty_painted_metal:'2k',rusty_corrugated_iron:'2k',
 worn_mossy_plasterwall:'2k',weathered_planks:'1k',brown_mud_leaves_01:'2k',pine_bark:'1k',forest_ground_04:'2k',
 grey_roof_tiles:'1k',painted_metal_shutter:'1k',worn_asphalt:'2k',concrete_wall_004:'1k',green_metal_rust:'1k',
 dirty_tiles:'1k',old_wooden_floor_02:'1k',plastered_wall_04:'1k'
}
const models={
 fern_02:'1k',weed_plant_02:'1k',painted_wooden_bench:'1k',barrel_03:'1k',metal_jerrycan:'1k',trashbag:'1k',
 wooden_crate_02:'1k',old_tyre:'1k',metal_trash_can:'1k',industrial_wall_lamp:'1k',dry_branches_medium_01:'1k',
 shrub_03:'1k',tree_stump_01:'1k',rock_moss_set_01:'1k',vintage_radio_transceiver:'1k',portable_generator:'1k',
 metal_office_desk:'1k',wooden_bookshelf_worn:'1k',plastic_monobloc_chair_01:'1k',concrete_road_barrier:'1k'
}
const credits=existsSync(join(root,'credits.json'))?JSON.parse(readFileSync(join(root,'credits.json'),'utf8')):{}
async function get(url,file){
 if(existsSync(file))return
 const r=await fetch(url);if(!r.ok)throw new Error(r.status+' '+url)
 mkdirSync(dirname(file),{recursive:true});writeFileSync(file,Buffer.from(await r.arrayBuffer()))
}
async function info(id){
 const i=await (await fetch('https://api.polyhaven.com/info/'+id)).json()
 credits[id]={source:'https://polyhaven.com/a/'+id,authors:Object.keys(i.authors||{}).join(', '),license:'CC0 1.0',accessed:new Date().toISOString().slice(0,10)}
}
for(const [id,res] of Object.entries(textures)){
 const f=await (await fetch('https://api.polyhaven.com/files/'+id)).json()
 for(const [map,key] of [['diff','Diffuse'],['nor_gl','nor_gl'],['rough','Rough'],['arm','arm']]){
  const e=f[key]?.[res]?.jpg||f[map]?.[res]?.jpg
  if(e)await get(e.url,join(root,'textures',id,map+'.jpg'))
 }
 await info(id);console.log('tex',id)
}
for(const [id,res] of Object.entries(models)){
 const f=await (await fetch('https://api.polyhaven.com/files/'+id)).json()
 const g=f.gltf?.[res]?.gltf
 if(!g){console.log('no gltf',id);continue}
 await get(g.url,join(root,'models',id,id+'.gltf'))
 for(const [rel,e] of Object.entries(g.include||{}))await get(e.url,join(root,'models',id,rel))
 await info(id);console.log('model',id)
}
writeFileSync(join(root,'credits.json'),JSON.stringify(credits,null,1))
