import * as THREE from 'three';

// Each placement below comes from an OSM feature ID. Small cross sections,
// furniture and architectural finishes are modeled interpretations, not survey data.
export const featureActive=f=>!f.excludeFromCurrentScene&&!f.tags['demolished:building']&&!f.tags.demolished;
export function detailedFootprints(data){return data.features.filter(f=>featureActive(f)&&f.closed&&(f.kind==='terminal'||f.kind==='storage_tank'||f.kind==='station'||f.kind==='parking'&&f.tags.parking==='multi-storey'));}
export function buildMappedDetails(group,data,H){
  const {polygon,path,box,cylinder,inside,centroid,area,mat,buildingShadow}=H;
  const features=data.features.filter(featureActive),counts={},ids=[];
  const drawn=f=>{counts[f.kind]=(counts[f.kind]||0)+1;ids.push(f.id);};
  const bounds=p=>({x0:Math.min(...p.filter((_,i)=>!(i%2))),x1:Math.max(...p.filter((_,i)=>!(i%2))),z0:Math.min(...p.filter((_,i)=>i%2)),z1:Math.max(...p.filter((_,i)=>i%2))});
  const inFeature=(x,z,f)=>inside(x,z,f.p)&&!(f.holes||[]).some(p=>inside(x,z,p));
  const rows=[...new Set(features.map(f=>f.tags.ref||f.tags.name).filter(Boolean))];
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;const ctx=canvas.getContext('2d');
  rows.forEach((s,i)=>{const x=(i%16)*128,y=Math.floor(i/16)*64;ctx.fillStyle='#153449';ctx.fillRect(x,y,128,64);ctx.fillStyle='#fff3cc';ctx.font='bold 30px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,x+64,y+33,120);});
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  const labelMat=new THREE.MeshStandardMaterial({map:texture,roughness:.75,side:THREE.DoubleSide});
  function label(text,x,y,z,w=4,h=2,heading=0,flat=false){const i=rows.indexOf(text);if(i<0)return;const geo=new THREE.PlaneGeometry(w,h),uv=geo.attributes.uv;for(let n=0;n<uv.count;n++)uv.setXY(n,((i%16)+uv.getX(n))/16,1-(Math.floor(i/16)+1-uv.getY(n))/32);const m=new THREE.Mesh(geo,labelMat);m.position.set(x,y,z);m.rotation.set(flat?-Math.PI/2:0,flat?0:-heading,flat?-heading:0);if(flat){m.renderOrder=-1830;m.material=labelMat;}group.add(m);}
  function segments(p,fn){for(let i=2;i<p.length;i+=2){const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,len=Math.hypot(dx,dz);if(len>.01)fn(x,z,dx,dz,len,Math.atan2(dz,dx));}}
  function posts(p,spacing,fn){let next=0;segments(p,(x,z,dx,dz,len,h)=>{for(;next<len;next+=spacing)fn(x+dx*next/len,z+dz*next/len,h);next-=len;});}
  const surfaceMaterials=new Map();
  function slab(f,y,color,isGround=false){const shape=new THREE.Shape();for(let i=0;i<f.p.length;i+=2)i?shape.lineTo(f.p[i],-f.p[i+1]):shape.moveTo(f.p[i],-f.p[i+1]);shape.closePath();for(const p of f.holes||[]){const hole=new THREE.Path();for(let i=0;i<p.length;i+=2)i?hole.lineTo(p[i],-p[i+1]):hole.moveTo(p[i],-p[i+1]);hole.closePath();shape.holes.push(hole);}const g=new THREE.ShapeGeometry(shape);g.rotateX(-Math.PI/2);g.translate(0,y,0);H.surfaceUV(g);let material=mat(color);if(isGround){if(!surfaceMaterials.has(color)){const m=material.clone();m.onBeforeCompile=material.onBeforeCompile;m.customProgramCacheKey=material.customProgramCacheKey;m.depthWrite=false;surfaceMaterials.set(color,m);}material=surfaceMaterials.get(color);}const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;mesh.castShadow=!isGround;if(isGround)mesh.renderOrder=-2000+Math.round(y*1000);group.add(mesh);}
  function garage(f){
    const h=Number(f.tags.height)||Number(f.tags['building:levels'])*3.2||13,levels=Number(f.tags['building:levels'])||Math.max(2,Math.round(h/3.3)),pitch=h/levels,b=bounds(f.p);
    buildingShadow(group,f.p,h);
    for(let level=0;level<=levels;level++){const y=level*pitch;slab(f,y,level===levels?0x868b88:0xd9d0bc);for(const p of [f.p,...f.holes||[]])segments(p,(x,z,dx,dz,len,a)=>{box(group,len,.55,.55,x+dx/2,y-.5,z+dz/2,0xe7ddc7,a);if(level<levels){box(group,len,.7,.25,x+dx/2,y+.35,z+dz/2,0x496271,a);for(let d=1;d<len;d+=7.4)box(group,.65,pitch,.65,x+dx*d/len,y,z+dz*d/len,0xd9cbb0,a);}});}
    // Roof parking stalls are illustrative markings, clipped to mapped garage
    // boundaries and courtyard holes; no cars are represented as live data.
    for(let z=b.z0+9;z<b.z1-6;z+=16)for(let x=b.x0+5;x<b.x1-5;x+=2.8){if(inFeature(x-1,z-3,f)&&inFeature(x+1,z+3,f))path(group,[x,z-2.5,x,z+2.5],.08,0xe8dbb6,h+.05);}
    const [x,z]=centroid(f.p);label(f.tags.ref||f.tags.name,x,h+2,z,14,7);drawn(f);
  }
  // FAA AIM 2-3-5: runway holds are two solid + two dashed yellow
  // lines, ILS holds are a paired-rung ladder, intermediate holds one dashed
  // line. Only mapped marking ways are drawn: point records duplicate them.
  // Stripe cross-sections are standards-based interpretations; the source
  // ways establish location, extent and type, not every paint dimension.
  const holdingPaint=[];
  function paintSegment(x0,z0,x1,z1,width=.15){const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);if(len<.001)return;const nx=-dz/len*width/2,nz=dx/len*width/2,y=.084;holdingPaint.push(x0+nx,y,z0+nz,x1+nx,y,z1+nz,x0-nx,y,z0-nz,x0-nx,y,z0-nz,x1+nx,y,z1+nz,x1-nx,y,z1-nz);}
  function offsetMarking(p,offset){const out=[];for(let i=0;i<p.length;i+=2){const a=Math.max(0,i-2),b=Math.min(p.length-2,i+2),dx=p[b]-p[a],dz=p[b+1]-p[a+1],len=Math.hypot(dx,dz)||1;out.push(p[i]-dz/len*offset,p[i+1]+dx/len*offset);}return out;}
  function markingStroke(p,offset=0,dashed=false){let distance=0;segments(offsetMarking(p,offset),(x,z,dx,dz,len)=>{if(!dashed)paintSegment(x,z,x+dx,z+dz);else {let s=0;while(s<len){const phase=(distance+s)%1.8,end=Math.min(len,s+(phase<.9?.9-phase:1.8-phase));if(phase<.9)paintSegment(x+dx*s/len,z+dz*s/len,x+dx*end/len,z+dz*end/len);s=end+1e-8;}}distance+=len;});}
  function runwaySide(p){const [x,z]=centroid(p);let closest=null;for(const r of H.runways||[])segments(r.p,(a,b,dx,dz,len)=>{const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(len*len))),px=a+dx*t,pz=b+dz*t,d=Math.hypot(px-x,pz-z);if(!closest||d<closest.d)closest={x:px,z:pz,d};});if(!closest)return 0;const dx=p.at(-2)-p[0],dz=p.at(-1)-p[1];return Math.sign(-dz*(closest.x-x)+dx*(closest.z-z))||1;}
  function holdingMarking(f){const p=f.p,type=f.tags['holding_position:type'];if(p.length<4||!['runway','ILS','intermediate'].includes(type))return;
    if(type==='runway'){const side=runwaySide(p);if(!side)return;for(const d of [.15,.45]){markingStroke(p,-side*d);markingStroke(p,side*d,true);}}
    else if(type==='ILS'){markingStroke(p,-.38);markingStroke(p,.38);posts(p,3.05,(x,z,h)=>{for(const d of [-.15,.15]){const xx=x+Math.cos(h)*d,zz=z+Math.sin(h)*d;paintSegment(xx-Math.sin(h)*.38,zz+Math.cos(h)*.38,xx+Math.sin(h)*.38,zz-Math.cos(h)*.38);}});}
    else markingStroke(p,0,true);drawn(f);
  }
  for(const f of features){const p=f.p,t=f.tags;if(p.length<2)continue;
    if(['garden','grass','scrub','forest','sand','beach','water'].includes(f.kind)&&f.closed){
      // Source inner rings preserve courtyards, paths and the Dockweiler beach
      // exclusion instead of painting an unbroken generic coastal strip.
      slab(f,.019,{garden:0x527a45,grass:0x6d8354,scrub:0x8e9364,forest:0x466744,sand:0xe1c796,beach:0xeed3a2,water:0x267f9b}[f.kind],true);if(f.kind==='garden')path(group,p,.28,0xc7c2ad,.03);drawn(f);}
    if(f.kind==='parking'&&p.length>5&&t.parking==='multi-storey'){garage(f);continue;}
    if(f.kind==='parking'&&f.closed){slab(f,.018,0x53636a,true);const b=bounds(p);for(let z=b.z0+8;z<b.z1;z+=16)for(let x=b.x0+5;x<b.x1;x+=3){if(inFeature(x-1,z-3,f)&&inFeature(x+1,z+3,f))path(group,[x,z-2.5,x,z+2.5],.1,0xcac8b3,.042);}drawn(f);}
    if(f.kind==='tree'){
      const [x,z]=p,palm=/palm|washingtonia|phoenix/i.test(JSON.stringify(t)),h=Number(t.height)||(palm?11:6.5),r=Number(t['diameter_crown'])/2||(palm?3.5:2.8);
      cylinder(group,.16,.29,h,x,h/2,z,0x84613c,7);
      if(palm){for(let j=0;j<9;j++){const a=j/9*Math.PI*2,ps=[x,h,z,x+Math.cos(a)*r*.5,h+.5,z+Math.sin(a)*r*.5,x+Math.cos(a+.13)*r,h-1.2,z+Math.sin(a+.13)*r,x+Math.cos(a-.13)*r,h-1.2,z+Math.sin(a-.13)*r],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));g.setIndex([0,1,2,0,3,1]);g.computeVertexNormals();const m=new THREE.Mesh(g,mat(0x3e7042));m.material.side=THREE.DoubleSide;m.castShadow=true;group.add(m);}}
      else for(const [dx,dy,dz,s] of [[0,0,0,1],[-1.1,-.8,.7,.65],[1,-.3,-.5,.72]]){const m=new THREE.Mesh(new THREE.SphereGeometry(r*s,8,6),mat((Math.round(x)%3)?0x497640:0x6b8e4f));m.scale.y=1.25;m.position.set(x+dx,h+dy,z+dz);m.castShadow=true;group.add(m);}drawn(f);
    }
    if(f.kind==='street_lamp'&&t.indoor!=='yes'&&t.location!=='underground'){const [x,z]=p,n=Number(t.count)||1,h=Number(t.height)||(n>2?21:8);cylinder(group,.1,.2,h,x,h/2,z,0x697b85,8);for(let j=0;j<Math.min(n,8);j++){const a=j/Math.max(n,1)*Math.PI*2;box(group,1.9,.15,.2,x+Math.cos(a)*.8,h-.15,z+Math.sin(a)*.8,0x8e9da2,a);box(group,.85,.18,.45,x+Math.cos(a)*1.6,h-.2,z+Math.sin(a)*1.6,0xffe6a1,a);}drawn(f);}
    if(['fence','wall','retaining_wall','guard_rail','kerb'].includes(f.kind)&&p.length>3){const kerb=f.kind==='kerb',h=Number(t.height)||(kerb?.16:f.kind==='fence'?2.4:1.2);segments(p,(x,z,dx,dz,len,a)=>{if(f.kind==='fence'){box(group,len,.045,.045,x+dx/2,h,z+dz/2,0x778d98,a);box(group,len,.045,.045,x+dx/2,.5,z+dz/2,0x778d98,a);}else box(group,len,h,kerb?.2:.28,x+dx/2,0,z+dz/2,kerb?0xc8c5b6:0xb6b5a6,a);});if(f.kind==='fence')posts(p,4,(x,z)=>cylinder(group,.045,.045,h,x,h/2,z,0x6f8490,5));drawn(f);}
    if(f.kind==='jet_bridge'&&p.length>3){segments(p,(x,z,dx,dz,len,a)=>{box(group,len,2.25,2.5,x+dx/2,4.2,z+dz/2,0x23728a,a);box(group,len,.22,2.85,x+dx/2,6.45,z+dz/2,0xe0e0d4,a);box(group,len,.28,2.75,x+dx/2,3.95,z+dz/2,0x858f93,a);for(let d=0;d<len;d+=2)box(group,.09,2.3,2.65,x+dx*d/len,4.15,z+dz*d/len,0xc6d2cf,a);});const x=p.at(-2),z=p.at(-1);box(group,3.1,2.4,3.3,x,4,z,0x596b76);cylinder(group,.23,.23,4,x,2,z,0x7f8b8d,8);for(const dx of [-1,1])cylinder(group,.33,.33,.7,x+dx,.35,z,0x273640,8);if(t.ref)label(t.ref,p[0],8,p[1],4,2);drawn(f);}
    if(f.kind==='holding_position')holdingMarking(f);
    if(f.kind==='parking_position'&&p.length>3){path(group,p,.17,0xf4b642,.065);const x=p.at(-2),z=p.at(-1),h=Math.atan2(z-p.at(-3),x-p.at(-4));path(group,[x-Math.sin(h)*2,z+Math.cos(h)*2,x+Math.sin(h)*2,z-Math.cos(h)*2],.19,0xf4b642,.065);drawn(f);}
    if(f.kind==='gate'&&p.length===2&&t.ref&&t.indoor!=='yes'&&t.location!=='underground'){label(t.ref,p[0],5.2,p[1],3,1.5);drawn(f);}
    if(f.kind==='building_part'&&f.closed&&Number.isFinite(Number(t.min_height))&&Number.isFinite(Number(t.height))&&Number(t.height)>Number(t.min_height)){
      // These five source parts sit on county building 1188173's measured
      // 8.6 m roof. Use the recorded vertical interval; do not turn elevated
      // parts into solid buildings from ground level, or duplicate the tower.
      const bottom=Number(t.min_height),top=Number(t.height);
      for(const ring of [p,...f.holes||[]])segments(ring,(x,z,dx,dz,len,a)=>box(group,len,top-bottom,.12,x+dx/2,bottom,z+dz/2,0x9cadb1,a));
      slab(f,top,0xc4d5d9);drawn(f);
    }
    if(f.kind==='storage_tank'&&f.closed){const b=bounds(p),x=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2,r=Math.min(b.x1-b.x0,b.z1-b.z0)/2,h=Number(t.height)||r*.9;buildingShadow(group,p,h);cylinder(group,r,r,h,x,h/2,z,0xc4cfcd,32);cylinder(group,r*.98,r,.35,x,h+.15,z,0x859da4,32);for(let y=2;y<h;y+=4)cylinder(group,r+.06,r+.06,.08,x,y,z,0x899da4,32);box(group,.55,h,.4,x+r,0,z,0x5a7380);drawn(f);}
    if(f.kind==='monorail'&&p.length>3){segments(p,(x,z,dx,dz,len,a)=>{box(group,len,1.2,2.5,x+dx/2,10.8,z+dz/2,0xc4c4b7,a);box(group,len,.3,.22,x+dx/2,12.1,z+dz/2,0x526774,a);});posts(p,34,(x,z)=>{box(group,1.45,10.8,1.45,x,0,z,0xb9b8a8);box(group,4,.6,2.5,x,10.3,z,0xd5d1bd);});drawn(f);}
    if(f.kind==='bridge'&&p.length>3&&t.indoor!=='yes'){
      const foot=['footway','corridor','path'].includes(t.highway),level=Number(t.layer)||1,y=foot?Math.max(5,level*3.5):5.4,width=foot?3.5:Math.min(18,(Number(t.lanes)||2)*3.35);
      segments(p,(x,z,dx,dz,len,a)=>{box(group,len,.65,width,x+dx/2,y-.65,z+dz/2,0x8f9c9b,a);box(group,len,.04,width-.5,x+dx/2,y,z+dz/2,foot?0xc4c2ad:0x435766,a);for(const side of [-1,1])box(group,len,foot?1.2:.8,.2,x+dx/2-Math.sin(a)*width/2*side,y,z+dz/2+Math.cos(a)*width/2*side,0xb6c4c4,a);});posts(p,32,(x,z)=>box(group,1.2,y-.65,1.4,x,0,z,0xbcbcac));drawn(f);
    }
    if(f.kind==='station'&&f.closed&&t.monorail==='yes'){slab(f,12.5,0xd8d7c7);const b=bounds(p);segments(p,(x,z,dx,dz,len,a)=>{box(group,len,3.5,.2,x+dx/2,12.5,z+dz/2,0x296b81,a);});slab(f,16.2,0xe4e0d2);posts(p,12,(x,z)=>box(group,.4,4,.4,x,12.5,z,0xa5b8bd));label(t.name,(b.x0+b.x1)/2,17.6,(b.z0+b.z1)/2,20,3);drawn(f);}
    if(f.kind==='terminal'&&t.building==='construction'){polygon(group,p,0xc3a27d,.023);path(group,p,.6,0xc8a866,.05);posts(p,10,(x,z,a)=>box(group,5,1.5,.3,x,0,z,0xe4a148,a));drawn(f);}
  }
  if(holdingPaint.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(holdingPaint,3));g.computeVertexNormals();const material=mat(0xf4bd35).clone();material.depthWrite=false;const paint=new THREE.Mesh(g,material);paint.receiveShadow=true;paint.castShadow=false;paint.renderOrder=-1916;group.add(paint);}
  group.userData.mappedDetails={counts,ids,source:data.sources};return group.userData.mappedDetails;
}

