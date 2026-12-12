// Hand-drawn circuits. x right, z down on a 30 × 42 m sheet.
const loop=(fn,n=240)=>Array.from({length:n+1},(_,i)=>fn(Math.PI*2*i/n))
function round(points,amount=0.14){
 const a=points.map(([x,z])=>({x,z})),r=[]
 for(let i=0;i<a.length;i++){
  const p=a[(i+a.length-1)%a.length],q=a[i],n=a[(i+1)%a.length]
  for(let j=0;j<=12;j++){
   const t=j/12,m=amount*(1-t)**2,f=amount*t*t
   r.push([p.x*m+q.x*(1-m-f)+n.x*f,p.z*m+q.z*(1-m-f)+n.z*f])
  }
 }
 r.push(r[0]);return r
}
function curves(x,z,rows){
 const points=[[x,z]]
 for(const [a,b,c,d,e,f] of rows){
  for(let i=1;i<=36;i++){
   const t=i/36,k=1-t
   points.push([x*k**3+3*a*t*k*k+3*c*t*t*k+e*t**3,z*k**3+3*b*t*k*k+3*d*t*t*k+f*t**3])
  }
  x=e;z=f
 }
 return points
}
const heart=curves(0,13,[
 [-4,10,-13,2,-12.6,-5],[-12.2,-14,-3.9,-14,0,-7.4],
 [3.9,-14,12.2,-14,12.6,-5],[13,2,4,10,0,13]
])
const cat=curves(0,12,[
 [-10,12,-15,6,-11.5,-2],[-9,-4,-12,-11,-10.4,-13],
 [-9,-14,-6,-11,-3.5,-8.8],[-2,-9.6,2,-9.6,3.5,-8.8],
 [6,-11,9,-14,10.4,-13],[12,-11,9,-4,11.5,-2],[15,6,10,12,0,12]
])
const wing=curves(0,3,[
 [-7,14,-14,7,-7,1],[-13,-1,-14,-9,-10,-11],[-6,-14,-2,-9,0,-4],
 [2,-9,6,-14,10,-11],[14,-9,13,-1,7,1],[14,7,7,14,0,3]
])
const fin=curves(-14,1,[
 [-13,-1,-11,0,-10,-3],[-8,-6,-6,-7,-3,-7],[-2,-8,1,-11,4,-10],
 [3,-9,2,-8,2,-6],[6,-5,9,-2,9,4],[12,4,14,6,14,9],
 [11,9,9,8,8,7],[6,9,4,10,1,9],[2,6,4,5,6,4],
 [4,1,0,0,-3,2],[-3,4,-1,5,0,6],[-4,7,-6,5,-7,3],[-10,3,-14,3,-14,1]
])

// Closed cubic splines through art-direction landmarks (a 100 unit sheet).
function contour(str){
 const p=str.trim().split(/\s+/).map(x=>x.split(',').map(Number)),q=i=>p[(i+p.length)%p.length]
 return curves(...p[0],p.map((a,i)=>{
  const prev=q(i-1),b=q(i+1),next=q(i+2)
  return [...a.map((v,j)=>v+(b[j]-prev[j])*.145),...b.map((v,j)=>v-(next[j]-a[j])*.145),...b]
 }))
}
const clover=loop(t=>{
 const r=37+13*Math.cos(4*t)-4*Math.cos(8*t)
 return [Math.cos(t)*r,Math.sin(t)*r]
})
const tulip=contour('49,100 20,88 4,57 18,59 42,78 41,56 16,43 12,3 35,13 50,0 66,13 88,3 84,42 59,56 58,78 83,59 96,57 80,88')
const bunny=contour('49,100 19,98 9,90 13,77 6,62 11,47 23,39 12,16 18,1 32,4 46,34 55,34 67,5 84,2 87,15 75,39 90,52 92,70 87,78 92,92 76,100')
const fox=contour('4,49 2,13 25,22 43,3 51,24 75,21 95,36 99,61 90,84 68,96 28,98 4,87 0,72 9,65')
const sun=loop(t=>{
 const r=42+7*Math.cos(9*t)-1.3*Math.cos(18*t)
 return [Math.cos(t)*r,Math.sin(t)*r]
},540)
const jelly=contour('1,40 7,20 25,5 51,0 76,6 96,24 99,45 87,57 92,85 84,92 76,65 65,56 59,70 64,93 53,100 46,83 44,60 33,61 29,87 15,94 11,80 15,56')
const koi=contour('11,21 25,4 54,1 78,13 94,36 98,63 88,79 93,97 77,94 62,99 64,86 75,76 75,61 55,45 40,55 27,50 30,38 12,37 1,30')
const swans=contour('50,76 32,59 30,35 46,19 40,3 24,1 12,18 14,50 1,49 6,80 22,96 37,96 50,76 68,59 70,35 54,19 60,3 76,1 88,18 86,50 99,49 94,80 78,96 63,96')
const rose=contour('45,99 21,92 16,79 3,65 6,44 2,25 17,13 37,11 55,1 76,7 80,19 96,28 96,49 99,62 87,79 69,83 58,97')
const fan=[]
for(let i=0;i<=26;i++){
 const a=-1.98+3.96*i/26,r=i%2?40:50
 fan.push([+(50+r*Math.sin(a)).toFixed(2),+(51-r*Math.cos(a)).toFixed(2)])
}
const peacock=contour(fan.join(' ')+' 80,84 63,88 58,99 42,99 37,88 20,84')
const dragon=contour('0,24 11,14 13,3 24,8 45,1 68,6 87,25 85,44 66,56 39,55 25,63 30,76 53,77 73,68 99,69 84,81 68,94 40,100 13,91 3,72 8,49 28,37 51,39 63,34 56,23 39,20 24,30 9,33')
const phoenix=contour('49,100 40,83 26,93 33,69 10,77 23,55 5,48 1,29 16,36 4,12 8,0 23,16 34,22 41,41 44,26 44,12 59,6 67,14 57,21 58,42 68,25 82,16 94,1 98,17 87,36 100,31 95,49 76,56 90,77 67,69 74,93 59,83')
export const shapes=[heart,wing,clover,tulip,cat,fin,bunny,fox,sun,jelly,koi,swans,rose,peacock,dragon,phoenix]
