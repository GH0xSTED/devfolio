"""Exports the sandbox toys from Slowdoku's art script as GLB files.
Run: Blender -b -P tools/export-toys.py -- <path to slowdoku_art.py> <output folder>"""
import bpy, sys, math
art, out = sys.argv[sys.argv.index("--")+1:][:2]
argv, sys.argv = sys.argv, ["x", "--"]
ns = {"__file__": art, "__name__": "art"}
exec(compile(open(art).read(), art, "exec"), ns)
sys.argv = argv
def ball(name, loc, scl, m, parent=None, rot=(0,0,0)):
    big = max(scl); n = 36 if big > .35 else 22 if big > .15 else 12 if big > .05 else 8
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=max(6, n*5//8), radius=1)
    o = bpy.context.object; o.name = name; o.location = loc; o.scale = scl; o.rotation_euler = rot
    o.data.materials.append(m); o.parent = parent; return ns["smooth"](o)
ns["ball"] = ball; ns["FINE"] = (96, 36)
def turtle():
    t = ns["Turtle"](5, 1.0); t.pose(pitch=-6); t.root.location = (0, 0, .1)
make = {"turtle": turtle, "crab": lambda: (ns["crab"](), setattr(bpy.data.objects["crab"], "scale", (1,1,1)))}
for n in ["castle", "starfish", "clam", "chest"]: make[n] = lambda n=n: ns["decor"](n)
for n in ["bucket", "ball"]: make[n] = lambda n=n: ns["decor2"](n)
for name, fn in make.items():
    ns["reset"]()
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]: bpy.data.objects.remove(o)
    fn(); bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    objs = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE")]
    for o in objs:
        if o.type == "CURVE": o.data.bevel_resolution = 2
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for o in list(bpy.context.selected_objects):
        if o.data.users > 1: o.data = o.data.copy()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    me = bpy.context.object.data
    print("COLOURS", name, [(c.name, c.domain, c.data_type) for c in me.color_attributes])
    bpy.ops.export_scene.gltf(filepath=f"{out}/{name}.glb", export_format="GLB", use_selection=True, export_apply=True, export_vertex_color="MATERIAL", export_all_vertex_colors=True, export_texcoords=False)
    print("TOY", name, len(bpy.context.object.data.polygons), [round(x,2) for x in bpy.context.object.dimensions])
