"""Wächter als Blender-Modell, komplett per Skript gebaut (Entwurf für Issue #14).

Aufruf (Blender liegt portabel außerhalb des Repos):
  blender.exe --background --python tools/models/build_walker.py -- <ausgabeordner> [--render] [--low] [--export datei.glb]
Schreibt walker.blend, mit --render zusätzlich Ansichten (seite, vorn, schraeg, hinten) als PNG.
--export schreibt die Spieldatei: je Gelenk ein Netz (body, sensor, hip, thigh, knee, shin, ankle, foot) mit Kacheln (UV, 2 m je Kachel)
und Farben je Ecke (Abrieb an Kanten hell, Schmutz in Ecken und an den Füßen dunkel). --low baut die sparsame Fassung ohne Fasen und Schrauben.
Danach verdichten: npx gltf-transform meshopt roh.glb public/assets/actors/walker.glb
Maße wie im Spiel (src/actors/walker.ts): Hüfthöhe 3,35 m, Oberschenkel 2,05 m, Unterschenkel 2,15 m. Vorn ist -Y, oben +Z.
Die Teile sind nach Gelenken getrennt (body, sensor, thigh, knee, shin, ankle, foot, piston), damit die Bein-IK des Spiels sie weiter stellt.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Quaternion, Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(ARGS[0]); OUT.mkdir(parents=True, exist_ok=True)
LOW = "--low" in ARGS
HIP, THIGH, SHIN, ANKLE = 3.35, 2.05, 2.15, .35
HIP_X, HIP_Z = 1.5, HIP - .25

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metal, rough, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
    return m


M = {
    "hull": material("hull", (.20, .23, .21), .55, .5),       # Lack, graugrün
    "plate": material("plate", (.11, .13, .14), .7, .42),     # dunkle Panzerplatten
    "steel": material("steel", (.42, .42, .40), 1, .3),       # blankes Metall, Gelenke
    "chrome": material("chrome", (.8, .8, .8), 1, .12),       # Kolbenstangen
    "rubber": material("rubber", (.02, .02, .02), 0, .75),    # Kabel, Bälge, Sohlen
    "warn": material("warn", (.62, .40, .03), .3, .55),       # Warnmarkierung
    "eye": material("eye", (1, .72, .35), 0, .2, 14),         # Scheinwerfer
    "heat": material("heat", (1, .28, .05), 0, .4, 4),        # Kühler (Schwachstelle)
}


def part(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    e.parent = parent; e.location = loc
    return e


def finish(o, mat, parent, bevel):
    o.data.materials.append(M[mat]); o.parent = parent
    if bevel and not LOW:
        b = o.modifiers.new("Fase", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"; b.angle_limit = math.radians(40)
    for p in o.data.polygons:
        p.use_smooth = False
    return o


def box(parent, mat, size, loc, rot=(0, 0, 0), bevel=.03, name="kasten"):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    return finish(o, mat, parent, bevel)


def cyl(parent, mat, r, depth, loc, rot=(0, 0, 0), bevel=.015, verts=32, r2=None, name="zylinder"):
    if LOW:
        verts = max(6, verts // 2)
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = finish(bpy.context.object, mat, parent, bevel); o.name = name
    for p in o.data.polygons:
        p.use_smooth = len(p.vertices) == 4
    return o


X = (0, math.pi / 2, 0)   # Zylinderachse entlang X
Y = (math.pi / 2, 0, 0)   # entlang Y


def prism(parent, mat, profile, width, x=0.0, bevel=.04, name="profil"):
    """Seitenriss (y, z) in X-Richtung ausziehen: gibt dem Rumpf eine Silhouette statt einer Kiste."""
    bm = bmesh.new()
    a = [bm.verts.new((x - width / 2, y, z)) for y, z in profile]
    b = [bm.verts.new((x + width / 2, y, z)) for y, z in profile]
    bm.faces.new(a); bm.faces.new(reversed(b))
    for i in range(len(profile)):
        j = (i + 1) % len(profile)
        bm.faces.new((a[j], a[i], b[i], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return finish(o, mat, parent, bevel)


def tube(parent, mat, points, r, name="kabel"):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 0 if LOW else 2; cu.resolution_u = 3 if LOW else 6
    s = cu.splines.new("NURBS"); s.points.add(len(points) - 1); s.use_endpoint_u = True; s.order_u = 3
    for p, co in zip(s.points, points):
        p.co = (*co, 1)
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(M[mat]); o.parent = parent
    return o


def bolts(parent, center, r, n, axis="X", size=.035, mat="steel"):
    if LOW:
        return
    for i in range(n):
        a = i / n * math.tau
        c, s = math.cos(a) * r, math.sin(a) * r
        loc = (center[0], center[1] + c, center[2] + s) if axis == "X" else (center[0] + c, center[1], center[2] + s)
        cyl(parent, mat, size, .05, loc, X if axis == "X" else Y, bevel=.006, verts=6, name="schraube")


def aim(obj, a, b, flip=False):
    """Teil an Punkt a setzen, lokale Z-Achse zeigt nach b. flip dreht um die Längsachse (Unterschenkel), so steht das Teil wie place() im Spiel."""
    obj.location = a
    q = (Vector(b) - Vector(a)).to_track_quat("Z", "Y")
    obj.rotation_euler = (q @ Quaternion((0, 0, 1), math.pi) if flip else q).to_euler()


# ---------------------------------------------------------------- Rumpf
body = part("body", loc=(0, 0, HIP))
SIDE = [(1.45, -.1), (1.55, .55), (1.3, 1.1), (.75, 1.42), (-.55, 1.36), (-1.5, .78), (-1.82, .3), (-1.4, -.18), (-.2, -.32), (.9, -.3)]
prism(body, "hull", SIDE, 2.3, name="rumpf")
for s in (-1, 1):
    # Seitenpanzer: kleinere Kontur, außen aufgesetzt, mit Abstandsbolzen
    prism(body, "plate", [(y * .84 - .05, z * .8 + .12) for y, z in SIDE], .09, x=s * 1.2, bevel=.02, name="seitenpanzer")
    bolts(body, (s * 1.25, -.1, .5), .0, 1)
    for y, z in ((1.0, .25), (.2, 1.0), (-1.1, .45), (-.3, -.05)):
        cyl(body, "steel", .05, .06, (s * 1.25, y, z), X, bevel=.008, verts=6, name="bolzen")
    box(body, "warn", (.02, .55, .16), (s * 1.255, .75, .72), (.5, 0, 0), bevel=0, name="warnstreifen")
    # Lufteinlass mit Lamellen an der Flanke
    box(body, "rubber", (.04, .7, .34), (s * 1.25, -.45, .7), bevel=.01, name="einlass")
    for i in range(6):
        box(body, "plate", (.07, .05, .34), (s * 1.26, -.74 + i * .115, .7), (0, 0, s * .5), bevel=.005, name="lamelle")
# Bug: geneigte Frontplatte, Kinn mit Gitter
box(body, "plate", (1.9, .08, .7), (0, -1.66, .56), (math.radians(-33), 0, 0), bevel=.02, name="frontplatte")
for i in range(7):
    box(body, "rubber", (1.5, .05, .035), (0, -1.6, -.02 + i * .0), (0, 0, 0), bevel=0, name="gitter") if i == 0 else box(body, "plate", (1.5, .04, .03), (0, -1.62 + i * .028, .1 - i * .045), (math.radians(40), 0, 0), bevel=.004, name="gitterstab")
# Rücken: Kühler als sichtbare Schwachstelle (glüht), Schutzbügel davor
box(body, "plate", (1.7, .2, .95), (0, 1.52, .45), (math.radians(8), 0, 0), bevel=.03, name="kuehlerrahmen")
box(body, "heat", (1.45, .05, .72), (0, 1.6, .45), (math.radians(8), 0, 0), bevel=0, name="kuehlerkern")
for i in range(13):
    box(body, "steel", (.03, .16, .76), (-.72 + i * .12, 1.64, .45), (math.radians(8), 0, 0), bevel=.004, name="kuehlrippe")
for z in (.12, .78):
    cyl(body, "steel", .035, 1.9, (0, 1.76, z), X, bevel=.006, verts=10, name="schutzbuegel")
for s in (-1, 1):
    cyl(body, "steel", .035, .7, (s * .95, 1.74, .45), (0, 0, 0), bevel=.006, verts=10, name="schutzbuegel")
    cyl(body, "rubber", .1, .5, (s * .62, 1.35, 1.2), (math.radians(-55), 0, 0), bevel=.02, verts=14, name="abgasrohr")
# Dach: Luke, Sensormast, Antennen, Kabel
cyl(body, "plate", .42, .1, (.1, .25, 1.42), (math.radians(2.5), 0, 0), bevel=.02, name="luke")
bolts(body, (.1, .25, 1.48), .0, 1)
box(body, "hull", (.7, .9, .26), (-.6, .55, 1.5), (math.radians(2.5), 0, 0), bevel=.05, name="aufbau")
cyl(body, "steel", .05, .9, (-.75, .8, 2.0), bevel=.01, verts=10, name="mast")
box(body, "plate", (.34, .1, .2), (-.75, .78, 2.45), bevel=.02, name="funkkopf")
for s, h in ((-1, 1.5), (1, 1.1)):
    cyl(body, "chrome", .012, h, (s * .95, 1.0, 1.25 + h / 2), (math.radians(8), 0, 0), bevel=0, verts=6, name="antenne")
tube(body, "rubber", [(-.6, .1, 1.42), (-.2, -.2, 1.52), (.5, -.3, 1.44), (.9, -.75, 1.2)], .035)
tube(body, "rubber", [(-.9, 1.3, 1.1), (-1.0, .9, 1.42), (-.8, .4, 1.52)], .03)
# Becken: Querträger zwischen den Hüften, Faltenbälge
cyl(body, "steel", .3, 2 * HIP_X - .5, (0, 0, -.25), X, bevel=.02, name="quertraeger")
box(body, "plate", (1.5, 1.1, .32), (0, .05, -.38), bevel=.05, name="becken")
for s in (-1, 1):
    for i in range(4):
        cyl(body, "rubber", .36 - (i % 2) * .05, .07, (s * (1.0 + i * .07), 0, -.25), X, bevel=.01, verts=24, name="balg")
    box(body, "plate", (.22, .3, .3), (s * 1.0, .95, -.05), bevel=.03, name="kolbenlager")

# ---------------------------------------------------------------- Sensorkopf (dreht im Spiel separat)
sensor = part("sensor", body, (.55, -1.62, .62))
cyl(sensor, "plate", .4, .5, (0, .05, 0), Y, bevel=.03, name="gehaeuse")
cyl(sensor, "steel", .43, .08, (0, -.18, 0), Y, bevel=.015, name="ring")
bolts(sensor, (0, -.225, 0), .37, 8, "Y", .025)
cyl(sensor, "rubber", .33, .1, (0, -.24, 0), Y, bevel=.01, name="blende")
cyl(sensor, "eye", .27, .02, (0, -.285, 0), Y, bevel=0, name="linse")
box(sensor, "plate", (.5, .5, .06), (0, -.12, .45), (math.radians(-6), 0, 0), bevel=.015, name="schirm")
# Nebenaugen links vom Bug: drei kleine Kameras (gehören zum Rumpf, starr)
for i, (x, z) in enumerate(((-.55, .8), (-.8, .62), (-.52, .5))):
    cyl(body, "plate", .09, .16, (x, -1.62 - (.86 - z) * .55, z), Y, bevel=.01, verts=16, name="nebenauge")
    cyl(body, "eye" if i == 0 else "rubber", .055, .02, (x, -1.71 - (.86 - z) * .55, z), Y, bevel=0, verts=16, name="nebenlinse")


# ---------------------------------------------------------------- Bein
def segment(name, length, w, heavy):
    """Bein-Segment entlang lokal +Z: Träger, Panzerschale, Rippen, Kabel."""
    g = part(name)
    box(g, "hull", (w, w * .8, length * .8), (0, 0, length / 2), bevel=.05, name="traeger")
    box(g, "plate", (w * 1.16, w * .5, length * .46), (0, w * .3, length * .52), bevel=.04, name="schale")
    box(g, "plate", (w * .7, .08, length * .26), (0, w * .58, length * .5), bevel=.02, name="schild")
    for i in range(4):
        box(g, "steel", (w * 1.2, w * .86, .04), (0, 0, length * (.2 + i * .2)), bevel=.008, name="spant")
    box(g, "warn", (w * 1.18, .14, .1), (0, w * .33, length * .8), bevel=0, name="warnband")
    for s in (-1, 1):
        tube(g, "rubber", [(s * w * .3, -w * .5, .25), (s * w * .42, -w * .62, length * .4), (s * w * .28, -w * .5, length - .25)], .03)
    if heavy:
        box(g, "plate", (w * .5, .26, .3), (0, -w * .55, length * .32), bevel=.03, name="kolbenlager")
    return g


def joint(name, r, wide):
    g = part(name)
    cyl(g, "steel", r, wide, (0, 0, 0), X, bevel=.02, name="gelenk")
    cyl(g, "plate", r * .6, wide + .16, (0, 0, 0), X, bevel=.015, name="achse")
    for s in (-1, 1):
        cyl(g, "hull", r * 1.1, .07, (s * wide * .5, 0, 0), X, bevel=.012, name="deckel")
        bolts(g, (s * (wide * .5 + .04), 0, 0), r * .82, 8)
    return g


def foot_part():
    g = part("foot")
    prism(g, "hull", [(.55, .0), (.6, .2), (.2, .36), (-.5, .3), (-.75, .12), (-.75, .0)], .8, name="fusskoerper")
    box(g, "rubber", (.84, 1.2, .05), (0, -.08, .025), bevel=.01, name="sohle")
    for x in (-.34, 0, .34):   # drei Zehen mit Krallen
        prism(g, "plate", [(-.7, .0), (-.7, .2), (-1.15, .14), (-1.4, .0)], .22, x=x, bevel=.02, name="zehe")
        prism(g, "steel", [(-1.36, .0), (-1.38, .09), (-1.62, .0)], .1, x=x, bevel=.008, name="kralle")
        cyl(g, "steel", .07, .26, (x, -.72, .13), X, bevel=.01, verts=12, name="zehengelenk")
    prism(g, "plate", [(.55, .0), (.55, .16), (.95, .06), (1.0, .0)], .4, bevel=.02, name="sporn")
    return g


def leg(s):
    hip = Vector((s * HIP_X, 0, HIP_Z))
    # Ruhestellung: Fuß unter der Hüfte, Knie nach vorn (wie die IK im Spiel)
    reach = HIP_Z - ANKLE
    a = (THIGH ** 2 - SHIN ** 2 + reach ** 2) / (2 * reach)
    knee = hip + Vector((0, -math.sqrt(THIGH ** 2 - a ** 2), -a))
    ankle = Vector((s * HIP_X, 0, ANKLE))
    j = joint(f"hip_{s}", .36, .62); j.location = hip
    t = segment(f"thigh_{s}", THIGH, .55, True); aim(t, hip, knee)
    k = joint(f"knee_{s}", .32, .64); k.location = knee
    sh = segment(f"shin_{s}", SHIN, .44, False); aim(sh, knee, ankle, True)
    an = joint(f"ankle_{s}", .24, .52); an.location = ankle
    f = foot_part(); f.name = f"foot_{s}"; f.location = (s * HIP_X, 0, 0)
    # Hydraulik: vom Rumpf zum Unterschenkel
    top, low = Vector((s * 1.0, .95, HIP - .05)), knee.lerp(ankle, .3) + Vector((0, .3, 0))
    barrel = part(f"piston_barrel_{s}"); aim(barrel, top, low)
    d = (low - top).length
    cyl(barrel, "plate", .1, d * .55, (0, 0, d * .275), bevel=.012, verts=20, name="zylinderrohr")
    cyl(barrel, "steel", .12, .08, (0, 0, d * .55), bevel=.01, verts=20, name="dichtung")
    rod = part(f"piston_rod_{s}"); aim(rod, low, top)
    cyl(rod, "chrome", .055, d * .6, (0, 0, d * .3), bevel=0, verts=16, name="kolbenstange")
    cyl(rod, "steel", .1, .16, (0, 0, 0), X, bevel=.01, verts=16, name="auge")


for side in (-1, 1):
    leg(side)

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "walker.blend"))
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
print("TEILE", len(meshes), "Dreiecke roh", sum(len(o.data.polygons) for o in meshes))

# ---------------------------------------------------------------- Ansichten rendern
if "--render" in ARGS:
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.samples = 96; sc.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "OPTIX"; prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception as e:  # ohne Grafikkarte rechnet der Prozessor
        print("GPU nicht nutzbar:", e)
    sc.render.resolution_x, sc.render.resolution_y = 1500, 1000
    sc.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.32, .36, .42, 1); world.node_tree.nodes["Background"].inputs[1].default_value = .55
    bpy.ops.mesh.primitive_plane_add(size=80); ground = bpy.context.object
    ground.data.materials.append(material("boden", (.09, .1, .11), 0, .35))
    for loc, energy, size, color in (((-7, -9, 10), 2600, 7, (1, .95, .9)), ((9, -3, 6), 900, 9, (.7, .82, 1)), ((2, 10, 7), 1500, 6, (1, .8, .6))):
        bpy.ops.object.light_add(type="AREA", location=loc); l = bpy.context.object
        l.data.energy = energy; l.data.size = size; l.data.color = color
        l.rotation_euler = (Vector((0, 0, 2.4)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam; cam.data.lens = 55
    # Maßfigur: 1,80 m großer Mensch als Stab, damit die Größe lesbar ist
    cyl(None, "rubber", .22, 1.8, (-3.2, -.6, .9), bevel=.05, verts=16, name="massfigur")
    for name, pos in (("seite", (15, -.3, 2.6)), ("vorn", (0, -15, 2.6)), ("schraeg", (-9.5, -11.5, 4.6)), ("hinten", (8.5, 12, 4.2))):
        cam.location = pos
        cam.rotation_euler = (Vector((0, 0, 2.35)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(OUT / f"waechter-{name}.png")
        bpy.ops.render.render(write_still=True)
        print("BILD", sc.render.filepath)


# ---------------------------------------------------------------- Spieldatei
def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def game_mesh(src, name):
    """Alle Netze und Kabel eines Gelenks zu einem Netz im Gelenk-Raum, mit UV und Eckfarben."""
    dg = bpy.context.evaluated_depsgraph_get()
    names = list(M)
    bm = bmesh.new()
    for o in bpy.data.objects[src].children:
        if o.type not in ("MESH", "CURVE"):
            continue
        tmp = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        tmp.transform(o.matrix_local)
        n = len(bm.faces)
        bm.from_mesh(tmp)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n:]:
            f.material_index = names.index(o.material_slots[0].material.name)
        bpy.data.meshes.remove(tmp)
    bm.normal_update()
    tree = BVHTree.FromBMesh(bm)
    # Verdeckung je Punkt: fünf Strahlen in die Halbkugel, nahe Treffer dunkeln ab (Schmutz sammelt sich in Ecken)
    occl = {}
    for v in bm.verts:
        nrm = v.normal
        t1 = nrm.orthogonal().normalized(); t2 = nrm.cross(t1)
        hit = 0
        for d in (nrm, nrm + t1 * .9, nrm - t1 * .9, nrm + t2 * .9, nrm - t2 * .9):
            r = tree.ray_cast(v.co + nrm * .012, d.normalized(), .4)
            if r[0] is not None:
                hit += 1 - r[3] / .4
        occl[v.index] = hit / 5
    uv = bm.loops.layers.uv.new("UVMap"); col = bm.loops.layers.float_color.new("Color")
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        a, b = [i for i in range(3) if i != ax]
        # Schmale Fläche mit gewölbter Kante = Fase: dort ist der Lack ab
        thin = not LOW and f.calc_area() / max(f.calc_perimeter(), 1e-6) < .022 and any(e.is_manifold and e.calc_face_angle_signed(0) > .25 for e in f.edges)
        for l in f.loops:
            co = l.vert.co
            l[uv].uv = (co[a] * .5, co[b] * .5)
            c = .62 * (.88 + .12 * noise.noise(co * .6))
            if thin:
                c += (1 - c) * smooth(-.15, .25, noise.noise(co * 2.3))
            o = occl[l.vert.index]
            rgb = Vector((c, c * (1 - .28 * o), c * (1 - .5 * o))) * (1 - .55 * o)
            mud = {"foot": 1 - co.z / .5, "ankle": .55, "shin": .6 * smooth(SHIN * .55, SHIN, co.z)}.get(name, 0)
            mud = max(0, min(1, mud)) * (.7 + .3 * noise.noise(co * 3))
            rgb = rgb.lerp(Vector((.3, .25, .2)), mud)
            l[col] = (*rgb, 1)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for k in names:
        me.materials.append(M[k])
    me.color_attributes.active_color = me.color_attributes["Color"]; me.color_attributes.render_color_index = 0
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o


if "--export" in ARGS:
    target = ARGS[ARGS.index("--export") + 1]
    keep = [game_mesh(src, name) for src, name in (("body", "body"), ("sensor", "sensor"), ("hip_-1", "hip"), ("thigh_-1", "thigh"), ("knee_-1", "knee"), ("shin_-1", "shin"), ("ankle_-1", "ankle"), ("foot_-1", "foot"))]
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o, do_unlink=True)
    for o in keep:  # erst jetzt sind die Namen der Gelenk-Leerobjekte frei
        o.name = o.data.name
    bpy.ops.export_scene.gltf(filepath=target, export_format="GLB", export_yup=True, export_apply=False, export_vertex_color="ACTIVE", export_animations=False)
    print("EXPORT", target, sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in keep), "Flächen")
