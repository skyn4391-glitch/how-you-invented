#!/usr/bin/env python3
"""Blender renderer for the Mai Linhi 60-second Short.

Run headless:
    blender -b --python blender/mai_short.py -- --glb engine/assets/linh.glb \
        --start 0 --end 1800 --out out/mai --res 100

The scene is a bright stylised diorama: a sunny sidewalk with storefronts, a phone on a tripod, two dancers, the
two men who walk into the shot and the bystander who pushes one back; then a cyan studio cyclorama for the
explainer beats. Mai Linhi is the Vietnamese cast body, dressed with stockings, high-heeled boots, a LorrieEX top
and skirt, and integrated 3D watermark signs. Every frame is posed procedurally, so no external animation files
are needed; the narration, captions, music and effects are added by ffmpeg and scripts/timeline_audio.py.
"""
import bpy
import math
import os
import sys
import time
import pathlib
from mathutils import Vector, Euler, Quaternion

# ---------- arguments
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default
GLB = arg('--glb', 'engine/assets/linh.glb')
START = int(arg('--start', '0'))
END = int(arg('--end', '1800'))
OUT = arg('--out', 'out/mai')
RES = int(arg('--res', '100'))
SAMPLES = int(arg('--samples', '12'))
FPS = 30
SX = 40.0                 # the studio set sits far from the street set
SHOT_TIMES = [0.0, 4.0, 5.5, 7.2, 11.8, 15.2, 20.4, 24.2, 27.2, 32.1, 37.8, 43.5, 48.6, 52.9, 57.2, 60.0]

os.makedirs(OUT, exist_ok=True)

# ---------- helpers
def srgb(hexcol):
    h = hexcol.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    def lin(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b))

