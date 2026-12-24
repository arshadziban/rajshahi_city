"""Measures a storey count for every mapped building and writes src/data/heights.json.

Heights: Google Open Buildings 2.5D Temporal, 2023 (CC BY 4.0), https://sites.research.google/gr/open-buildings/temporal
Usage: python scripts/build-heights.py      (needs numpy and pillow; reads about 90 MB, keeps nothing on disk)
"""
import json, math, struct, urllib.request, zlib
import numpy as np
from PIL import Image, ImageDraw
B='https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/39fbc_2023_06_30/'
TX,TY=654972.0,2703996.0
F=B+'tile_oqMJEsRYsaQ.tif'
got=0
def get(a,n):
    global got; got+=n
    return urllib.request.urlopen(urllib.request.Request(F,headers={'Range':f'bytes={a}-{a+n-1}'}),timeout=120).read()
h=get(0,70000)
bits=struct.unpack('<3H',h[254:260]); fmt=struct.unpack('<3H',h[260:266]); print('bits',bits,fmt)
off=struct.unpack('<7203I',h[3656:3656+28812]);cnt=struct.unpack('<7203I',h[32468:32468+28812])
def utm(lat,lon):
    a=6378137;f=1/298.257223563;e2=f*(2-f);k0=.9996;p=math.radians(lat);l=math.radians(lon-87)
    N=a/math.sqrt(1-e2*math.sin(p)**2);T=math.tan(p)**2;ep=e2/(1-e2);C=ep*math.cos(p)**2;A=l*math.cos(p)
    M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*math.sin(4*p)-(35*e2**3/3072)*math.sin(6*p))
    return k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120)+500000, k0*(M+N*math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24))
def px(X,Z):
    lon=88.5915+X/(111.32*math.cos(math.radians(24.3665))*100);lat=24.3665-Z/(110.8*100)
    e,n=utm(lat,lon); return (e-TX)/.5,(TY-n)/.5
CITY=json.load(open('src/data/rajshahi.json'))['buildings'];rings=[]
for b in CITY:
    x=y=0;r=[]
    for i in range(1,len(b),2): x+=b[i];y+=b[i+1];r.append(px(x/20,y/20))
    rings.append(np.array(r))
al=np.vstack(rings);x0,y0=al.min(0);x1,y1=al.max(0);print('px extent',x0,y0,x1,y1)
c0,c1=max(0,int(x0//512)),min(48,int(x1//512));r0,r1=max(0,int(y0//512)),min(48,int(y1//512));print('tiles',(c1-c0+1)*(r1-r0+1))
W=(c1-c0+1)*512;H=(r1-r0+1)*512
bs=bits[1]//8;out={}
for band in(1,2):
    A=np.full((H,W),np.nan,np.float32)
    ids=[band*2401+r*49+c for r in range(r0,r1+1) for c in range(c0,c1+1)]
    lo=min(off[i] for i in ids if cnt[i]);hi=max(off[i]+cnt[i] for i in ids);print('band',band,'MB',(hi-lo)/1e6)
    buf=b''.join(get(a,min(4000000,hi-a)) for a in range(lo,hi,4000000))
    for r in range(r0,r1+1):
        for c in range(c0,c1+1):
            i=band*2401+r*49+c
            if not cnt[i]: continue
            d=np.frombuffer(zlib.decompress(buf[off[i]-lo:off[i]-lo+cnt[i]]),np.uint8).reshape(512,512*bs)
            d=np.cumsum(d,axis=1,dtype=np.uint8).reshape(512,bs,512)[:, ::-1]
            v=np.ascontiguousarray(d.transpose(0,2,1)).view('<f%d'%bs)[:,:,0]
            A[(r-r0)*512:(r-r0+1)*512,(c-c0)*512:(c-c0+1)*512]=v
    out[band]=A
H,P,o=out[1],out[2],np.array([c0*512,r0*512])
R=[r-o for r in rings]
mask=Image.new('L',(H.shape[1],H.shape[0]));dr=ImageDraw.Draw(mask)
for r in R: dr.polygon([tuple(p) for p in r],fill=1)
M=np.asarray(mask)[::2,::2].astype(np.float32);Q=np.nan_to_num(P[::2,::2])
best=max((float((M[20:-20,20:-20]*np.roll(Q,(dy,dx),(0,1))[20:-20,20:-20]).sum()),dx,dy) for dx in range(-7,8) for dy in range(-7,8))
print('best shift m',best,'zero',float((M*Q).sum()))
sx,sy=best[1]*2,best[2]*2
out=[];
for r in R:
    r=r+np.array([-sx,-sy]);x0,y0=np.floor(r.min(0)).astype(int);x1,y1=np.ceil(r.max(0)).astype(int)+1
    im=Image.new('L',(max(1,x1-x0),max(1,y1-y0)));ImageDraw.Draw(im).polygon([tuple(p-[x0,y0]) for p in r],fill=1)
    m=np.asarray(im)>0;h=H[y0:y1,x0:x1];p=P[y0:y1,x0:x1]
    if m.shape!=h.shape or not m.any(): out.append((0,0,m.sum()/4));continue
    k=m&(p>.35)&np.isfinite(h)
    out.append((float(np.percentile(h[k],75)) if k.sum()>=max(8,m.sum()*.25) else 0,float(p[m].mean()),m.sum()/4))
A=np.array(out)
D='0123456789abcdefghijklmnopqrstuvwxyz'
s=''
for (h,seen,area),b in zip(A,CITY):
    n=0 if h<=0 else max(1,round(h/3.1))          # 0 = nothing measured here
    n=min(n,22,max(2,round(area/7)))                # a mast or a neighbour's edge, not a tower
    if b[0]>1 and (n==0 or abs(n-b[0])<=3): n=b[0]  # storeys written on the map win when they agree
    s+=D[n]
json.dump({'source':'Google Open Buildings 2.5D Temporal 2023, CC BY 4.0','floors':s},open('src/data/heights.json','w'))
print(len(s),'buildings,',len(s)-s.count('0'),'measured')
