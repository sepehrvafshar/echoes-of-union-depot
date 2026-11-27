"""itch.io page theme images. Usage: python3 scripts/itch_theme.py assets/pano dist/itch/theme
Then downscale banner to 960x220 and embed bg to 960x540 (itch shows images at pixel size).
Theme colors: BG #16110e, BG2 #1f1813 (94%), text #e9dcc4, links #d1a954, headers #f3e8d4,
buttons #a9472d; header font Libre Baskerville; background no-repeat, fixed; screenshots in sidebar."""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps, ImageEnhance, ImageChops
Image.MAX_IMAGE_PIXELS=None
pano, out = sys.argv[1], sys.argv[2]
PAL='/System/Library/Fonts/Supplemental/Palatino.ttc'
def font(size, idx): return ImageFont.truetype(PAL, size, index=idx)
CREAM=(243,232,212); BRASS=(209,169,84); INK=(22,17,14)
def grade(im, amt=0.55, bright=0.8):
    g=ImageOps.colorize(ImageOps.grayscale(im), black=(18,12,10), white=(255,226,186), mid=(160,98,64))
    im=Image.blend(im,g,amt); return ImageEnhance.Brightness(im).enhance(bright)
def hgrad(w,h,stops):  # alpha mask from list of (x_frac, alpha)
    m=Image.new('L',(w,h)); d=ImageDraw.Draw(m)
    for x in range(w):
        f=x/(w-1)
        for (a,va),(b,vb) in zip(stops,stops[1:]):
            if a<=f<=b: v=va+(vb-va)*(f-a)/(b-a or 1); break
        d.line([(x,0),(x,h)],fill=int(v))
    return m
def text(d, xy, s, f, fill, anchor='la', spacing=0):
    if spacing:
        x,y=xy
        for ch in s:
            d.text((x,y),ch,font=f,fill=fill,anchor=anchor); x+=d.textlength(ch,font=f)+spacing
    else: d.text(xy,s,font=f,fill=fill,anchor=anchor)

plaza=Image.open(f'{pano}/plaza-8k.webp').convert('RGB'); W,H=plaza.size
# ---- banner 1920x440
bw,bh=1920,440
crop=plaza.crop((0,int(H*0.02),3400,int(H*0.02)+int(3400*bh/bw))).resize((bw,bh),Image.LANCZOS)
ban=grade(crop,0.6,0.85)
dark=Image.new('RGB',(bw,bh),INK)
ban=Image.composite(dark,ban,hgrad(bw,bh,[(0,40),(0.35,60),(0.55,200),(1,235)]))
vg=Image.new('L',(bw,bh),0); ImageDraw.Draw(vg).rectangle([0,bh-90,bw,bh],fill=255); vg=vg.filter(ImageFilter.GaussianBlur(40))
ban=Image.composite(dark,ban,vg.point(lambda p:int(p*0.7)))
d=ImageDraw.Draw(ban)
x=1010
text(d,(x,118),'EL PASO, TEXAS  ·  EST. 1906',font(26,2),BRASS,spacing=3)
text(d,(x,150),'Echoes of',font(96,2),CREAM)
text(d,(x,252),'Union Depot',font(110,3),BRASS)
text(d,(x,382),'A 360° detective game in a real 1906 railroad station',font(30,1),(220,206,184))
ban.save(f'{out}/banner-1920x440.png')
# ---- page background 1920x1200
hall=Image.open(f'{pano}/hall-8k.webp').convert('RGB'); hw,hh=hall.size
c=hall.crop((int(hw*0.30),0,int(hw*0.30)+int(hh*1.6),hh)).resize((1920,1200),Image.LANCZOS)
bg=grade(c,0.7,0.32).filter(ImageFilter.GaussianBlur(10))
v=Image.new('L',(1920,1200),0); ImageDraw.Draw(v).ellipse((-300,-250,2220,1450),fill=255); v=v.filter(ImageFilter.GaussianBlur(220))
bg=Image.composite(bg,Image.new('RGB',(1920,1200),(12,9,8)),v)
bg.save(f'{out}/background-1920x1200.jpg',quality=82)
# ---- embed background 1920x1080 (behind the Run game button)
cx=int(0.11*W); side=H
half=int(side*16/9/2)
wrap=Image.new('RGB',(W+2*half,H)); wrap.paste(plaza.crop((W-half,0,W,H)),(0,0)); wrap.paste(plaza,(half,0)); wrap.paste(plaza.crop((0,0,half,H)),(W+half,0))
e=wrap.crop((cx,0,cx+2*half,side)).resize((1920,1080),Image.LANCZOS)
e=grade(e,0.5,0.55)
v=Image.new('L',(1920,1080),0); ImageDraw.Draw(v).ellipse((-200,-150,2120,1230),fill=255); v=v.filter(ImageFilter.GaussianBlur(200))
e=Image.composite(e,Image.new('RGB',(1920,1080),(14,10,8)),v)
d=ImageDraw.Draw(e)
text(d,(960,150),'EL PASO, TEXAS  ·  EST. 1906',font(34,2),BRASS,anchor='mm')
text(d,(960,245),'Echoes of',font(120,2),CREAM,anchor='mm')
text(d,(960,365),'Union Depot',font(132,3),BRASS,anchor='mm')
text(d,(960,880),'Best with sound  ·  Drag to look around  ·  About 15 minutes',font(34,0),(214,200,178),anchor='mm')
e.save(f'{out}/embed-bg-1920x1080.jpg',quality=86)
print('ok')
