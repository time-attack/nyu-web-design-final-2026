import * as THREE from 'three';
import {edgeFrame} from './detail-kit.js';
import {PARKED_AIRCRAFT,PARKED_BUSINESS_JETS} from './traffic.js';
// LAWA references establish architectural families. Dimensions of individual
// panels, steelwork and service equipment below remain modeled interpretations.
// Broad families make adjacent terminals distinct. Their mapped footprint and
// height remain authoritative; façade detailing is an architectural treatment.
const TERMINAL_STYLE={
 '1':{glass:[0x174f69,0x236c84],frame:0xd2bda3,wall:0xb59c7d,roof:0x8e8c7c,pitch:7.2,piers:18,shade:2.1},
 '2':{glass:[0x244f59,0x2d6770],frame:0x9b927d,wall:0x9f9b8d,roof:0x656e6e,pitch:4.8,piers:14,shade:1.3},
 '3':{glass:[0x16445e,0x27647f],frame:0xc9d6d6,wall:0xa9b6b9,roof:0x728590,pitch:4.1,piers:20,shade:3.2},
 '4':{glass:[0x1c4b59,0x386974],frame:0xc8c4b4,wall:0xbfb6a1,roof:0x86897e,pitch:6.4,piers:16,shade:2.5},
 '6':{glass:[0x1d5359,0x377b7b],frame:0xb8baa5,wall:0x999b84,roof:0x626f68,pitch:5.2,piers:13,shade:1.5},
 '7':{glass:[0x163f64,0x215978],frame:0xc3ccd2,wall:0x9aa8ae,roof:0x526b7a,pitch:8.4,piers:24,shade:2.8},
 '8':{glass:[0x153e59,0x2e6275],frame:0xb0bbc3,wall:0x989f9e,roof:0x5d707b,pitch:6.8,piers:18,shade:2.3},
 'B':{glass:[0x104f63,0x1a6475],frame:0xd3d9d1,wall:0xa5b1ac,roof:0x728b93,pitch:5.4,piers:16,shade:2.6}
};
export function terminalArchitecture(group,f,h,H,kit){
 const {polygon,inside,area,buildingShadow}=H,p=f.p,name=f.tags.name||'',wave=/Bradley|Midfield Satellite/.test(name),delta=f.tags.ref==='3',small=area(p)<1700,style=TERMINAL_STYLE[wave?'B':f.tags.ref]||TERMINAL_STYLE['2'];
 buildingShadow(group,p,h);
 const shape=new THREE.Shape();for(let i=0;i<p.length;i+=2)i?shape.lineTo(p[i],-p[i+1]):shape.moveTo(p[i],-p[i+1]);shape.closePath();
 // Dark recessed mass behind independent façade bays, rather than a pale
 // extrusion with blue rectangles pasted flush onto it.
 const geo=new THREE.ExtrudeGeometry(shape,{depth:h-.65,bevelEnabled:false});geo.rotateX(-Math.PI/2);const core=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x273b43,roughness:.8}));core.castShadow=core.receiveShadow=true;group.add(core);
 polygon(group,p,style.roof,h-.5);
 let edgeNumber=0;
 for(let i=2;i<p.length;i+=2){const e=edgeFrame(p,i,inside);if(!e)continue;const {len,angle,at}=e;edgeNumber++;
  const box=(w,hh,d,s,y,out,color,material='solid')=>{const [x,z]=at(s,out);kit.box(w,hh,d,x,y,z,color,angle,material);};
  const base=Math.min(3.6,h*.26),top=h-1.15,glassH=top-base;
  box(len,base,.6,len/2,0,.06,style.wall);
  box(len,.36,1.05,len/2,base-.4,.32,0xe1ddcf);
  box(len,.48,1.6,len/2,top,.5,0xc5ced0,'metal');
  // Deep sill, separate panes and shadow-casting fins make the curtain wall
  // legible from the aircraft camera as well as the opening orbit.
  const pitch=style.pitch,bays=Math.max(1,Math.round(len/pitch)),bay=len/bays;
  for(let j=0;j<bays;j++){const s=(j+.5)*bay,tint=style.glass[Math.floor(j/3+edgeNumber)%2];
   box(Math.max(.2,bay-.2),glassH,.18,s,base,-.02,tint,'glass');
   box(.18,glassH+.35,wave?.75:.48,j*bay,base-.14,.24,style.frame,'metal');
   if(glassH>7)box(bay,.16,.38,s,base+glassH*.53,.18,style.frame,'metal');
   if(!wave&&['1','4','6'].includes(f.tags.ref)&&j%5===4){
    box(bay*.7,glassH,.65,s,base,.25,style.wall);
    for(let yy=base+.7;yy<top;yy+=1.4)box(bay*.7,.035,.7,s,yy,.27,0x6c746e);
   }
   if(['7','8'].includes(f.tags.ref)&&glassH>7){for(let yy=base+3.4;yy<top-1;yy+=3.4)box(bay,.7,.55,s,yy,.28,style.frame,'metal');}
   // Opaque spandrel and warm interior soffit behind the window rhythm.
   box(bay,.65,.22,s,base+.12,.1,0x465b63);
   if(wave&&j%3===0){const [x,z]=at(s,1.15),[xx,zz]=at(s,3);kit.beam([x,base,z],[xx,top,zz],.18,0xbec8c8);}
  }
  if(len>25&&!small){
   // Full-height piers and a projecting sunshade/cornice with visible underside.
   for(let d=5;d<len-3;d+=style.piers){box(.6,top,1.1,d,0,.6,style.wall);box(2.1,.3,2.4,d,top-.15,1,0xadb9bb);}
   box(len,.17,style.shade,len/2,top-.4,.8,0x405563,'metal');
   if(delta||wave)for(let d=2;d<len;d+=2.8)box(.1,.32,style.shade+.1,d,top-.48,.9,style.frame,'metal');
  }
  if(len>30&&edgeNumber%3===0){
   const s=len*.5;box(8,2.8,.18,s,.15,.42,0x193e4b,'glass');box(8.5,.32,3.3,s,3.05,1.35,0xdce0d8);box(.16,2.85,.32,s,.12,.55,0xd4dcda,'metal');
   for(const v of [-3.6,3.6]){const [x,z]=at(s+v,2.8);kit.cylinder(.12,3.1,x,0,z,0xb4c1c4,'metal');kit.cylinder(.18,.9,x+e.nx*1.1,0,z+e.nz*1.1,0xe1bd4d);}
  }
  if(len>17&&!wave){
   box(len,.45,.5,len/2,h-.3,.2,0xd5d8d0);
   if(delta)for(let d=3;d<len;d+=5.5)box(2.7,2,.5,d,h-2.5,.28,0x374c57,'metal');
  }
 }
 if(!wave)roofEquipment(group,p,h,H,kit,delta,Number(f.tags.ref)||2);
}
function roofEquipment(group,p,h,H,kit,delta,variant){
 const {inside}=H,x0=Math.min(...p.filter((_,i)=>!(i%2))),x1=Math.max(...p.filter((_,i)=>!(i%2))),z0=Math.min(...p.filter((_,i)=>i%2)),z1=Math.max(...p.filter((_,i)=>i%2));let n=0;
 const fit=(x,z,w,d)=>[[-w,-d],[w,-d],[-w,d],[w,d]].every(([a,b])=>inside(x+a,z+b,p));
 for(let z=z0+10;z<z1-8;z+=delta?29:variant%2?34:24)for(let x=x0+10;x<x1-8;x+=variant%3?31:38){if(!fit(x,z,7,6))continue;n++;
  if((n+variant)%3===0){ // Recessed skylight monitors with metal gutters.
   kit.box(11,.6,5.6,x,h,z,0x687b82);kit.box(10.5,.16,5,x,h+.63,z,0x438298,0,'glass');for(let d=-4;d<=4;d+=2)kit.box(.12,.17,5.2,x+d,h+.8,z,0xe0e4d9,0,'metal');
  }else{
   kit.box(8,.35,5,x,h,z,0x37474f);kit.box(7.2,1.4,4.2,x,h+.35,z,0xabb6b5);kit.box(7.5,.16,4.5,x,h+1.75,z,0xc8d0cc,0,'metal');
   for(const dx of [-2,2]){kit.cylinder(1.1,.15,x+dx,h+1.93,z,0x223940);kit.cylinder(.19,.18,x+dx,h+2.05,z,0x9faaaa,'metal');for(let k=0;k<6;k++){const a=k*Math.PI/3;kit.beam([x+dx,h+2.12,z],[x+dx+Math.cos(a)*.96,h+2.12,z+Math.sin(a)*.96],.035,0x758990);}}
   for(let y=.6;y<1.7;y+=.22)kit.box(6.6,.045,.06,x,h+y,z+2.14,0x4d636d);
   if(fit(x+7,z,5,2)){kit.box(7,.9,1.5,x+6,h+.25,z,0x95a8ab,0,'metal');for(let k=0;k<4;k++)kit.box(.08,.94,1.55,x+3.1+k*1.8,h+.23,z,0xc9d2ce,0,'metal');}
  }
  // Tall louvered plant screens form distinct mechanical courts, with a
  // service opening and exposed top rather than identical isolated cubes.
  if((n+variant)%5===0&&fit(x,z,8,7)){
   for(const side of [-1,1]){kit.box(13,2.5,.12,x,h,z+side*5.5,0x485f68);for(let yy=.2;yy<2.5;yy+=.3)kit.box(13,.09,.28,x,h+yy,z+side*5.6,0x8fa3a7,0,'metal');}
   for(const xx of [-6.5,6.5])for(const zz of [-5.5,5.5])kit.box(.18,2.7,.18,x+xx,h,z+zz,0xc5cec4,0,'metal');
  }
  // Narrow maintenance walk and safety rail alongside grouped plant.
  kit.box(11,.05,1.1,x,h+.02,z+4,0xc5bca6);if(n%4===0){for(const sign of [-1,1])kit.box(10,.06,.06,x,h+1.2,z+sign*5.5,0xd4d7cb,0,'metal');for(const dx of [-5,0,5])for(const sign of [-1,1])kit.cylinder(.035,1.2,x+dx,h,z+sign*5.5,0xbcc8c9,'metal');}
 }
}
export function waveStructure(group,f,base,H,kit){
 const p=f.p,west=/Midfield/.test(f.tags.name||''),z0=Math.min(...p.filter((_,i)=>i%2)),z1=Math.max(...p.filter((_,i)=>i%2)),x0=Math.min(...p.filter((_,i)=>!(i%2))),x1=Math.max(...p.filter((_,i)=>!(i%2)));
 const height=(x,z)=>base+(west?4:6)+(west?3:7)*(.5+.5*Math.sin((z-z0)/(west?170:110)*Math.PI*2-.7))+(west?1:2)*Math.sin((x-x0)/(x1-x0)*Math.PI);
 for(let i=2;i<p.length;i+=2){const e=edgeFrame(p,i,H.inside);if(!e)continue;for(let s=0;s<e.len;s+=3){const a=e.at(s),b=e.at(Math.min(e.len,s+3));kit.beam([a[0],height(...a),a[1]],[b[0],height(...b),b[1]],.45,0xb7c5c9);kit.beam([a[0],height(...a)-.8,a[1]],[b[0],height(...b)-.8,b[1]],.28,0x536b77);}
  for(let s=7;s<e.len;s+=16){const a=e.at(s),b=e.at(s,1.6),h=height(...a);kit.box(1.4,.55,1.4,b[0],0,b[1],0xb6bab1);kit.beam([b[0],.4,b[1]],[b[0],base*.55,b[1]],.32,0xc9d3d3);kit.beam([b[0],base*.48,b[1]],[a[0],h-.8,a[1]],.24,0xc9d3d3);kit.beam([b[0],base*.55,b[1]],[a[0]+e.dx/e.len*3,h-1,a[1]+e.dz/e.len*3],.12,0xafbec4);}
 }
 // Standing seams follow the roof curvature; exposed ribs cast real shadows.
 for(let x=x0+8;x<x1;x+=12){let last=null;for(let z=z0;z<=z1;z+=5){if(H.inside(x,z,p)){const next=[x,height(x,z)+.09,z];if(last)kit.beam(last,next,.065,0x839ca7);last=next;}else last=null;}}
}
export function apronObjects(group,details,H,kit){
 const {inside,centroid}=H;const clear=(x,z)=>![...PARKED_AIRCRAFT,...PARKED_BUSINESS_JETS].some(a=>{const dx=x-a.x,dz=z-a.z,c=Math.cos(a.heading),s=Math.sin(a.heading),dimensions={A321:[44.51,35.8],B738:[39.47,35.8],B789:[62.81,60.12],A359:[66.8,64.75]}[a.type]||[30.41,30.35];return Math.abs(dx*c+dz*s)<dimensions[0]/2+4&&Math.abs(-dx*s+dz*c)<dimensions[1]/2+4;});const grounds=details.features.filter(f=>f.closed&&['garden','grass'].includes(f.kind));
 for(const f of grounds){const [cx,cz]=centroid(f.p);if(Math.abs(cx)>1100||Math.abs(cz)>600)continue;for(let i=2;i<f.p.length;i+=2){const e=edgeFrame(f.p,i,inside);if(!e||e.len<2)continue;const [x,z]=e.at(e.len/2);kit.box(e.len,.24,.32,x,0,z,0xc8c6ae,e.angle);}}
 for(const f of details.features.filter(f=>f.kind==='jet_bridge'&&f.p.length>3)){const p=f.p,x=p.at(-2),z=p.at(-1),dx=x-p.at(-4),dz=z-p.at(-3),a=Math.atan2(dz,dx),nx=-Math.sin(a),nz=Math.cos(a);
  // Ground power cart, baggage dollies and safety cones alongside bridge legs.
  const xx=x+nx*4.7,zz=z+nz*4.7;if(!clear(xx,zz)||![0,1,2].every(j=>clear(x+nx*8+Math.cos(a)*j*3.4,z+nz*8+Math.sin(a)*j*3.4)))continue;kit.box(2.5,1.2,1.5,xx,.3,zz,0xe3c668,a);kit.box(1.2,.65,1.1,xx,.3,zz,0x5b6970,a);
  for(const s of [-.8,.8]){kit.cylinder(.23,.22,xx+Math.cos(a)*s,.1,zz+Math.sin(a)*s,0x253039);}
  for(let j=0;j<3;j++){const cx=x+nx*8+Math.cos(a)*j*3.4,cz=z+nz*8+Math.sin(a)*j*3.4;kit.box(2.7,.22,1.5,cx,.4,cz,0x8a9c9f,a,'metal');kit.box(2.3,.9,1.2,cx,.62,cz,[0xb4bcc0,0x787f83,0x9aa5a7][j],a);}
  for(const s of [-1,1]){kit.box(.5,.07,.5,x+nx*3+s*2,0,z+nz*3,0x26353c);kit.cone(.2,.55,x+nx*3+s*2,.07,z+nz*3,0xe89536);}
 }
}

