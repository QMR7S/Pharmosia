# Builds every app icon from the official artwork (mobile/brand/official-icon-sheet.png, left panel = official dark icon).
# Run: python3 mobile/brand/icons.py   (writes Android launcher icons and the web app/PWA icons)
import os
from PIL import Image, ImageDraw, ImageFilter
BRAND=os.path.dirname(os.path.abspath(__file__))
import numpy as np
SRC=Image.open(BRAND+'/official-icon-sheet.png').convert('RGB')
PANEL=SRC.crop((50,260,480,690))           # official dark icon with its rim
INNER=SRC.crop((100,300,432,632))           # inside the rim (332px)
MARK=Image.open(BRAND+'/mark-cutout.png')
def layer(n, markfrac=0.40):
    # adaptive-icon background layer: official interior, centred, fading into a blurred extension of itself
    a=np.array(INNER).astype(float);ring=np.concatenate([a[:12].reshape(-1,3),a[-12:].reshape(-1,3),a[:,:12].reshape(-1,3),a[:,-12:].reshape(-1,3)]);c=np.median(ring,0)
    y,x=np.mgrid[0:n,0:n]/n;d=np.sqrt((x-.5)**2+(y-.45)**2)[...,None]
    col=c*(1.25-0.9*np.clip(d,0,.7))
    base=Image.fromarray(np.clip(col,0,255).astype(np.uint8)).convert('RGB')
    s=markfrac*n/310
    k=round(332*s); ins=INNER.resize((k,k),Image.LANCZOS)
    m=Image.new('L',(k,k),0);d=ImageDraw.Draw(m)
    f=int(k*0.16)
    for i in range(f): d.rounded_rectangle((i,i,k-1-i,k-1-i),radius=int(k*.25),fill=int(255*(i+1)/f))
    base.paste(ins,((n-k)//2,(n-k)//2),m)
    return base.convert('RGBA')
def rmask(n,r):
    m=Image.new('L',(n*4,n*4),0);ImageDraw.Draw(m).rounded_rectangle((0,0,n*4-1,n*4-1),radius=int(n*4*r),fill=255);return m.resize((n,n),Image.LANCZOS)
def cmask(n):
    m=Image.new('L',(n*4,n*4),0);ImageDraw.Draw(m).ellipse((0,0,n*4-1,n*4-1),fill=255);return m.resize((n,n),Image.LANCZOS)
def legacy(n):   # square launcher (pre-Android 8) / PWA "any": the official rounded icon
    p=PANEL.resize((n,n),Image.LANCZOS);o=Image.new('RGBA',(n,n),(0,0,0,0));o.paste(p,(0,0),rmask(n,.235));return o
def legacy_round(n):
    l=layer(n,0.52);o=Image.new('RGBA',(n,n),(0,0,0,0));o.paste(l,(0,0),cmask(n));return o
def maskable(n): return layer(n,0.46)
def mono(n,frac=0.42):
    m=MARK.copy();s=frac*n/m.height;m=m.resize((round(m.width*s),round(m.height*s)),Image.LANCZOS)
    o=Image.new('RGBA',(n,n),(255,255,255,0));w=Image.new('RGBA',m.size,(255,255,255,255));w.putalpha(m.split()[3])
    o.paste(w,((n-m.width)//2,(n-m.height)//2));return o
if __name__=='__main__':
    root=os.path.dirname(os.path.dirname(BRAND));res=os.path.join(root,'mobile','native','res')
    for q,f in {'mdpi':1,'hdpi':1.5,'xhdpi':2,'xxhdpi':3,'xxxhdpi':4}.items():
        d=os.path.join(res,'mipmap-'+q);os.makedirs(d,exist_ok=True)
        legacy(round(48*f)).save(os.path.join(d,'ic_launcher.png'),optimize=True)
        legacy_round(round(48*f)).save(os.path.join(d,'ic_launcher_round.png'),optimize=True)
        layer(round(108*f),0.46).convert('RGB').save(os.path.join(d,'ic_launcher_background.png'),optimize=True)
        mono(round(108*f)).save(os.path.join(d,'ic_launcher_monochrome.png'),optimize=True)
    a=os.path.join(root,'public','app','assets')
    for n in (192,512):
        legacy(n).save(os.path.join(a,'app-icon-%d.png'%n),optimize=True)
        maskable(n).convert('RGB').save(os.path.join(a,'icon-%d.png'%n),optimize=True)
    legacy(180).save(os.path.join(a,'apple-touch-icon.png'),optimize=True)
    store=layer(512,0.62).convert('RGB');store.save(os.path.join(BRAND,'play-store-icon-512.png'),optimize=True)
    print('icons written')
