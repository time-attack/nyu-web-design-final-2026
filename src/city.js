import * as THREE from 'three';
import {scannedMaterial} from './materials.js';
// Geography is measured/mapped. Window spacing, finishes, parked cars and roof
// equipment are architectural interpretations, not as-built survey claims.
const palettes=['#e2c49c','#b7c6af','#c78565','#81a8ad','#dfddd0','#b59570','#91adc3','#c9b49c'];
const batches=new Map(),props=[];
const hash=(x,z)=>Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1;
function facade(index,commercial){
 const c=document.createElement('canvas');c.width=c.height=768;const x=c.getContext('2d'),style=index%4,cell=384;
 x.fillStyle=palettes[index];x.fillRect(0,0,768,768);
 // Four differently inhabited bays: open curtains, blinds, varied sash widths
 // and setbacks. Stucco, siding, stone courses and metal façades are distinct.
 let seed=341+index;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<20000;i++){x.fillStyle=`rgba(52,40,26,${.025+rand()*.055})`;x.fillRect(rand()*768,rand()*768,1,2);}
 if(style===1&&!commercial)for(let y=0;y<768;y+=19){x.fillStyle='#56645638';x.fillRect(0,y,768,2);x.fillStyle='#fff6dc44';x.fillRect(0,y+2,768,2);}
 if(style===2&&!commercial)for(let y=0;y<768;y+=48){x.fillStyle='#774b342c';x.fillRect(0,y,768,2);for(let xx=(y/48%2)*48;xx<768;xx+=96)x.fillRect(xx,y,2,48);}
 for(let row=0;row<2;row++)for(let col=0;col<2;col++){
  const ox=col*cell,oy=row*cell,variant=(row*2+col+index)%4;
  const left=commercial?9:style===3?42:83,top=commercial?20:style===3?127:89,w=commercial?366:style===3?300:218,h=commercial?310:style===3?139:215;
  x.fillStyle='#41433a';x.fillRect(ox+left-8,oy+top-7,w+16,h+23);x.fillStyle=style===2?'#a46b49':'#e1dac3';x.fillRect(ox+left-3,oy+top-3,w+6,h+9);
  const glass=x.createLinearGradient(0,oy+top,0,oy+top+h);glass.addColorStop(0,'#0a293c');glass.addColorStop(.55,commercial?'#225c78':'#2e5362');glass.addColorStop(1,'#709598');x.fillStyle=glass;x.fillRect(ox+left,oy+top,w,h);
  if(variant===0){x.fillStyle='#d8c3a8';x.fillRect(ox+left+4,oy+top+4,w*.23,h-9);x.fillRect(ox+left+w*.78,oy+top+4,w*.18,h-9);}
  if(variant===1){x.fillStyle='#d2c9ad';x.fillRect(ox+left+4,oy+top+4,w-8,h*.38);for(let yy=0;yy<h*.38;yy+=8){x.fillStyle='#7f8174';x.fillRect(ox+left+4,oy+top+yy,w-8,1);}}
  if(variant===2){x.fillStyle='#173a4a';x.fillRect(ox+left+4,oy+top+4,w*.44,h-8);x.fillStyle='#b9cbd388';x.fillRect(ox+left+w*.56,oy+top+6,w*.38,7);}
  x.fillStyle=commercial?'#b1bfbd':'#eee0c0';for(let k=1;k<(commercial?4:style===3?3:2);k++)x.fillRect(ox+left+w*k/(commercial?4:style===3?3:2),oy+top,4,h);
  if(style===0&&!commercial)x.fillRect(ox+left,oy+top+h*.52,w,4);
  x.fillStyle='#e7d7b6';x.fillRect(ox+left-11,oy+top+h+6,w+22,6);x.fillStyle='#192e3655';x.fillRect(ox+left-9,oy+top+h+12,w+19,9);
  x.fillStyle=commercial?'#516a74':'#978b70';x.fillRect(ox,oy+cell-10,cell,10);
 }
 const map=new THREE.CanvasTexture(c);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=12;
 return new THREE.MeshStandardMaterial({map,roughness:commercial?.45:.85,metalness:commercial?.12:0,envMapIntensity:.3});
}
const facadeMats=[];const roofMaterials=new Map();
function batch(key,material){if(!batches.has(key))batches.set(key,{p:[],uv:[],material});return batches.get(key);}
function tri(b,a,c,d,uv){b.p.push(...a,...c,...d);b.uv.push(...uv);}
function quad(b,a,c,d,e,u,v){tri(b,a,c,d,[0,0,u,0,0,v]);tri(b,d,c,e,[0,v,u,0,u,v]);}
export function cityBuilding(group,p,h,H){
 const {centroid,area,inside,polygon,buildingShadow}=H,[cx,cz]=centroid(p),a=area(p),seed=hash(cx,cz),commercial=h>17,index=Math.floor(seed*8),materialKey=`wall-${commercial}-${index}`,region=`${Math.floor(cx/700)},${Math.floor(cz/700)}`,key=`${materialKey}/${region}`;
 if(!facadeMats[materialKey])facadeMats[materialKey]=facade(index,commercial);
 const wall=batch(key,facadeMats[materialKey]),roofColor=[0x3e535a,0x8b7658,0xb17b55,0x4e687c,0x9c9d8a][Math.floor(seed*5)];
 const b={x0:Math.min(...p.filter((_,i)=>i%2===0)),x1:Math.max(...p.filter((_,i)=>i%2===0)),z0:Math.min(...p.filter((_,i)=>i%2)),z1:Math.max(...p.filter((_,i)=>i%2))};
 const house=h<11&&a<350,roofRise=house&&seed<.86?Math.min(2.6,h*.34):0,wh=Math.max(3,h-roofRise);
 const roofHeight=(x,z)=>{const distance=seed<.36?Math.min(x-b.x0,b.x1-x,z-b.z0,b.z1-z):b.x1-b.x0>b.z1-b.z0?Math.min(z-b.z0,b.z1-z):Math.min(x-b.x0,b.x1-x);return wh+roofRise*Math.max(0,Math.min(1,distance/(Math.min(b.x1-b.x0,b.z1-b.z0)/2||1)));};
 for(let i=2;i<p.length;i+=2){const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,len=Math.hypot(dx,dz);if(len<.05)continue;
  quad(wall,[x,0,z],[x+dx,0,z+dz],[x,wh,z],[x+dx,wh,z+dz],len/(commercial?8.4:9.2),Math.max(1,Math.round(wh/(commercial?3.4:3.1)))/2);
  if(roofRise){const y0=roofHeight(x,z),y1=roofHeight(x+dx,z+dz);quad(wall,[x,wh,z],[x+dx,wh,z+dz],[x,y0,z],[x+dx,y1,z+dz],len/9.2,.175);}
  if(h>22&&a>950&&len>12){
   for(let d=2;d<len-1;d+=8.4)props.push({x:x+dx*d/len,y:wh/2,z:z+dz*d/len,w:.5,h:wh,d:.8,angle:Math.atan2(dz,dx),color:0xc4c6bf});
   for(let y=6.8;y<wh;y+=6.8)props.push({x:x+dx/2,y,z:z+dz/2,w:len,h:.24,d:.8,angle:Math.atan2(dz,dx),color:0xb6bbb6});
  }
  if(a>400&&len>9&&h>5)props.push({x:x+dx/2,y:h+.18,z:z+dz/2,w:len,d:.28,h:.36,angle:Math.atan2(dz,dx),color:0xd2cbbb});
 }
 if(roofRise){
  const style=seed<.32?'tile':seed<.66?'slate':'brown';
  if(!roofMaterials.has(style))roofMaterials.set(style,scannedMaterial(style==='tile'?'roof':'gravel',style==='tile'?0xb85a34:style==='slate'?0x415968:0x715444,{tile:4,brightness:2.4,normal:.5}));
  const roof=batch('hipped-roofs-'+style+'/'+region,roofMaterials.get(style));
  const height=roofHeight;
  const shape=new THREE.Shape();for(let i=0;i<p.length;i+=2)i?shape.lineTo(p[i],-p[i+1]):shape.moveTo(p[i],-p[i+1]);shape.closePath();const geo=new THREE.ShapeGeometry(shape),v=geo.attributes.position,idx=geo.index.array;
  function refine(a,b,c,depth=0){const edges=[[a,b,c],[b,c,a],[c,a,b]],lengths=edges.map(([u,v])=>Math.hypot(u[0]-v[0],u[1]-v[1])),largest=lengths.indexOf(Math.max(...lengths));if(lengths[largest]>4&&depth<6){const [u,v,w]=edges[largest],mid=[(u[0]+v[0])/2,(u[1]+v[1])/2];refine(u,mid,w,depth+1);refine(mid,v,w,depth+1);}else{const points=[a,b,c].map(([x,z])=>[x,height(x,z),z]);tri(roof,...points,[a[0]/72,a[1]/72,b[0]/72,b[1]/72,c[0]/72,c[1]/72]);}}
  for(let i=0;i<idx.length;i+=3)refine(...[idx[i],idx[i+1],idx[i+2]].map(j=>[v.getX(j),-v.getY(j)]));geo.dispose();
 }else polygon(group,p,roofColor,h+.04);
 if(house&&!(cx>-3100&&cx<2200&&cz>-1100&&cz<1300)){
  const yard=p.map((v,i)=>{const origin=i%2?cz:cx,other=i%2?p[i-1]-cx:p[i+1]-cz,d=Math.hypot(v-origin,other)||1;return v+(v-origin)/d*2.2;});polygon(group,yard,seed<.5?0x467b43:0x67944c,-.035);
 }
 if(h>6||a>200)buildingShadow(group,p,h);
 if(!roofRise&&seed>.7&&a>100&&a<4000&&inside(cx-4,cz-3,p)&&inside(cx+4,cz+3,p)){
  for(let xx=-3;xx<=3;xx+=2.1)for(let zz=-2;zz<=2;zz+=2.1){props.push({x:cx+xx,y:h+.3,z:cz+zz,w:1.9,h:.18,d:1.8,angle:0,color:0x153953});props.push({x:cx+xx,y:h+.42,z:cz+zz,w:.035,h:.025,d:1.8,angle:0,color:0x82a1ae});}
 }
 if(inside(cx,cz,p)&&a>150){
  const count=Math.min(8,Math.ceil(a/700));for(let k=0;k<count;k++){const xx=cx+(hash(k+cx,cz)-.5)*Math.min(50,b.x1-b.x0)*.65,zz=cz+(hash(k+cz,cx)-.5)*Math.min(50,b.z1-b.z0)*.65;if(!inside(xx-2,zz-2,p)||!inside(xx+2,zz+2,p))continue;
   props.push({x:xx,y:h+.6,z:zz,w:house?.7:3.8,d:house?.7:2.5,h:house?1.2:1.1,angle:0,color:house?[0xaa6a49,0xc9b69b,0x697c82][Math.floor(seed*3)]:0x728c98});
   if(!house)props.push({x:xx,y:h+1.2,z:zz,w:3,d:1.8,h:.12,angle:0,color:0x293d47});
  }
 }
}
function instances(group,geo,mat,items,split=true){if(split){const regions=new Map();for(const item of items){const key=Math.floor(item.x/700)+','+Math.floor(item.z/700);if(!regions.has(key))regions.set(key,[]);regions.get(key).push(item);}for(const list of regions.values())instances(group,geo,mat,list,false);return;}const mesh=new THREE.InstancedMesh(geo,mat,items.length),obj=new THREE.Object3D(),c=new THREE.Color();items.forEach((a,i)=>{obj.position.set(a.x,a.y,a.z);obj.rotation.set(0,-(a.angle||0),0);obj.scale.set(a.w,a.h,a.d);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);if(a.color!==undefined)mesh.setColorAt(i,c.setHex(a.color));});mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;}
export function finishCity(group){
 for(const b of batches.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();const m=new THREE.Mesh(g,b.material);m.material.side=THREE.DoubleSide;m.castShadow=m.receiveShadow=true;group.add(m);}batches.clear();
 instances(group,new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.72}),props);props.length=0;
}
export function cityLand(group,data,H){
 const colors={residential:0x8b927a,commercial:0x8d9490,retail:0x929591,industrial:0x8d9187,grass:0x668747,forest:0x41684b,wood:0x41684b,meadow:0x738c4e,recreation_ground:0x5d8247,park:0x598449,garden:0x4d7a43,golf_course:0x588347,pitch:0x62964f,playground:0xa78a66,scrub:0x8d9762,parking:0x53636a,water:0x217d95};
 for(const f of data.features){const [x,z]=H.centroid(f.p);if(x>-3100&&x<2200&&z>-1100&&z<1300)continue;H.polygon(group,f.p,colors[f.kind]||0x8b927a,['residential','commercial','retail','industrial'].includes(f.kind)?-.065:-.045);}
}
export function streetDetails(group,roads,H){
 const cars=[],glass=[],wheels=[];let count=0;
 for(const r of roads){if(r.e==='Tunnel'||['Railroad','Planned Road','Pedestrian Walkway','Freeway'].includes(r.t))continue;const [cx,cz]=H.centroid(r.p);if(cx>-2900&&cx<2200&&cz>-1050&&cz<1250)continue;
 const major=/Sepulveda|Century|Imperial|Lincoln|Airport|Vista Del Mar|Manchester/i.test(r.n||''),width=major?24:r.t==='Primary'?20:r.t==='Secondary'?15:9;
 if(major||r.t==='Primary'){H.path(group,r.p,.13,0xcbb97b,.006);}
 for(let i=2;i<r.p.length;i+=2){const x=r.p[i-2],z=r.p[i-1],dx=r.p[i]-x,dz=r.p[i+1]-z,len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(len<9)continue;
 for(let d=8;d<len;d+=major?95:58){const sign=(count++%2)*2-1,xx=x+dx*d/len-dz/len*(width/2-1.1)*sign,zz=z+dz*d/len+dx/len*(width/2-1.1)*sign,color=[0xe1dfd2,0x364651,0x853f36,0x53758c,0xaeb5b2,0x41464b][count%6];cars.push({x:xx,y:.72,z:zz,w:4.4,h:1.1,d:1.8,angle:a,color});glass.push({x:xx-.12*dx/len,y:1.47,z:zz-.12*dz/len,w:2.2,h:.62,d:1.62,angle:a,color:0x294852});wheels.push({x:xx,y:.3,z:zz,w:3.6,h:.45,d:1.91,angle:a,color:0x263038});}
 }
 }
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.4,metalness:.15});for(const items of [cars,glass,wheels])instances(group,new THREE.BoxGeometry(1,1,1),m,items);
}
function foliageTexture(){
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');let seed=519;
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<1600;i++){const a=rand()*Math.PI*2,r=Math.sqrt(rand())*113,px=128+Math.cos(a)*r,py=128+Math.sin(a)*r; x.fillStyle=['#204b28','#3c7134','#5b8d3a','#80a64d','#a4be61'][Math.floor(rand()*5)];x.beginPath();x.ellipse(px,py,3+rand()*4,1.7+rand()*2,rand()*Math.PI,0,Math.PI*2);x.fill();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
export function addCanopy(group,data){
 const p=[],uv=[];for(let k=0;k<7;k++){const a=k/7*Math.PI,tilt=k%2?.32:-.32,c=Math.cos(a),s=Math.sin(a),cy=(k%3-1)*.22;for(const [x,y,u,v] of [[-1,-1,0,0],[1,-1,1,0],[-1,1,0,1],[-1,1,0,1],[1,-1,1,0],[1,1,1,1]]){p.push(x*c,y*.85+cy,y*tilt+x*s);uv.push(u,v);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const mat=new THREE.MeshStandardMaterial({map:foliageTexture(),color:0xffffff,roughness:.92,side:THREE.DoubleSide,alphaTest:.42,envMapIntensity:.85});
 const leaves=[],trunks=[];for(const [x,z,r] of data.trees){const seed=hash(x,z),h=6+seed*5;leaves.push({x,y:h,z,w:r*1.2,h:r*1.15,d:r*1.2,angle:seed*6.28,color:[0xf2edca,0xc9dea6,0xe4d39d,0xcce0ad][Math.floor(seed*4)]});trunks.push({x,y:h*.43,z,w:.32,h:h*.86,d:.32,angle:0,color:0x6a5a43});}
 instances(group,g,mat,leaves);instances(group,new THREE.CylinderGeometry(.6,1,1,5),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),trunks);
 group.userData.canopyClusters=data.trees.length;
}
