import * as THREE from 'three';
// Reusable modeled hardware. Spatial batches let additional objects disappear
// outside the camera frustum instead of submitting every prop in Los Angeles.
const geometry={box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,10),cone:new THREE.CylinderGeometry(.08,1,1,12),ball:new THREE.SphereGeometry(1,10,7)};
const materials={solid:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.74}),metal:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.35,metalness:.55}),glass:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.19,metalness:.3,envMapIntensity:.7}),leaf:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95})};
const detailMeshes=[];
export function updateDetailVisibility(camera){for(const m of detailMeshes){const b=m.boundingSphere;m.visible=camera.position.distanceToSquared(b.center)<(m.userData.detailRange+b.radius)**2;}}
export function detailKit(cell=650,range=Infinity){
 const batches=new Map(),object=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),direction=new THREE.Vector3();let count=0;
 function put(shape,x,y,z,w,h,d,color,heading=0,material='solid',rotation=null){
  if(![x,y,z,w,h,d,heading].every(Number.isFinite))throw new Error(`Non-finite ${shape} detail transform`);
  const key=`${shape}/${material}/${Math.floor(x/cell)}/${Math.floor(z/cell)}`;let list=batches.get(key);if(!list){list={shape,material,items:[]};batches.set(key,list);}object.position.set(x,y,z);object.scale.set(w,h,d);object.rotation.set(0,-heading,0);if(rotation)object.quaternion.copy(rotation);object.updateMatrix();list.items.push({matrix:object.matrix.clone(),color});count++;
 }
 const kit={
  box(w,h,d,x,y,z,color,heading=0,material='solid'){put('box',x,y+h/2,z,w,h,d,color,heading,material);},
  cylinder(r,h,x,y,z,color,material='solid'){put('cylinder',x,y+h/2,z,r,h,r,color,0,material);},
  ball(rx,ry,rz,x,y,z,color){put('ball',x,y,z,rx,ry,rz,color,0,'leaf');},
  beam(a,b,r,color,material='metal'){direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=direction.length();if(len<.01)return;const q=new THREE.Quaternion().setFromUnitVectors(up,direction.normalize());put('cylinder',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,color,0,material,q);},
  cone(r,h,x,y,z,color){put('cone',x,y+h/2,z,r,h,r,color);},
  finish(group){const color=new THREE.Color();for(const b of batches.values()){const m=new THREE.InstancedMesh(geometry[b.shape],materials[b.material],b.items.length);b.items.forEach((v,i)=>{m.setMatrixAt(i,v.matrix);m.setColorAt(i,color.setHex(v.color));});m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();if(Number.isFinite(range)){m.userData.detailRange=range;detailMeshes.push(m);}group.add(m);}group.userData.modeledDetails=(group.userData.modeledDetails||0)+count;batches.clear();return count;}
 };return kit;
}
export function edgeFrame(p,i,inside){const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,len=Math.hypot(dx,dz);if(len<.1)return null;let nx=-dz/len,nz=dx/len;const mx=x+dx/2,mz=z+dz/2;if(inside(mx+nx*.5,mz+nz*.5,p)){nx=-nx;nz=-nz;}return {x,z,dx,dz,len,nx,nz,angle:Math.atan2(dz,dx),at:(s,out=0)=>[x+dx*s/len+nx*out,z+dz*s/len+nz*out]};}
