# Downloads the recordings named in sources.json (all CC0, from the FSD50K collection on Hugging Face) into $SND_WORK/snd_src
import json,os,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
H=os.path.dirname(os.path.abspath(__file__)); W=os.path.join(os.environ.get('SND_WORK') or os.path.join(H,'work'),'snd_src'); os.makedirs(W,exist_ok=True)
def get(k):
    p=os.path.join(W,f'{k}.wav')
    if os.path.exists(p): return 0
    for s in ('dev','eval'):
        try:
            b=urllib.request.urlopen(urllib.request.Request(f'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{s}/{k}.wav',headers={'User-Agent':'sound-build/1.0'}),timeout=40).read()
            if b[:4]==b'RIFF': open(p,'wb').write(b); return len(b)
        except Exception: pass
    print('not found',k,file=sys.stderr); return 0
with ThreadPoolExecutor(4) as ex: print(sum(ex.map(get,[q['id'] for q in json.load(open(os.path.join(H,'sources.json')))]))//1024,'KB')
