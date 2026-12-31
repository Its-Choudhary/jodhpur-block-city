# The control room: every sentence and every name as one small recording, spoken by a computer voice (Supertonic 3), with the sound of a police radio on it.
# python radio.py coptalk.js names.txt outdir voice prefix [words to make again]  Pieces that exist are kept   (needs: pip install supertonic, ffmpeg)
import sys,re,json,os,hashlib,subprocess,numpy as np,soundfile as sf
from concurrent.futures import ThreadPoolExecutor
src,names,out,voice,pre=sys.argv[1:6]; os.makedirs(out,exist_ok=True)
js=open(src).read(); T=set()
for k,v in re.findall(r"\b(r(?:\d|car|foot|lost|found|tip|call|heli|fuel|block|spike|end|got|down|hdown)): \[(.*?)\](?=,|\n)",js):
    for line in re.findall(r"\|([^']*)'",v):
        for p in re.split(r'(?:यूनिट )?\{\w+\}[।!]?',line):
            p=p.strip(' ।')
            if p: T.add(p)
for i in range(2,11): T.add('यूनिट '+'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस'.split()[i])
w=js[js.index('const WHAT'):]; w=w[:w.index('\n')]
for x in re.findall(r"\|([^']*)'",w): T.add(x)
T.add('गड़बड़'); T.add('सस्पेक्ट')
for l in open(names):
    if '=' in l and l[0]!='#': T.add(l.strip().split('=')[1])
from supertonic import TTS
tts=TTS(auto_download=False,intra_op_num_threads=4); st=tts.get_voice_style(voice_name=voice); L=sorted(T); print(voice,len(L),'pieces',flush=True)
FX='highpass=f=420,highpass=f=420,lowpass=f=3000,lowpass=f=3000,acompressor=threshold=0.05:ratio=8:attack=3:release=80:makeup=6,volume=1.6,asoftclip=type=tanh'
def enc(i,p): subprocess.run(['ffmpeg','-v','error','-y','-i',p+'.wav','-af',FX+',volume=0.8','-ar','16000','-ac','1','-c:a','libopus','-b:a','18k','-application','voip','-map_metadata','-1',p+'.ogg'],check=True)
J=[];ex=ThreadPoolExecutor(3); meta={}; old=json.load(open(f'{out}/{pre}.json')) if os.path.exists(f'{out}/{pre}.json') else {}; new=0
for t in L:
    if t in old and t not in sys.argv[6:]: meta[t]=old[t]; continue
    i=hashlib.md5(t.encode()).hexdigest()[:8]; new+=1
    say=t.replace('ख़','ख').replace('क़','क').replace('ग़','ग'); say+='' if say[-1] in '!?' else '।'
    y,_=tts.synthesize(say,voice_style=st,lang='hi',total_steps=10,speed=.98 if len(t)<18 else 1.08); y=np.asarray(y).squeeze(); sr=tts.sample_rate
    e=np.abs(y)>.012*np.abs(y).max(); a,b=e.argmax(),len(y)-e[::-1].argmax(); y=y[max(0,a-int(.02*sr)):b+int(.05*sr)]; y=y/np.sqrt((y[np.abs(y)>.02]**2).mean())*.12
    p=f'{out}/{pre}{i}'; sf.write(p+'.wav',np.clip(y,-1,1),sr); meta[t]=[f'{pre}{i}',round(len(y)/sr,2)]; J.append(ex.submit(enc,i,p))
[j.result() for j in J]; json.dump(meta,open(f'{out}/{pre}.json','w'),ensure_ascii=False); print(voice,'new',new,'seconds',round(sum(v[1] for v in meta.values())),'KB',sum(os.path.getsize(f'{out}/{v[0]}.ogg') for v in meta.values())>>10)
