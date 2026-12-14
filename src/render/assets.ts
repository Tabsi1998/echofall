import * as THREE from 'three'
import {GLTFLoader, GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
const cache = new Map<string, Promise<GLTF>>()
export function gltf(path: string) {
 if (!cache.has(path)) cache.set(path, loader.loadAsync(path))
 return cache.get(path)!
}
export const propList = ['fern_02', 'weed_plant_02', 'painted_wooden_bench', 'barrel_03', 'metal_jerrycan', 'trashbag', 'wooden_crate_02', 'old_tyre',
 'metal_trash_can', 'industrial_wall_lamp', 'dry_branches_medium_01', 'shrub_03', 'tree_stump_01', 'rock_moss_set_01', 'vintage_radio_transceiver',
 'portable_generator', 'metal_office_desk', 'wooden_bookshelf_worn', 'plastic_monobloc_chair_01', 'concrete_road_barrier']
// Lädt alle Modelle parallel, meldet Fortschritt.
export async function loadAll(report: (n: number, total: number) => void) {
 const jobs: [string, string][] = [['elena', 'assets/actors/elena.glb'], ['daniel', 'assets/actors/daniel.glb'], ['walker', 'assets/actors/walker.glb'], ['walker_low', 'assets/actors/walker_low.glb'], ...propList.map(p => [p, 'assets/props/' + p + '.glb'] as [string, string])]
 let n = 0
 const out: Record<string, GLTF> = {}
 await Promise.all(jobs.map(async ([k, p]) => {
  try {out[k] = await gltf(p)} catch (e) {console.warn('Asset fehlt', p, e)}
  report(++n, jobs.length)
 }))
 return out
}
