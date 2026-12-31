# Puts all pieces into game/data/voices.bin.   python pack.py coptalk.js names.txt raddir out.bin  one:cutdir:prefix:order.json two:cutdir:prefix:order.json ...
import sys,re,json,os,subprocess,struct,numpy as np,soundfile as sf
from concurrent.futures import ThreadPoolExecutor
src,names,rad,out=sys.argv[1:5]; js=open(src).read(); SAY={}
for k,v in re.findall(r"\b(\w+): \[((?:'[^']*\|[^']*'(?:, )?)+)\]",js): SAY[k]=[x for x in re.findall(r"\|([^']*)'",v)]
C=[];blob=[];off=0;H={'c':C,'one':{},'two':{},'a':{},'b':{},'n':{}}
def add(b,d):
    global off; C.append([off,len(b),round(d,2)]); blob.append(b); off+=len(b); return len(C)-1
PA='highpass=f=300,lowpass=f=4200,aecho=0.8:0.6:70|160:0.28|0.16,acompressor=threshold=0.08:ratio=5:makeup=3,asoftclip=type=tanh,'
def enc(p,fx):
    y,sr=sf.read(p); a=np.abs(y); r=np.sqrt((y[a>.08*a.max()]**2).mean()); y=np.tanh(y*(.17/r)*1.05)*.95; q=p[:-4]+'_n.wav'; sf.write(q,y,sr); o=p[:-4]+'.ogg'
    subprocess.run(['ffmpeg','-v','error','-y','-i',q,'-af',fx+'alimiter=limit=0.9','-ar','24000','-ac','1','-c:a','libopus','-b:a','24k','-application','voip','-map_metadata','-1',o],check=True); os.remove(q); return open(o,'rb').read(),len(y)/sr
ex=ThreadPoolExecutor(6); J=[]
for a in sys.argv[5:]:
    v,d,p,o=a.split(':'); O=json.load(open(o))
    for i,(k,n,h) in enumerate(O): J.append((v,h if k=='now' else SAY[k][n],ex.submit(enc,f'{d}/{p}{i}.wav',PA if k.startswith('pa') and k!='paid' else '')))
for v,h,j in J: H[v][h]=add(*j.result())
for v in 'ab':
    for t,(f,d) in json.load(open(f'{rad}/{v}.json')).items(): H[v][t]=add(open(f'{rad}/{f}.ogg','rb').read(),d)
sec=None
for l in open(names):
    l=l.strip()
    if not l or l[0]=='#': continue
    if l[0]=='[': sec=H['n'].setdefault(l[1:-1],{}); continue
    a,h=l.split('=')
    for x in a.split('|'): sec[x.lower()]=h
h=json.dumps(H,ensure_ascii=False,separators=(',',':')).encode(); open(out,'wb').write(struct.pack('<I',len(h))+h+b''.join(blob))
print('pieces',len(C),{k:len(H[k]) for k in ('one','two','a','b')},'seconds',round(sum(c[2] for c in C)),'KB',(4+len(h)+off)>>10,'header KB',len(h)>>10)
