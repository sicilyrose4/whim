# Run: python3 scripts/tile-tints.py   (needs Pillow)
# Writes src/data/tints.json: for each piece with a saved picture (public/thumbs), the picture's most characterful
# colour (common AND colourful, skipping near-white, near-black and grey), the same pick as accent-colors.py.
# The Saved tiles soften it to Figma's pale tile tone.
import json, colorsys
from PIL import Image
thumbs = json.load(open('src/data/thumbs.json'))
out = {}
for pid, f in thumbs.items():
    try:
        im = Image.open(f'public/thumbs/{f}').convert('RGB')
    except Exception:
        continue
    w, h = im.size
    if w > h * 1.5:
        im = im.crop((int(w * 0.125), int(h * 0.125), int(w * 0.875), int(h * 0.875)))
    q = im.resize((64, 64)).quantize(colors=10, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    best, score = None, -1
    for count, idx in q.getcolors():
        r, g, b = pal[idx*3:idx*3+3]
        hh, ll, ss = colorsys.rgb_to_hls(r/255, g/255, b/255)
        if ll < 0.12 or ll > 0.92 or ss < 0.18:
            continue
        sc = count * (0.35 + ss) * (1 - abs(ll - 0.5))
        if sc > score:
            best, score = (r, g, b), sc
    if best:
        out[pid] = '#%02x%02x%02x' % best
json.dump(out, open('src/data/tints.json', 'w'), indent=0, sort_keys=True)
print(len(out), 'of', len(thumbs))
