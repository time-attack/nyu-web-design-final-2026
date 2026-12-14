import * as THREE from 'three';
import {tailMaterial,wordmarkMaterial} from './liveries.js';
import {mergeGeometries} from '../assets/vendor/BufferGeometryUtils.js';

// Reference-built, metre-scale airframes. +X nose; Y up; Z right wing.
// G650ER: 30.41m length, 30.35m span, 7.82m height (Gulfstream product sheet).
const paint = new THREE.MeshPhysicalMaterial({color:0xf5f6f6,metalness:.06,roughness:.2,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:1.2});
const dark = new THREE.MeshPhysicalMaterial({color:0x102533,metalness:.5,roughness:.21,clearcoat:1});
const alloy = new THREE.MeshStandardMaterial({color:0xa9b1b6,metalness:.8,roughness:.27});
const rubber = new THREE.MeshStandardMaterial({color:0x151b20,roughness:.85});
const intake = new THREE.MeshStandardMaterial({color:0x161c23,roughness:.48,metalness:.55});
const fanMetal = new THREE.MeshStandardMaterial({color:0x44505a,roughness:.38,metalness:.65});
const glass = new THREE.MeshPhysicalMaterial({color:0x163c54,metalness:.25,roughness:.1,clearcoat:1,envMapIntensity:1.3});
// Thin airfoils and flush metal seams must not shadow their own front faces.
paint.shadowSide=THREE.FrontSide;
alloy.userData.noCast=true;