def material(name, hexcol, rough=0.5, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*srgb(hexcol), 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        try:
            bsdf.inputs['Emission Color'].default_value = (*srgb(hexcol), 1)
            bsdf.inputs['Emission Strength'].default_value = emit
        except Exception:
            pass
    return m

def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    if parent:
        e.parent = parent
    e.location = loc
    return e

def parent_keep(obj, parent):
    bpy.context.view_layer.update()
    mw = obj.matrix_world.copy()
    obj.parent = parent
    obj.matrix_world = mw
    bpy.context.view_layer.update()
    return obj

def box(name, dims, loc, mat, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = name
    if parent:
        o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    o.scale = dims
    if mat:
        o.data.materials.append(mat)
    return o

def sphere(name, radii, loc, mat, parent=None, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(8, seg // 2), radius=1)
    o = bpy.context.active_object
    o.name = name
    if parent:
        o.parent = parent
    o.location = loc
    o.scale = radii
    if mat:
        o.data.materials.append(mat)
    return o

def cone(name, r1, r2, depth, loc, mat, parent=None, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth)
    o = bpy.context.active_object
    o.name = name
    if parent:
        o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    if mat:
        o.data.materials.append(mat)
    return o

def beam(name, p_bottom, p_top, r_bottom, r_top, mat, parent=None):
    p1, p2 = Vector(p_bottom), Vector(p_top)
    d = p2 - p1
    L = max(0.001, d.length)
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=r_bottom, radius2=r_top, depth=L)
    o = bpy.context.active_object
    o.name = name
    if parent:
        o.parent = parent
    o.location = (p1 + p2) / 2
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    if mat:
        o.data.materials.append(mat)
    return o

def text(name, body, size, loc, mat, parent=None, rot=(math.pi / 2, 0, 0), align='CENTER'):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.extrude = 0.004
    o = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    o.location = loc
    o.rotation_euler = rot
    cu.materials.append(mat)
    return o

def descendants(root):
    out = []
    for c in root.children:
        out.append(c)
        out.extend(descendants(c))
    return out

def set_visible(root, visible):
    for o in [root] + descendants(root):
        if o.type not in ('EMPTY',):
            o.hide_render = not visible
            o.hide_viewport = not visible

# ---------- render setup
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.15
scene.cycles.max_bounces = 2
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.cycles.transmission_bounces = 1
scene.cycles.transparent_max_bounces = 2
scene.render.resolution_x = 1080
scene.render.resolution_y = 1920
scene.render.resolution_percentage = RES
scene.render.fps = FPS
scene.render.image_settings.file_format = 'PNG'
scene.render.use_persistent_data = True
try:
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass

# world: bright cyan-blue sky and fill
world = bpy.data.worlds.new('World')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = (*srgb('#69C1DE'), 1)
bg.inputs['Strength'].default_value = 1.05

def add_sun(name, rot, energy, color):
    ld = bpy.data.lights.new(name, 'SUN')
    ld.energy = energy
    ld.angle = math.radians(8)
    ld.color = srgb(color)
    o = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(o)
    o.rotation_euler = rot
    return o

add_sun('KeySun', (math.radians(52), 0, math.radians(-36)), 3.2, '#FFE8C9')
add_sun('RimSun', (math.radians(63), 0, math.radians(150)), 1.1, '#8ED6FF')

def add_area(name, loc, energy, size, color):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy
    ld.size = size
    ld.color = srgb(color)
    o = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (0, 0, 0)
    return o

# ---------- materials
M_CONCRETE = material('Concrete', '#A7A8A0', 0.82)
M_PAVEMENT = material('Pavement', '#C4C1B6', 0.78)
M_ROAD = material('Road', '#3B4048', 0.65)
M_LINE = material('Line', '#F2E9CE', 0.6, emit=0.1)
M_WALL_CREAM = material('CreamWall', '#F3D7B2', 0.7)
M_WALL_CORAL = material('CoralWall', '#E8907D', 0.65)
M_WALL_TEAL = material('TealWall', '#61B3B5', 0.65)
M_WALL_YELLOW = material('YellowWall', '#F2C256', 0.65)
M_GLASS = material('Glass', '#233B4A', 0.12, 0.3)
M_WOOD = material('Wood', '#8D6240', 0.65)
M_METAL = material('Metal', '#3A4048', 0.35, 0.7)
M_BLACK = material('Black', '#12141A', 0.36)
M_GOLD = material('Gold', '#F0BE62', 0.25, 0.78)
M_WHITE = material('White', '#F4EFE6', 0.6)
M_CYAN_FLOOR = material('CyanFloor', '#45AFCF', 0.3)
M_CYAN_WALL = material('CyanWall', '#6BC3DC', 0.52)
M_SKIN = material('MannequinSkin', '#D5A47E', 0.55)
M_HAIR = material('HairBlack', '#191410', 0.35, 0)
M_HAIR_BROWN = material('HairBrown', '#5A3522', 0.4)
M_PINK = material('PinkSatin', '#F05B8B', 0.28)
M_RED = material('RedLeather', '#B52235', 0.3)
M_STOCK = material('StockingBlack', '#15151B', 0.22)
M_GREY = material('HoodieGrey', '#5D6B73', 0.75)
M_GREY_D = material('HoodieDark', '#343C42', 0.78)
M_DENIM = material('Denim', '#4A6B86', 0.75)
M_GREEN = material('GreenGlow', '#58D68D', 0.4, emit=0.8)
M_SIGN = material('SignGlow', '#FFE9A6', 0.25, emit=1.4)
M_SIGN_RED = material('SignPink', '#FF7A9A', 0.25, emit=1.2)
M_HUD = material('HudWhite', '#FFFFFF', 0.2, emit=2.2)
M_HUD_CYAN = material('HudCyan', '#B8F1FF', 0.2, emit=2.2)

# ---------- street set
street_root = empty('StreetRoot', (0, 0, 0))
# pavement
box('Sidewalk', (16, 10, 0.12), (0, 1.0, -0.06), M_PAVEMENT, street_root)
# pavement seams
for i in range(-6, 7):
    box('Seam', (0.025, 9.0, 0.012), (i * 1.2, 1.0, 0.006), M_CONCRETE, street_root)
for j in range(-3, 5):
    box('SeamY', (15.0, 0.025, 0.012), (0, j * 1.1, 0.006), M_CONCRETE, street_root)
# road and curb behind camera side (visible in high shots)
box('Road', (16, 2.2, 0.10), (0, -4.2, -0.09), M_ROAD, street_root)
for k in range(-5, 6):
    box('Lane', (0.55, 0.08, 0.012), (k * 1.4, -4.2, -0.02), M_LINE, street_root)
box('Curb', (16, 0.16, 0.20), (0, -3.15, 0.02), M_CONCRETE, street_root)
# storefront row at the back
buildings = [(-4.9, 2.8, 4.6, M_WALL_CREAM, '#6E4A2D'), (-1.9, 2.6, 5.4, M_WALL_CORAL, '#5A2B2F'),
             (1.1, 2.7, 4.9, M_WALL_TEAL, '#1E3C46'), (4.1, 2.8, 5.6, M_WALL_YELLOW, '#4C3A22')]
for k, (bx, bw, bh, wall, trim) in enumerate(buildings):
    box('Building', (bw, 1.8, bh), (bx, 5.7, bh / 2 - 0.05), wall, street_root)
    # windows
    for wx in (-bw * 0.28, bw * 0.28):
        for wz in (bh * 0.48, bh * 0.76):
            box('Window', (bw * 0.30, 0.06, bh * 0.20), (bx + wx, 4.77, wz), M_GLASS, street_root)
    box('Door', (bw * 0.25, 0.08, 1.35), (bx, 4.75, 0.68), M_WOOD, street_root)
    box('Awning', (bw * 0.9, 0.35, 0.12), (bx, 4.45, 2.25), material('Awning' + str(k), trim, 0.5), street_root,
        rot=(math.radians(10), 0, 0))
# LorrieEX signs on the storefronts (watermark on objects)
text('StreetSignMain', 'LorrieEX', 0.52, (1.1, 4.72, 3.15), M_SIGN, street_root)
text('StreetSignLeft', 'LorrieEX', 0.34, (-1.9, 4.72, 3.35), M_SIGN_RED, street_root)
text('StreetSignRight', 'STUDIO', 0.30, (4.1, 4.72, 2.85), M_SIGN, street_root)
# lamp, plants, bench
box('LampPost', (0.12, 0.12, 4.2), (-3.6, 1.8, 2.1), M_METAL, street_root)
sphere('LampGlobe', (0.26, 0.26, 0.34), (-3.6, 1.8, 4.32), M_SIGN, street_root)
for px, py in [(-2.9, 2.3), (3.1, 2.5), (4.6, 1.8)]:
    cone('Pot', 0.25, 0.20, 0.44, (px, py, 0.22), M_WOOD, street_root)
    sphere('Plant', (0.42, 0.42, 0.55), (px, py, 0.82), material('Leaf' + str(px), '#58A45C', 0.6), street_root)
box('BenchSeat', (1.7, 0.42, 0.10), (3.3, 1.0, 0.45), M_WOOD, street_root)
box('BenchBack', (1.7, 0.09, 0.55), (3.3, 1.23, 0.73), M_WOOD, street_root)
# phone on tripod
tripod_x, tripod_y = -1.15, -1.05
for dx, dy in [(-0.22, -0.18), (0.22, -0.18), (0, 0.24)]:
    beam('TripodLeg', (tripod_x + dx, tripod_y + dy, 0.02), (tripod_x, tripod_y, 1.28), 0.016, 0.012, M_BLACK, street_root)
box('Phone', (0.20, 0.035, 0.36), (tripod_x, tripod_y - 0.03, 1.43), M_BLACK, street_root)
sphere('PhoneLens', (0.045, 0.025, 0.045), (tripod_x - 0.045, tripod_y - 0.058, 1.50), M_GLASS, street_root)
sphere('PhoneLed', (0.013, 0.010, 0.013), (tripod_x + 0.055, tripod_y - 0.058, 1.57), material('LedRed', '#FF2D2D', 0.25, emit=4), street_root)
text('PhoneMark', 'LorrieEX', 0.045, (tripod_x, tripod_y - 0.062, 1.31), M_SIGN, street_root)
# a tote bag and a small shoebox with the LorrieEX mark as set watermarks
box('ToteBag', (0.42, 0.16, 0.46), (2.15, 0.55, 0.24), material('Tote', '#E6D2A8', 0.8), street_root)
text('ToteMark', 'LorrieEX', 0.10, (2.15, 0.46, 0.25), M_SIGN_RED, street_root)
box('Shoebox', (0.52, 0.34, 0.22), (-2.3, 0.8, 0.11), material('Box', '#EE8B9A', 0.65), street_root)
text('BoxMark', 'LorrieEX', 0.10, (-2.3, 0.62, 0.12), M_SIGN, street_root)
# glowing walkway boundary for the rule shot
box('ClearLane', (2.4, 5.4, 0.012), (0, 1.0, 0.012), material('LaneGlow', '#6BE6A1', 0.4, emit=0.6), street_root)
street_root['ClearLane'] = 1

# ---------- studio set
studio_root = empty('StudioRoot', (SX, 0, 0))
box('StudioFloor', (14, 14, 0.10), (0, 0, -0.05), M_CYAN_FLOOR, studio_root)
box('StudioWall', (14, 0.12, 9.0), (0, 5.4, 4.2), M_CYAN_WALL, studio_root)
# curved-looking corners: tall rounded columns
for sx in (-3.4, 3.4):
    cone('CycRib', 0.42, 0.42, 8.6, (sx, 4.9, 4.0), M_CYAN_WALL, studio_root)
# glass tabletop
cone('StudioTable', 1.15, 1.15, 0.07, (0, 0.7, 0.91), material('TableTop', '#3CAFCB', 0.22), studio_root, verts=48)
cone('StudioPedestal', 0.25, 0.38, 0.9, (0, 0.7, 0.45), M_CYAN_WALL, studio_root, verts=24)
text('StudioBrand', 'LorrieEX', 0.50, (2.4, 5.28, 4.35), M_SIGN, studio_root)
# studio explainer texts, shown one at a time
studio_texts = {}
for key, body, size, loc, mat in [
    ('counter', '12.4M VIEWS', 0.62, (0, 5.28, 2.95), M_HUD),
    ('quote', '"GROWN 5 YEAR OLDS"', 0.42, (0, 5.28, 3.5), M_HUD),
    ('respectful', 'MOST WERE RESPECTFUL', 0.34, (0, 5.28, 3.45), M_HUD_CYAN),
    ('boundary', 'PUBLIC SPACE ≠ NO BOUNDARIES', 0.33, (0, 5.28, 3.35), M_HUD),
    ('space', 'RESPECT THE SPACE', 0.56, (0, 5.28, 3.4), M_HUD),
]:
    studio_texts[key] = text('StudioText_' + key, body, size, loc, mat, studio_root)

# ---------- Mai Linhi (the Vietnamese cast body, dressed here)
mai_root = empty('MaiRoot', (0, 0, 0))
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=GLB)
new_objs = [o for o in bpy.data.objects if o not in before]
for o in new_objs:
    if any(k in o.name.lower() for k in ('suit', 'shoes')):
        o.hide_render = True
        o.hide_viewport = True

def world_bbox(objs):
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type != 'MESH': continue
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c)
            lo.x, lo.y, lo.z = min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)
            hi.x, hi.y, hi.z = max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)
    return lo, hi