// TBIT's Pacific-wave roof and West Gates' long ocean-swell roof are drawn
// inside their mapped footprint. Profiles follow LAWA architecture references;
// they are not a surveyed roof mesh. See SOURCES.md and lax-detail-sources.md.
export function addWaveRoof(group,f,base,H){
  const {inside,mat,box}=H,p=f.p,west=/Midfield/.test(f.tags.name||''),z0=Math.min(...p.filter((_,i)=>i%2)),x0=Math.min(...p.filter((_,i)=>!(i%2))),z1=Math.max(...p.filter((_,i)=>i%2)),x1=Math.max(...p.filter((_,i)=>!(i%2)));
  const height=(x,z)=>base+(west?4:6)+(west?3:7)*(.5+.5*Math.sin((z-z0)/(west?170:110)*Math.PI*2-.7))+(west?1:2)*Math.sin((x-x0)/(x1-x0)*Math.PI);
  // Subdivide the exact polygon triangulation, rather than dropping boundary
  // cells from a square grid (which made curved roofs look stair-stepped).
  const shape=new THREE.Shape();for(let i=0;i<p.length;i+=2)i?shape.lineTo(p[i],-p[i+1]):shape.moveTo(p[i],-p[i+1]);shape.closePath();
  const baseGeo=new THREE.ShapeGeometry(shape),verts=baseGeo.attributes.position,indices=baseGeo.index.array,pos=[];
  function refine(a,b,c,depth=0){const pairs=[[a,b,c],[b,c,a],[c,a,b]],lengths=pairs.map(([u,v])=>Math.hypot(u[0]-v[0],u[1]-v[1])),largest=lengths.indexOf(Math.max(...lengths));if(lengths[largest]>7&&depth<20){const [u,v,w]=pairs[largest],mid=[(u[0]+v[0])/2,(u[1]+v[1])/2];refine(u,mid,w,depth+1);refine(mid,v,w,depth+1);}else for(const [x,z] of [a,b,c])pos.push(x,height(x,z),z);}
  for(let i=0;i<indices.length;i+=3){const corners=[indices[i],indices[i+1],indices[i+2]].map(j=>[verts.getX(j),-verts.getY(j)]);refine(...corners);}baseGeo.dispose();
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();const roof=new THREE.Mesh(g,mat(0xc4d5d9,.42));roof.material.side=THREE.DoubleSide;roof.castShadow=true;roof.receiveShadow=true;group.add(roof);
  // Vertical clerestory infill and repeating aluminum seams give the roof a
  // readable silhouette at both apron level and the opening orbit.
  for(let i=2;i<p.length;i+=2){const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);for(let d=0;d<len;d+=4){const xx=x+dx*(d+Math.min(4,len-d)/2)/len,zz=z+dz*(d+Math.min(4,len-d)/2)/len,h=height(xx,zz);box(group,Math.min(4,len-d),h-base,.16,xx,base,zz,0x267b95,a);box(group,.14,h-base,.3,xx,base,zz,0xe1d8bd,a);}}
  for(let z=z0+4;z<z1;z+=9)for(let x=x0;x<x1-4;x+=4)if(inside(x,z,p)&&inside(x+4,z,p)){const y=height(x+2,z);box(group,4.05,.1,.13,x+2,y,z,0xe5e8df);}
}
