// 1 m walk grid + A* (guide arrow, robots). Keeps clear of posts so paths do not graze them.
import {X0,X1,Z0,Z1,roomy} from './world.mjs';
const W=X1-X0,H=Z1-Z0;
const grids={};
function grid(open){
 const k=['B','C','D','E','F'].map(a=>open[a]?1:0).join('');if(grids[k])return grids[k];
 const g=new Uint8Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++)g[j*W+i]=roomy(X0+i+.5,Z0+j+.5,open,.75)?1:0;
 return grids[k]=g;
}
const ix=v=>Math.max(0,Math.min(W-1,Math.floor(v-X0))),jz=v=>Math.max(0,Math.min(H-1,Math.floor(v-Z0)));
export function freeAt(x,z,open){return grid(open)[jz(z)*W+ix(x)]===1}
function nearestFree(g,i,j){for(let r=0;r<8;r++)for(let b=j-r;b<=j+r;b++)for(let a=i-r;a<=i+r;a++){if(a<0||b<0||a>=W||b>=H)continue;if(g[b*W+a])return b*W+a}return -1}
export function clearLine(x0,z0,x1,z1,open){
 const g=grid(open),n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.5);
 for(let k=0;k<=n;k++){const t=k/Math.max(1,n);if(!g[jz(z0+(z1-z0)*t)*W+ix(x0+(x1-x0)*t)])return false}
 return true;
}
const D2=Math.SQRT2;
export function findPath(x0,z0,x1,z1,open){
 const g=grid(open);let s=jz(z0)*W+ix(x0),t=jz(z1)*W+ix(x1);
 if(!g[s])s=nearestFree(g,s%W,(s/W)|0);if(!g[t])t=nearestFree(g,t%W,(t/W)|0);
 if(s<0||t<0)return null;
 const cost=new Float32Array(W*H).fill(Infinity),from=new Int32Array(W*H).fill(-1),heap=[];
 const ti=t%W,tj=(t/W)|0,h=k=>{const a=Math.abs(k%W-ti),b=Math.abs(((k/W)|0)-tj);return Math.max(a,b)+(D2-1)*Math.min(a,b)};
 const push=(f,k)=>{heap.push([f,k]);let c=heap.length-1;while(c){const p=(c-1)>>1;if(heap[p][0]<=heap[c][0])break;[heap[p],heap[c]]=[heap[c],heap[p]];c=p}};
 const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let c=0;for(;;){const l=2*c+1,r=l+1;let m=c;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===c)break;[heap[m],heap[c]]=[heap[c],heap[m]];c=m}}return top};
 cost[s]=0;push(h(s),s);let found=false,guard=0;
 while(heap.length&&guard++<60000){
  const [,k]=pop();if(k===t){found=true;break}
  const i=k%W,j=(k/W)|0;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
   if(!di&&!dj)continue;const a=i+di,b=j+dj;if(a<0||b<0||a>=W||b>=H)continue;const q=b*W+a;if(!g[q])continue;
   if(di&&dj&&(!g[j*W+a]||!g[b*W+i]))continue;
   const c=cost[k]+(di&&dj?D2:1);if(c<cost[q]){cost[q]=c;from[q]=k;push(c+h(q),q)}
  }
 }
 if(!found)return null;
 const cells=[];for(let k=t;k!==-1;k=from[k])cells.push(k);cells.reverse();
 const pts=cells.map(k=>({x:k%W+X0+.5,z:((k/W)|0)+Z0+.5}));
 const out=[{x:x0,z:z0}];let a=out[0];
 for(let i=1;i<pts.length;i++){if(!clearLine(a.x,a.z,pts[i].x,pts[i].z,open)){a=pts[i-1];out.push(a)}}
 out.push({x:x1,z:z1});return out;
}
