"""Animate the five approved images without rotating the card, inventing
a second object, or modifying any of the original WebP files.
Coordinates below refer to the original 720x720 artwork.
Only the visible side of the globe is available; rotation is bounded.
"""
import math, json, hashlib, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'assets/site/reading-cards'
N=288
Y,X=np.mgrid[0:N,0:N].astype(np.float32)
X*=720/(N-1); Y*=720/(N-1)
def smooth(a,b,z):
    t=np.clip((z-a)/(b-a),0,1)
    return t*t*(3-2*t)
def gauss(x,y,cx,cy,sx,sy):
    return np.exp(-.5*((x-cx)/sx)**2-.5*((y-cy)/sy)**2)
def capsule(x,y,a,b,r1,r2):
    ax,ay=a; bx,by=b; vx,vy=bx-ax,by-ay
    t=np.clip(((x-ax)*vx+(y-ay)*vy)/(vx*vx+vy*vy),0,1)
    d=np.hypot(x-ax-t*vx,y-ay-t*vy)
    return 1-smooth(r1,r2,d)
edge=smooth(0,35,X)*smooth(0,35,Y)*smooth(0,35,720-X)*smooth(0,35,720-Y)
def remap(a,sx,sy):
    x=np.clip(sx*(N-1)/720,0,N-1); y=np.clip(sy*(N-1)/720,0,N-1)
    i=x.astype(np.int32); j=y.astype(np.int32)
    k=np.minimum(i+1,N-1); l=np.minimum(j+1,N-1)
    u=(x-i)[...,None]; v=(y-j)[...,None]
    return (a[j,i]*(1-u)+a[j,k]*u)*(1-v)+(a[l,i]*(1-u)+a[l,k]*u)*v
def earth(a,p):
    # Reproject the visible spherical surface about a fixed tilted polar axis.
    # Fade near the limb and crop edges, retaining original rim and lighting.
    cx,cy,r=240.,370.,510.
    nx=(X-cx)/r; ny=(Y-cy)/r
    rho=np.hypot(nx,ny); nz=np.sqrt(np.maximum(0,1-rho*rho))
    ax,ay=-.30,-math.sqrt(1-.30**2)
    ang=math.radians(4.5)*math.sin(p)
    c,s=math.cos(ang),math.sin(ang)
    dot=ax*nx+ay*ny
    rx=nx*c+ay*nz*s+ax*dot*(1-c)
    ry=ny*c-ax*nz*s+ay*dot*(1-c)
    mask=(1-smooth(.70,.97,rho))*edge
    return remap(a,X+(rx-nx)*r*mask,Y+(ry-ny)*r*mask)
def glass(a,p):
    # Existing glass-page contours bend slightly about the stationary hinge.
    # Displace the source pixels, not a second outline pasted over them.
    dx=np.zeros_like(X); dy=np.zeros_like(X)
    for i,(cx,cy,sy) in enumerate([(420,300,235),(550,350,230),(623,390,207),(674,413,165)]):
        w=gauss(X,Y,cx,cy,48,sy)*smooth(90,240,X)*edge
        phase=p+.48*i
        dx+=(10+2*i)*math.sin(phase)*w
        dy+=3*math.sin(phase+.8)*w
    return remap(a,X-dx,Y-dy)
def lens(a,p):
    # Lens and handle shift together, the surrounding documents stay stable.
    disk=1-smooth(.94,1.22,np.hypot((X-339)/246,(Y-297)/238))
    handle=capsule(X,Y,(492,465),(730,690),57,100)
    w=np.maximum(disk,handle)*edge
    return remap(a,X-19*math.sin(p)*w,Y-10*math.sin(p+.25)*w)
def build(a,p):
    # A pulse travels along the EXISTING gold milestones, and illuminates
    # their connected blueprint segments; the artwork stays stationary.
    t=(1-math.cos(p))/2
    cx=65+625*t; cy=190+(cx-50)*.092
    line=gauss(X,Y,cx,cy,85,11)
    gold=smooth(85,165,a[...,0])*smooth(3,30,a[...,0]-a[...,2])
    gain=.37*line
    for px,py in [(166,199),(303,211),(431,223),(552,235),(657,246)]:
        active=math.exp(-((cx-px)/62)**2)
        gain+=.34*active*gauss(X,Y,px,py,22,22)
        gain+=.19*active*gauss(X,Y,px,440,13,140)
    out=a*(1+(gold*gain*1.65)[...,None])
    # Small moving light on the existing timeline: a visible active marker,
    # never a duplicate graph or a card-border effect.
    core=gauss(X,Y,cx,cy,9,9)
    halo=gauss(X,Y,cx,cy,23,20)
    return out+core[...,None]*np.array([115.,94.,42.])+halo[...,None]*np.array([33.,25.,10.])
