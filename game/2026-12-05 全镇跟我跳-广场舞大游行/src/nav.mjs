// 1 m walk grid + A* for the guide arrow, wandering townsfolk and the test robot.
import {BOUND,walkable} from './town.mjs';
const N=BOUND*2,O=BOUND;
const grids={};
function grid(open){
 const k=open?1:0;if(grids[k])return grids[k];
 const g=new Uint8Array(N*N);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++)g[j*N+i]=walkable(i-O+.5,j-O+.5,open,.7)?1:0;
 return grids[k]=g;
}
const ix=v=>Math.max(0,Math.min(N-1,Math.floor(v+O)));
export function freeAt(x,z,open){return grid(open)[ix(z)*N+ix(x)]===1}
function nearestFree(g,i,j){
 for(let r=0;r<6;r++)for(let b=j-r;b<=j+r;b++)for(let a=i-r;a<=i+r;a++){if(a<0||b<0||a>=N||b>=N)continue;if(g[b*N+a])return b*N+a}
 return -1;
}
// Straight segment test on the grid (for smoothing and for townsfolk strolls).
export function clearLine(x0,z0,x1,z1,open){
 const g=grid(open),n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.5);
 for(let k=0;k<=n;k++){const t=k/Math.max(1,n);if(!g[ix(z0+(z1-z0)*t)*N+ix(x0+(x1-x0)*t)])return false}
 return true;
}
const D2=Math.SQRT2;
export function findPath(x0,z0,x1,z1,open){
 const g=grid(open);let s=ix(z0)*N+ix(x0),t=ix(z1)*N+ix(x1);
 if(!g[s])s=nearestFree(g,s%N,(s/N)|0);if(!g[t])t=nearestFree(g,t%N,(t/N)|0);
 if(s<0||t<0)return null;
 const cost=new Float32Array(N*N).fill(Infinity),from=new Int32Array(N*N).fill(-1),heap=[];
 const ti=t%N,tj=(t/N)|0,h=k=>{const a=Math.abs(k%N-ti),b=Math.abs(((k/N)|0)-tj);return Math.max(a,b)+(D2-1)*Math.min(a,b)};
 const push=(f,k)=>{heap.push([f,k]);let c=heap.length-1;while(c){const p=(c-1)>>1;if(heap[p][0]<=heap[c][0])break;[heap[p],heap[c]]=[heap[c],heap[p]];c=p}};
 const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let c=0;for(;;){const l=2*c+1,r=l+1;let m=c;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===c)break;[heap[m],heap[c]]=[heap[c],heap[m]];c=m}}return top};
 cost[s]=0;push(h(s),s);let found=false,guard=0;
 while(heap.length&&guard++<40000){
  const [,k]=pop();if(k===t){found=true;break}
  const i=k%N,j=(k/N)|0;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
   if(!di&&!dj)continue;const a=i+di,b=j+dj;if(a<0||b<0||a>=N||b>=N)continue;const q=b*N+a;if(!g[q])continue;
   if(di&&dj&&(!g[j*N+a]||!g[b*N+i]))continue;
   const c=Math.fround(cost[k]+(di&&dj?D2:1));if(c<cost[q]){cost[q]=c;from[q]=k;push(c+h(q),q)}
  }
 }
 if(!found)return null;
 const cells=[];for(let k=t;k!==-1;k=from[k])cells.push(k);cells.reverse();
 const pts=cells.map(k=>({x:k%N-O+.5,z:((k/N)|0)-O+.5}));
 // String-pull: keep only corners that are needed.
 const out=[{x:x0,z:z0}];let a=out[0];
 for(let i=1;i<pts.length;i++){if(!clearLine(a.x,a.z,pts[i].x,pts[i].z,open)){a=pts[i-1];out.push(a)}}
 out.push({x:x1,z:z1});return out;
}
