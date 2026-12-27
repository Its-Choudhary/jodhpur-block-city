// Usage: SND_WORK=folder python3 get.py   then   SND_WORK=folder node build.mjs   (needs ffmpeg)
// Cuts the CC0 recordings into short game sounds, makes seamless loops, evens the loudness and packs all into game/data/sounds.bin
import fs from 'fs';import {execFileSync,execFile} from 'child_process';import {fileURLToPath} from 'url';import {S,rd,wr,rms,db,pitch} from './sndlib.mjs';
const OUT=fileURLToPath(new URL('../../game/data/',import.meta.url)),TMP=S+'snd_cut/';fs.mkdirSync(TMP,{recursive:true});
const SR=32000,M=0.06; // margin on both sides of a loop
const biq=(x,sr,t,f,g=0,q=.707)=>{const w=2*Math.PI*f/sr,c=Math.cos(w),s=Math.sin(w),al=s/2/q,A=10**(g/40);let b0,b1,b2,a0,a1,a2;if(t==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+al;a1=-2*c;a2=1-al;}else if(t==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+al;a1=-2*c;a2=1-al;}else if(t==='pk'){b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A;}else{const r=2*Math.sqrt(A)*al,k=t==='hs'?1:-1;b0=A*((A+1)+k*(A-1)*c+r);b1=-2*k*A*((A-1)+k*(A+1)*c);b2=A*((A+1)+k*(A-1)*c-r);a0=(A+1)-k*(A-1)*c+r;a1=2*k*((A-1)-k*(A+1)*c);a2=(A+1)-k*(A-1)*c-r;}
 const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=(b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2)/a0;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;};