def telescope(a,p):
    # Rotate the existing optical tube around its mount, leaving tripod and
    # surrounding star network stationary. Feather the transition.
    mask=np.maximum(capsule(X,Y,(27,416),(449,230),67,106),
                    capsule(X,Y,(57,312),(178,271),23,47))*edge
    cx,cy=251.,358.; angle=math.radians(3.2)*math.sin(p)
    c,s=math.cos(angle),math.sin(angle)
    xx=X-cx; yy=Y-cy
    sx=c*xx+s*yy+cx; sy=-s*xx+c*yy+cy
    out=remap(a,X+(sx-X)*mask,Y+(sy-Y)*mask)
    glow=np.zeros_like(X)
    for i,(x,y) in enumerate([(216,110),(397,25),(468,88),(591,29),(647,82),(577,160),(615,256),(667,437),(502,293)]):
        glow+=.22*(.5+.5*math.sin(p*2+i*1.7))*gauss(X,Y,x,y,10,10)
    return out*(1+glow[...,None])

specs=[('menu-new-0','earth',earth,80,100),
       ('menu-main-0','glass',glass,72,100),
       ('menu-main-1','lens',lens,64,100),
       ('menu-main-2','build',build,58,100),
       ('menu-main-3','telescope',telescope,78,100)]
report=[]; preview=Image.new('RGB',(N*3,N*5),(4,31,37))
for row,(name,key,fn,count,delay) in enumerate(specs):
    src=ART/(name+'.webp'); target=ART/('motion-'+key+'.webp')
    original=Image.open(src).convert('RGB').resize((N,N),Image.Resampling.LANCZOS)
    a=np.asarray(original,dtype=np.float32)
    frames=[]
    for i in range(count):
        phase=2*math.pi*i/count
        frame=Image.fromarray(np.uint8(np.clip(fn(a,phase),0,255)))
        frames.append(frame)
    frames[0].save(target,format='WEBP',save_all=True,append_images=frames[1:],
                   duration=delay,loop=0,quality=70,method=3,minimize_size=True)
    with Image.open(target) as im:
        assert im.is_animated and im.n_frames>=count//2,(key,im.n_frames)
        im.seek(0); first=np.array(im.convert('RGB'),dtype=np.int16)
        im.seek(im.n_frames//4); middle=np.array(im.convert('RGB'),dtype=np.int16)
        diff=float(np.abs(first-middle).mean())
        assert diff>.2,(key,diff)
        assert target.stat().st_size<1_200_000,(key,target.stat().st_size)
        report.append(dict(name=key,frames=im.n_frames,bytes=target.stat().st_size,
                           mean_frame_delta=round(diff,3),
                           original_sha256=hashlib.sha256(src.read_bytes()).hexdigest()))
    for col,i in enumerate((0,count//4,3*count//4)):
        preview.paste(frames[i],(col*N,row*N))
    print(report[-1],flush=True)

# The eight destinations, original images, markup and labels remain untouched.
# Motion is loaded only while this disclosure is open and reduced motion is off.
csspath=ROOT/'assets/site/document-nav.css'
css=csspath.read_text(encoding='utf-8')
marker='/* Independent internal menu motion — verified local assets. */'
assert marker not in css
css+='\n'+marker+'\n@media (prefers-reduced-motion:no-preference){\n'
for i,key in [(2,'earth'),(1,'glass'),(4,'lens'),(5,'build'),(8,'telescope')]:
    css+=f' #app .vw-bar .gn-more[open] .gn-cards>li:nth-child({i}) .gn-card img{{content:url("reading-cards/motion-{key}.webp");animation:none!important;transform:none!important}}\n'
css+='}\n'
csspath.write_text(css,encoding='utf-8')
htmlpath=ROOT/'index.html'; html=htmlpath.read_text(encoding='utf-8')
old='assets/site/document-nav.css?journey=1&amp;v=return-petrol-20261220'
assert html.count(old)==1
htmlpath.write_text(html.replace(old,'assets/site/document-nav.css?journey=1&amp;v=element-motion-20261231'),encoding='utf-8')
out=ROOT/'tools/menu-motion/preview';out.mkdir(exist_ok=True)
preview.resize((720,1200),Image.Resampling.LANCZOS).save(out/'frames.webp',quality=82)
(out/'report.json').write_text(json.dumps(report,indent=2))
assert sum(x['bytes'] for x in report)<4_500_000
print('ALL_FIVE_ANIMATED; 3 compact originals unchanged',flush=True)
