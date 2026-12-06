# Run: python3 scripts/accent-colors.py src/data/library.json   (needs Pillow; only fills pieces that lack one)
# Adds "accent": "#rrggbb" to each library piece with a picture: its most characterful colour
# (common AND colourful), skipping near-white, near-black and grey. Keeps the one-piece-per-line layout.
import json, sys, io, colorsys, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image
path = sys.argv[1]
lines = open(path).read().split('\n')

def accent(url):
    url = urllib.parse.quote(url, safe=':/?&=%#+,;@~')
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    data = urllib.request.urlopen(req, timeout=20).read()
    im = Image.open(io.BytesIO(data)).convert('RGB')
    w, h = im.size
    if w > h * 1.5:  # YouTube-style letterbox: use the middle
        im = im.crop((int(w * 0.125), int(h * 0.125), int(w * 0.875), int(h * 0.875)))
    im = im.resize((64, 64))
    q = im.quantize(colors=10, method=Image.Quantize.MEDIANCUT)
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
    return None if best is None else '#%02x%02x%02x' % best

jobs = {}
for i, ln in enumerate(lines):
    s = ln.strip()
    if not s.startswith('{'):
        continue
    obj = json.loads(s.rstrip(','))
    if obj.get('thumb') and not obj.get("pictureAccent"):
        jobs[i] = obj['thumb']

out = {}
with cf.ThreadPoolExecutor(8) as ex:
    futs = {ex.submit(accent, u): i for i, u in jobs.items()}
    for f in cf.as_completed(futs):
        i = futs[f]
        try:
            out[i] = f.result()
        except Exception as e:
            print('skip', jobs[i][:70], e, file=sys.stderr)

done = 0
for i, a in out.items():
    if not a:
        continue
    ln = lines[i]
    comma = ln.rstrip().endswith(',')
    body = ln.rstrip().rstrip(',')
    assert body.endswith('}')
    lines[i] = body[:-1].rstrip() + f', "pictureAccent": "{a}" }}' + (',' if comma else '')
    done += 1
open(path, 'w').write('\n'.join(lines))
print(f'{done} accents added of {len(jobs)} pictures')