function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function tube(parent,points,radius,material,segments=points.length*8,sides=8) {
  return mesh(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),segments,radius,sides,false),material);
}
function hull(parent,stations,material,segments=64) {
  const p=[],uv=[],idx=[];
  // Smooth interpolation along a dense station profile avoids primitive seams.
  const profile=new THREE.CatmullRomCurve3(stations.map(s=>new THREE.Vector3(s[0],s[1],s[2])),false,'centripetal');
  const rings=120;
  for(let i=0;i<=rings;i++) {
    const s=profile.getPoint(i/rings);
    for(let j=0;j<=segments;j++) {
      const a=j/segments*Math.PI*2;
      p.push(s.x,s.z+Math.cos(a)*Math.max(.004,s.y),Math.sin(a)*Math.max(.004,s.y));
      uv.push(i/rings,j/segments);
      if(i<rings&&j<segments) {const n=i*(segments+1)+j;idx.push(n,n+1,n+segments+1,n+1,n+segments+2,n+segments+1);}
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const result=mesh(parent,g,material);result.userData.profile=profile;return result;
}
// Airfoil sections, not flat triangular slabs. Sections: [span, leading X, trailing X, Y, thickness].
function wing(parent,sections,sign,material) {
  const pos=[],idx=[],chordSteps=28;
  for(const side of [1,-1]) for(const s of sections) for(let i=0;i<=chordSteps;i++) {
    const t=i/chordSteps;
    const yt=5*s[4]*Math.abs(s[2]-s[1])*(.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t*t*t-.1036*t*t*t*t);
    pos.push(s[1]+(s[2]-s[1])*t,s[3]+side*yt,s[0]*sign);
  }
  const stride=chordSteps+1,half=sections.length*stride;
  for(let k=0;k<2;k++) for(let j=0;j<sections.length-1;j++) for(let i=0;i<chordSteps;i++) {
    const a=k*half+j*stride+i,b=a+stride;
    if((k===0)===(sign>0))idx.push(a,a+1,b,a+1,b+1,b);else idx.push(a,b,a+1,a+1,b,b+1);
  }
  for(let j=0;j<sections.length-1;j++)for(const i of [0,chordSteps]) {
    const a=j*stride+i,b=a+stride;idx.push(a,a+half,b,b,a+half,b+half);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const m=mesh(parent,g,material);m.material.side=THREE.DoubleSide;return m;
}
function fin(parent,points,thickness,material) {
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(...p)));
  const g=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:2,steps:1});
  return mesh(parent,g,material,0,0,-thickness/2);
}
function wheel(parent,x,y,z,r=.43,width=.3) {
  const root=new THREE.Group();root.position.set(x,y,z);root.name='rolling wheel';root.userData.radius=r;parent.add(root);
  const tire=mesh(root,new THREE.CylinderGeometry(r,r,width,32),rubber);tire.rotation.x=Math.PI/2;
  const hub=mesh(root,new THREE.CylinderGeometry(r*.51,r*.51,width+.018,24),alloy);hub.rotation.x=Math.PI/2;
  for(const side of [-1,1]){const ring=mesh(root,new THREE.TorusGeometry(r*.72,.014,6,32),rubber,0,0,side*(width/2+.007));for(let i=0;i<6;i++){const a=i*Math.PI/3;mesh(root,new THREE.SphereGeometry(r*.06,6,4),dark,Math.cos(a)*r*.31,Math.sin(a)*r*.31,side*(width/2+.02));}}
}
function engine(parent,x,y,z,r,length,material,detail=true) {
  const group=new THREE.Group();group.position.set(x,y,z);parent.add(group);
  hull(group,[[-length*.5,r*.58,0],[-length*.42,r*.78,0],[-length*.14,r*.96,0],[length*.3,r,0],[length*.46,r*.94,0],[length*.5,r*.88,0]],material,40);
  const lip=mesh(group,new THREE.TorusGeometry(r*.87,r*.07,12,48),alloy,length*.5);lip.rotation.y=Math.PI/2;
  const inside=mesh(group,new THREE.CylinderGeometry(r*.82,r*.72,.65,40,1,true),intake,length*.42);inside.rotation.z=Math.PI/2;
  const fan=mesh(group,new THREE.CircleGeometry(r*.8,40),intake,length*.26);fan.rotation.y=Math.PI/2;
  const cone=mesh(group,new THREE.ConeGeometry(r*.19,r*.36,24),alloy,length*.29);cone.rotation.z=-Math.PI/2;
  const exhaust=mesh(group,new THREE.CylinderGeometry(r*.5,r*.59,.4,32,1,true),intake,-length*.51);exhaust.rotation.z=Math.PI/2;
  // The aft nozzle is closed by its dark turbine core, so the intake fan is
  // never visible through the rear of the engine in the chase view.
  const aft=mesh(group,new THREE.CircleGeometry(r*.53,40),intake,-length*.56);aft.rotation.y=-Math.PI/2;
  const core=mesh(group,new THREE.ConeGeometry(r*.23,r*.48,24),fanMetal,-length*.62);core.rotation.z=Math.PI/2;
  const aftLip=mesh(group,new THREE.TorusGeometry(r*.54,r*.035,8,40),alloy,-length*.55);aftLip.rotation.y=Math.PI/2;
  if(detail) for(let i=0;i<20;i++) {
    const a=i/20*Math.PI*2;
    const blade=mesh(group,new THREE.BoxGeometry(.045,r*.62,r*.055),fanMetal,length*.28,Math.cos(a)*r*.45,Math.sin(a)*r*.45);
    blade.rotation.x=a+.45;
  }
  return group;
}
function hullWindow(parent,body,x,y,sign,width,height){
  const pos=[...onHull(body,x,y,sign,.028)],idx=[],rim=[];
  for(let i=0;i<=40;i++){const a=i/40*Math.PI*2,p=onHull(body,x+Math.cos(a)*width,y+Math.sin(a)*height,sign,.028);pos.push(...p);rim.push(p);if(i<40)idx.push(0,i+1,i+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();glass.side=THREE.DoubleSide;mesh(parent,g,glass);tube(parent,rim,width>.3?.014:.009,alloy,48,6);
}
function onHull(body,x,y,sign,offset=.018){
  if(!body.userData.surface){const p=body.userData.profile;body.userData.surface=Array.from({length:481},(_,i)=>p.getPoint(i/480));}
  const points=body.userData.surface;let lo=0,hi=points.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].x<x)lo=mid;else hi=mid;}
  const a=points[lo],b=points[hi],t=THREE.MathUtils.clamp((x-a.x)/(b.x-a.x||1),0,1),r=THREE.MathUtils.lerp(a.y,b.y,t),c=THREE.MathUtils.lerp(a.z,b.z,t);
  y=THREE.MathUtils.clamp(y,c-r*.97,c+r*.97);
  return [x,y,sign*(Math.sqrt(Math.max(0,r*r-(y-c)**2))+offset)];
}
function hullOutline(parent,body,corners,sign,radius=.018){
  const points=[];for(let i=0;i<corners.length;i++){const a=corners[i],b=corners[(i+1)%corners.length];for(let k=0;k<8;k++)points.push(onHull(body,THREE.MathUtils.lerp(a[0],b[0],k/8),THREE.MathUtils.lerp(a[1],b[1],k/8),sign));}points.push(points[0]);tube(parent,points,radius,alloy);
}
function cockpit(parent,length,center,radius,body){
  const L=length/2;
  for(const sign of [-1,1])for(const panel of [
    [[L-2.55,center+.13],[L-3.1,center+.65],[L-3.95,center+.96],[L-4.1,center+.23]],
    [[L-4.2,center+.24],[L-4.03,center+.96],[L-5.02,center+.99],[L-5.04,center+.29]]
  ]){
    const pos=[],idx=[],n=12;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/n,a=panel[0],b=panel[1],c=panel[2],d=panel[3];
      const x=(a[0]*(1-u)+d[0]*u)*(1-v)+(b[0]*(1-u)+c[0]*u)*v;
      const y=(a[1]*(1-u)+d[1]*u)*(1-v)+(b[1]*(1-u)+c[1]*u)*v;
      pos.push(...onHull(body,x,y,sign,.028));if(i<n&&j<n){const k=j*(n+1)+i;idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();glass.side=THREE.DoubleSide;mesh(parent,g,glass);hullOutline(parent,body,panel,sign,.022);
  }
}
function gulfstreamWingPoint(x,span,sign){
  const sections=[[.7,3.1,-5.25,1.92,.13],[2.5,1.5,-5.15,1.88,.115],[7,-2.2,-6.7,2.12,.1],[12.8,-6.45,-8.65,2.72,.085],[14.6,-7.74,-9.15,2.95,.075],[15.175,-8.2,-9.35,4.14,.06]];
  let i=0;while(i<sections.length-2&&sections[i+1][0]<span)i++;const a=sections[i],b=sections[i+1],u=(span-a[0])/(b[0]-a[0]),s=a.map((v,j)=>v+(b[j]-v)*u),t=THREE.MathUtils.clamp((x-s[1])/(s[2]-s[1]),0,1);
  const shape=.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t*t*t-.1036*t*t*t*t;
  const ya=a[3]+5*a[4]*Math.abs(a[2]-a[1])*shape,yb=b[3]+5*b[4]*Math.abs(b[2]-b[1])*shape;
  return [x,ya+(yb-ya)*u+.018,span*sign];
}
export function makeG650() {
  const jet=new THREE.Group();jet.name='Gulfstream G650ER';
  const fuselage=hull(jet,[[-15.205,.03,3.52],[-13.3,.39,3.52],[-11.4,.8,3.38],[-8.7,1.22,3.24],[-5,1.36,3.21],[6.5,1.36,3.21],[9.4,1.29,3.2],[11.1,1.13,3.06],[12.7,.96,2.96],[14.1,.65,2.84],[14.85,.32,2.82],[15.205,.012,2.82]],paint);
  cockpit(jet,30.41,3.01,1.36,fuselage);
  for(const sign of [-1,1]) {
    // Eight distinctive Gulfstream oval windows each side.
    for(let i=0;i<8;i++) hullWindow(jet,fuselage,7.3-i*1.6,3.61,sign,.355,.26);
    tube(jet,[[13.2,2.6,sign*.7],[10,2.65,sign*1.21],[6,2.68,sign*1.27],[-2,2.68,sign*1.27],[-8.8,2.83,sign*1.15],[-12.8,3.25,sign*.48]],.075,dark);
    tube(jet,[[12.9,2.42,sign*.72],[8,2.48,sign*1.14],[-2,2.48,sign*1.14],[-9,2.66,sign*.98]],.022,alloy);
    wing(jet,[[.7,3.1,-5.25,1.92,.13],[2.5,1.5,-5.15,1.88,.115],[7,-2.2,-6.7,2.12,.1],[12.8,-6.45,-8.65,2.72,.085],[14.6,-7.74,-9.15,2.95,.075],[15.175,-8.2,-9.35,4.14,.06]],sign,paint);
    // Fine flap gaps and a brushed-metal leading edge are inlaid into the
    // same sampled airfoil as the wing, rather than hovering above it.
    const seam=points=>{const line=[];for(let k=1;k<points.length;k++)for(let j=0;j<12;j++){const u=j/12;line.push(gulfstreamWingPoint(points[k-1][0]+(points[k][0]-points[k-1][0])*u,points[k-1][1]+(points[k][1]-points[k-1][1])*u,sign));}line.push(gulfstreamWingPoint(...points.at(-1),sign));tube(jet,line,.007,alloy,line.length*2,5);};
    seam([[-4.65,2.4],[-6.18,7],[-8.32,12.8]]);
    const edgeSections=[[2.5,1.5],[7,-2.2],[12.8,-6.45],[14.6,-7.74]],edgePos=[],edgeIndex=[];
    for(let i=0;i<edgeSections.length;i++){const [z,x]=edgeSections[i];for(const inset of [.035,.19])edgePos.push(...gulfstreamWingPoint(x-inset,z,sign));if(i){const n=i*2;edgeIndex.push(n-2,n,n-1,n-1,n,n+1);}}
    const edgeGeometry=new THREE.BufferGeometry();edgeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(edgePos,3));edgeGeometry.setIndex(edgeIndex);edgeGeometry.computeVertexNormals();const edge=mesh(jet,edgeGeometry,alloy);edge.material.side=THREE.DoubleSide;
    wing(jet,[[.05,-10.35,-14.65,7.43,.09],[3.2,-12.0,-14.9,7.48,.075],[5.0,-13.35,-15.0,7.62,.06]],sign,paint);
    engine(jet,-9.0,3.8,sign*2.18,.9,4.65,paint);
    for(const x of [-10.2,-8.1]){const ring=mesh(jet,new THREE.TorusGeometry(x===-10.2?.82:.91,.009,6,48),alloy,x,3.8,sign*2.18);ring.rotation.y=Math.PI/2;}
    // Inlaid spoiler panels and flap gaps follow the swept wing surface.
    for(let j=0;j<4;j++){const z=3+j*1.7,x=-1.1-j*.72;seam([[x,z],[x-1.25,z],[x-1.95,z+1.4],[x-.7,z+1.4],[x,z]]);}
    wing(jet,[[1,-7.1,-10.7,3.45,.13],[2.2,-7.8,-10.7,3.8,.1]],sign,paint);
    const light=mesh(jet,new THREE.SphereGeometry(.075,10,8),new THREE.MeshBasicMaterial({color:sign<0?0xff3434:0x61c49b}),-8.22,3.2,sign*15.1);
    light.name='navigation light';
  }
  fin(jet,[[-13.9,3.36],[-9.6,3.67],[-11.6,7.5],[-12.0,7.82],[-13.68,7.82],[-14.6,3.5]],.19,paint);

  const fairing=mesh(jet,new THREE.SphereGeometry(1,40,20),paint,-1.2,1.87,0);fairing.scale.set(5.7,.6,1.64);
  // Passenger door outline, flush with the port fuselage.
  hullOutline(jet,fuselage,[[10.02,2.3],[10.02,3.7],[9.84,4.1],[8.95,4.1],[8.77,3.7],[8.77,2.3]],-1,.013);
  hullOutline(jet,fuselage,[[9.78,2.88],[9.78,2.96],[9.43,2.96],[9.43,2.88]],-1,.01);
  // Radome seam, small service panels and dorsal antenna fairings.
  for(const sign of [-1,1]){const seam=[];for(let i=0;i<=20;i++){const y=2.28+i*.062;seam.push(onHull(fuselage,12.8,y,sign,.006));}tube(jet,seam,.008,alloy);hullOutline(jet,fuselage,[[-5.2,2.1],[-3.7,2.1],[-3.7,2.65],[-5.2,2.65]],sign,.007);}
  const satellite=mesh(jet,new THREE.SphereGeometry(1,32,16),paint,-4.7,4.48,0);satellite.scale.set(1.0,.22,.45);
  const gear=new THREE.Group();jet.add(gear);
  for(const sign of [-1,1]) {
    tube(gear,[[-2.3,2.07,sign*2.15],[-2.3,.52,sign*2.35]],.095,alloy);
    tube(gear,[[-1.4,1.98,sign*1.7],[-2.3,.8,sign*2.35]],.06,alloy);
    const door=mesh(gear,new THREE.BoxGeometry(1.9,.08,.65),paint,-2.2,1.9,sign*2.25);door.rotation.x=sign*.22;
    mesh(gear,new THREE.CylinderGeometry(.15,.15,.72,16),alloy,-2.3,1.07,sign*2.28);
    wheel(gear,-2.3,.48,sign*2.35-.19,.48,.28);wheel(gear,-2.3,.48,sign*2.35+.19,.48,.28);
  }
  const noseGear=new THREE.Group();noseGear.position.set(10.0,0,0);gear.add(noseGear);
  tube(noseGear,[[0,2.02,0],[0,.4,0]],.075,alloy);
  for(const sign of [-1,1])mesh(noseGear,new THREE.BoxGeometry(1.3,.05,.26),paint,0,1.92,sign*.38);
  for(const z of [-.18,.18])wheel(noseGear,0,.36,z,.36,.22);
  // Antennas and radome details remain small at physical scale.
  fin(jet,[[3.8,4.52],[3.36,4.97],[3.11,4.54]],.06,paint);
  const wheels=[];gear.traverse(o=>{if(o.name==='rolling wheel')wheels.push(o);});
  jet.userData={gear,noseGear,wheels,wheelbase:12.3,mainAxle:-2.3,length:30.41,span:30.35,height:7.82};
  batchMeshes(jet,gear);
  return jet;
}