bpy.context.view_layer.update()
lo, hi = world_bbox([o for o in new_objs if o.type == 'MESH'])
cx, cy, minz = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z
arm = next((o for o in new_objs if o.type == 'ARMATURE'), None)
# move the top-level imported objects so the character stands on the origin
for o in new_objs:
    if o.parent is None:
        o.location = (o.location.x - cx, o.location.y - cy, o.location.z - minz)
bpy.context.view_layer.update()
# face the camera (-Y)
fwd = Vector((0, 1, 0))
if arm:
    try:
        def bone_w(n): return arm.matrix_world @ arm.data.bones[n].head_local
        feet = [b for b in arm.data.bones if b.name.startswith('foot.')]
        toes = [b for b in arm.data.bones if b.name.startswith('toe')]
        if feet and toes:
            f = arm.matrix_world @ feet[0].head_local
            t = arm.matrix_world @ toes[0].head_local
            d = Vector((t.x - f.x, t.y - f.y, 0))
            if d.length > 0.01: fwd = d.normalized()
    except Exception as e:
        print('facing fallback', e)
theta = -math.pi / 2 - math.atan2(fwd.y, fwd.x)
for o in new_objs:
    if o.parent is None:
        mw = o.matrix_world.copy(); o.parent = mai_root; o.matrix_world = mw
