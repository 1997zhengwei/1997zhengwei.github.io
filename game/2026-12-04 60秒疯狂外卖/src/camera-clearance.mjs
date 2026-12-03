import * as T from 'three';

// Build once from final scenery. Eaves, awnings and sloping roof tiles extend
// beyond the footprint that the scooter uses for horizontal collisions.
export function cameraClearance(scene){
 const cells=new Map(),cellSize=8,transform=new T.Matrix4();
 scene.updateMatrixWorld(true);
 function insert(geo,matrix){
  if(!geo.boundingBox)geo.computeBoundingBox();
  const box=geo.boundingBox.clone().applyMatrix4(matrix),size=box.getSize(new T.Vector3());
  if(box.max.y<1.35||box.min.y>22||Math.max(size.x,size.z)>52||Math.max(size.x,size.y,size.z)<1.05)return;
  box.expandByScalar(.16);
  for(let i=Math.floor(box.min.x/cellSize);i<=Math.floor(box.max.x/cellSize);i++)
   for(let j=Math.floor(box.min.z/cellSize);j<=Math.floor(box.max.z/cellSize);j++){
    const key=i+','+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(box);
   }
 }
 scene.traverse(o=>{
  if(!o.isMesh||o.material?.transparent||o.name==='pedestrians')return;
  if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,transform);transform.premultiply(o.matrixWorld);insert(o.geometry,transform)}}
  else insert(o.geometry,o.matrixWorld);
 });
 const ray=new T.Ray(),hit=new T.Vector3(),seen=new Set();
 return (anchor,eye)=>{
  ray.origin.copy(anchor);ray.direction.subVectors(eye,anchor);const distance=ray.direction.length();if(distance<.1)return;
  ray.direction.divideScalar(distance);let clearance=distance;seen.clear();
  for(let i=Math.floor(Math.min(eye.x,anchor.x)/cellSize);i<=Math.floor(Math.max(eye.x,anchor.x)/cellSize);i++)
   for(let j=Math.floor(Math.min(eye.z,anchor.z)/cellSize);j<=Math.floor(Math.max(eye.z,anchor.z)/cellSize);j++){
    const bucket=cells.get(i+','+j);if(!bucket)continue;
    for(const box of bucket){if(seen.has(box))continue;seen.add(box);
     if(box.containsPoint(anchor)||!ray.intersectBox(box,hit))continue;
     clearance=Math.min(clearance,anchor.distanceTo(hit)-.34);
    }
   }
  if(clearance<distance)ray.at(Math.max(.9,clearance),eye);
 };
}

