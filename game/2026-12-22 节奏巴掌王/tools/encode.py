import imageio_ffmpeg,subprocess,os
from concurrent.futures import ThreadPoolExecutor as E
FF=imageio_ffmpeg.get_ffmpeg_exe()
J=[('backing','tell','144k'),('sprite','tell-sprite','128k'),('full','tell-full','192k'),('weapons','weapons','128k')]+[(n+a,n+a,b) for n in('carmen','turk','fate') for a,b in(('','144k'),('-sprite','128k'),('-full','192k'))]
os.makedirs('music/mp3',exist_ok=True)
def f(j):subprocess.run([FF,'-y','-loglevel','error','-i',f'music/out/{j[0]}.wav','-b:a',j[2],f'music/mp3/{j[1]}.mp3'],check=True)
list(E(4).map(f,J))