mai_root.rotation_euler.z = theta
bpy.context.view_layer.update()
lo, hi = world_bbox([o for o in new_objs if o.type == 'MESH'])
H = max(0.5, hi.z - lo.z)
print('Mai bbox raw', lo, hi, 'H', H, 'theta', theta)
# the MPFB export arrives about 1.52x real size; bring Mai Linhi to her 1.62 m height so the camera targets,
# the mannequins and the outfit measurements all agree
if H > 2.05 or H < 1.35:
    factor = 1.62 / H
    mai_root.scale = (factor, factor, factor)
    bpy.context.view_layer.update()
    lo, hi = world_bbox([o for o in new_objs if o.type == 'MESH'])
    H = max(0.5, hi.z - lo.z)
    print('Mai bbox scaled', lo, hi, 'H', H)

# bring the arms down from the MakeHuman rest A-pose to a confident standing pose
if arm:
    try:
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode='POSE')
        for side, angle in (('L', 0.85), ('R', -0.85)):
            pb = arm.pose.bones.get('upperarm01.' + side) or arm.pose.bones.get('upperarm01' + side)
            if pb is None:
                continue
            axis_arm = (arm.matrix_world.to_3x3().inverted() @ Vector((0, 1, 0))).normalized()
            axis_local = (pb.bone.matrix_local.to_3x3().inverted() @ axis_arm).normalized()
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = Quaternion(axis_local, angle)
        bpy.context.view_layer.update()
        bpy.ops.object.mode_set(mode='OBJECT')
    except Exception as e:
        print('arm pose skipped', e)

# outfit pieces, built in the character's current space (-Y forward) and parented to MaiRoot
def bw(name):
    if arm and name in arm.data.bones:
        return arm.matrix_world @ arm.data.bones[name].head_local
    return Vector((0, 0, H * 0.5))

def bone_lr(prefix, side):
    for n in (prefix + '.' + side, prefix + side, prefix + '_' + side):
        if arm and n in arm.data.bones:
            return bw(n)
    return None

# build outfit pieces in world space and parent them to MaiRoot without moving them
outfit = []
hip_z = 0.52 * H; chest_z = 0.735 * H; waist_z = 0.60 * H
# skirt: a short flared satin skirt with the LorrieEX mark
sk_top, sk_bot = waist_z + 0.01 * H, waist_z - 0.21 * H
skirt_r_top, skirt_r_bot = 0.088 * H, 0.125 * H
sk = cone('MaiSkirt', skirt_r_bot, skirt_r_top, sk_top - sk_bot, (0, 0, (sk_top + sk_bot) / 2), M_BLACK, None, verts=36)
sk.scale.y = 0.80
parent_keep(sk, mai_root)
outfit.append(sk)
skirt_mark = text('MaiSkirtMark', 'LorrieEX', 0.030 * H, (0, -skirt_r_bot * 0.80 - 0.012, sk_bot + 0.045),
                  M_SIGN, None)
parent_keep(skirt_mark, mai_root)
outfit.append(skirt_mark)
# crop top
top = cone('MaiTop', 0.080 * H, 0.096 * H, 0.145 * H, (0, 0, chest_z), M_PINK, None, verts=32)
top.scale.y = 0.80
parent_keep(top, mai_root)
outfit.append(top)
top_mark = text('MaiTopMark', 'LorrieEX', 0.026 * H, (0, -0.096 * H * 0.80 - 0.010, chest_z + 0.010),
                M_SIGN, None)
