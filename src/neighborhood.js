import {detailKit,edgeFrame} from './detail-kit.js';
const hash=(x,z)=>Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1;
let kit,roadIndex;
export function beginNeighborhood(roads){kit=detailKit(250,750);roadIndex=new Map();for(const r of roads){if(r.e==='Tunnel'||['Railroad','Planned Road','Pedestrian Walkway','Freeway'].includes(r.t))continue;for(let i=2;i<r.p.length;i+=2){const x=r.p[i-2],z=r.p[i-1],dx=r.p[i]-x,dz=r.p[i+1]-z,len=Math.hypot(dx,dz);if(len<1)continue;const segment={x,z,dx,dz,len,name:r.n};for(let xx=Math.floor(Math.min(x,x+dx)/100)-1;xx<=Math.floor(Math.max(x,x+dx)/100)+1;xx++)for(let zz=Math.floor(Math.min(z,z+dz)/100)-1;zz<=Math.floor(Math.max(z,z+dz)/100)+1;zz++){const key=xx+','+zz;if(!roadIndex.has(key))roadIndex.set(key,[]);roadIndex.get(key).push(segment);}}}}
function street(x,z){let best=null;for(const r of roadIndex.get(Math.floor(x/100)+','+Math.floor(z/100))||[]){const t=Math.max(0,Math.min(1,((x-r.x)*r.dx+(z-r.z)*r.dz)/(r.len*r.len))),xx=r.x+r.dx*t,zz=r.z+r.dz*t,d=Math.hypot(xx-x,zz-z);if(!best||d<best.d)best={x:xx,z:zz,d,name:r.name};}return best;}
export function neighborhoodBuilding(p,h,H,urban){
 const {inside,area,centroid}=H,[cx,cz]=centroid(p);if(cx>-3100&&cx<2200&&cz>-1100&&cz<1300)return;
 const a=area(p),house=h<11&&a<350,seed=hash(cx,cz),edges=[];for(let i=2;i<p.length;i+=2){const e=edgeFrame(p,i,inside);if(e&&e.len>3)edges.push(e);}if(!edges.length)return;
 let front=null;for(const e of edges){const [x,z]=e.at(e.len/2),r=street(x,z);if(r&&(r.x-x)*e.nx+(r.z-z)*e.nz>0&&(!front||r.d<front.distance))front={...e,distance:r.d,road:r};}front||={...edges.sort((a,b)=>b.len-a.len)[0],distance:0};
 const box=(e,w,hh,d,s,y,out,color,material='solid')=>{const [x,z]=e.at(s,out);kit.box(w,hh,d,x,y,z,color,e.angle,material);};
 if(house){
  const base=Math.min(3,h*.6),door=front.len*(seed<.5?.29:.63),paint=[0x237c85,0xab4c31,0x497443,0x234a79][Math.floor(seed*4)];
  // Each home gets a physical threshold, recessed doorway, porch roof and
  // porch columns. No fictional addresses are put on these buildings.
  box(front,1.15,2.2,.12,door,.22,.05,paint);box(front,1.45,.16,.25,door,2.43,.12,0xd8cfb7);for(const side of [-1,1])box(front,.14,2.35,.26,door+side*.67,.12,.13,0xd8cfb7);
  box(front,3,.16,1.7,door,.26,.85,0xbfb69d);box(front,3.2,.14,2.2,door,.1,1.1,0xcac4b3);
  if(seed<.3){
   // Timber pergola: light passes between the slats instead of a flat roof.
   for(let d=-1.5;d<=1.5;d+=.4)box(front,.12,.18,2.5,door+d,base,1.15,0x886044);
   box(front,3.5,.18,.18,door,base-.18,2.15,0x70503b);
  }else box(front,seed>.7?4.4:3.4,.2,2.5,door,base,1.15,seed<.55?0x954f35:0xb7ae91);
  for(const side of [-1,1])box(front,seed>.7?.35:.14,base,seed>.7?.35:.14,door+side*1.5,.2,2.1,seed>.7?0xa69476:0xe0d8bf);
  if(front.len>11&&front.distance>8){
   const garage=front.len*(seed<.5?.75:.2);box(front,3.1,2.25,.14,garage,.1,.08,seed<.5?0xa39a83:0xd3c8ae);
   for(let y=.25;y<2.25;y+=.38)box(front,3.1,.035,.17,garage,y,.11,0x66746d);
   for(const d of [-.9,0,.9])box(front,.62,.32,.2,garage+d,1.8,.13,0x325564,'glass');
  }
  // Drain pipes and a porch lantern are small but read clearly at street level.
  const [px,pz]=front.at(front.len-.35,.22);kit.cylinder(.055,Math.max(2,h*.68),px,0,pz,0x826d55,'metal');
  box(front,.18,.35,.25,door+.9,1.8,.28,0x294451,'metal');box(front,.12,.22,.26,door+.9,1.86,.3,0xe9b958);
  for(const side of [-1,1]){const [x,z]=front.at(door+side*2.6,1.1);kit.cylinder(.4,.55,x,0,z,0x9a7560);kit.ball(.65,.75,.65,x,.95,z,seed<.5?0x667e42:0x77864e);}
  // Projecting sills/shutters cast light-scale shadows over the façade map.
  for(const e of edges)if(e.len>6&&seed<.7){for(let d=2.3;d<e.len-1.4;d+=4.6){if(e.x===front.x&&e.z===front.z&&Math.abs(d-door)<1.1)continue;box(e,1.8,.14,.42,d,1.05,.2,0xe1d3b7);for(const side of [-1,1])box(e,.32,1.4,.16,d+side*.95,1.18,.16,paint);}}
  if(front.distance>10&&front.distance<42&&front.len>8){
   const out=Math.min(5,front.distance-7),width=front.len*.75;
   for(const side of [-1,1]){const w=Math.max(1,width*.5-1.2),s=front.len/2+side*(width*.25+.6);box(front,w,.55,.23,s,0,out,seed<.5?0xd4c3a6:0xaab1a2);box(front,w,.08,.32,s,.55,out,0xd9d2bd);}
   for(let s=1;s<front.len-1;s+=2.8){if(Math.abs(s-door)<1.9)continue;const [x,z]=front.at(s,out-1);kit.ball(.75,.7,.5,x,.65,z,0x667f47);}
   const [mx,mz]=front.at(Math.min(front.len-1,door+2),out+.2);kit.box(.1,.95,.1,mx,0,mz,0x5a5c4d);kit.box(.45,.32,.6,mx,.8,mz,paint,front.angle,'metal');
  }
 }else if(a<6000&&h>6&&h<24){
  // Apartment balconies have slabs, separate handrails and divider walls.
  for(const e of edges.filter(e=>e.len>11).slice(0,seed>.55?1:3))for(let s=3;s<e.len-2;s+=seed<.35?8:6)for(let y=3.2;y<h-2;y+=3.2){
   const depth=seed<.35?1.8:seed<.7?1.2:.4;box(e,3.2,.2,depth,s,y,depth/2,seed<.5?0xb29572:0x93a7a1);
   if(seed<.35)box(e,3,1,.12,s,y+.2,depth,0x3c6c80,'glass');else if(seed>.7)box(e,3,.85,.12,s,y+.18,depth,0xb6a480);else for(const side of [-1,-.5,0,.5,1])box(e,.045,1.15,.05,s+side*1.4,y,depth,0x46616a,'metal');
   box(e,3,.06,.06,s,y+1.15,depth,0x536e79,'metal');
   if(seed<.5&&Math.round(y)%2===0){box(e,1.1,.3,.4,s+.8,y+.2,.8,0x995c39);const [x,z]=e.at(s+.8,.8);kit.ball(.65,.4,.32,x,y+.75,z,0x477d3a);}
  }
  if(seed>.75&&front.len>15)for(let s=1.5;s<front.len-1;s+=4)box(front,.5,h,1.1,s,0,.45,0xa66e52);
  box(front,5,.25,2.8,front.len/2,3,1.2,seed<.5?0x536c71:0xa77d57);box(front,3,2.7,.14,front.len/2,0,.1,0x294f60,'glass');
 }else if(h>=24){
  // Different cornice and lobby treatment for measured taller structures.
  for(const e of edges){if(e.len<10)continue;box(e,e.len,.45,1.8,e.len/2,h-.7,.65,0xb2bfc2,'metal');box(e,e.len-.8,3.6,.18,e.len/2,.25,.16,0x2d5366,'glass');}
  if(front.len>20){box(front,12,.4,5.5,front.len*.5,5,2.5,urban==='hotel'?0xa58d6e:0x8dabb5);for(const s of [-5,5]){const [x,z]=front.at(front.len*.5+s,4.7);kit.cylinder(.2,5,x,0,z,0xb8c7c9,'metal');}}
 }
}
function bench(x,z,a){for(let k=0;k<4;k++)kit.box(1.7,.065,.08,x,.48,z+(k-1.5)*.12,0x927759,a);kit.box(1.7,.5,.09,x,.53,z+.26,0x8b7358,a);for(const s of [-.6,.6])kit.box(.09,.5,.45,x+Math.cos(a)*s,0,z+Math.sin(a)*s,0x3c535e,a,'metal');}
export function finishNeighborhood(group,roads,H){
 const {centroid}=H;let n=0;
 const nodes=new Map(),nodeKey=(x,z)=>`${Math.round(x)},${Math.round(z)}`;
 for(const r of roads){if(r.e==='Tunnel'||['Railroad','Planned Road','Pedestrian Walkway','Freeway'].includes(r.t))continue;const major=/Sepulveda|Century|Imperial|Lincoln|Airport|Vista Del Mar|Manchester/i.test(r.n||''),w=major?24:r.t==='Primary'?20:r.t==='Secondary'?15:9;for(let i=2;i<r.p.length;i+=2)for(const j of [i-2,i]){const key=nodeKey(r.p[j],r.p[j+1]);let node=nodes.get(key);if(!node){node={degree:0,width:0};nodes.set(key,node);}node.degree++;node.width=Math.max(node.width,w);}}

 for(const r of roads){if(r.e==='Tunnel'||['Railroad','Planned Road','Pedestrian Walkway','Freeway'].includes(r.t))continue;const [cx,cz]=centroid(r.p);if(cx>-2900&&cx<2200&&cz>-1050&&cz<1250)continue;
 const major=/Sepulveda|Century|Imperial|Lincoln|Airport|Vista Del Mar|Manchester/i.test(r.n||''),width=major?24:r.t==='Primary'?20:r.t==='Secondary'?15:9;
 for(let i=2;i<r.p.length;i+=2){const x=r.p[i-2],z=r.p[i-1],dx=r.p[i]-x,dz=r.p[i+1]-z,len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(len<3)continue;const nx=-dz/len,nz=dx/len;
  // Sidewalks are raised geometry with a curb face, expansion joints and
  // drains. Their centreline comes from CAMS; their cross-section is modeled.
  const start=nodes.get(nodeKey(x,z)),end=nodes.get(nodeKey(x+dx,z+dz)),trim0=start?.degree>2?start.width/2+1:0,trim1=end?.degree>2?end.width/2+1:0,pavedLength=len-trim0-trim1;
  if(pavedLength>1)for(const side of [-1,1]){const mid=trim0+pavedLength/2,xx=x+dx*mid/len+nx*(width/2+1.25)*side,zz=z+dz*mid/len+nz*(width/2+1.25)*side;kit.box(pavedLength,.18,2.5,xx,-.02,zz,0xb5b5a7,a);kit.box(pavedLength,.24,.18,xx-nx*1.18*side,-.02,zz-nz*1.18*side,0xd2cdbd,a);
   if(len>20)for(let d=trim0+5;d<len-trim1-2;d+=18){const px=x+dx*d/len+nx*(width/2+1.25)*side,pz=z+dz*d/len+nz*(width/2+1.25)*side;kit.box(.025,.015,2.4,px,.165,pz,0x777e77,a);}
  }
  for(let d=12;d<len-4;d+=major?60:85){const side=(n++%2)*2-1,px=x+dx*d/len+nx*(width/2+2)*side,pz=z+dz*d/len+nz*(width/2+2)*side;
   kit.cylinder(.075,major?8.2:6.1,px,.18,pz,0x6b7b7d,'metal');const h=major?8.3:6.2;kit.beam([px,h,pz],[px-nx*1.5*side,h+.15,pz-nz*1.5*side],.06,0x9ca8aa);kit.box(1,.17,.35,px-nx*1.5*side,h,pz-nz*1.5*side,0xb8c3c2,a,'metal');
   if(major&&n%4===0){bench(px+Math.cos(a)*2.2,pz+Math.sin(a)*2.2,a);kit.cylinder(.26,.85,px-Math.cos(a)*1.8,.18,pz-Math.sin(a)*1.8,0x496977);}
   if(n%3===0){const gx=px-nx*2*side,gz=pz-nz*2*side;kit.box(1.2,.035,.5,gx,.015,gz,0x34454d,a,'metal');for(let k=-4;k<=4;k++)kit.box(.035,.04,.48,gx+Math.cos(a)*k*.12,.035,gz+Math.sin(a)*k*.12,0x7e8c8c,a,'metal');}
  }
 }
 }
 const count=kit.finish(group);roadIndex=null;return count;
}