export function batchMeshes(group,exclude=null,cell=Infinity) {
  group.updateMatrixWorld(true);const batches=new Map(),remove=[];
  const inverse=group.matrixWorld.clone().invert();
  group.traverse(obj=>{
    if(!obj.isMesh||Array.isArray(obj.material))return;
    let parent=obj;while(parent){if(parent===exclude)return;parent=parent.parent;}
    let geometry=obj.geometry.clone().applyMatrix4(inverse.clone().multiply(obj.matrixWorld));
    if(geometry.index){const flat=geometry.toNonIndexed();geometry.dispose();geometry=flat;}
    for(const key of Object.keys(geometry.attributes))if(key!=='position'&&key!=='normal'&&!(key==='uv'&&obj.material.map))geometry.deleteAttribute(key);
    const cast=obj.castShadow&&!obj.material.userData.noCast,receive=obj.receiveShadow&&!obj.material.userData.noCast,order=obj.renderOrder;
    const position=geometry.attributes.position,region=Number.isFinite(cell)?`${Math.floor(position.getX(0)/cell)},${Math.floor(position.getZ(0)/cell)}`:'all';
    const key=`${obj.material.uuid}:${cast}:${receive}:${order}:${region}`;let b=batches.get(key);if(!b){b={material:obj.material,cast,receive,order,geometries:[]};batches.set(key,b);}b.geometries.push(geometry);remove.push(obj);
  });
  // These temporary meshes have no scene listeners. Compact each child list
  // once; repeated removeFromParent() splices made city assembly quadratic.
  const removed=new Set(remove),parents=new Set(remove.map(obj=>obj.parent));
  for(const parent of parents)parent.children=parent.children.filter(obj=>!removed.has(obj));
  for(const obj of remove){obj.parent=null;obj.geometry.dispose();}
  for(const b of batches.values()){
    const g=mergeGeometries(b.geometries,false);for(const geo of b.geometries)geo.dispose();
    if(g){const m=new THREE.Mesh(g,b.material);m.castShadow=b.cast;m.receiveShadow=b.receive;m.renderOrder=b.order;group.add(m);}
  }
}

