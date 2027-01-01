"""Retire le grain de la lumière calculée, avec le débruiteur intégré à Blender.  python debruiter.py LUMIERE.npy SORTIE.npy"""
import os, sys
import bpy
import numpy as np

a = np.nan_to_num(np.load(sys.argv[1]).astype('float32'))
N = a.shape[0]
# Les points cachés (sous une moulure, un socle) et leurs voisins, à demi cachés, prennent la valeur des points
# éclairés les plus proches : sinon leur noir bave, et le débruiteur prend le grain pour un motif.
voisins = ((0, 1), (0, -1), (1, 0), (-1, 0))
utile = a.sum(2) > 0
plein = utile & np.all([np.roll(utile, d, (0, 1)) for d in voisins], 0)


def combler(b, p, tours):
    b, p = b * p[..., None], p.astype('float32')
    for _ in range(tours):
        sb = sum(np.roll(b, d, (0, 1)) for d in voisins)
        sp = sum(np.roll(p, d, (0, 1)) for d in voisins)
        v = (p == 0) & (sp > 0)
        b[v] = sb[v] / sp[v][:, None]
        p[v] = 1
    return b


def lisser(b, p, s):
    """Flou gaussien qui ne mélange que des points éclairés."""
    k = np.exp(-np.arange(-7, 8) ** 2 / (2 * s * s)).astype('float32')
    f = lambda x: sum(w * np.roll(sum(v * np.roll(x, i - 7, 0) for i, v in enumerate(k)), j - 7, 1) for j, w in enumerate(k))
    return f(b * p[..., None]) / np.maximum(f(p.astype('float32')), 1e-6)[..., None]


# on comble avec une valeur déjà lissée : étiré, le grain du bord ferait des stries
b = np.where(plein[..., None], a, combler(lisser(a, plein, 4), plein, 24)).astype('float32')

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
im = bpy.data.images.new('e', N, N, float_buffer=True, is_data=True)
im.pixels.foreach_set(np.dstack([b, np.ones((N, N), 'float32')])[::-1].astype('float32').ravel())
im.pack()
# l'image, posée sur un plan lumineux, est photographiée par Cycles avec son débruiteur (sans carte graphique)
me = bpy.data.meshes.new('p')
me.from_pydata([(-.5, -.5, 0), (.5, -.5, 0), (.5, .5, 0), (-.5, .5, 0)], [], [(0, 1, 2, 3)])
for l, uv in zip(me.uv_layers.new().data, ((0, 0), (1, 0), (1, 1), (0, 1))):
    l.uv = uv
m = bpy.data.materials.new('m')
m.use_nodes = True
n = m.node_tree.nodes
n.clear()
e, x, s = n.new('ShaderNodeEmission'), n.new('ShaderNodeTexImage'), n.new('ShaderNodeOutputMaterial')
x.image, x.interpolation = im, 'Closest'
m.node_tree.links.new(x.outputs[0], e.inputs[0])
m.node_tree.links.new(e.outputs[0], s.inputs[0])
me.materials.append(m)
S.collection.objects.link(bpy.data.objects.new('p', me))
c = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
c.data.type, c.data.ortho_scale, c.location = 'ORTHO', 1, (0, 0, 1)
S.collection.objects.link(c)
S.camera = c
S.render.engine = 'CYCLES'
S.cycles.device = 'CPU'
S.cycles.samples = 1
S.cycles.pixel_filter_type = 'BOX'
S.cycles.filter_width = .01
S.cycles.use_denoising = True
S.cycles.denoising_input_passes = 'RGB'
S.render.resolution_x = S.render.resolution_y = N
S.view_settings.view_transform = 'Raw'
S.render.image_settings.file_format = 'OPEN_EXR'
S.render.image_settings.color_depth = '32'
f = os.path.abspath(sys.argv[2]) + '.exr'
S.render.filepath = f
bpy.ops.render.render(write_still=True)
r = bpy.data.images.load(f)
r.colorspace_settings.name = 'Non-Color'
q = np.empty(N * N * 4, np.float32)
r.pixels.foreach_get(q)
q = q.reshape(N, N, 4)[::-1, :, :3]
os.remove(f)
q = combler(lisser(q, plein, 2.2 * N / 2048), plein, 24)
print('avant', a[plein].mean(), 'après', q[plein].mean())
np.save(sys.argv[2], q.astype('float16'))
