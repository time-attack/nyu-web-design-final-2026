import * as THREE from 'three';
import {detailKit} from './detail-kit.js';
import {scannedMaterial} from './materials.js';
import {taxi} from './flight.js';
export function groundDetail(group,details,airfield,H,kit){
 const {inside,centroid}=H;let drainCount=0;const gardenMaterial=scannedMaterial('soil',0x7b7754,{tile:3,brightness:2.5,normal:.9});
 // Sloped planting beds give the airport landscaped areas physical relief.
 // Relief is modest interpreted landscaping, not a changed airfield grade.
 for(const f of details.features.filter(f=>f.kind==='garden'&&f.closed)){
  const [cx,cz]=centroid(f.p);if(Math.abs(cx)>1600||Math.abs(cz)>650)continue;const p=f.p,shape=new THREE.Shape();for(let i=0;i<p.length;i+=2)i?shape.lineTo(p[i],-p[i+1]):shape.moveTo(p[i],-p[i+1]);shape.closePath();for(const ring of f.holes||[]){const hole=new THREE.Path();for(let i=0;i<ring.length;i+=2)i?hole.lineTo(ring[i],-ring[i+1]):hole.moveTo(ring[i],-ring[i+1]);hole.closePath();shape.holes.push(hole);}const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2);const pos=g.attributes.position,uv=[];for(let i=0;i<pos.count;i++){pos.setY(i,.14);uv.push(pos.getX(i)/72,pos.getZ(i)/72);}g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const mesh=new THREE.Mesh(g,gardenMaterial);mesh.receiveShadow=true;group.add(mesh);
  const x0=Math.min(...p.filter((_,i)=>!(i%2))),x1=Math.max(...p.filter((_,i)=>!(i%2))),z0=Math.min(...p.filter((_,i)=>i%2)),z1=Math.max(...p.filter((_,i)=>i%2));
  for(let x=x0+2;x<x1;x+=5.5)for(let z=z0+2;z<z1;z+=5.5){if(!inside(x,z,p)||(f.holes||[]).some(h=>inside(x,z,h)))continue;kit.ball(.65,.55,.65,x,.7,z,0x6d864a);if(Math.round(x+z)%3===0)kit.ball(.27,.16,.27,x+.25,1.15,z,0xc2a36c);}
 }
 const runwayWays=airfield.features.filter(f=>f.kind==='runway'),nearRunway=(x,z)=>runwayWays.some(f=>{for(let i=2;i<f.p.length;i+=2){const a=f.p[i-2],b=f.p[i-1],dx=f.p[i]-a,dz=f.p[i+1]-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));if(Math.hypot(x-a-dx*t,z-b-dz*t)<(Number(f.tags.width)||60)/2+14)return true;}return false;});
 // Low shoulders follow mapped taxiway edges. Near F they make the pavement
 // edge and infield transition visible without changing the drivable surface.
 for(const f of airfield.features.filter(f=>f.kind==='taxiway')){const [cx,cz]=centroid(f.p);if(Math.hypot(cx-1950,cz-760)>450)continue;const width=Number(f.tags.width)||23;
  for(let i=2;i<f.p.length;i+=2){const x=f.p[i-2],z=f.p[i-1],dx=f.p[i]-x,dz=f.p[i+1]-z,len=Math.hypot(dx,dz);if(len<2)continue;const nx=-dz/len,nz=dx/len;
   for(const sign of [-1,1])for(let d=3;d<len;d+=8){const xx=x+dx*d/len+nx*(width/2+2.6)*sign,zz=z+dz*d/len+nz*(width/2+2.6)*sign;if(nearRunway(xx,zz))continue;let safe=true;for(let s=0;s<taxi.length;s+=8){const p=taxi.at(s);if(Math.hypot(xx-p.x,zz-p.z)<17){safe=false;break;}}if(!safe)continue;
    kit.ball(.32,.12,.2,xx,.08,zz,0x92936a);for(let k=0;k<3;k++)kit.cone(.08,.24+(k%2)*.11,xx+k*.18,.03,zz+k*.07,0x849354);
   }
  }
 }
 // Drain grilles on apron boundaries, not through the aircraft path.
 for(const f of details.features.filter(f=>f.kind==='apron'&&f.closed))for(let i=2;i<f.p.length;i+=2){const x=f.p[i-2],z=f.p[i-1],dx=f.p[i]-x,dz=f.p[i+1]-z,len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(len<20)continue;for(let d=9;d<len-4;d+=36){const xx=x+dx*d/len,zz=z+dz*d/len;if(Math.hypot(xx-1950,zz-760)<250)continue;kit.box(1.4,.035,.65,xx,.065,zz,0x354a53,a,'metal');for(let k=-5;k<=5;k++)kit.box(.04,.045,.6,xx+Math.cos(a)*k*.11,.085,zz+Math.sin(a)*k*.11,0x8f9d9c,a,'metal');drainCount++;}}
 group.userData.apronDrains=drainCount;
}

