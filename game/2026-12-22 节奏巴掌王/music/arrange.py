# 其余三首的编曲。python music/arrange.py carmen|turk|fate|weapons
# 旋律均为公版（比才 / 莫扎特 / 贝多芬），舞曲编配为本项目自行创作；音色函数沿用 tell.py。
import sys,json,wave,numpy as np
sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0])
import tell as Z
from tell import *
from scipy.ndimage import maximum_filter1d,uniform_filter1d
def bp(x,a,b): return sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x,axis=0)
# ---------- 对手的嗓子 ----------
def voice(kind,m,d):
    if kind=='quack': return Z.quack(m-12,d)
    t=T(d); u=t/d
    if kind=='moo':
        p=np.cumsum(hz(m-24)*(1-.10*u+.02*np.sin(t*34)))/SR; x=np.interp((p%1)*4096,np.arange(4097),table(hz(m-24),'saw'))
        y=bp(x,230,520)*1.6*(1-u*.4)+bp(x,700,1100)*1.3*np.sin(np.pi*u)+flt(x,240)*.5
    elif kind=='meow':
        p=np.cumsum(hz(m)*(.9+.22*np.sin(np.pi*u**.7)))/SR; x=np.interp((p%1)*4096,np.arange(4097),table(hz(m),'saw'))
        y=bp(x,600,1100)*(1-u)*1.1+bp(x,1300,2300)*np.sin(np.pi*u)*1.7+bp(x,2600,3600)*np.sin(np.pi*u)**2
    else:
        p=np.cumsum(hz(m-12)*(1+.25*np.exp(-t*26)-.18*u))/SR; x=np.interp((p%1)*4096,np.arange(4097),table(hz(m-12),'saw'))
        y=bp(x,380,800)*1.6+bp(x,1000,1500)*.9+bp(rng.standard_normal(len(t)),900,2600)*np.exp(-t*22)*.5
    return st(np.tanh(y*2.2)*np.minimum(1,t/.015)*np.minimum(1,(d-t)/.05).clip(0))
def eight08(m,d,slide=0):
    t=T(d); f=hz(m+slide*np.minimum(1,t/d)); p=np.cumsum(f*(1+1.6*np.exp(-t*60)))/SR
    y=np.sin(6.283*p)*np.exp(-t*1.7)*np.minimum(1,(d-t)/.03).clip(0); return st(np.tanh(y*2.6)*.75)
def tek(f=900,d=.09): t=T(d); return st(bp(rng.standard_normal(len(t)),f,f*2.6)*np.exp(-t*60)*1.4+np.sin(6.283*f*.62*t)*np.exp(-t*70)*.5)
def dum(): t=T(.28); return st(np.tanh((np.sin(6.283*(92*t+.9*(1-np.exp(-t*30))))*np.exp(-t*12)+flt(rng.standard_normal(len(t)),1400)*np.exp(-t*90)*.6)*1.5))
def cast(): t=T(.05); return st(bp(rng.standard_normal(len(t)),1900,3300)*np.exp(-t*130)*2.2)
# ---------- 曲目 ----------
CH=dict(F=(41,[65,69,72]),C7=(36,[64,67,70]),Dm=(38,[62,65,69]),C=(36,[64,67,72]),Am=(33,[64,69,72]),E=(40,[64,68,71]),Bb=(34,[62,65,70]),G=(43,[62,67,71]),
        Em=(40,[64,67,71]),B7=(35,[63,66,69]),Cm=(36,[63,67,72]),Gm=(43,[62,67,70]),G7=(43,[62,65,71]),Ab=(44,[60,63,68]),Eb=(39,[63,67,70]),Fm=(41,[60,65,68]))
