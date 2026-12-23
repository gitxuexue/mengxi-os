"""Rebuild the public-domain Natural Earth reference for the ink atlas.

Requires numpy, Pillow and scipy. Downloads only pinned upstream data. No
administrative boundaries or asserted medieval coastlines are rendered.
"""
from pathlib import Path
import hashlib, io, struct, urllib.request, zipfile
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://naturalearth.s3.amazonaws.com/'
FILES = {
    '50m_raster/PRISMA_SR_50M.zip': '2aa9c316bb767b4c4aecbb1c2de255d00d43ab93e7d837e85f01a6dc4e2043fe',
    '50m_raster/SR_50M.zip': 'ff810f5f2747463fd8ffa612b23e5f5e5d593a345218976872b6749610976ab7',
    '50m_physical/ne_50m_land.zip': '0b8e670cf80dce9cbebe2a193bc44ba5602758c22e1fa603980553646d7ff162',
    '50m_physical/ne_50m_rivers_lake_centerlines.zip': 'c607d9d7e7702827a7996fff6dc17b87a338c5ed3b52d12c402e0c9669cc7b56',
    '50m_physical/ne_50m_lakes.zip': 'f28d42c286d96b57a17aac2cbeb432f8c65532c20063495711fbc64e24666df3',
}
X0, X1, Y0, Y1 = 99.8, 126.2, 21.6, 40.4
W, H = 1408, 1168 # viewBox 704×584, standard parallel ~31°
Image.MAX_IMAGE_PIXELS = 150_000_000


def get(name):
    path = next(k for k in FILES if k.endswith('/'+name+'.zip'))
    data = urllib.request.urlopen(BASE+path, timeout=100).read()
    if hashlib.sha256(data).hexdigest() != FILES[path]:
        raise ValueError(f'Upstream changed: {path}')
    return zipfile.ZipFile(io.BytesIO(data))


def xy(lon, lat):
    return ((lon-X0)/(X1-X0)*W, (Y1-lat)/(Y1-Y0)*H)


def relief(name):
    z = get(name)
    stem = next(n[:-4] for n in z.namelist() if n.endswith('.tif') and not n.startswith('__'))
    a, _, _, d, c, f = map(float, z.read(stem+'.tfw').split())
    assert a > 0 and d < 0
    im = Image.open(io.BytesIO(z.read(stem+'.tif'))).convert('L')
    box = ((X0-c)/a+.5, (Y1-f)/d+.5, (X1-c)/a+.5, (Y0-f)/d+.5)
    return np.asarray(im.transform((W,H), Image.Transform.EXTENT, box,
        resample=Image.Resampling.BICUBIC), dtype=np.float32)


def records(name):
    z = get(name)
    shp, dbf = z.read(name+'.shp'), z.read(name+'.dbf')
    _, hdr, row = struct.unpack_from('<IHH', dbf, 4)
    pos, i = 100, 0
    width = dbf[32+16]  # length of first DBF field, not guessed padding
    while pos < len(shp):
        _, words = struct.unpack_from('>2i', shp, pos)
        rec = shp[pos+8:pos+8+2*words]
        pos += 8+2*words
        try:
            rank = int(float(dbf[hdr+i*row+1:hdr+i*row+1+width].strip() or b'9'))
        except ValueError:
            rank = 9
        i += 1
        if len(rec) < 44:
            continue
        typ, xmin, ymin, xmax, ymax, np_, n = struct.unpack_from('<i4d2i', rec)
        if typ not in (3,5) or xmax<X0 or xmin>X1 or ymax<Y0 or ymin>Y1:
            continue
        starts = list(struct.unpack_from('<'+str(np_)+'i',rec,44))+[n]
        coords = list(struct.iter_unpack('<2d',rec[44+4*np_:44+4*np_+16*n]))
        yield rank, [coords[a:b] for a,b in zip(starts,starts[1:]) if b-a>=2]


def polygons(name):
    mask = Image.new('L',(W,H))
    draw = ImageDraw.Draw(mask)
    outer, inner = [], []
    for _, parts in records(name):
        for p in parts:
            if len(p) < 4:
                continue
            area = sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))
            (outer if area<0 else inner).append([xy(*x) for x in p])
    for p in outer: draw.polygon(p,fill=255)
    for p in inner: draw.polygon(p,fill=0)
    return mask, outer


def main():
    mask, shore = polygons('ne_50m_land')
    lakes, _ = polygons('ne_50m_lakes')
    land = np.asarray(mask,dtype=np.float32)/255
    p, r = relief('PRISMA_SR_50M'), relief('SR_50M')
    ink = gaussian_filter(np.clip((218-(.66*p+.34*r))/112,0,1)**.86,.5)
    rng = np.random.default_rng(1088)
    fine = rng.normal(0,.8,(H,W))
    wash = gaussian_filter(rng.normal(0,1,(H,W)),35)
    wash /= wash.std()+1e-6
    xx, yy = np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H))
    vignette = 3.8*(xx**2+yy**2)
    sea = np.array([210,222,210],dtype=np.float32)
    paper = np.array([249,240,216],dtype=np.float32)
    dark = np.array([66,99,77],dtype=np.float32)
    landrgb = paper+(dark-paper)*ink[:,:,None]
    rgb = landrgb*land[:,:,None]+sea*(1-land[:,:,None])
    rgb += (fine+wash*.9-vignette)[:,:,None]
    im = Image.fromarray(np.uint8(np.clip(rgb,0,255)),'RGB')
    draw = ImageDraw.Draw(im)
    for p in shore: draw.line(p,fill=(125,139,115),width=2,joint='curve')
    im.paste(Image.new('RGB',im.size,(205,220,208)),(0,0),lakes)
    river_layer = Image.new('RGBA',im.size)
    rd = ImageDraw.Draw(river_layer)
    for rank,parts in records('ne_50m_rivers_lake_centerlines'):
        if rank>6: continue
        for p in parts:
            rd.line([xy(*x) for x in p],fill=(62,108,97,165 if rank<=3 else 100),
                    width=3 if rank<=3 else 2,joint='curve')
    im = Image.alpha_composite(im.convert('RGBA'),river_layer).convert('RGB')
    out = ROOT/'data/art/song-atlas-geography-reference.webp'
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out,format='WEBP',quality=84,method=6)
    print(out,im.size,out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())

if __name__ == '__main__':
    main()