const TYPES={
  A321:{length:44.51,span:35.8,radius:1.98,center:4.05,wingX:3.1,tailHeight:11.76,engines:2,engineR:1.2},
  B738:{length:39.47,span:35.8,radius:1.88,center:3.8,wingX:3.0,tailHeight:12.55,engines:2,engineR:1.08},
  B789:{length:62.81,span:60.12,radius:2.88,center:5.9,wingX:6.3,tailHeight:17.02,engines:2,engineR:1.63},
  A359:{length:66.8,span:64.75,radius:2.98,center:6.0,wingX:7.1,tailHeight:17.05,engines:2,engineR:1.72}
};
const LIVERIES={delta:{tail:0x10274b,accent:0xca2738,name:'DELTA'},american:{tail:0x194c88,accent:0xd63e40,name:'American'},united:{tail:0x1762ad,accent:0x85b8db,name:'UNITED'},southwest:{tail:0x304cb2,accent:0xffbb20,name:'Southwest'},alaska:{tail:0x103d49,accent:0x85b745,name:'Alaska'},qantas:{tail:0xc8192b,accent:0xffffff,name:'QANTAS'}};

function bellyPaint(parent,body,color){
  const pos=[],idx=[],rings=120,sides=24,profile=body.userData.profile;
  for(let i=0;i<=rings;i++){const p=profile.getPoint(i/rings);for(let j=0;j<=sides;j++){const a=2.1+j/sides*2.08,r=Math.max(.004,p.y)+.008;pos.push(p.x,p.z+Math.cos(a)*r,Math.sin(a)*r);if(i<rings&&j<sides){const k=i*(sides+1)+j;idx.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();mesh(parent,g,new THREE.MeshPhysicalMaterial({color,roughness:.32,metalness:.08,clearcoat:.4}));
}
function hullDecal(parent,body,x0,x1,y0,y1,sign,material){
  const pos=[],uv=[],idx=[],nx=48,ny=8;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny;pos.push(...onHull(body,x0+(x1-x0)*u,y0+(y1-y0)*v,sign,.025));uv.push(sign>0?u:1-u,v);if(i<nx&&j<ny){const k=j*(nx+1)+i;idx.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(parent,g,material);
}
export function makeAirliner(type,livery) {
  const s=TYPES[type],l=LIVERIES[livery],jet=new THREE.Group(),L=s.length/2,c=s.center,r=s.radius;
  const body=livery==='southwest'?new THREE.MeshPhysicalMaterial({color:l.tail,metalness:.15,roughness:.34}):livery==='american'?new THREE.MeshPhysicalMaterial({color:0xc0c7cc,metalness:.42,roughness:.36}):paint;
  const fuselage=hull(jet,[[-L,.05,c+.3],[-L+3,.55,c+.4],[-L+7,r*.7,c+.15],[-L+12,r,c],[L-8,r,c],[L-5,r*.88,c-.12],[L-2,r*.45,c-.55],[L,.025,c-.7]],body,40);
  if(['delta','united','southwest'].includes(livery))bellyPaint(jet,fuselage,livery==='delta'?0x102c4e:livery==='united'?0xb1bac0:0xd9233b);
  for(const sign of [-1,1]) {
    for(let x=-L+9;x<L-6;x+=.83) hullWindow(jet,fuselage,x,c+.3,sign,.17,.22);
    const tip=type==='B789'?0:type==='B738'?2.5:type==='A321'?2.1:1.8;
    wing(jet,[[r*.6,s.wingX+2,-s.length*.15,c-r*.7,.13],[s.span*.17,s.wingX-1,-s.length*.19,c-r*.55,.11],[s.span*.4,-s.length*.14,-s.length*.24,c-r*.15,.085],[s.span*.475,-s.length*.20,-s.length*.255,c+.55,.065],[s.span*.5,-s.length*.225,-s.length*.26,c+.65+tip,.055]],sign,paint);
    wing(jet,[[.2,-L+7,-L+.2,c+1,.09],[s.span*.18,-L+1,-L-1,c+1.8,.065]],sign,paint);
    engine(jet,s.wingX-.3,c-r*.95,sign*s.span*.19,s.engineR,s.length*.09,['delta','united'].includes(livery)?new THREE.MeshPhysicalMaterial({color:livery==='delta'?0x112d4d:0x1859ab,roughness:.3,metalness:.08}):body,true);
    const strut=mesh(jet,new THREE.CylinderGeometry(.14,.14,c-r,8),alloy,-2,(c-r)/2,sign*r);
    for(const dx of [-.45,.45])wheel(jet,-2+dx,.6,sign*r,.6,.5);
    // Proper vector wordmarks, conformed to the fuselage and readable on both sides.
    const aspect=livery==='delta'?6.49:livery==='american'?5.107:livery==='united'?7.61:livery==='southwest'?5.44:7.231;
    const markWidth=Math.min(s.length*.3,(r*.88-.5)*aspect),markHeight=markWidth/aspect;
    hullDecal(jet,fuselage,L*.13,L*.13+markWidth,c+.5,c+.5+markHeight,sign,wordmarkMaterial(livery));
    for(const x of [L-6,-L+9])hullOutline(jet,fuselage,[[x-.5,c-r*.5],[x+.5,c-r*.5],[x+.5,c+r*.65],[x-.5,c+r*.65]],sign,.012);
    if(livery==='delta'||livery==='united')tube(jet,Array.from({length:32},(_,i)=>onHull(fuselage,-L+7+(s.length-13)*i/31,c-r*.45,sign,.022)),.045,new THREE.MeshStandardMaterial({color:livery==='delta'?0x112e52:0x147dd1,roughness:.4}));

  }
  const tail=fin(jet,[[-L+2,c],[-L+10,c+.7],[-L+5,s.tailHeight],[-L+1,s.tailHeight],[-L-1,c]],.3,new THREE.MeshStandardMaterial({color:l.tail,roughness:.4}));
  const finPts=[[-L+2,c+1],[-L+9,c+1],[-L+4.8,s.tailHeight-.1],[-L+1.1,s.tailHeight-.1]];
  for(const side of [-1,1]) {
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(finPts.flatMap(p=>[p[0],p[1],side*.19]),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(finPts.flatMap(p=>{const u=(p[0]-(-L-1))/11;return [u,(p[1]-c)/(s.tailHeight-c)];}),2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();mesh(jet,g,tailMaterial(livery,s.tailHeight-c));
  }
  wheel(jet,L-5,.45,-.23,.45,.3);wheel(jet,L-5,.45,.23,.45,.3);
  tube(jet,[[L-5,.5,0],[L-5,c-r,0]],.12,alloy);
  cockpit(jet,s.length,c-.1,r,fuselage);
  jet.name=`${l.name} ${type}`;jet.userData={type,livery,...s};return jet;
}