def seq(pos,ms,d): return [(pos+i*d,m,d) for i,m in enumerate(ms)]
cA=[(0,72,4),(4,74,3),(7,72,1),(8,69,4),(12,69,4),(16,69,3),(19,67,1),(20,69,3),(23,70,1),(24,69,8),(32,70,4),(36,67,3),(39,72,1),(40,69,8)]
cE1=[(48,65,4),(52,62,3),(55,67,1),(56,60,8)]; cE2=[(48,69,4),(52,70,3),(55,67,1),(56,65,8)]
cB=[(0,67,4),(4,67,3),(7,67,1),(8,74,6),(14,72,2)]+seq(16,[70,69,67,69,70],2)+[(26,69,6),(32,64,4),(36,69,4),(40,69,3),(43,68,1),(44,71,4),(48,76,8),(56,74,4),(60,72,4)]
tA=[(0,72,3)]+seq(4,[74,72,71,72],1)+[(8,76,3)]+seq(12,[77,76,75,76],1)+seq(16,[83,81,80,81]*2,1)+[(24,84,4),(28,81,2),(30,84,2)]+seq(32,[83,81,79,81]*2+[83,81,79,78],2)+[(56,76,4)]
tP=seq(60,[71,69,68,69],1); tQ=seq(60,[76,77],2)
tB=[(0,79,2),(2,79,2)]+seq(4,[81,79,77,76],1)+[(8,74,4),(12,76,2),(14,77,2),(16,79,2),(18,79,2)]+seq(20,[81,79,77,76],1)+[(24,74,4),(28,72,2),(30,74,2),(32,76,2),(34,76,2)]+seq(36,[77,76,74,72],1)+[(40,71,4),(44,72,2),(46,74,2),(48,76,2),(50,76,2)]+seq(52,[77,76,74,72],1)+[(56,71,4)]
def mot(p,a,b,l=3): return [(p+2,a,2),(p+4,a,2),(p+6,a,2),(p+8,b,l)]
fA=mot(0,67,63,2)+mot(8,68,67,2)+mot(16,75,72,6)+mot(32,67,62,2)+mot(40,68,67,2)+mot(48,77,74,6)
fB=seq(0,[79,79,77,75,74,74,75,77],2)+seq(16,[79,79,77,75],2)+[(24,72,4),(28,75,2),(30,77,2)]+mot(32,79,75,6)+mot(48,77,74,6)
def tp(s): return [(int(a[:-1]),'LTR'.index(a[-1])) for a in s.split()]
SONGS=dict(
 carmen=dict(title='斗牛士之歌',bpm=112,voice='moo',groove='dembow',key=2,sec=[('intro',4),('verse',8),('build',4),('drop',8),('break',8),('build2',4),('drop2',12),('end',2)],
  parts=dict(A=(cA+cE1,'F F F F C7 F Dm C'),A2=(cA+cE2,'F F F F C7 F C7 F'),B=(cB,'C7 C7 C7 F Am E Am C7')),
  verse=['A','A2'],drop=['A','B'],drop2=['A','B','A2'],
  easy=dict(A=tp('0L 4R 8L 12L 16R 20L 24T 32R 36L 40T 48L 52R 56T'),A2=tp('0R 4L 8R 12R 16L 20R 24T 32L 36R 40T 48R 52L 56T')),
  hard=dict(A=tp('0L 4R 8L 10L 12L 16R 20L 24T 28L 30R 32R 36L 40T 44R 46L 48L 52R 56T 60L 62R'),B=tp('0L 4L 8R 14T 16L 18R 20L 22R 24L 26T 32L 36R 40R 44T 48T 52L 54R 56L 60R'),A2=tp('0R 4L 8R 10R 12R 16L 20R 24T 28R 30L 32L 36R 40T 44L 46R 48R 52L 56T 60L 62R')),
  scale=[60,62,64,65,67,69,70,72,74,76,77],tonic='F',dom='C7',brk='Dm Bb F C Dm Bb Gm C'.split(),
  calls=[[(0,0,74),(4,2,77),(8,0,74)],[(0,2,72),(4,0,69),(8,2,72),(12,1,65)],[(0,0,74),(4,2,77),(6,0,77),(8,2,74)],[(0,2,67),(4,0,70),(8,2,67),(10,0,70),(12,1,67)]],fan=[(0,'F',3),(4,'F',1),(6,'F',1),(8,'C',3),(12,'F',3),(16,'Bb',6),(24,'C7',7)],endm=[72,77,81,84]),
 turk=dict(title='土耳其进行曲',bpm=128,voice='meow',groove='offbeat',key=0,sec=[('intro',4),('verse',8),('build',4),('drop',8),('break',8),('build2',4),('drop2',12),('end',2)],
  parts=dict(A=(tA+tP,'Am Am Am Am Em Em B7 Em'),A2=(tA+tQ,'Am Am Am Am Em Em B7 Em'),B=(tB+tP,'C G C G Am E Am E')),
  verse=['A','A2'],drop=['B','A'],drop2=['A2','B','A'],
  easy=dict(A=tp('0L 4R 8L 12R 16L 20R 24T 28L 32R 36L 40R 44L 48R 52L 56T 60R'),A2=tp('0L 4R 8L 12R 16L 20R 24T 28L 32R 36L 40R 44L 48R 52L 56T 60R')),
  hard=dict(A=tp('0L 4R 8L 12R 16L 18R 20L 24T 28L 30R 32L 34R 36T 40L 42R 44T 48R 50L 52R 56T 60L'),A2=tp('0L 4R 8L 12R 16L 18R 20L 24T 28L 30R 32L 34R 36T 40L 42R 44T 48R 50L 52R 56T 60R 62L'),B=tp('0L 2L 4R 8T 12L 14R 16L 18L 20R 24T 28R 30L 32R 34R 36L 40T 44R 46L 48R 50R 52L 56T 60R')),
  scale=[69,71,72,74,76,77,80,81,83,84,86],tonic='Am',dom='E',brk='Am F Dm E Am F Dm E'.split(),
  calls=[[(0,0,76),(4,2,72),(8,0,69)],[(0,2,74),(4,0,77),(8,2,74),(12,1,71)],[(0,0,72),(2,2,74),(4,0,76),(8,2,72)],[(0,2,74),(4,0,74),(6,2,77),(8,0,76),(12,1,76)]],fan=[(0,'Am',2),(4,'Am',2),(8,'E',2),(12,'E',2),(16,'Am',2),(20,'Dm',2),(24,'E',6)],endm=[76,81,84,88]),
 fate=dict(title='命运',bpm=138,voice='hmph',groove='trap',key=0,sec=[('intro',4),('verse',8),('build',4),('drop',12),('break',8),('build2',4),('drop2',12),('end',2)],
  parts=dict(A=(fA,'Cm Cm Cm Cm G7 G7 G7 G7'),B=(fB,'Cm G Cm Ab Cm Cm G7 G7')),
  verse=['A','A'],drop=['A','B','A'],drop2=['A','B','B'],
  easy=dict(A=tp('2L 8T 10R 16T 18L 24T 34R 40T 42L 48T 50R 56T')),
  hard=dict(A=tp('2L 4L 6L 8T 10R 12R 14R 16T 18L 20R 22L 24T 28R 30L 34R 36R 38R 40T 42L 44L 46L 48T 50R 52L 54R 56T 60L 62R'),B=tp('0L 2L 4R 6L 8R 10R 12L 14R 16L 18L 20R 22L 24T 28L 30R 34L 36R 38L 40T 44L 46R 50R 52L 54R 56T 60L 62R')),
  scale=[60,62,63,65,67,68,71,72,74,75,77],tonic='Cm',dom='G7',brk='Eb Bb Eb Bb Cm Fm Gm G7'.split(),
  calls=[[(0,0,70),(4,2,70),(6,0,70),(8,2,75)],[(0,0,70),(4,2,75),(8,0,74),(12,1,70)],[(0,0,72),(4,2,72),(6,0,72),(8,2,68)],[(0,2,74),(2,0,74),(4,2,74),(8,1,67)]],fan=[],endm=[72,75,79,84]))
