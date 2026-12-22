# python tools/check.py carmen：每段响度 / 高频 / 旋律比伴奏 / 和声乐器最强的音
import numpy as np,json,wave,sys
n=sys.argv[1]
def rd(f): w=wave.open(f'music/out/{f}.wav'); return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)[11025:]/32768
B,F,Tn=rd(n),rd(n+'-full'),rd(n+'-tonal'); c=json.load(open(f'src/{n}.json',encoding='utf8')); S=60/c['bpm']/4*44100; se=c['sections']+[['',c['total']]]
def sp(x,N=16384): m=x.mean(1); return sum(np.abs(np.fft.rfft(m[j:j+N]*np.hanning(N)))**2 for j in range(0,len(m)-N,N))
fr=np.fft.rfftfreq(16384,1/44100); print(n)
for i in range(len(se)-1):
    a,z=int(se[i][1]*S),int(se[i+1][1]*S); P=sp(F[a:z]); k=(fr>400)&(fr<6000); r=(fr>150)&(fr<1500); pc=np.round(69+12*np.log2(fr[r]/440)).astype(int)%12; Q=sp(Tn[a:z])[r]; v=np.array([Q[pc==q].sum() for q in range(12)]); v/=v.sum(); o=np.argsort(-v)[:6]
    print(f"{se[i][0]:7s} {10*np.log10((F[a:z]**2).mean()):6.1f}dB 高频{P[(fr>2000)].sum()/P.sum()*100:3.0f}% 低频{P[fr<120].sum()/P.sum()*100:3.0f}% 旋律/伴奏{10*np.log10(sp(F[a:z]-B[a:z])[k].sum()/sp(B[a:z])[k].sum()):5.1f}dB  "+' '.join('C C# D D# E F F# G G# A A# B'.split()[q]+f'{v[q]*100:.0f}' for q in o))
s=[x['s'] for x in c['notes']]; print('削波',int((np.abs(F)>.985).sum()),'最密',round(min(np.diff(s))*S/44.1),'ms')