parent_keep(top_mark, mai_root)
outfit.append(top_mark)
# stockings and high-heeled boots: one each side
for side in ('L', 'R'):
    hip = bone_lr('upperleg01', side) or Vector((-0.055 * H, 0, hip_z)) if side == 'L' else (bone_lr('upperleg01', side) or Vector((0.055 * H, 0, hip_z)))
    ankle = bone_lr('foot', side) or Vector((hip.x, 0, 0.06 * H))
    top_p = Vector((hip.x, hip.y, hip_z + 0.01 * H))
    bot_p = Vector((ankle.x, ankle.y, 0.045 * H))
    st = beam('MaiStocking' + side, bot_p, top_p, 0.028 * H, 0.047 * H, M_STOCK, None)
    parent_keep(st, mai_root); outfit.append(st)
    # boot shaft
    sh = beam('MaiBootShaft' + side, Vector((bot_p.x, bot_p.y, 0.02 * H)), Vector((bot_p.x, bot_p.y, 0.21 * H)),
              0.030 * H, 0.033 * H, M_BLACK, None)
    parent_keep(sh, mai_root); outfit.append(sh)
    # foot / toe box
    foot = box('MaiBootFoot' + side, (0.072 * H, 0.165 * H, 0.050 * H), (bot_p.x, bot_p.y - 0.047 * H, 0.062 * H), M_BLACK, None)
    parent_keep(foot, mai_root); outfit.append(foot)
    # stiletto heel
    heel = cone('MaiHeel' + side, 0.007 * H, 0.011 * H, 0.072 * H, (bot_p.x, bot_p.y + 0.016 * H, 0.036 * H), M_RED,
                None, verts=12)
    parent_keep(heel, mai_root); outfit.append(heel)
    # red sole flash
    sole = box('MaiSole' + side, (0.074 * H, 0.162 * H, 0.011 * H), (bot_p.x, bot_p.y - 0.047 * H, 0.030 * H), M_RED, None)
    parent_keep(sole, mai_root); outfit.append(sole)
# if the imported hair has a material, darken it slightly
for o in new_objs:
    if o.type == 'MESH' and any(k in o.name.lower() for k in ('hair', 'long', 'pony', 'bob')):
        try:
            o.data.materials.clear(); o.data.materials.append(M_HAIR)
        except Exception:
            pass

# ---------- simplified background people (all adults in feminine styling; the two blockers are dark silhouettes)
def make_person(name, outfit_top, outfit_bottom, hair_mat, height=1.58, male=False, stockings=True):
    root = empty(name, (0, 0, 0))
    h = height
    for sx in (-0.072 * h, 0.072 * h):
        if male:
            beam(name + 'Leg', (sx, 0.01, 0.03 * h), (sx * 0.9, 0, 0.50 * h), 0.042 * h, 0.054 * h, M_GREY_D, root)
        else:
            beam(name + 'Leg', (sx, 0.01, 0.03 * h), (sx * 0.9, 0, 0.52 * h), 0.026 * h, 0.042 * h,
                 M_STOCK if stockings else M_SKIN, root)
            box(name + 'Boot', (0.062 * h, 0.15 * h, 0.045 * h), (sx, -0.045 * h, 0.052 * h), M_BLACK, root)
            cone(name + 'Heel', 0.007 * h, 0.010 * h, 0.060 * h, (sx, 0.015 * h, 0.034 * h), M_RED, root, verts=10)
    if male:
        box(name + 'Torso', (0.33 * h, 0.20 * h, 0.52 * h), (0, 0, 0.76 * h), outfit_top, root)
    else:
        cone(name + 'Skirt', 0.125 * h, 0.082 * h, 0.24 * h, (0, 0, 0.47 * h), outfit_bottom, root, verts=24)
        cone(name + 'Top', 0.072 * h, 0.090 * h, 0.15 * h, (0, 0, 0.70 * h), outfit_top, root, verts=24)
        for sx in (-0.135 * h, 0.135 * h):
            beam(name + 'Arm', (sx, 0, 0.52 * h), (sx * 1.04, 0, 0.77 * h), 0.022 * h, 0.030 * h, M_SKIN, root)
    sphere(name + 'Head', (0.072 * h, 0.075 * h, 0.092 * h), (0, 0, 0.91 * h), M_SKIN, root)
    if male:
        sphere(name + 'Hair', (0.076 * h, 0.078 * h, 0.05 * h), (0, 0.01 * h, 0.98 * h), hair_mat, root)
    else:
        sphere(name + 'Hair', (0.082 * h, 0.085 * h, 0.15 * h), (0, 0.035 * h, 0.88 * h), hair_mat, root)
    return root