const res=(x,a,b)=>{if(a===b)return x;const n=Math.floor(x.length*b/a),y=new Float32Array(n),r=a/b;let z=x;if(b<a)z=biq(biq(x,a,'lp',b*.46),a,'lp',b*.46);for(let i=0;i<n;i++){const p=i*r,j=Math.floor(p),t=p-j,q=(k)=>z[Math.min(z.length-1,Math.max(0,j+k))];const p0=q(-1),p1=q(0),p2=q(1),p3=q(2);y[i]=p1+.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0)));}return y;};
const cache={};const src=(k)=>cache[k]||(cache[k]=(()=>{const {x,sr}=rd(S+'snd_src/'+k+'.wav');return res(x,sr,SR);})());
const SOFT=(v)=>Math.abs(v)<.8?v:Math.sign(v)*(.8+.2*Math.tanh((Math.abs(v)-.8)/.2));
// name: [id, start, end, {loop, eq:[[type,f,gain,q]], lv: loudness target dB, on: snap start to the attack, out: fade out s, in: fade in s, tr: tremble removal}]
const D={
 idle:[386793,.5,4.5,{loop:1,per:1,lo:20,hi:60,eq:[['hp',35],['ls',110,-3]],lv:-20}],
 car0:[433584,5,7.4,{loop:1,per:1,eq:[['hp',32],['ls',90,-7],['hs',220,11],['pk',420,4]],lv:-20}],
 car1:[433584,13.55,14.85,{loop:1,per:1,eq:[['hp',50],['ls',110,-5],['hs',300,9]],lv:-20}],
 car2:[432654,7,7.98,{loop:1,per:1,eq:[['hp',60],['hs',5000,-4]],lv:-20}],
 moto0:[432304,1,3.9,{loop:1,per:1,F:11.1,eq:[['hp',35],['hs',240,8]],lv:-20}],
 moto1:[274962,12.85,14.15,{loop:1,per:1,F:17.4,eq:[['hp',38],['hs',260,5]],lv:-20}],
 moto2:[274962,17.15,18.15,{loop:1,per:1,F:22.3,eq:[['hp',38],['hs',260,5]],lv:-20}],
 two0:[378347,1.6,3.6,{loop:1,per:1,F:13.9,eq:[['hp',70],['pk',500,4]],lv:-20}],
 two1:[378340,11.1,12.1,{loop:1,per:1,F:44,eq:[['hp',70],['hs',6500,-5]],lv:-20}],
 dsl0:[186935,.3,3.4,{loop:1,per:1,lo:14,hi:60,eq:[['hp',35],['ls',120,4]],lv:-20}],
 dsl2:[125169,4.25,5.1,{loop:1,per:1,F:66,eq:[['hp',40],['hs',4500,-3]],lv:-20}],
 dsl1:[186962,5.95,7.02,{loop:1,per:1,F:134,eq:[['hp',45],['hs',4000,-3]],lv:-20}],
 bus0:[186940,.3,3.2,{loop:1,per:1,F:41,eq:[['hp',35],['hs',3500,-3]],lv:-20}],
 road:[404975,10.4,16.2,{loop:1,eq:[['hp',45],['ls',110,-6],['hs',300,8]],lv:-22}],
 skid:[104026,.38,1.15,{loop:1,eq:[['hp',300]],lv:-20}], skid2:[426021,.4,1.24,{loop:1,eq:[['hp',250]],lv:-20}],
 start:[405322,.0,1.9,{eq:[['hp',60]],lv:-18,out:.7}],
 horn0:[329612,3.2,4.3,{on:1,eq:[['hp',200]],lv:-15,out:.12}], horn1:[331540,4.1,5.25,{on:1,eq:[['hp',200]],lv:-15,out:.1}], horn2:[331542,3.6,5.35,{on:1,eq:[['hp',200]],lv:-15,out:.12}], horn3:[125520,4.45,5.65,{on:1,eq:[['hp',200]],lv:-15,out:.12}],
 hornm:[371450,1.4,3.6,{on:1,eq:[['hp',150]],lv:-15,out:.12}], hornm2:[371450,5,6.45,{on:1,eq:[['hp',150]],lv:-15,out:.12}], air:[68999,.4,2.3,{on:1,eq:[['hp',120]],lv:-14,out:.8}],
 wail:[159753,1.75,6.9,{loop:1,cyc:1,kr:[4.7,4.9],eq:[['hp',300]],lv:-18}], yelp:[393666,.3,2.6,{loop:1,cyc:1,eq:[['hp',420],['hp',420]],lv:-18}], blip:[156868,3.3,4.05,{on:1,eq:[['hp',300]],lv:-17,out:.1}],
 pistol:[427592,.1,1.3,{on:1,lv:-13,out:.5}], shotgun:[156904,0,.48,{on:1,lv:-11,out:.2}], katta:[159710,0,1.05,{on:1,lv:-11,out:.35}], pump:[159710,1.1,1.8,{eq:[['hp',250]],on:1,lv:-20,out:.1}], ak:[432366,0,1,{on:1,lv:-12,out:.5}], rifle:[162397,0,.65,{on:1,lv:-12,out:.15}], reload:[149177,.98,1.5,{eq:[['hp',200]],on:1,lv:-20,out:.05}], far:[431828,1.2,3.2,{on:1,lv:-18,out:1}],
 boom:[388329,0,3.2,{on:1,lv:-10,out:1.2}], boom2:[434430,0,2.6,{on:1,lv:-10,out:.9}], hiss:[401609,0,.9,{on:1,lv:-16,out:.3}],
 crash0:[332058,.0,.88,{on:1,lv:-13,out:.45}], crash1:[426021,1.33,2.75,{on:1,lv:-13,out:.6}], crash2:[420356,0,1.1,{on:1,lv:-14,out:.5}], metal:[414848,0,.7,{on:1,lv:-15,out:.35}], clang:[209772,.1,1.1,{on:1,lv:-15,out:.5}],
 glass:[389804,.28,.72,{on:1,eq:[['hp',500]],lv:-17,out:.15}], glass2:[245410,0,1.1,{on:1,eq:[['hp',500]],lv:-17,out:.5}],
 dopen:[387983,.3,.72,{on:1,lv:-19,out:.12}], dclose:[387983,2.78,3.2,{on:1,lv:-16,out:.12}], dclose2:[369051,0,.6,{on:1,lv:-16,out:.2}],
 punch:[348243,0,.42,{on:1,lv:-14,out:.15}], body:[346692,.4,.95,{on:1,lv:-15,out:.15}], thud:[332668,.02,.5,{on:1,lv:-14,out:.15}], swish:[395368,.0,.3,{lv:-22,eq:[['hp',200]],out:.08,in:.02}], swish2:[395265,0,.35,{lv:-20,eq:[['hp',250]],out:.1}],
 step0:[166509,0,.22,{on:1,eq:[['hp',70],['hs',900,4]],lv:-20,out:.08}], step1:[431902,1.1,1.38,{on:1,eq:[['hp',90]],lv:-20,out:.08}], step2:[431902,1.66,1.94,{on:1,eq:[['hp',90]],lv:-20,out:.08}], step3:[431902,2.77,3.05,{on:1,eq:[['hp',90]],lv:-20,out:.08}],
 sand0:[166510,0,.3,{on:1,eq:[['hp',90]],lv:-21,out:.1}], sand1:[223154,0,.3,{on:1,eq:[['hp',90]],lv:-21,out:.1}], sand2:[419931,1.95,2.35,{on:1,eq:[['hp',250]],lv:-21,out:.12}], sand3:[419931,3.95,4.35,{on:1,eq:[['hp',250]],lv:-21,out:.12}],
 splash:[417752,.1,2.4,{on:1,lv:-17,out:.9}], coin:[400115,.2,.75,{on:1,eq:[['hp',500]],lv:-20,out:.2}], cash:[351304,.55,1.9,{on:1,eq:[['hp',200]],lv:-18,out:.6}],
 man0:[399626,.55,.85,{on:1,eq:[['hp',90]],lv:-16,out:.06}], man1:[391362,.12,.85,{on:1,eq:[['hp',100]],lv:-17,out:.15}], man2:[396799,0,.98,{on:1,eq:[['hp',90]],lv:-16,out:.25}], man3:[391362,1.3,2.25,{on:1,eq:[['hp',100]],lv:-17,out:.15}], wom0:[391358,1.45,2.2,{on:1,eq:[['hp',150]],lv:-17,out:.15}], wom1:[391358,.1,1.05,{on:1,eq:[['hp',150]],lv:-17,out:.15}],
 crow0:[54973,0,.46,{on:1,eq:[['hp',400]],lv:-19,out:.08}], crow1:[389609,.2,2.25,{on:1,eq:[['hp',500]],lv:-19,out:.1}], crow2:[389609,2.45,5.3,{on:1,eq:[['hp',500]],lv:-19,out:.1}],
 dog0:[418156,4.7,6.4,{on:1,eq:[['hp',120]],lv:-18,out:.1}], dog1:[418156,7.8,9.3,{on:1,eq:[['hp',120]],lv:-18,out:.1}], dog2:[418154,3.6,6.2,{on:1,eq:[['hp',150]],lv:-19,out:.1}],
 cow0:[233127,.65,2.35,{on:1,eq:[['hp',90]],lv:-18,out:.2}], cow1:[233133,.6,2.2,{on:1,eq:[['hp',90]],lv:-18,out:.2}], goat0:[385913,2.7,3.45,{on:1,eq:[['hp',250]],lv:-19,out:.1}], goat1:[385913,5.2,5.75,{on:1,eq:[['hp',250]],lv:-19,out:.1}], cock:[411424,0,2.75,{on:1,eq:[['hp',300]],lv:-20,out:.3}],
 parrot:[395617,9,18.5,{loop:1,xf:.8,eq:[['hp',1300],['hp',1300]],lv:-25}], cricket:[395222,2,9,{loop:1,xf:.5,eq:[['hp',2500],['hp',2500]],lv:-27}],
 bells:[271626,.9,7.3,{eq:[['hp',420]],lv:-20,in:.15,out:.8}], bell1:[200318,.02,2.6,{on:1,eq:[['hp',300]],lv:-20,out:.8}], cycle:[404100,.05,1.15,{on:1,eq:[['hp',900]],lv:-20,out:.25}],
 street:[221639,0,17.5,{loop:1,xf:1.5,eq:[['hp',90],['ls',160,-5]],lv:-24}], traffic:[425077,5,16,{loop:1,xf:1,eq:[['hp',60],['ls',120,-7],['hs',400,4]],lv:-25}], crowd:[360702,.4,10.9,{loop:1,xf:1,eq:[['hp',120]],lv:-24}], wind:[393004,.2,4.8,{loop:1,xf:.8,eq:[['hp',70],['pk',5000,-10,2]],lv:-25}],
 train:[388569,8,18,{loop:1,xf:1,eq:[['hp',70]],lv:-22}],
 // instruments for the radio (m = note number of the recording)
 i_ghe:[130408,0,1.1,{on:1,m:42.0,lv:-15,out:.5}], i_ghe2:[130404,0,1.1,{on:1,m:43.87,lv:-15,out:.5}], i_na:[130421,0,.5,{on:1,m:80.1,lv:-17,out:.2}], i_tas:[130426,0,.6,{on:1,m:73,lv:-17,out:.3}], i_tun:[130416,0,1.2,{on:1,m:63.17,lv:-17,out:.5}], i_te:[130418,0,.3,{on:1,m:60,lv:-17,out:.1}], i_ke:[130407,0,.3,{on:1,m:60,lv:-17,out:.1}],
 i_vio:[55944,.05,2.7,{m:64.93,lv:-19,in:.03,out:.4}], i_vio2:[55915,.02,2.7,{m:69.96,lv:-19,in:.03,out:.4}], i_fl:[373294,.02,2.7,{m:72.03,lv:-19,in:.02,out:.4}], i_fl2:[373299,.03,2.7,{m:75.98,lv:-19,in:.02,out:.4}],
 i_acc:[333711,.01,1.95,{m:59.95,lv:-19,in:.01,out:.3}], i_acc2:[333718,.01,1.75,{m:71.98,lv:-19,in:.01,out:.3}], i_nyl:[361578,0,1.5,{on:1,m:69.03,lv:-18,out:.7}], i_nyl2:[361585,0,1,{on:1,m:81.01,lv:-18,out:.5}],
 i_bass:[266458,0,1.8,{on:1,m:34.18,lv:-16,out:.6}], i_bass2:[266462,0,1.6,{on:1,m:38.07,lv:-16,out:.6}], i_kick:[387931,0,.33,{on:1,m:60,lv:-14,out:.1}], i_kick2:[276802,0,.8,{on:1,m:60,lv:-14,out:.4}], i_sn:[264787,0,.45,{on:1,m:60,eq:[['hp',110]],lv:-16,out:.25}], i_hat:[271421,0,.12,{on:1,m:60,eq:[['hp',3000]],lv:-20,out:.06}], i_ohat:[50945,0,.55,{on:1,m:60,eq:[['hp',2500]],lv:-21,out:.35}], i_clap:[432910,.1,.4,{on:1,m:60,eq:[['hp',300]],lv:-16,out:.15}], i_tam:[276315,.15,.5,{on:1,m:60,eq:[['hp',900]],lv:-21,out:.15}],
};
const T={};for(const r of JSON.parse(fs.readFileSync(new URL('./sources.json',import.meta.url))))T[r.id]={license:r.licence,title:r.title,uploader:r.by};
const meta={},only=process.argv[2]?process.argv[2].split(','):null,credit={};let secs=0;const jobs=[];
for(const [n,[id,a,e,o]] of Object.entries(D)){if(only&&!only.includes(n))continue;if(!T[id]||T[id].license!=='CC0 1.0')throw new Error('no free licence listed for '+n);credit[id]=[T[id].title,T[id].uploader];
 let x=src(String(id));for(const q of o.eq||[['hp',30]])x=biq(x,SR,q[0],q[1],q[2],q[3]);let i0=Math.floor(a*SR),i1=Math.min(x.length,Math.floor(e*SR));
 if(o.on){let pk=0;for(let i=i0;i<i1;i++)pk=Math.max(pk,Math.abs(x[i]));let i=i0;while(i<i1&&Math.abs(x[i])<pk*.12)i++;i0=Math.max(0,i-Math.floor(SR*.003));}
 let y,L=0,info='';
 if(o.loop){let xf=Math.floor((o.xf||(o.per?.12:.15))*SR),n0=i1-i0-xf;if(o.per||o.cyc){ // best place to join the end to the start
   const w=Math.floor(SR*(o.cyc?.25:.12)),lo=o.kr?Math.floor(o.kr[0]*SR):Math.floor((i1-i0)*(o.cyc?.3:.5)),hi2=o.kr?Math.floor(o.kr[1]*SR):1e9;let best=-9;const st=4;for(let k=lo;k+w<i1-i0&&k<hi2;k+=1){let s=0,p=0,q=0;for(let j=0;j<w;j+=st){const u=x[i0+j],v=x[i0+k+j];s+=u*v;p+=u*u;q+=v*v;}const c=s/Math.sqrt(p*q+1e-12);if(c>best+.0005){best=c;n0=k;}}xf=Math.min(w,i1-i0-n0);o.c=Math.max(0,best);info='join '+best.toFixed(2);}
  L=n0;const l=new Float32Array(L);for(let i=0;i<L;i++)l[i]=x[i0+i];const lin=o.per||o.cyc;for(let i=0;i<xf;i++){const t=(i+.5)/xf,q=lin?1/Math.sqrt(t*t+(1-t)*(1-t)+2*o.c*t*(1-t)):1,u=lin?t*q:Math.sin(t*Math.PI/2),v=lin?(1-t)*q:Math.cos(t*Math.PI/2);l[i]=x[i0+i]*u+(x[i0+L+i]||0)*v;}
  const m=Math.floor(M*SR);y=new Float32Array(L+2*m);for(let i=0;i<y.length;i++)y[i]=l[((i-m)%L+L)%L];}
 else{y=x.slice(i0,i1);const fo=Math.floor((o.out||.05)*SR),fi=Math.floor((o.in||.001)*SR);for(let i=0;i<fi;i++)y[i]*=i/fi;for(let i=0;i<fo&&i<y.length;i++)y[y.length-1-i]*=(i/fo)**1.5;}
 // loudness: loops by average, hits by their loudest 120 ms
 let r;if(o.loop)r=rms(y);else{r=0;const w=Math.floor(SR*.12);for(let i=0;i<Math.max(1,y.length-w);i+=w>>2)r=Math.max(r,rms(y,i,Math.min(y.length,i+w)));}
 const g=10**(o.lv/20)/r;let pk=0;for(let i=0;i<y.length;i++){y[i]=SOFT(y[i]*g);pk=Math.max(pk,Math.abs(y[i]));}
 const m={d:+(y.length/SR).toFixed(4)};if(o.m)m.m=o.m;if(o.loop){m.l=[M,+(M+L/SR).toFixed(5)];}
 if(o.F){m.f=o.F;info+=' F '+o.F;}else if(o.per){const c=pitch(y,SR,Math.floor(M*SR),Math.min(L,SR*2),o.lo||20,o.hi||260);m.f=+c[0].toFixed(1);info+=' f '+c[0].toFixed(1)+' '+c[1].toFixed(2);}
 meta[n]=m;secs+=m.d;wr(TMP+n+'.wav',y,SR);jobs.push(n);console.log(n.padEnd(8),String(id).padEnd(7),m.d.toFixed(2)+'s','gain',db(g).toFixed(0).padStart(3),'pk',db(pk).toFixed(1),info);}
await Promise.all([0,1,2,3].map(async(k)=>{for(let i=k;i<jobs.length;i+=4)await new Promise((r,j)=>execFile('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',TMP+jobs[i]+'.wav','-c:a','libopus','-b:a',meta[jobs[i]].l?'40k':'48k','-application','audio','-map_metadata','-1',TMP+jobs[i]+'.ogg'],(e)=>e?j(e):r()));}));
if(!only){const B=[];let o=0;for(const n of jobs){const b=fs.readFileSync(TMP+n+'.ogg');meta[n].o=o;meta[n].n=b.length;o+=b.length;B.push(b);}const h=Buffer.from(JSON.stringify(meta)),q=Buffer.alloc(4);q.writeUInt32LE(h.length);fs.writeFileSync(OUT+'sounds.bin',Buffer.concat([q,h,...B]));fs.writeFileSync(S+'snd_credit.json',JSON.stringify(credit,null,0));console.log('sounds',jobs.length,'seconds',secs.toFixed(0),'file KB',(o+h.length)>>10,'recordings used',Object.keys(credit).length);}
