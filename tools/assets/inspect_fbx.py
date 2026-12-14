import bpy,sys
argv=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=argv[0])
for o in bpy.data.objects:
    print('OBJ',o.name,o.type,tuple(round(v,3) for v in o.dimensions),len(o.data.vertices) if o.type=='MESH' else '', [m.name for m in o.material_slots] if o.type=='MESH' else '', list(o.data.shape_keys.key_blocks.keys())[:8] if o.type=='MESH' and o.data.shape_keys else '')
    if o.type=='ARMATURE': print('BONES',len(o.data.bones),[b.name for b in o.data.bones][:30])
for m in bpy.data.materials:
    print('MAT',m.name,[ (n.type, getattr(n,'image',None) and n.image.filepath) for n in m.node_tree.nodes if n.type=='TEX_IMAGE'] if m.node_tree else '')
for a in bpy.data.actions: print('ACT',a.name,a.frame_range[:])