dancer_a = make_person('DancerA', M_PINK, M_BLACK, M_HAIR, 1.66, False)
dancer_b = make_person('DancerB', M_WHITE, M_RED, M_HAIR_BROWN, 1.63, False)
bystander = make_person('Bystander', material('BysTop', '#F2C752', 0.5), M_DENIM, M_HAIR_BROWN, 1.64, False, stockings=False)
man1 = make_person('Man1', M_GREY, M_GREY_D, material('ManHair1', '#34322F', 0.7), 1.78, True)
man2 = make_person('Man2', M_GREY_D, M_GREY, material('ManHair2', '#4D4A45', 0.7), 1.74, True)
actors = {'dancer_a': dancer_a, 'dancer_b': dancer_b, 'bystander': bystander, 'man1': man1, 'man2': man2}
for root in actors.values():
    root['base_rz'] = 0.0
    set_visible(root, False)

# ---------- camera
cam_data = bpy.data.cameras.new('Camera')
cam_data.lens = 35
cam_data.sensor_fit = 'VERTICAL'
cam_data.dof.use_dof = True
cam_data.dof.aperture_fstop = 2.2
cam = bpy.data.objects.new('Camera', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

# ---------- per-frame timeline
def lerp_vec(a, b, u):
    return Vector(a).lerp(Vector(b), max(0.0, min(1.0, u)))

def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)

def set_camera(pos, target, lens=35, fstop=2.2):
    cam.location = pos
    d = Vector(target) - Vector(pos)
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = d.to_track_quat('-Z', 'Y')
    cam_data.lens = lens
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = max(0.2, d.length)
    cam_data.dof.aperture_fstop = fstop

def show_studio_text(key=None):
    for k, o in studio_texts.items():
        o.hide_render = (k != key)
        o.hide_viewport = (k != key)

def set_actor(root, pos, rot_z=0.0, visible=True):
    root.hide_render = False
    root.hide_viewport = False
    root.location = pos
    root.rotation_euler.z = rot_z
    set_visible(root, visible)

def dance(actor, t, base, amp=0.10, freq=1.35, phase=0.0):
    sway = math.sin(2 * math.pi * freq * t + phase) * amp
    bob = abs(math.sin(2 * math.pi * freq * 0.5 * t + phase)) * amp * 0.18
    rz = actor.get('base_rz', 0.0)
    actor.location = (base[0] + sway, base[1] + 0.025 * math.sin(2 * math.pi * freq * 0.7 * t + phase), base[2] + bob)
    actor.rotation_euler = (0.0, 0.05 * math.sin(2 * math.pi * freq * t + phase),
                            rz + 0.06 * math.sin(2 * math.pi * freq * 0.5 * t + phase))

# Mai root base rotation after the import centering
MAI_RZ = mai_root.rotation_euler.z
mai_root['base_rz'] = MAI_RZ

