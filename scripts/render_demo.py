"""Build a 15-second GIF from screenshots captured by journey_browser.py."""
import argparse
from pathlib import Path
from PIL import Image, ImageOps

p = argparse.ArgumentParser()
p.add_argument("captures", type=Path)
p.add_argument("assets", type=Path)
a = p.parse_args()
a.assets.mkdir(parents=True,exist_ok=True)
names = ["home-1460-zh.png", "lesson-1460-zh.png", "correction.png", "lesson-1460-en.png", "workshop.png", "home-1460-en.png"]
frames=[]
for name in names:
    im=Image.open(a.captures/name).convert("RGB")
    frames.append(ImageOps.fit(im,(996,676),centering=(0.5,0.05)))
Image.open(a.captures/names[0]).convert("RGB").save(a.assets/"journey-home.webp",quality=86,method=5)
frames[0].save(a.assets/"journey-demo.gif",save_all=True,append_images=frames[1:],duration=2500,loop=0,optimize=True,disposal=2)
with Image.open(a.assets/"journey-demo.gif") as gif:
    assert gif.n_frames==6
    print("15 seconds,",gif.n_frames,"real browser frames")
