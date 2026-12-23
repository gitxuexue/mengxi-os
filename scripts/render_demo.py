"""Create a silent 15-second GIF from real Chromium captures in the test artifact directory."""
from PIL import Image,ImageOps
from pathlib import Path
import argparse
p=argparse.ArgumentParser();p.add_argument("captures",type=Path);p.add_argument("assets",type=Path);a=p.parse_args()
a.assets.mkdir(parents=True,exist_ok=True)
names=["home.png","library.png","entry.png","lab.png","atlas.png","challenge.png"]
im=Image.open(a.captures/names[0]).convert("RGB");im.save(a.assets/"museum-home.webp",quality=86,method=5)
frames=[ImageOps.fit(Image.open(a.captures/n).convert("RGB"),(1008,700)).quantize(colors=112,method=Image.Quantize.MEDIANCUT) for n in names]
frames[0].save(a.assets/"museum-demo.gif",save_all=True,append_images=frames[1:],duration=2500,loop=0,optimize=True,disposal=2)
with Image.open(a.assets/"museum-demo.gif") as gif:
 assert gif.n_frames==6
 duration=0
 for i in range(gif.n_frames):
  gif.seek(i);duration+=gif.info['duration']
 assert duration==15000
 print("15 seconds,",gif.n_frames,"real screens,", (a.assets/"museum-demo.gif").stat().st_size,"bytes")