export function terminalStreetLife(group,kit,H){
 let vehicle=0;
 for(const road of (window.OSM_ROAD||[]).filter(r=>/World Way|World Wy/.test(r.n||''))){
  for(let i=2;i<road.p.length;i+=2){const x=road.p[i-2],z=road.p[i-1],dx=road.p[i]-x,dz=road.p[i+1]-z,len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(len<20)continue;
   for(let s=12;s<len-8;s+=36){const xx=x+dx*s/len,zz=z+dz*s/len,bus=vehicle++%5===0,L=bus?10.4:4.5,W=bus?2.5:1.85,Hh=bus?2.65:1.45;
    const at=(u,v)=>[xx+Math.cos(a)*u-Math.sin(a)*v,zz+Math.sin(a)*u+Math.cos(a)*v];
    const body=(w,h,d,u,y,v,color,mat='solid')=>{const [px,pz]=at(u,v);kit.box(w,h,d,px,y,pz,color,a,mat);};
    body(L,.45,W,0,.36,0,0x344952);body(L-.2,Hh-.45,W-.08,0,.8,0,bus?0x40769a:[0xd4d3c7,0x627781,0x9a554b,0xaaa696][vehicle%4]);
    body(bus?L-.8:2.3,bus?.85:.6,W+.015,bus?0:-.25,bus?1.65:1.3,0,0x244453,'glass');body(L,.16,W+.07,0,Hh+.6,0,0xc6ccc8,'metal');
    if(bus){for(let k=-4;k<4.5;k+=1.25)body(.1,1,.08,k,1.55,W/2+.04,0xa6b8bf,'metal');body(.16,1.9,.1,3.1,.8,W/2+.09,0xb9c8c9);body(2.4,.25,1.4,-1,Hh+.76,0,0xcdd2ca);}
    for(const u of [-L*.31,L*.31])for(const side of [-1,1]){const [wx,wz]=at(u,side*W/2),[ax,az]=at(u,side*(W/2+.16));kit.beam([wx,.47,wz],[ax,.47,az],bus?.44:.33,0x243039,'solid');kit.beam([ax,.47,az],[ax+Math.sin(a)*.01,.47,az-Math.cos(a)*.01],bus?.22:.16,0xa4b1b4);}
    for(const side of [-1,1]){body(.08,.16,.26,L/2+.03,.85,side*W*.34,0xf0e7bf);body(.08,.16,.26,-L/2-.03,.85,side*W*.34,0xa54e42);}
   }
  }
 }
 // Human scale is confined to the public plaza surrounding the Theme Building.
 // These are representative visitors, not live traffic or measured placements.
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,r=30+(i%3)*2.2,x=148+Math.cos(a)*r,z=-80+Math.sin(a)*r,shirt=[0x456f8e,0xd0b699,0x956754,0x73806b][i%4];
  kit.cylinder(.18,.65,x,.72,z,shirt);kit.ball(.14,.17,.14,x,1.55,z,0xb88c6c);
  for(const side of [-1,1]){kit.beam([x+side*.1,.1,z],[x+side*.1,.78,z],.065,0x435461,'solid');kit.beam([x+side*.18,1.22,z],[x+side*.25,.7,z],.055,shirt,'solid');}
  if(i%3===0)kit.box(.38,.6,.25,x+.4,.1,z,0x536b73);
 }
 group.userData.terminalRoadVehicles=vehicle;
}
