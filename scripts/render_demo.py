"""15-second, six-frame GIF from genuine Chromium campaign and reading captures."""
from PIL import Image,ImageOps
from pathlib import Path
import argparse
p=argparse.ArgumentParser();p.add_argument("captures",type=Path);p.add_argument("assets",type=Path);p.add_argument("--campaign",type=Path,required=True);a=p.parse_args()
a.assets.mkdir(parents=True,exist_ok=True)
files=[a.captures/"home.png",a.campaign/"map.png",a.captures/"entry.png",a.captures/"entry-en.png",a.campaign/"printing.png",a.campaign/"expeditions.png"]
im=Image.open(files[0]).convert("RGB");im.save(a.assets/"museum-home.webp",quality=86,method=5)
frames=[ImageOps.fit(Image.open(n).convert("RGB"),(1008,700)).quantize(colors=128,method=Image.Quantize.MEDIANCUT) for n in files]
frames[0].save(a.assets/"museum-demo.gif",save_all=True,append_images=frames[1:],duration=2500,loop=0,optimize=True,disposal=2)
with Image.open(a.assets/"museum-demo.gif") as gif:
 assert gif.n_frames==6
 duration=sum((gif.seek(i),gif.info['duration'])[1] for i in range(gif.n_frames))
 assert duration==15000
 print("15 seconds,",gif.n_frames,"real screens,", (a.assets/"museum-demo.gif").stat().st_size,"bytes")
