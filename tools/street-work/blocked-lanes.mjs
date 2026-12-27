// footpaths and lanes that my new walls would cut
import {fileURLToPath as F2P} from 'node:url';const D=F2P(new URL('../../',import.meta.url));
const {load}=await import('../load.mjs');const W=await load();const x=(a,b,c,d,e,f,g,h)=>{const o=(p,q,r,s,t,u)=>(r-p)*(u-q)-(s-q)*(t-p);return o(a,b,c,d,e,f)*o(a,b,c,d,g,h)<0&&o(e,f,g,h,a,b)*o(e,f,g,h,c,d)<0;};let n=0;
const BB=[[0,0,20000,20000]];
for(let i=0;i<W.nWall;i++){const k=W.waType[i]>>4;if(W.waType[i]<16)continue;for(let p=W.waPt[i];p<W.waPt[i+1]-1;p++){const a=W.waXY[p*2],b=W.waXY[p*2+1],c=W.waXY[p*2+2],d=W.waXY[p*2+3];if(!BB.some(q=>a>q[0]&&b>q[1]&&a<q[2]&&b<q[3]))continue;W.rGrid.each(Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d),r=>{if(W.rType[r]===10||(W.rFlags[r]&6))return;for(let q=W.rPt[r];q<W.rPt[r+1]-1;q++)if(x(a,b,c,d,W.rXY[q*2],W.rXY[q*2+1],W.rXY[q*2+2],W.rXY[q*2+3])){n++;console.log('wall kind',k,'cuts road',r,'type',W.rType[r],'at',a.toFixed(0),b.toFixed(0));}});}}console.log('cuts',n);
