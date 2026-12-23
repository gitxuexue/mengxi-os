"""Render the bilingual project cover from the locally authored panorama."""
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFont
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/assets/song-v4-social.jpg'
src=Image.open(ROOT/'docs/assets/song-world.webp').convert('RGB')
im=ImageOps.fit(src,(1280,640),centering=(0.66,0.5)).convert('RGBA')
overlay=Image.new('RGBA',im.size)
pix=overlay.load()
for x in range(1280):
    a=255 if x<85 else max(0,min(255,round(255*(1-(x-85)/700)**1.15))) if x<785 else 0
    for y in range(640): pix[x,y]=(250,248,245,a)
im=Image.alpha_composite(im,overlay)
d=ImageDraw.Draw(im)
ink='#203c35'; red='#ae3b2d'; jade='#3b6e7c'; paper='#faf8f5'
fcn='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc';fs='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
fe='/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf';fu='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font=lambda p,s,idx=0:ImageFont.truetype(p,s,index=idx)
cn=lambda s:font(fcn,s,2)
brand=Image.open(ROOT/'docs/assets/illustrations/brand.webp').convert('RGBA')
brand.thumbnail((86,86),Image.Resampling.LANCZOS)
im.alpha_composite(brand,(46,38))
d.text((135,62),'DREAMPOOL OS  ·  1088',font=font(fu,25),fill=ink)
d.text((57,145),'梦溪万象',font=cn(104),fill=ink,stroke_width=1,stroke_fill=ink)
d.text((62,269),'Song China, alive.',font=font(fe,52),fill=ink)
d.text((65,353),'619 essays  ·  28 workshops  ·  Seven realms',font=font(fu,22),fill=jade)
d.text((65,389),'全本笔谈 · 格物工坊 · 大宋文明全景',font=font(fs,25,2),fill=ink)
for x,label in [(65,'LEARN  学习'),(275,'EXPLORE  观赏')]:
    d.rounded_rectangle((x,459,x+188,513),radius=4,fill=red if x==65 else '#edf3eb',outline=red if x==65 else jade,width=2)
    d.text((x+15,471),label,font=font(fs,22,2),fill=paper if x==65 else ink)
d.text((65,571),'A living museum, a guided adventure.',font=font(fu,21),fill=ink)
im.convert('RGB').save(OUT,quality=89,optimize=True,progressive=True)
print(OUT,OUT.stat().st_size)