def frame_setup(t):
    # defaults
    street_on, studio_on = True, False
    for k in studio_texts: studio_texts[k].hide_render = True
    set_visible(street_root, True)
    set_visible(studio_root, False)
    for root in actors.values(): set_visible(root, False)
    for o in outfit: o.hide_render = False
    # Mai base
    mai_root.rotation_euler = (0, 0, MAI_RZ)
    mai_root.location = (0, 0.25, 0)
    lane_visible = False

    if t < 4.0:                         # 0: street establishing, crane down to the crew
        u = ease(t / 4.0)
        set_camera(lerp_vec((5.6, -6.8, 4.5), (2.3, -4.3, 2.1), u), lerp_vec((0.0, 0.8, 1.15), (0.0, 0.4, 1.15), u), 32 + 6 * u, 3.2)
        dance(mai_root, t, (0, 0.25, 0), 0.10, 1.35)
        set_actor(dancer_a, (0, 0, 0), 0); set_visible(dancer_a, True); dance(dancer_a, t, (-1.35, 0.55, 0), 0.08, 1.35, 1.0); set_visible(dancer_a, True)
        set_actor(dancer_b, (0, 0, 0), 0); set_visible(dancer_b, True); dance(dancer_b, t, (1.35, 0.55, 0), 0.08, 1.35, 2.0); set_visible(dancer_b, True)
    elif t < 5.5:                       # 4: macro on the tripod phone watermark
        u = ease((t - 4.0) / 1.5)
        set_camera(lerp_vec((-0.55, -2.55, 1.55), (-0.85, -2.15, 1.48), u), (-1.15, -1.05, 1.43), 85, 1.8)
        dance(mai_root, t, (0, 0.25, 0), 0.07, 1.35)
    elif t < 7.2:                       # 5: whip-like rise from the phone to Mai's face
        u = ease((t - 5.5) / 1.7)
        set_camera(lerp_vec((-0.75, -2.4, 1.2), (0.0, -2.15, 1.45), u), lerp_vec((-0.9, -1.0, 1.3), (0.0, 0.15, 1.42), u), 55, 2.0)
        dance(mai_root, t, (0, 0.25, 0), 0.07, 1.35)
    elif t < 11.8:                      # 7.2: dancers, walkway clear
        u = ease((t - 7.2) / 4.6)
        set_camera(lerp_vec((0.0, -4.1, 1.7), (-0.25, -3.4, 1.55), u), (0.0, 0.5, 1.25), 35, 2.6)
        dance(mai_root, t, (0, 0.25, 0), 0.11, 1.35)
        for root, base, ph in [(dancer_a, (-1.35, 0.55, 0), 1.0), (dancer_b, (1.35, 0.55, 0), 2.0)]:
            dance(root, t, base, 0.08, 1.35, ph); set_visible(root, True)
        # a couple of pedestrians far to the sides
    elif t < 15.2:                      # 11.8: the two men walk in
        u = ease((t - 11.8) / 3.4)
        set_camera(lerp_vec((3.6, -4.4, 1.15), (2.8, -3.6, 1.25), u), (-0.1, 0.4, 1.25), 28, 3.0)
        dance(mai_root, t, (0, 0.25, 0), 0.06, 1.35)
        for root, sx, ph in [(man1, -2.8, 0), (man2, 2.8, 1.2)]:
            set_visible(root, True)
            x = sx * (1 - 0.72 * u)
            root.location = (x, -0.25, 0.025 * abs(math.sin(t * 7 + ph)))
            root.rotation_euler = (0, 0, 0)
    elif t < 20.4:                      # 15.2: blocked — over the men's shoulders
        u = ease((t - 15.2) / 5.2)
        set_camera(lerp_vec((0.0, -3.5, 1.45), (0.0, -2.4, 1.42), u), (0.0, 0.45, 1.22), 45, 2.0)
        dance(mai_root, t, (0, 0.3, 0), 0.05, 1.2)
        for root, x in [(man1, -0.55), (man2, 0.55)]:
            set_visible(root, True); root.location = (x, -0.9, 0); root.rotation_euler = (0, 0, 0)
    elif t < 24.2:                      # 20.4: Mai medium orbit; the men loom at the sides
        u = ease((t - 20.4) / 3.8)
        ang = -0.7 + 1.1 * u
        set_camera((3.1 * math.sin(ang), -3.8 * math.cos(ang), 1.5), (0.0, 0.5, 1.25), 42, 2.0)
        dance(mai_root, t, (0, 0.3, 0), 0.09, 1.4)
        for root, x in [(man1, -1.7), (man2, 1.7)]:
            set_visible(root, True); root.location = (x, 0.25, 0)
    elif t < 27.2:                      # 24.2: one man steps into the centre, low angle
        u = ease((t - 24.2) / 3.0)
        set_camera(lerp_vec((-0.7, -2.9, 0.45), (0.25, -2.5, 0.55), u), (0.0, 0.25, 1.32), 27, 2.8)
        dance(mai_root, t, (0, 0.6, 0), 0.035, 1.2)
        set_visible(man1, True); man1.location = (0.02, -0.25 + 0.25 * u, 0); man1.rotation_euler = (0, 0, 0)
        set_visible(man2, True); man2.location = (-1.4, 0.7, 0)
    elif t < 32.1:                      # 27.2: the bystander pushes him back
        u = ease((t - 27.2) / 4.9)
        set_camera(lerp_vec((3.4, -4.5, 1.5), (2.4, -3.9, 1.4), u), (-0.1, 0.15, 1.12), 32, 2.6)
        dance(mai_root, t, (0, 0.65, 0), 0.025, 1.1)
        set_visible(man1, True); man1.location = (0.15 - 1.15 * max(0.0, (u - 0.42) / 0.58), 0.0, 0)
        man1.rotation_euler = (0, 0, 0)
        set_visible(bystander, True)
        bx = 2.4 - 2.05 * min(1.0, u / 0.42)
        bystander.location = (bx, -0.25, 0); bystander.rotation_euler = (0, 0, 0)
        set_visible(man2, True); man2.location = (-1.6, 0.7, 0)
    elif t < 37.8:                      # 32.1: studio — the clip blew up
        street_on = False; studio_on = True
        u = ease((t - 32.1) / 5.7)
        set_visible(studio_root, True); street_on = False
        set_visible(street_root, False)
        mai_root.location = (SX, 0.55, 0.0); mai_root.rotation_euler = (0, 0, MAI_RZ)
        dance(mai_root, t, (SX, 0.55, 0), 0.045, 0.9)
        set_camera(lerp_vec((SX - 2.4, -3.7, 1.7), (SX + 0.3, -2.8, 1.55), u), (SX, 0.6, 1.5), 36, 2.0)
        show_studio_text('counter')
    elif t < 43.5:                      # 37.8: studio — her reply, tight
        u = ease((t - 37.8) / 5.7)
        set_visible(street_root, False); set_visible(studio_root, True)
        mai_root.location = (SX, 0.45, 0.0); mai_root.rotation_euler = (0, 0, MAI_RZ)
        dance(mai_root, t, (SX, 0.45, 0), 0.025, 0.8)
        set_camera(lerp_vec((SX + 0.1, -2.6, 1.47), (SX + 0.05, -1.9, 1.47), u), (SX, 0.35, 1.43), 58, 1.9)
        show_studio_text('quote')
    elif t < 48.6:                      # 43.5: street overhead — walkway clear
        u = ease((t - 43.5) / 5.1)
        set_visible(street_root, True); set_visible(studio_root, False)
        set_camera(lerp_vec((0.0, -0.6, 7.2), (0.5, -0.2, 6.4), u), (0, 0.7, 0.0), 30, 3.4)
        dance(mai_root, t, (0, 0.25, 0), 0.08, 1.2)
        for root, base, ph in [(dancer_a, (-1.35, 0.55, 0), 1.0), (dancer_b, (1.35, 0.55, 0), 2.0)]:
            dance(root, t, base, 0.06, 1.2, ph); set_visible(root, True)
        # layer is visible as a green safety lane
        for o in descendants(street_root):
            if o.name.startswith('ClearLane'):
                o.hide_render = False
    elif t < 52.9:                      # 48.6: studio — public space rule
        u = ease((t - 48.6) / 4.3)
        set_visible(street_root, False); set_visible(studio_root, True)
        mai_root.location = (SX, 0.35, 0.0); mai_root.rotation_euler = (0, 0, MAI_RZ)
        dance(mai_root, t, (SX, 0.35, 0), 0.04, 1.0)
        ang = -0.5 + 0.9 * u
        set_camera((SX + 3.5 * math.sin(ang), -3.8 * math.cos(ang), 1.65), (SX, 0.45, 1.35), 38, 2.1)
        show_studio_text('boundary')
    elif t < 57.2:                      # 52.9: boundary on the street — the stranger stops
        u = ease((t - 52.9) / 4.3)
        set_visible(street_root, True); set_visible(studio_root, False)
        set_camera(lerp_vec((2.7, -3.8, 1.15), (1.8, -3.0, 1.2), u), (0.0, 0.15, 1.2), 34, 2.6)
        dance(mai_root, t, (0, 0.3, 0), 0.07, 1.3)
        set_visible(man1, True)
        man1.location = (0.45 - 1.35 * min(1.0, u * 1.4), -0.35, 0)  # walks in and stops at the ring
        # glowing boundary ring around Mai
        ring = bpy.data.objects.get('BoundaryRing')
        if ring is None:
            bpy.ops.mesh.primitive_torus_add(major_radius=0.95, minor_radius=0.025, major_segments=48, minor_segments=8)
            ring = bpy.context.active_object; ring.name = 'BoundaryRing'
            ring.location = (0, 0.3, 0.045); ring.data.materials.append(M_GREEN)
        ring.hide_render = False
    else:                               # 57.2: final hero pose
        u = ease((t - 57.2) / 2.8)
        set_camera(lerp_vec((0.4, -3.3, 1.55), (0.0, -4.5, 1.75), u), (0, 0.25, 1.25), 40, 2.4)
        dance(mai_root, t, (0, 0.25, 0), 0.045, 0.9)
        set_visible(studio_root, False); set_visible(street_root, True)
    # hide the boundary ring outside its beat
    ring = bpy.data.objects.get('BoundaryRing')
    if ring is not None:
        ring.hide_render = not (52.9 <= t < 57.2)
    # studio visibility for the storefront hint: use only the shot we selected
    # ensure the right set is visible (the blocks above toggled it, but keep a strict final guard)
    if street_on:
        pass
    # update camera-dependent things
    bpy.context.view_layer.update()

