# 用测量代替耳朵：每段响度、频段占比、主旋律/伴奏比、调内音占比
import numpy as np, json, wave, sys
def rd(f):
    w=wave.open(f'music/out/{f}.wav'); x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768; return x[int(.25*44100):]
B,F=rd('backing'),rd('full'); n=min(len(B),len(F)); B,F=B[:n],F[:n]; c=json.load(open('src/tell.json',encoding='utf8')); S=60/c['bpm']/4*44100
def spec(x):
    m=x.mean(1); k=len(m)//8192; P=(np.abs(np.fft.rfft(m[:k*8192].reshape(k,-1)*np.hanning(8192),axis=1))**2).mean(0); return P
fr=np.fft.rfftfreq(8192,1/44100); bands=[(30,120),(120,400),(400,2000),(2000,6000),(6000,16000)]
MAJ={0,2,4,5,7,9,11}
se=c['sections']+[['',c['total']]]
print('段      响度dB 峰值 | 30-120 -400 -2k -6k -16k % | 旋律比伴奏(400-6k) | 调内能量')
for i in range(len(se)-1):
    a,z=int(se[i][1]*S),int(se[i+1][1]*S); x=F[a:z]; b=B[a:z]; P=spec(x); tot=P[(fr>30)&(fr<16000)].sum()
    q=[P[(fr>=l)&(fr<h)].sum()/tot*100 for l,h in bands]; k=(fr>400)&(fr<6000); d=spec(x-b)[k].sum()/max(1e-12,spec(b)[k].sum())
    tonic=6 if se[i][0] in('build2','drop2','end') else 4
    Pp=spec(b); r=(fr>110)&(fr<1500); pc=np.round(69+12*np.log2(fr[r]/440)).astype(int)%12; inn=np.isin((pc-tonic)%12,list(MAJ)); pk=Pp[r]>np.median(Pp[r])*8
    print(f"{se[i][0]:7s} {10*np.log10((x**2).mean()):6.1f} {np.abs(x).max():.2f} | "+' '.join(f'{v:4.0f}' for v in q)+f" | {10*np.log10(d):5.1f} dB | {Pp[r][inn&pk].sum()/Pp[r][pk].sum()*100:.0f}%")
print('削波样本',int((np.abs(F)>.985).sum()))
