# Cuts one long recording of many police lines into single lines.
# python cut.py long.wav order.json words.json outdir prefix     order: [[key, number, words], ...] as spoken; words: [[start, end, word], ...] from a speech recogniser
import sys,json,re,unicodedata,numpy as np,soundfile as sf
wav,order,words,out,pre=sys.argv[1:6]; O=json.load(open(order)); X=json.load(open(words)); w,sr=sf.read(wav)
def n(s): return re.sub(r'[^\u0900-\u097Fa-z]','',unicodedata.normalize('NFD',s.lower())).replace('\u093c','').replace('ँ','ं').replace('ी','ि').replace('ू','ु')
R=[];Q=[]
for i,o in enumerate(O): R+=[(c,i) for c in n(o[2])]
for a,b,t in X:
    t=n(t); Q+=[(c,a+(b-a)*k/len(t),a+(b-a)*(k+1)/len(t)) for k,c in enumerate(t)]
A,B=len(R),len(Q); D=np.zeros((A+1,B+1),'int32'); D[:,0]=np.arange(A+1); D[0]=np.arange(B+1); qc=np.array([ord(c[0]) for c in Q])
for i in range(1,A+1):
    m=np.minimum(D[i-1,:-1]+(qc!=ord(R[i-1][0]))*2,D[i-1,1:]+1); r=np.concatenate([[i],m]); D[i]=np.minimum.accumulate(r-np.arange(B+1))+np.arange(B+1)
hit={}; i,j=A,B
while i and j:
    if D[i,j]==D[i-1,j-1]+(0 if R[i-1][0]==Q[j-1][0] else 2):
        if R[i-1][0]==Q[j-1][0]: hit.setdefault(R[i-1][1],[]).append(j-1)
        i-=1;j-=1
    elif D[i,j]==D[i-1,j]+1: i-=1
    else: j-=1
h=sr//200; e=np.sqrt((w[:len(w)//h*h].reshape(-1,h)**2).mean(1)); db=20*np.log10(e+1e-6); lo=np.percentile(db,90)-30; N=len(O)
S=[];E=[]
for k in range(N): L=hit.get(k,[]); S.append(Q[min(L)][1] if L else None); E.append(Q[max(L)][2] if L else None)
cuts=[0.]
for k in range(N-1):
    a=E[k]; b=S[k+1]
    if a is None: a=cuts[-1]+.3
    if b is None: b=a+.5
    a,b=min(a,b)-.3,max(a,b)+.3; a=max(a,cuts[-1]+.25); i0,i1=int(a*200),max(int(b*200),int(a*200)+20); q=db[i0:i1]<lo; best=(0,0);s=None
    for i,v in enumerate(list(q)+[False]):
        if v and s is None: s=i
        if not v and s is not None:
            if i-s>best[0]: best=(i-s,s)
            s=None
    cuts.append((i0+best[1]+best[0]/2)/200 if best[0]>3 else (i0+int(db[i0:i1].argmin()))/200)
cuts.append(len(w)/sr); bad=[];res=[]; rate=np.median([(cuts[k+1]-cuts[k])/max(4,len(n(O[k][2]))) for k in range(N)])
# second look: where two neighbours have a strange length, take the pause that suits both best
ex=[max(4,len(n(o[2])))*rate for o in O]; odd=lambda a,b,k: abs(np.log(max(.05,b-a)/ex[k]))
for k in range(N-1):
    a,m,b=cuts[k:k+3]; now=odd(a,m,k)+odd(m,b,k+1)
    if max(odd(a,m,k),odd(m,b,k+1))<.75 or min(len(set(hit.get(i,[])))/max(1,len(n(O[i][2]))) for i in (k,k+1))>.65: continue
    q=db[int(a*200):int(b*200)]<lo; s=None; C=[]
    for i,v in enumerate(list(q)+[False]):
        if v and s is None: s=i
        if not v and s is not None:
            if i-s>7: x=a+(s+i)/400; C.append((odd(a,x,k)+odd(x,b,k+1)-(i-s)/200,x))
            s=None
    if C and min(C)[0]<now-.35: cuts[k+1]=min(C)[1]; print('  moved the cut after',k,O[k][2][:20],round(m,2),'to',round(cuts[k+1],2))
for k in range(N):
    y=w[int(cuts[k]*sr):int(cuts[k+1]*sr)]; m=np.abs(y)>.03*max(.05,np.abs(y).max()); a,b=m.argmax(),len(y)-m[::-1].argmax(); y=y[max(0,a-int(.015*sr)):b+int(.06*sr)].copy(); f=int(.012*sr); y[:f]*=np.linspace(0,1,f); y[-f:]*=np.linspace(1,0,f)
    sf.write(f'{out}/{pre}{k}.wav',y,sr); d=len(y)/sr; c=len(set(hit.get(k,[])))/max(1,len(n(O[k][2]))); q=d/max(4,len(n(O[k][2])))/rate; res.append([k,round(d,2)])
    if c<.6 or q>1.9 or q<.4: bad.append((k,O[k][2][:26],'match',round(c,2),'len',round(d,2),'x',round(q,2)))
json.dump(res,open(f'{out}/{pre}.json','w')); print(N,'lines, doubtful',len(bad)); [print(' ',*b) for b in bad[:40]]