SONGS['carmen']['brk']='Dm Dm F F Dm Dm Gm Gm'.split(); SONGS['turk']['brk']='Am Am G G Am Am E E'.split(); SONGS['fate']['brk']='Eb Eb Bb Bb Ab Ab G7 G7'.split()
SONGS['turk']['calls'][3]=[(0,2,76),(4,0,76),(6,2,74),(8,0,76),(12,1,71)]; SONGS['turk']['calls'][1]=[(0,2,74),(4,0,71),(8,2,74),(12,1,67)]
SONGS['fate']['calls'][1]=[(0,0,70),(4,2,74),(8,0,77),(12,1,70)]
def writew(name,x):
    pre=np.zeros((int(.25*SR),2)); pre[int(.05*SR):int(.05*SR)+40]=.95
    y=(np.concatenate([pre,x]).clip(-1,1)*32767).astype('<i2'); w=wave.open(f'{OUT}/{name}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes()); w.close()
class Spr:
    def __init__(s): s.p=[];s.i={};s.at=0
    def push(s,n,x,pk):
        x=x/np.abs(x).max()*pk; s.i[n]=[round(s.at/SR,5),round(len(x)/SR,5)]; s.p+=[x,np.zeros((int(.06*SR),2))]; s.at+=len(x)+int(.06*SR)
    def get(s,n): return np.concatenate(s.p)[int(s.i[n][0]*SR):int(sum(s.i[n])*SR)]
def render(name):
    Q=SONGS[name]; S=60/Q['bpm']/4; k0=Q['key']; start={};p=0
    for n,b in Q['sec']: start[n]=p;p+=b*16
    TOTAL=p; chart=[]; LEN=dict(Q['sec'])
    def put(taps,tune,base,key):
        ts=sorted(taps)
        for i,(pos,k) in enumerate(ts):
            nx=ts[i+1][0] if i+1<len(ts) else 10**9
            chart.append(dict(s=base+pos,k=k,n=[[a-pos,m+key,d] for a,m,d in tune if pos<=a<nx]))
    for sec,lv in(('verse','easy'),('drop','hard'),('drop2','hard')):
        for i,pt in enumerate(Q[sec]):
            tune=Q['parts'][pt][0]; last=sec!='verse' and i==len(Q[sec])-1; lim=57 if last or (sec=='verse' and i==1) else 99
            put([x for x in Q[lv][pt] if x[0]<lim],[x for x in tune if x[0]<lim],start[sec]+i*64,k0+(2 if sec=='drop2' else 0))
    ton=CH[Q['tonic']][1]; sc=Q['scale']
    put([(32,0),(40,2),(48,0),(52,2),(56,0),(60,1)],[(32,ton[0],4),(40,ton[2],4),(48,ton[0],2),(52,ton[1],2),(56,ton[2],2),(60,ton[2],1),(62,ton[2],1)],start['intro'],k0)
    for b,key in(('build',k0),('build2',k0+2)): put([(i*4,[0,2][i%2]) for i in range(8)],[(i*4+j,m,1) for i,m in enumerate(sc[2:10]) for j in(0,2)],start[b],key)
    quacks=[]
    for i,c in enumerate(Q['calls']):
        b=start['break']+i*32; quacks+=[dict(s=b+a,k=k,m=m+k0) for a,k,m in c]
        put([(a,k) for a,k,m in c],[(a,m,3 if j==len(c)-1 else 2) for j,(a,k,m) in enumerate(c)],b+16,k0)
    e=start['end']; put([(0,0),(4,2),(8,0),(12,2)],[(i*4+j,Q['endm'][0 if i<2 else 1] if i!=3 else Q['endm'][2],1) for i in range(4) for j in(0,2)],e,k0+2)
    chart.append(dict(s=e+16,k=1,big=2,n=[[0,Q['endm'][3]+k0+2,14]]))
    for d in('drop','drop2'):
        c=[c for c in chart if start[d]<=c['s']<=start[d]+2]
        if c and c[0]['s']==start[d]: c[0].update(big=1,k=1)
        else: chart.append(dict(s=start[d],k=1,big=1,n=[[0,ton[2]+k0+(2 if d=='drop2' else 0),2]]))
    # 大巴掌后留一点缓冲
    for d in('drop','drop2'): chart[:]=[c for c in chart if not(start[d]<c['s']<start[d]+3)] if name=='fate' else chart
    chart.sort(key=lambda c:c['s']); mash=[dict(s=start[b]+32,e=start[b]+60,key=k) for b,k in(('build',k0),('build2',k0+2))]
    # ---------- 总线 ----------
    N=int(((TOTAL+14)*S+2.6)*SR); drums=np.zeros((N,2)); duck=np.zeros((N,2)); music=np.zeros((N,2)); wet=np.zeros((N,2)); kicks=[]
    def ad(bus,x,s,g=1.,w=0.):
        k=int(s*S*SR); x=x[:N-k]
        if len(x): bus[k:k+len(x)]+=x*g; wet[k:k+len(x)]+=x*g*w
    KB,SN,CL,HH,HO,TK,TK2,DU,CA=kick(),snare(),clap(),hat(),hat(True),tek(),tek(1500,.06),dum(),cast()
    def K(s,g=1): ad(drums,KB,s,.95*g); kicks.append((s,g))
    def low(r,key):
        r+=key
        while r<34: r+=12
        while r>45: r-=12
        return r
    G=Q['groove']
    def bar(s,b,cs,key,full,more):  # 一小节：两个半小节和弦
        for h in(0,1):
            root,tri=CH[cs[h]]; r=low(root,key); z=s+h*8
            if G=='dembow':
                for a,d in((0,2.6),(3,2.6),(6,1.8)): ad(music,bass(r+(7 if a==6 else 0),S*d),z+a,.56)
                for a in((2,3,6) if h==0 else (0,3,6)):
                    for j,m in enumerate(tri): ad(duck,pluck(m+key,.5,[-.6,0,.6][j]),z+a,.17 if full else .13,.35)
                if full:
                    for m in tri: ad(duck,brass(m+key-(12 if m>70 else 0),2.4*S),z+(3 if h else 6),.15,.35)
                if more: ad(duck,pad(tri[1]+key+12,8*S+.25),z,.16,.4); [ad(duck,spicc(tri[a%3]+key+12,.18,(-1)**a*.6),z+a,.12,.4) for a in range(8)]
            elif G=='offbeat':
                for a in(1,2,3,5,6,7): ad(music,bass(r+(12 if a in(2,6) else 0),S*.85),z+a,.47)
                for a in((2,6) if not full else (0,2,3,6)):
                    for q in tri: ad(duck,supersaw(q+key-(12 if q>71 else 0),S*1.6,.005)*env(S*1.6,.003,8,.03,.1)[:,None],z+a,.17 if full else .11,.25)
                for a in range(8): ad(duck,pluck(tri[[0,2,1,2][a%4]]+key+(12 if more or a%4==3 else 0),.2,(-1)**a*.6),z+a,.085 if full else .06,.4)
                if more: ad(duck,pad(tri[2]+key,8*S+.25),z,.2,.4)
            else:
                for a,d,sl in(((0,5.5,0),(6,2,0)) if h==0 else ((2,3.5,0),(6,2,-3))): ad(music,eight08(r-(0 if r<40 else 12),S*d,sl),z+a,.85)
                for q in tri: ad(duck,pad(q+key-12,8*S+.25),z,.15 if full else .20,.45)
                if full:
                    for a in((0,3,6) if h==0 else (2,4,6)):
                        for q in(tri[0]-12,tri[1]-12,tri[2]-12): ad(duck,brass(q+key,1.8*S),z+a,.17,.35)
                if more: [ad(duck,spicc(tri[[0,1,2,1][a%4]]+key+12,.18,(-1)**a*.7),z+a,.17,.4) for a in range(8)]
        # 鼓
        if G=='dembow':
            for a in(0,4,8,12): K(s+a,1 if full else .8)
            for a in(3,6,11,14): ad(drums,SN,s+a,.62 if full else .42,.14); (ad(drums,CL,s+a,.5,.2) if full and a in(6,14) else 0)
            for a in range(0,16,2): ad(drums,HH,s+a,.2)
            for a in(0,2,3,4,6,8,10,11,12,14,15) if full else(4,6,7,12,14,15): ad(drums,CA,s+a,.34)
            if full: ad(drums,HO,s+2,.3); ad(drums,HO,s+10,.3)
        elif G=='offbeat':
            for a in(0,4,8,12): K(s+a)
            for a in(4,12): ad(drums,CL,s+a,.85 if full else .55,.2)
            for a in(2,6,10,14): ad(drums,HO,s+a,.34 if full else .2)
            for a in(0,6,8): ad(drums,DU,s+a,.5)
            for a,q in((2,TK),(3,TK2),(4,TK),(7,TK2),(10,TK),(11,TK2),(12,TK),(14,TK2),(15,TK2)): ad(drums,q,s+a,.38,.15)
        else:
            for a in((0,6,10) if b%2==0 else (0,3,10,14)): K(s+a)
            ad(drums,SN,s+8,1.0 if full else .7,.25); ad(drums,CL,s+8,.9,.3)
            for a in range(0,16,2 if not full else 1): ad(drums,HH,s+a,.30 if a%4==0 else .19)
            if b%2: [ad(drums,HH,s+12+a*.5,.14+.03*a) for a in range(8)]
            if b%4==3: [ad(drums,HH,s+4+a/3,.13+.02*a) for a in range(12)]
    # 前奏
    s=start['intro']; ad(duck,crash(),s,.55,.3)
    if name=='fate':
        for a,m,d in[(2,67,1.6),(4,67,1.6),(6,67,1.6),(8,63,7),(18,65,1.6),(20,65,1.6),(22,65,1.6),(24,62,8)]:
            for q in(m-24,m-12,m): ad(duck,brass(q,d*S+.1),s+a,.30,.6)
            ad(drums,timp(43 if m!=62 else 38),s+a,.55,.4)
    else:
        for a,c,d in Q['fan']:
            for q in CH[c][1]: ad(duck,brass(q+k0,d*S+.12),s+a,.20,.55)
            ad(drums,timp(low(CH[c][0],k0)),s+a,.45,.3)
    ad(duck,riser(32*S),s+32,.5,.2); ad(duck,crash(),s+32,.4,.2); r=low(CH[Q['tonic']][0],k0)
    for a in range(32,64,8): K(s+a)
    for a in range(48,64,2): ad(drums,SN,s+a,.22+.015*(a-48),.15)
    for a in range(32,64,4): ad(duck,spicc(r+12,.3),s+a,.35,.3); ad(duck,spicc(r+19,.3),s+a+2,.25,.3)
    def body(sec,key,full,more):
        s=start[sec]; ad(duck,crash(3),s,.85,.4)
        for i,pt in enumerate(Q[sec]):
            cs=Q['parts'][pt][1].split()
            if i: ad(duck,crash(),s+i*64,.6,.3)
            for b in range(4): bar(s+i*64+b*16,b,cs[b*2:b*2+2],key,full or(sec=='verse' and i==1 and False),more)
            for j,a in enumerate((58,59,60,61,62,63)): ad(drums,SN,s+i*64+a,.3+.05*j,.1); ad(drums,timp(45-j,.4),s+i*64+a,.22)
    body('verse',k0,False,False); body('drop',k0,True,False); body('drop2',k0+2,True,True)
    # 蓄势
    for bn,key in(('build',k0),('build2',k0+2)):
        s=start[bn]; root,tri=CH[Q['dom']]; r=low(root,key); ad(duck,riser(60*S),s,.85,.25)
        arp=[tri[0],tri[1],tri[2],tri[1]+12,tri[2],tri[0]+12,tri[1]+12,tri[2]+12]
        for b in range(4):
            for m in(root%12+60,root%12+67): ad(duck,pad(m+key+(0 if b<2 else 12)-12,16*S+.3),s+b*16,.22+.05*b,.4)
            for a in range(0,16,2):
                if b*16+a<60: ad(music,bass(r,S*1.6),s+b*16+a,.22+.04*b); ad(duck,pluck(arp[a//2]+key,.25,(-1)**(a//2)*.5),s+b*16+a,.13+.035*b,.4)
        for a in range(0,32,4): K(s+a)
        for a in range(32,48,4): K(s+a,.9)
        for a in range(48,60,2): K(s+a,.75)
        a=0.
        while a<60: ad(drums,SN,s+a,.16+.5*(a/60)**1.5,.12); a+=4 if a<16 else 2 if a<32 else 1 if a<48 else .5
    # 斗嘴
    s=start['break']; ad(duck,crash(),s,.7,.5)
    for b,c in enumerate(Q['brk']):
        root,tri=CH[c]; z=s+b*16; r=low(root,k0)
        for q in tri: ad(duck,pad(q-12+k0,16*S+.3),z,.17,.5)
        for a,dd in((0,3.5),(6,1.5),(10,3)): ad(music,bass(r,S*dd),z+a,.52)
        for a in range(0,16,2): ad(duck,pluck(tri[(a//2)%3]+k0+(12 if a%8>=4 else 0),.4,(-1)**(a//2)*.6),z+a,.11,.6); ad(drums,HH,z+a,.2)
        K(z); K(z+10,.75); ad(drums,CL,z+8,.95,.5); ad(drums,SN,z+8,.5,.4)
        if G=='dembow': [ad(drums,CA,z+a,.4,.2) for a in(4,6,7,12,14,15)]
        if G=='offbeat': [ad(drums,TK if a%4==0 else TK2,z+a,.4,.2) for a in(4,6,7,11,12,14,15)]
    for q in quacks: ad(duck,voice(Q['voice'],q['m'],.26),q['s'],.46,.25)
    # 终曲
    s=start['end']; key=k0+2
    for i,a in enumerate((0,4,8,12)):
        K(s+a); ad(drums,SN,s+a,.6,.2); ad(drums,timp(low(CH[Q['tonic']][0],key)),s+a,.4,.2)
        for q in CH[Q['tonic'] if i<3 else Q['dom']][1]: ad(duck,brass(q+key,3*S),s+a,.22,.4)
    R0=low(CH[Q['tonic']][0],key); K(s+16); ad(drums,timp(R0,1.6),s+16,.7,.4); ad(duck,crash(3.4),s+16,1.,.5); ad(music,bass(R0,12*S),s+16,.6)
    for q in[R0+12,*[x+key for x in ton],*[x+key+12 for x in ton]]: ad(duck,brass(q,14*S),s+16,.20,.6)
    # ---------- 混音 / 母带（与《威廉退尔》同一套） ----------
    side=np.ones(N); L=int(.26*SR); sh=1-(.72 if G!='trap' else .55)*(1-np.linspace(0,1,L))**2.2
    for k,g in kicks: i=int(k*S*SR); q=min(L,N-i); side[i:i+q]=np.minimum(side[i:i+q],1-(1-sh[:q])*g)
    side=np.convolve(side,np.ones(60)/60,'same')[:,None]
    t=T(2.0); ir=rng.standard_normal((len(t),2))*np.exp(-t*3.6)[:,None]; ir[:int(.016*SR)]=0; ir=flt(flt(ir,5200),260,'high'); ir/=np.sqrt((ir**2).sum(0))
    rv=np.stack([fftconvolve(wet[:,c],ir[:,c])[:N] for c in(0,1)],1); shelf=lambda x,f,g:x+flt(x,f,'high',1)*g
    pure=(shelf(flt(duck,130,'high'),2600,1.5)*1.45+music*.70+rv*.55)*side; mix=shelf(drums,4500,1.5)*.70+pure
    for b in('build','build2'): a=int((start[b]+60)*S*SR); z=int((start[b]+64)*S*SR); mix[a:z]*=np.exp(-np.arange(z-a)/SR*22)[:,None]
    mix=flt(mix,30,'high'); x=np.tanh(mix*1.15/np.percentile(np.abs(mix),99.7)*.9); pk=maximum_filter1d(np.abs(x).max(1),int(.006*SR)); mix=x*uniform_filter1d(np.minimum(1,.82/np.maximum(pk,1e-6)),int(.004*SR))[:,None]
    for b in('build','build2'): mix[int(start[b]*S*SR):int((start[b]+64)*S*SR)]*=.86
    LG=dict(carmen=.64,turk=.46,fate=.50)[name]
    writew(name,mix); writew(name+'-tonal',pure*.3)
    sp=Spr(); cls=lambda d:1 if d<=1 else 2 if d<=3 else 9
    for m,l in sorted({(m,cls(d)) for c in chart for _,m,d in c['n']}|{(m+z['key'],1) for z in mash for m in sc}): sp.push(f'L{m}_{l}',lead(m,{1:.15,2:.30,9:.95}[l]),.8)
    sp.push('ouch',voice(Q['voice'],58,.55),.8); writew(name+'-sprite',np.concatenate(sp.p))
    au=mix.copy(); whole=np.concatenate(sp.p); gt=lambda n:whole[int(sp.i[n][0]*SR):int(sum(sp.i[n])*SR)]; sl=[slap(i)/np.abs(slap(i)).max()*.9 for i in range(4)]; bg=bigslap(); bg=bg/np.abs(bg).max()*.95
    def ov(x,s,g): k=int(s*S*SR); q=min(len(x),len(au)-k); au[k:k+q]+=x[:q]*g
    for c in chart:
        ov(bg if c.get('big') else sl[c['s']%4],c['s'],.5)
        for a,m,d in c['n']: ov(gt(f'L{m}_{cls(d)}'),c['s']+a,LG)
    writew(name+'-full',np.tanh(au*1.02)*.96)
    json.dump(dict(id=name,title=Q['title'],bpm=Q['bpm'],total=TOTAL,sections=[[n,start[n]] for n,_ in Q['sec']],notes=chart,quacks=[[q['s'],q['k']] for q in quacks],mash=mash,lead=LG,scale=sc,sprite=sp.i),open(f'{HERE}/../src/{name}.json','w',encoding='utf8'),separators=(',',':'),ensure_ascii=False)
    print(name,round(TOTAL*S,1),'秒 巴掌',len(chart))
def weapons():
    sp=Spr(); r=np.random.default_rng(3)
    for v in range(4): sp.push(f'glove{v}',slap(v),.9)
    for v in range(4):   # 平底锅：非谐和金属泛音
        t=T(.75); f=410+v*23; y=sum(a*np.sin(6.283*f*q*t+q)*np.exp(-t*dd) for q,a,dd in((1,1,5),(1.51,.7,6),(2.33,.8,7),(3.17,.55,9),(4.6,.5,13),(6.2,.4,18)))
        y=y*.34+bp(r.standard_normal(len(t)),1800,6500)*np.exp(-t*110)*1.3+np.sin(6.283*105*t)*np.exp(-t*24)*.8; sp.push(f'pan{v}',st(np.tanh(y*1.4)*np.minimum(1,(.75-t)/.1).clip(0)),.85)
    for v in range(4):   # 咸鱼：湿哒哒的两下 + 弹
        t=T(.36); n=r.standard_normal(len(t)); y=0
        for o,g in((0,1),(.028+.004*v,.75),(.062,.4)): u=np.maximum(0,t-o); y=y+bp(n,420+60*v,1900)*np.exp(-u*48)*(t>=o)*g*1.7
        y=y+np.sin(6.283*(150*t+60*t*t*(1+v*.3)))*np.exp(-t*17)*.7+np.sin(6.283*np.cumsum(300+500*np.exp(-((t-.03)/.02)**2))/SR)*np.exp(-t*34)*.35; sp.push(f'fish{v}',st(np.tanh(y*1.6)*np.minimum(1,(.36-t)/.05).clip(0)),.9)
    for v in range(4):   # 熊掌：闷“噗”+ 捏响玩具的“啾”
        t=T(.32); y=flt(r.standard_normal(len(t)),700)*np.exp(-t*30)*1.8+np.sin(6.283*(82*t+1.4*(1-np.exp(-t*30))))*np.exp(-t*18)
        u=np.maximum(0,t-.035); p=np.cumsum((1250+v*120)*(1+.5*np.sin(np.pi*np.minimum(1,u/.16))))/SR; y=y+np.sin(6.283*p)*(t>.035)*np.minimum(1,u/.01)*np.exp(-u*17)*.42+np.sin(12.566*p)*(t>.035)*np.exp(-u*24)*.16
        sp.push(f'paw{v}',st(np.tanh(y*1.3)*np.minimum(1,(.32-t)/.05).clip(0)),.9)
    sp.push('big',bigslap(),.95)
    coin=T(.4); sp.push('coin',st((np.sin(6.283*1319*coin)*(coin<.07)+np.sin(6.283*1976*coin)*(coin>=.07))*np.exp(-coin*7)),.5)
    writew('weapons',np.concatenate(sp.p)); json.dump(sp.i,open(HERE+'/../src/weapons.json','w'),separators=(',',':')); print('weapons',round(sp.at/SR,1))
if __name__=='__main__':
    n=sys.argv[1]; weapons() if n=='weapons' else render(n)
