# Blender (bpy) ile: GLB'deki tum mesh'leri tek mesh nesnesine birlestirir (materyal slotlari korunur), donusumleri uygular, GLB olarak yazar.
import sys, bpy, mathutils
src, dst, mode = sys.argv[1], sys.argv[2], sys.argv[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
for o in bpy.data.objects: o.select_set(False)
# donusumleri uygula (ebeveynleri cozerek)
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
# bos nesneleri sil
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
if mode == 'character':
    ren = {'personnage': 'Body', 'pourtour': 'VisorRim', 'ecran': 'Visor', 'Material.001': 'Backpack'}
    for m in ob.data.materials:
        if m and m.name in ren: m.name = ren[m.name]
    # 1.2 m boy, ayaklar z=0, govde ortasi x=y=0 (Blender Z-up)
    vs = [ob.matrix_world @ v.co for v in ob.data.vertices]
    zmin = min(v.z for v in vs); zmax = max(v.z for v in vs)
    bi = [i for i, m in enumerate(ob.data.materials) if m and m.name == 'Body'][0]
    bv = set()
    for p in ob.data.polygons:
        if p.material_index == bi: bv.update(p.vertices)
    bx = [ob.data.vertices[i].co.x for i in bv]; by = [ob.data.vertices[i].co.y for i in bv]
    cx = (min(bx) + max(bx)) / 2; cy = (min(by) + max(by)) / 2
    s = 1.2 / (zmax - zmin)
    for v in ob.data.vertices:
        v.co = mathutils.Vector(((v.co.x - cx) * s, (v.co.y - cy) * s, (v.co.z - zmin) * s))
    ob.name = ob.data.name = 'SM_Crewmate'
else:
    ob.name = ob.data.name = 'SM_Skeld'
ob.location = (0, 0, 0)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=False, export_apply=True,
                          export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False)
print('COMBINED', mode, ob.name, 'mats', [m.name for m in ob.data.materials], 'verts', len(ob.data.vertices), 'dims', tuple(round(x, 3) for x in ob.dimensions))
