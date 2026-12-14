"""Rocketbox-Avatar + Animationsclips -> eine GLB für ECHOFALL (Blender headless).
blender -b --python build_human.py -- <avatar.fbx> <texturordner> <animordner> <ausgabe.glb>
"""
import bpy, sys, os, glob
from mathutils import Matrix

avatar, texdir, animdir, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=avatar, automatic_bone_orientation=False)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
arm.name = 'Rig'
mesh.name = 'Body'
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)

def img(name, color=True):
    im = bpy.data.images.load(os.path.join(texdir, name))
    if not color:
        im.colorspace_settings.name = 'Non-Color'
    return im

def pbr(mat, color, rough, normal, alpha=False):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs[0], out_n.inputs[0])
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(color)
    nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    if alpha:
        nt.links.new(t.outputs['Alpha'], bsdf.inputs['Alpha'])
        mat.blend_method = 'HASHED' if hasattr(mat, 'blend_method') else None
    if rough:
        r = nt.nodes.new('ShaderNodeTexImage'); r.image = img(rough, False)
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(r.outputs['Color'], sep.inputs[0])
        nt.links.new(sep.outputs[1], bsdf.inputs['Roughness'])
    else:
        bsdf.inputs['Roughness'].default_value = .6
    if normal:
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(normal, False)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Metallic'].default_value = 0

for slot in mesh.material_slots:
    m = slot.material
    if m.name.endswith('body'):
        pbr(m, 'body_color.jpg', 'body_rough.jpg', 'body_normal.jpg')
    elif m.name.endswith('head'):
        pbr(m, 'head_color.jpg', 'head_rough.jpg', 'head_normal.jpg')
    else:
        pbr(m, 'opacity_color.png', None, None, alpha=True)

# Animationen: jede FBX importieren und auf das Avatar-Rig umrechnen (Retargeting).
# Die Animations-FBX haben eine andere Knochen-Ruhelage als der Avatar; Rotationen dürfen
# daher nicht roh übernommen werden. Ziel-Pose (Armature-Raum) = Quell-Pose @ (Quell-Ruhe^-1 @ Ziel-Ruhe).
arm.animation_data_create()
scene = bpy.context.scene
order = []
def walk(b):
    order.append(b.name)
    for c in b.children: walk(c)
for b in arm.data.bones:
    if not b.parent: walk(b)
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
for path in sorted(glob.glob(os.path.join(animdir, '*.fbx'))):
    clip = os.path.splitext(os.path.basename(path))[0]
    before = set(bpy.data.objects)
    acts_before = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=path, automatic_bone_orientation=False)
    new_objs = set(bpy.data.objects) - before
    src = next(o for o in new_objs if o.type == 'ARMATURE')
    sact = src.animation_data.action
    f0, f1 = int(sact.frame_range[0]), int(sact.frame_range[1])
    names = [n for n in order if n in src.data.bones]
    # Biped-Knochenachsen sind in beiden Dateien gleich, nur die Ruhepose unterscheidet sich (A- vs. T-Pose):
    # Weltrotation direkt übernehmen.
    offset = {n: Matrix.Identity(4) for n in names}
    act = bpy.data.actions.new(clip)
    arm.animation_data.action = act
    for f in range(f0, f1 + 1):
        scene.frame_set(f)
        want = {}
        for n in names:
            want[n] = src.pose.bones[n].matrix @ offset[n]
        for n in names:
            b = arm.data.bones[n]; pb = arm.pose.bones[n]
            if b.parent and b.parent.name in want:
                rel = b.parent.matrix_local.inverted() @ b.matrix_local
                basis = rel.inverted() @ want[b.parent.name].inverted() @ want[n]
            else:
                basis = b.matrix_local.inverted() @ want[n]
            loc, rot, _ = basis.decompose()
            pb.rotation_quaternion = rot
            pb.keyframe_insert('rotation_quaternion', frame=f, group=n)
            if not b.parent or n.endswith('Pelvis'):
                pb.location = loc
                pb.keyframe_insert('location', frame=f, group=n)
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    for a in set(bpy.data.actions) - acts_before - {act}:
        bpy.data.actions.remove(a)
    if hasattr(arm.animation_data, 'action_slot') and act.slots:
        arm.animation_data.action_slot = act.slots[0]
    track = arm.animation_data.nla_tracks.new()
    track.name = clip
    track.strips.new(clip, f0, act)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    print('CLIP', clip, f0, f1)


bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS',
    export_morph=True, export_skins=True, export_image_format='AUTO', export_jpeg_quality=88,
    export_apply=False, export_yup=True)
print('EXPORT', out, os.path.getsize(out))
