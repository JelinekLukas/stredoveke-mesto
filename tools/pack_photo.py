"""Převod CC0 textur z polyhaven.com (diff + nor_gl + arm, 1k jpg) do formátu hry.
Použití: python3 pack_photo.py <složka se staženými soubory> <textures z bake.py jako barevná předloha> <výstup>
Barva se posune k průměru vypočítané textury, aby dál seděly odstíny (tint) všech budov."""
import sys, cv2, numpy as np
MAP = {  # vrstva: (název na polyhaven, síla barevnosti, kontrast, síla reliéfu)
    'plaster': ('medieval_wall_01', .55, .55, .8), 'timber': ('rough_wood', .8, .9, 1), 'planks': ('old_planks_02', .9, 1.05, 1),
    'rubble': ('old_stone_wall', .75, 1, 1), 'ashlar': ('rustic_stone_wall', .6, .95, 1), 'brick': ('medieval_red_brick', .9, 1, 1),
    'thatch': ('reed_roof_04', .8, 1, 1), 'cobble': ('cobblestone_05', .8, 1, 1), 'dirt': ('forest_ground_04', .8, .9, 1),
    'grass': ('leafy_grass', .7, 1.05, 1), 'litter': ('leaves_forest_ground', .8, .9, 1), 'rock': ('rock_face_03', .4, 1, 1),
    'gravel': ('gravel_floor_02', .8, 1, 1), 'cloth': ('rough_linen', .3, .9, 1), 'bark': ('pine_bark', .6, 1, 1)}
if __name__ == '__main__':
    src, ref, out = sys.argv[1:4]
    for k, (n, chroma, con, bump) in MAP.items():
        rd = lambda s: cv2.imread(f'{src}/{n}_{s}.jpg')
        c, nr, arm = rd('diff'), rd('nor_gl'), rd('arm')
        lab = cv2.cvtColor(c.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
        t = cv2.cvtColor(cv2.imread(f'{ref}/{k}_c.jpg').astype(np.float32) / 255, cv2.COLOR_BGR2LAB).reshape(-1, 3).mean(0)
        lab = (lab - lab.reshape(-1, 3).mean(0)) * [con, chroma, chroma] + t + ([6, -3, 5] if k == 'grass' else [0, 0, 0])
        ao = arm[..., 2:3].astype(np.float32) / 255  # BGR: R = zastínění
        col = cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2BGR) * (.55 + .45 * ao)
        v = nr[..., ::-1].astype(np.float32) / 127.5 - 1; v[..., :2] *= bump
        v /= np.linalg.norm(v, axis=2, keepdims=True); o = v * .5 + .5; o[..., 2] = arm[..., 1] / 255.
        for suf, im in (('c', col), ('n', o[..., ::-1])):
            cv2.imwrite(f'{out}/{k}_{suf}.jpg', (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 85])
        print(k, n, 'ok')
