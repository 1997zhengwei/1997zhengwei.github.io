'use strict'
const Fire = (()=>{
 const distance=(a,b)=>Math.hypot(a.i-b.i,a.j-b.j)
 function parse(rows){
  let list=[]
  rows.forEach((row,j)=>[...row].forEach((tag,i)=>{if(tag!=='.')list.push({i,j,tag,id:list.length})}))
  for(let a of list){
   a.links=list.filter(b=>a!==b&&distance(a,b)<=2.25)
   a.fire=list.filter(b=>a!==b&&distance(a,b)<=(a.tag==='G'?2:a.tag==='R'?1:0))
  }
  return list
 }
 // Ignition is an earliest-arrival tree. Each lantern launches exactly once.
 function burn(path){
  let todo=path.map((node,j)=>({node,at:j*.21,depth:0})),lit=new Map()
  while(todo.length){
   todo.sort((a,b)=>b.at-a.at)
   let e=todo.pop()
   if(lit.has(e.node.id))continue
   lit.set(e.node.id,e)
   for(let to of e.node.fire)if(!lit.has(to.id))todo.push({node:to,at:e.at+.29+.09*distance(e.node,to),from:e.node,depth:e.depth+1})
  }
  return [...lit.values()]
 }
 function length(path){return path.slice(1).reduce((v,p,i)=>v+distance(path[i],p),0)}
 function solve(nodes,limit){
  let masks=nodes.map(n=>burn([n]).reduce((m,e)=>m|(1<<e.node.id),0)),best=0,solution,all=0,hist=Array(nodes.length+1).fill(0)
  function visit(path,left,bits){
   let a=path[path.length-1];bits|=masks[a.id]
   let count=0;for(let b=bits;b;b&=b-1)count++
   if(count>best){best=count;solution=path.map(x=>x.id)}
   all++;hist[count]++
   for(let b of a.links)if(!path.includes(b)&&distance(a,b)<=left+.0001)visit([...path,b],left-distance(a,b),bits)
  }
  for(let a of nodes)visit([a],limit,0)
  return {best,solution,all,hist}
 }
 return {parse,distance,burn,length,solve}
})()
if(typeof module!=='undefined')module.exports=Fire