export function classifiedGround(group,data){
 // These meshes use categorical survey-derived material regions, not aerial
 // photography. Their aggregate/detail still comes from scanned surface maps.
 const layers=new Map();for(const [kind,x,z,w,d] of data.regions){if(!layers.has(kind))layers.set(kind,{p:[],uv:[]});const b=layers.get(kind),y=-.055;for(const [xx,zz] of [[x,z],[x,z+d],[x+w,z],[x+w,z],[x,z+d],[x+w,z+d]]){b.p.push(xx,y,zz);b.uv.push(xx/72,zz/72);}}
 for(const [kind,b] of layers){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();const m=scannedMaterial(kind===1?'grass':kind===2?'soil':kind===3?'concrete':'asphalt',[0,0x799461,0xab9c7a,0x9c9f94,0x68757a][kind],{tile:kind===1?5:9,brightness:kind===3?4.5:3.2,normal:.6});m.depthWrite=false;const mesh=new THREE.Mesh(g,m);mesh.renderOrder=-2055;mesh.receiveShadow=true;group.add(mesh);}
 group.userData.groundRegions=data.regions.length;
}

export function airfieldFixtures(group,data,airfield,kit){
 const runways=airfield.features.filter(f=>f.kind==='runway');
 for(const f of data.features){const [x,z]=f.p;
  if(f.tags.aeroway==='windsock'){
   for(let i=0;i<4;i++)kit.cylinder(.07,1.8,x,i*1.8,z,i%2?0xc5d0cb:0xc47745,'metal');
   for(let i=0;i<5;i++)kit.beam([x-i*.55,7.3-i*.045,z],[x-(i+1)*.55,7.3-(i+1)*.045,z],.32-i*.047,i%2?0xe7dfc7:0xdb8b3e,'solid');
   kit.box(.32,.1,.32,x,7.6,z,0xeadfb0,0,'metal');
  }else if(f.tags.navigationaid==='als'){
   let closest=null;for(const r of runways){const p=r.p,dx=p.at(-2)-p[0],dz=p.at(-1)-p[1],length=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/length)),d=Math.hypot(x-p[0]-dx*t,z-p[1]-dz*t);if(!closest||d<closest.d)closest={d,a:Math.atan2(dz,dx)};}
   if(!closest)continue;const a=closest.a+Math.PI/2;
   kit.cylinder(.12,2.6,x,0,z,0xa3a99c,'metal');kit.box(5.6,.14,.22,x,2.6,z,0xa0b2b6,a,'metal');
   for(let k=-2;k<=2;k++){const xx=x+Math.cos(a)*k*1.1,zz=z+Math.sin(a)*k*1.1;kit.box(.28,.28,.3,xx,2.65,zz,0x314952,a);kit.ball(.11,.11,.1,xx,2.8,zz,0xe9ddb5);}
  }
 }
 group.userData.sourcedWindsocks=data.features.filter(f=>f.tags.aeroway==='windsock').length;
 group.userData.sourcedApproachLights=data.features.filter(f=>f.tags.navigationaid==='als').length;
}

export function runwayWear(group,airfield){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=1024;const c=canvas.getContext('2d');let seed=72;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 // Representative rubber buildup is a material treatment, not a claim about
 // the condition of a runway on a particular date.
 for(let i=0;i<420;i++){const x=128+(rand()+rand()-1)*94,y=rand()*640,length=40+rand()*310,width=.5+rand()*1.8,g=c.createLinearGradient(0,y,0,y+length);g.addColorStop(0,'rgba(20,28,32,0)');g.addColorStop(.22,`rgba(20,28,32,${.06+rand()*.12})`);g.addColorStop(1,'rgba(20,28,32,0)');c.fillStyle=g;c.fillRect(x,y,width,length);}
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
 const material=new THREE.MeshStandardMaterial({map:texture,transparent:true,depthWrite:false,roughness:.96,polygonOffset:true,polygonOffsetFactor:-1});
 for(const f of airfield.features.filter(f=>f.kind==='runway'&&f.tags.runway!=='displaced_threshold')){const p=f.p,x=p[0],z=p[1],dx=p.at(-2)-x,dz=p.at(-1)-z,len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(len<900)continue;
  for(const end of [0,1]){const distance=end?len-390:390,g=new THREE.PlaneGeometry(18,420),m=new THREE.Mesh(g,material);m.rotation.set(-Math.PI/2,0,-a+Math.PI/2);m.position.set(x+dx*distance/len,.079,z+dz*distance/len);m.renderOrder=-1921;m.receiveShadow=true;group.add(m);}}
}
