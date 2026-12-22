# 《威廉退尔》序曲终曲主题（罗西尼，公版），本项目自行改编成电子舞曲。
# python music/tell.py  →  music/out/backing.wav（不含主旋律）、sprite.wav（巴掌/主旋律音色）、src/tell.json
import numpy as np, json, os
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; BPM=144; S16=60/BPM/4
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/out'; os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(5)
hz=lambda m:440*2**((m-69)/12)
def flt(x,f,kind='low',o=2): return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x,axis=0)
T=lambda d:np.arange(int(d*SR))/SR
# ---------- 带限波表 ----------
_tab={}
def table(f,kind):
    n=int(min(200,17000//f)); k=(n,kind)
    if k not in _tab:
        x=np.arange(4097)/4096*2*np.pi; y=np.zeros(4097)
        for i in range(1,n+1):
            if kind=='sq' and i%2==0: continue
            y+=np.sin(i*x)/i
        _tab[k]=y
    return _tab[k]
def osc(f,d,kind='saw',ph=0.,vib=0):
    t=T(d); p=f*t+ph
    if vib: p=p+f*vib/5.5/6.283*np.sin(t*5.5*6.283)*np.minimum(1,t/.25)
    return np.interp((p%1)*4096,np.arange(4097),table(f,kind))
def env(d,a=.004,dec=6.,rel=.02,sus=0.):
    t=T(d); return np.minimum(1,t/a)*(sus+(1-sus)*np.exp(-t*dec))*np.minimum(1,(d-t)/rel).clip(0)
def supersaw(m,d,det=.0045,n=7,width=.9):
    y=np.zeros((int(d*SR),2))
    for i in range(n):
        u=(i/(n-1)*2-1); s=osc(hz(m)*(1+det*u),d,ph=rng.random()); g=1-.35*abs(u)
        y[:,0]+=s*g*(1-width*u*.5); y[:,1]+=s*g*(1+width*u*.5)
    return y/n
def st(x,pan=0): return np.stack([x*np.sqrt(.5*(1-pan)),x*np.sqrt(.5*(1+pan))],1)*1.414
# ---------- 音色 ----------
def lead(m,d):
    # 主旋律：铜管起音 + 超级锯齿 + 低八度方波，亮度随时间收
    y=supersaw(m,d,.0038); e=env(d,.003,2.6,.05,.25)[:,None]; b=env(d,.002,11,.03)[:,None]
    y=flt(y,3300)*e*.8+flt(y,9500)*b*.75
    y+=st(flt(osc(hz(m-12),d,'sq'),1900)*env(d,.004,4,.05,.15))*.28
    t=T(d); y+=st(np.sin(6.283*hz(m)*t+1.6*np.exp(-t*16)*np.sin(6.283*hz(m)*2*t))*env(d,.002,5,.05))*.35
    y=flt(np.tanh(y*1.5),160,'high'); return y+flt(y,2800,'high',1)*.9
def quack(m,d):
    # 鸭子的“嘎”：锯齿过两个滑动共振峰
    t=T(d); f=hz(m)*(1+.16*np.exp(-t*30)-.10*t/d); p=np.cumsum(f)/SR
    x=np.interp((p%1)*4096,np.arange(4097),table(hz(m),'saw'))
    y=sosfilt(butter(2,[700,1250],'band',fs=SR,output='sos'),x)*1.6+sosfilt(butter(2,[2100,3000],'band',fs=SR,output='sos'),x)*1.1+flt(x,500)*.25
    y*=np.minimum(1,t/.012)*np.exp(-t*4)*np.minimum(1,(d-t)/.04).clip(0)*(1+.35*np.sin(t*6.283*55)*np.exp(-t*12))
    return st(np.tanh(y*2.2))
def slap(v):
    # 巴掌：极短的皮肉脆响 + 空腔“啪” + 低频肉感，四种随机变体
    d=.34; t=T(d); r=np.random.default_rng(90+v); n=r.standard_normal(len(t))
    crack=sosfilt(butter(2,[1500+v*160,5200+v*300],'band',fs=SR,output='sos'),n)*np.exp(-t*95)
    crack2=np.roll(crack,int((.009+.002*v)*SR))*.55; crack2[:int(.008*SR)]=0
    cup=sosfilt(butter(2,[620+v*70,1050+v*70],'band',fs=SR,output='sos'),n)*np.exp(-t*42)*2.2
    body=np.sin(6.283*(95*t+2.6*(1-np.exp(-t*38))))*np.exp(-t*20)
    y=np.tanh((crack+crack2)*2.6+cup*.9+body*1.0)
    return st(y*np.minimum(1,(d-t)/.05).clip(0))
def bigslap():
    d=1.7; t=T(d); s=np.zeros((len(t),2))
    for i,(o,g) in enumerate([(0,1),(.011,.8),(.023,.55)]):
        a=slap(i); k=int(o*SR); s[k:k+len(a)]+=a*g
    boom=np.sin(6.283*(38*t+4.6*(1-np.exp(-t*22))))*np.exp(-t*3.2)
    nz=rng.standard_normal((len(t),2)); wash=flt(flt(nz,5200),300,'high')*np.exp(-t*5)[:,None]*.35
    return np.tanh(s*1.4+st(boom)*1.25+wash)*np.minimum(1,(d-t)/.2).clip(0)[:,None]
def kick(v=1):
    d=.36; t=T(d); y=np.sin(6.283*(47*t+3.4*(1-np.exp(-t*46))))*np.exp(-t*8.5)
    y+=flt(rng.standard_normal(len(t)),3500,'high')*np.exp(-t*320)*.35
    return st(np.tanh(y*2.4)*np.minimum(1,(d-t)/.05).clip(0))
def snare(d=.26):
    t=T(d); n=rng.standard_normal((len(t),2)); y=flt(flt(n,9500),1100,'high')*np.exp(-t*19)[:,None]*.62
    return np.tanh(y+st((np.sin(6.283*195*t)+.6*np.sin(6.283*331*t))*np.exp(-t*26))*.6)
def clap():
    d=.28; t=T(d); n=sosfilt(butter(2,[900,3800],'band',fs=SR,output='sos'),rng.standard_normal((len(t),2)),axis=0)
    e=sum(np.where(t>=o,np.exp(-(t-o)*(170 if i<3 else 20)),0) for i,o in enumerate([0,.010,.021,.031]))
    return n*e[:,None]*.8
def hat(op=False):
    d=.22 if op else .06; t=T(d); return flt(rng.standard_normal((len(t),2)),7500,'high',4)*np.exp(-t*(15 if op else 70))[:,None]*.5
def crash(d=2.4):
    t=T(d); return flt(rng.standard_normal((len(t),2)),4200,'high')*np.exp(-t*2.1)[:,None]*np.minimum(1,(d-t)/.3).clip(0)[:,None]*.5
def timp(m,d=1.):
    t=T(d); f=hz(m); y=np.sin(6.283*(f*t+.25*(1-np.exp(-t*30))))*np.exp(-t*4.5)+.45*np.sin(6.283*f*1.5*t)*np.exp(-t*8)+flt(rng.standard_normal(len(t)),900)*np.exp(-t*50)*1.2
    return st(np.tanh(y*1.3))
def bass(m,d):
    t=T(d); y=flt(osc(hz(m),d),900)*env(d,.003,7,.015,.2)+flt(osc(hz(m),d,'sq'),2600)*env(d,.002,18,.01)*.45
    return st(np.tanh(y*1.9)*.55+np.sin(6.283*hz(m)*t)*env(d,.004,2.5,.015,.4)*.62)
def spicc(m,d=.2,pan=0):
    y=sum(osc(hz(m)*(1+x),d,ph=rng.random()) for x in(-.004,0,.004))/3
    return st((flt(y,2400)*env(d,.006,13,.03)+flt(y,6000)*env(d,.004,34,.02)*.5),pan)
def brass(m,d):
    y=supersaw(m,d,.0025,5,.6); e=env(d,.014,2.2,.06,.45)[:,None]; b=env(d,.03,9,.04)[:,None]
    return np.tanh((flt(y,1500)*e+flt(y,4800)*b*.8)*1.7)*.8
def pluck(m,d=.35,pan=0):
    y=osc(hz(m),d)*.5+osc(hz(m)*1.003,d)*.5
    return st(flt(y,1500)*env(d,.002,8)+flt(y,7000)*env(d,.001,30)*.6,pan)
def pad(m,d):
    y=supersaw(m,d,.006,7,1); t=T(d); return flt(flt(y,1700),220,'high')*(np.minimum(1,t/.35)*np.minimum(1,(d-t)/.35).clip(0))[:,None]
def riser(d):
    t=T(d); n=rng.standard_normal((len(t),2)); y=np.zeros_like(n); k=12
    for i in range(k):
        c=500*2**(i*4.2/k); w=np.exp(-((t/d*k-i-.5)/1.1)**2); y+=sosfilt(butter(1,[c,min(20000,c*1.7)],'band',fs=SR,output='sos'),n,axis=0)*w[:,None]
    tone=np.interp((np.cumsum(220*2**(t/d*2))/SR%1)*4096,np.arange(4097),table(880,'saw'))
    return (y*.6+st(flt(tone,3500))*.12)*((t/d)**1.7)[:,None]
# ---------- 编曲 ----------
E=dict(E=(40,[64,68,71]),B=(35,[63,66,71]),Cs=(37,[61,64,68]),A=(33,[61,64,69]),B7=(35,[63,66,69]),Fs7=(42,[64,66,70]))
SEC=[('intro',4,0),('verse',8,0),('build',4,0),('drop',8,0),('break',8,0),('build2',4,2),('drop2',8,2),('end',3,2)]
start={};p=0
for n,b,k in SEC: start[n]=p;p+=b*16
TOTAL=p
theme=[(-2,71,1),(-1,71,1),(0,71,2),(2,71,1),(3,71,1),(4,71,2),(6,71,1),(7,71,1),(8,76,2),(10,78,2),(12,80,2),(14,71,1),(15,71,1),
 (16,71,2),(18,71,1),(19,71,1),(20,71,2),(22,76,1),(23,80,1),(24,78,2),(26,75,2),(28,71,2),(30,71,1),(31,71,1),
 (32,71,2),(34,71,1),(35,71,1),(36,71,2),(38,71,1),(39,71,1),(40,76,2),(42,78,2),(44,80,2),(46,76,1),(47,80,1),
 (48,83,5),(53,81,1),(54,80,1),(55,78,1),(56,76,2),(58,80,2),(60,76,2)]
chart=[]   # {s:十六分位置, k:0左1头2右, n:[[偏移,音高,时值]..]}
def put(taps,tune,base,key,oct=0):
    ts=sorted(taps)
    for i,(pos,k) in enumerate(ts):
        nx=ts[i+1][0] if i+1<len(ts) else 10**9
        n=[[a-pos,m+key+oct,d] for a,m,d in tune if pos<=a<nx]
        chart.append(dict(s=base+pos,k=k,n=n))
Lq=[(0,0),(4,2),(8,0),(12,1),(16,2),(20,0),(24,2),(28,1),(32,0),(36,2),(40,0),(44,1),(48,1),(56,0),(60,2)]
Ld=[(0,0),(4,2),(8,0),(10,2),(12,1),(16,2),(20,0),(24,2),(26,0),(28,1),(32,0),(36,2),(40,0),(42,2),(44,1),(48,1),(56,0),(58,2),(60,1)]
theme2=[x for x in theme if x[0]>=0]
i0=start['intro']; put([(32,0),(40,2),(48,0),(52,2),(56,0),(60,1)],[(32,64,4),(40,71,4),(48,64,2),(52,68,2),(56,71,2),(60,71,1),(62,71,1),(63,71,1)],i0,0)
loopA=theme2+[(62,71,1),(63,71,1)]
put(Lq,loopA,start['verse'],0); put(Lq,theme2,start['verse']+64,0)
put([(i*4,[0,2][i%2]) for i in range(8)],[(i*4+j,m,1) for i,m in enumerate([71,73,75,76,78,80,81,83]) for j in(0,2)],start['build'],0)
put(Ld,loopA,start['drop'],0); put(Ld,theme2,start['drop']+64,0)
calls=[[(0,0,73),(4,2,76),(8,0,73)],[(0,2,68),(4,0,71),(8,2,68),(12,1,71)],[(0,0,76),(4,2,73),(6,0,73),(8,2,76)],[(0,2,78),(4,0,75),(8,2,71),(10,0,75),(12,1,78)]]
quacks=[]
for i,c in enumerate(calls):
    b=start['break']+i*32
    quacks+=[dict(s=b+a,k=k,m=m) for a,k,m in c]
    put([(a,k) for a,k,m in c],[(a,m,3 if j==len(c)-1 else 2) for j,(a,k,m) in enumerate(c)],b+16,0)
put([(i*4,[2,0][i%2]) for i in range(8)],[(i*4+j,m,1) for i,m in enumerate([71,73,75,76,78,80,81,83]) for j in(0,2)],start['build2'],2)
put(Ld,loopA,start['drop2'],2); put(Ld,theme2,start['drop2']+64,2)
e=start['end']; put([(0,0),(4,2),(8,0),(12,2)],[(0,76,1),(2,76,1),(3,76,1),(4,80,1),(6,80,1),(7,80,1),(8,83,1),(10,83,1),(11,83,1),(12,81,1),(14,81,1),(15,83,1)],e,2)
chart.append(dict(s=e+16,k=1,big=2,n=[[0,78+12,14]]))
for d in('drop','drop2'):
    for c in chart:
        if c['s']==start[d]: c.update(big=1,k=1)
chart.sort(key=lambda c:c['s'])
mash=[dict(s=start[b]+32,e=start[b]+60,key=k) for b,k in(('build',0),('build2',2))]

if __name__=='__main__':
    N=int((TOTAL*S16+2.5)*SR); drums=np.zeros((N,2)); duck=np.zeros((N,2)); music=np.zeros((N,2)); wet=np.zeros((N,2))
    LEAD=.0
    def ad(bus,x,s,g=1.,w=0.):
        k=int(s*S16*SR); x=x[:N-k]; bus[k:k+len(x)]+=x*g
        if w: wet[k:k+len(x)]+=x*g*w
    kicks=[]
    def K(s,g=1): ad(drums,KB,s,.95*g); kicks.append((s,g))
    KB,SN,CL,HH,HO=kick(),snare(),clap(),hat(),hat(True)
    V1='E E E B E E B7 E'.split(); V2='E E Cs B Cs A B7 E'.split()
    def ch(sec,b16):  # 每半小节和弦
        return E[(V1+V2)[(b16//8)%16]]
    def gallop(s0,bars,key,lvl,full):
        for h in range(bars*2):
            root,tri=ch(None,h*8); s=s0+h*8; r=root+key
            while r<33: r+=12
            for a,dd in((0,1.8),(2,.9),(3,.9),(4,1.8),(6,.9),(7,.9)):
                ad(music,bass(r+(12 if a in(3,7) and full else 0),S16*dd),s+a,(.50 if a%4==0 else .40)*lvl)
                for j,m in enumerate(tri): ad(duck,spicc(m+key,.2,[-.55,.1,.6][j]),s+a,.15*lvl*(1 if a%4==0 else .7),.35)
    # 前奏：号角 + 定音鼓
    s=start['intro']
    for a,m,d in[(0,[64,68,71],3),(3,[64,68,71],1),(4,[59,64,68],3),(7,[59,64,68],1),(8,[64,68,71],3.5),(12,[68,71,76],3.5),(16,[71,75,78],9),(26,[71,75,78],1),(27,[71,75,78],1),(28,[71,75,81],3.5)]:
        for q in m: ad(duck,brass(q,d*S16+.12),s+a,.20,.55)
        ad(drums,timp(40 if a<16 else 35),s+a,.5 if d>1 else .28,.3)
    ad(duck,crash(),s,.5,.3); ad(duck,riser(32*S16),s+32,.5,.2); ad(duck,crash(),s+32,.4,.2)
    for a in range(32,64,8): K(s+a)
    for a in range(48,64,2): ad(drums,SN,s+a,.22+.03*(a-48)/2,.15)
    for a in range(32,64,4): ad(duck,spicc(52,.3),s+a,.35,.3); ad(duck,spicc(59,.3),s+a+2,.25,.3)
    # 主歌：先轻后满
    s=start['verse']; gallop(s,4,0,.8,False); gallop(s+64,4,0,.95,False); ad(duck,crash(),s,.6,.3)
    for b in range(8):
        for a in(0,8): K(s+b*16+a,.95)
        if b>=4: K(s+b*16+10,.7)
        for a in(4,12): ad(drums,CL,s+b*16+a,.75,.25); ad(drums,SN,s+b*16+a,.35 if b<4 else .55,.12)
        for a in range(0,16,2 if b<4 else 1): ad(drums,HH,s+b*16+a,.26 if a%4==2 else .13)
    for a in(56,58,60,61,62,63): ad(drums,SN,s+64+a,.4+.03*(a-56),.15)
    # 蓄势
    def build(s,key,root):
        d=60*S16; ad(duck,riser(d),s,.85,.25)
        for b in range(4):
            for m in(root+24,root+31): ad(duck,pad(m+(0 if b<2 else 12),16*S16+.3),s+b*16,.20+.05*b,.4)
            for a in range(0,16,2):
                if b*16+a<60: ad(music,bass(root,S16*1.6),s+b*16+a,.22+.04*b); ad(duck,pluck(root+36+[0,7,12,7,16,12,19,12][a//2],.25,(-1)**(a//2)*.5),s+b*16+a,.13+.035*b,.4)
        for a in range(0,32,4): K(s+a); 
        for a in range(32,48,4): K(s+a,.9)
        for a in range(48,60,2): K(s+a,.75)
        a=0.
        while a<60:
            ad(drums,SN,s+a,.16+.5*(a/60)**1.5,.12); a+=4 if a<16 else 2 if a<32 else 1 if a<48 else .5
    build(start['build'],0,35); build(start['build2'],2,37)
    # 高潮
    def drop(s,key,more):
        gallop(s,8,key,1.05,True); ad(duck,crash(3),s,.9,.4); ad(duck,crash(),s+64,.7,.3)
        for h in range(16):
            root,tri=ch(None,h*8)
            for a in((0,3,6) if h%2==0 else (0,2,6)):
                for q in(tri[0]-12,tri[1],tri[2]) : ad(duck,supersaw(q+key,S16*1.9,.005)*env(S16*1.9,.003,6,.03,.2)[:,None],s+h*8+a,.21,.25)
            for q in tri[1:]: ad(duck,brass(q+key,8*S16),s+h*8,.085,.4)
            if more:   # 第二次高潮：高八度琶音 + 弦乐长线
                for a in range(8): ad(duck,pluck(tri[[0,1,2,1][a%4]]+key+(24 if a<4 else 12),.22,(-1)**a*.7),s+h*8+a,.10,.4)
                ad(duck,pad(tri[2]+key+12,8*S16+.25),s+h*8,.17,.4)
        for b in range(8):
            for a in(0,4,8,12): K(s+b*16+a)
            if b%2: K(s+b*16+14,.7)
            for a in(4,12): ad(drums,CL,s+b*16+a,.9,.22); ad(drums,SN,s+b*16+a,.62,.1)
            for a in range(16): ad(drums,HO if a%4==2 else HH,s+b*16+a,.36 if a%4==2 else .17)
            if b in(3,7):
                for j,a in enumerate((10,11,12,13,14,15)): ad(drums,SN,s+b*16+a,.35+.05*j,.1); ad(drums,timp(45-j,.4),s+b*16+a,.25)
    drop(start['drop'],0,False); drop(start['drop2'],2,True)
    # 斗嘴段：半速、空旷
    s=start['break']
    for b,c in enumerate('Cs A E E Cs A B B'.split()):
        root,tri=E[c]; r=root if root>=35 else root+12; z=s+b*16
        for q in tri: ad(duck,pad(q-12,16*S16+.3),z,.17,.5)
        for a,dd in((0,3.5),(6,1.5),(10,3)): ad(music,bass(r,S16*dd),z+a,.52)
        for a in range(0,16,2): ad(duck,pluck(tri[(a//2)%3]+(12 if a%8>=4 else 0),.4,(-1)**(a//2)*.6),z+a,.12,.6)
        K(z); K(z+10,.75); ad(drums,CL,z+8,.95,.5); ad(drums,SN,z+8,.5,.4)
        for a in range(0,16,2): ad(drums,HH,z+a,.2)
    ad(duck,crash(),s,.7,.5)
    for q in quacks: ad(duck,quack(q['m']-12,.24),q['s'],.42,.25)
    # 终曲
    s=start['end']; root,tri=E['E']
    for a in(0,4,8,12):
        K(s+a); ad(drums,SN,s+a,.6,.2); ad(drums,timp(42),s+a,.4,.2)
        for q in(E['E'] if a<8 else E['B7'])[1]:
            ad(duck,brass(q+2,3*S16),s+a,.22,.4)
    K(s+16); ad(drums,timp(42,1.6),s+16,.7,.4); ad(duck,crash(3.4),s+16,1.,.5)
    for q in(54,61,66,70,73,78): ad(duck,brass(q,16*S16),s+16,.20,.6)
    ad(music,bass(42,12*S16),s+16,.6)
    # ---------- 混音 ----------
    side=np.ones(N); L=int(.26*SR); sh=1-.72*(1-np.linspace(0,1,L))**2.2
    for k,g in kicks:
        i=int(k*S16*SR); q=min(L,N-i); side[i:i+q]=np.minimum(side[i:i+q],1-(1-sh[:q])*g)
    sm=np.ones(60)/60; side=np.convolve(side,sm,'same')[:,None]
    t=T(2.0); ir=rng.standard_normal((len(t),2))*np.exp(-t*3.6)[:,None]; ir[:int(.016*SR)]=0; ir=flt(flt(ir,5200),260,'high'); ir/=np.sqrt((ir**2).sum(0))
    rv=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1)
    shelf=lambda x,f,g:x+flt(x,f,'high',1)*g
    mus=shelf(flt(duck,130,'high'),2600,1.5); dr=shelf(drums,4500,1.5)
    pure=(mus*1.45+music*.70+rv*.55)*side; mix=dr*.70+pure
    # 大巴掌前一拍全静，只留一点尾音
    for b in('build','build2'):
        a=int((start[b]+60)*S16*SR); z=int((start[b]+64)*S16*SR); f=np.exp(-np.arange(z-a)/SR*22); mix[a:z]*=f[:,None]; 
    mix=flt(mix,30,'high')
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    def master(x,drive,ceil=.82):
        x=np.tanh(x*drive/np.percentile(np.abs(x),99.7)*.9)
        pk=maximum_filter1d(np.abs(x).max(1),int(.006*SR)); g=np.minimum(1,ceil/np.maximum(pk,1e-6)); return x*uniform_filter1d(g,int(.004*SR))[:,None]
    mix=master(mix,1.15)
    # 开头 0.25 秒静音 + 定位脉冲：解码器无论补多少延迟，游戏都能找到起点
    def save(name,x):
        import wave
        pre=np.zeros((int(.25*SR),2)); pre[int(.05*SR):int(.05*SR)+40]=.95
        y=(np.concatenate([pre,x]).clip(-1,1)*32767).astype('<i2')
        w=wave.open(f'{OUT}/{name}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes()); w.close()
    save('backing',mix); save('tonal',pure*.3)
    # ---------- 巴掌触发的音色 ----------
    spr=[];idx={};at=0
    def push(name,x,pk):
        global at
        x=x/np.abs(x).max()*pk; idx[name]=[round(at/SR,5),round(len(x)/SR,5)]; g=np.zeros((int(.06*SR),2)); spr.extend([x,g]); at+=len(x)+len(g)
    need=sorted({(m,1 if d<=1 else 2 if d<=3 else 9) for c in chart for _,m,d in c['n']})
    for m,l in need: push(f'L{m}_{l}',lead(m,{1:.15,2:.30,9:.95}[l]),.8)
    for z in mash:
        for m in[71,73,75,76,78,80,81,83,85,87,88]:
            if f"L{m+z['key']}_1" not in idx: push(f"L{m+z['key']}_1",lead(m+z['key'],.15),.8)
    for v in range(4): push(f'slap{v}',slap(v),.9)
    push('big',bigslap(),.95); push('quack',quack(62,.22),.8); push('ouch',quack(50,.5),.8)
    save('sprite',np.concatenate(spr))
    # 离线试听：自动全中
    au=np.concatenate([mix,np.zeros((SR,2))]); sp=np.concatenate(spr); G=lambda n:sp[int(idx[n][0]*SR):int((idx[n][0]+idx[n][1])*SR)]
    def ov(x,s,g): k=int(s*S16*SR); q=min(len(x),len(au)-k); au[k:k+q]+=x[:q]*g
    for c in chart:
        ov(G('big' if c.get('big') else f"slap{c['s']%4}"),c['s'],.5)
        for a,m,d in c['n']: ov(G(f"L{m}_{1 if d<=1 else 2 if d<=3 else 9}"),c['s']+a,.42)
    save('full',np.tanh(au*1.02)*.96)
    json.dump(dict(id='tell',lead=.42,scale=[71,73,75,76,78,80,81,83,85,87,88],title='威廉退尔',bpm=BPM,total=TOTAL,sections=[[n,start[n]] for n,_,_ in SEC],notes=chart,quacks=[[q['s'],q['k']] for q in quacks],mash=mash,sprite=idx),open(HERE+'/../src/tell.json','w'),separators=(',',':'))
    print('秒',TOTAL*S16,'巴掌',len(chart),'音色',len(idx),'sprite秒',at/SR)