# verify objects in groups are hidden/shown as intended; keep clear lane only during its shot
for o in descendants(street_root):
    if o.name.startswith('ClearLane'):
        o.hide_render = True
street_root_objs = [o for o in descendants(street_root) if o.type in ('MESH', 'FONT', 'CURVE')]
studio_root_objs = [o for o in descendants(studio_root) if o.type in ('MESH', 'FONT', 'CURVE')]

# render loop
t0 = time.time()
for frame in range(START, END):
    scene.frame_set(frame)
    t = frame / FPS
    frame_setup(t)
    # hide set groups consistently: camera never sees the other set, but hide to save render time
    in_studio = 32.1 <= t < 37.8 or 37.8 <= t < 43.5 or 48.6 <= t < 52.9
    set_visible(street_root, not in_studio)
    set_visible(studio_root, in_studio)
    # the green clear-lane marker only belongs to the clear-walkway beat
    for o in descendants(street_root):
        if o.name.startswith('ClearLane'):
            o.hide_render = not (43.5 <= t < 48.6)
    if in_studio:
        for root in actors.values(): set_visible(root, False)
        if 32.1 <= t < 37.8:
            show_studio_text('counter')
        elif 37.8 <= t < 43.5:
            show_studio_text('quote')
        elif 48.6 <= t < 52.9:
            show_studio_text('boundary')
        else:
            show_studio_text(None)
    else:
        show_studio_text(None)
    # render still
    scene.render.filepath = os.path.join(OUT, f'frame_{frame:04d}.png')
    bpy.ops.render.render(write_still=True)
    if frame == START or (frame - START) % 10 == 0:
        print(f'RENDERED frame {frame} t={t:.2f}s elapsed={time.time() - t0:.1f}s', flush=True)
print('DONE', END - START, 'frames in', round(time.time() - t0, 1), 's')
