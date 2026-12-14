import * as THREE from 'three';
import {makeAirliner,makeG650,batchMeshes} from './aircraft.js';
import {taxi} from './flight.js';
import {detailKit} from './detail-kit.js';
import {terminalArchitecture,waveStructure,apronObjects,terminalStreetLife} from './architecture.js';
import {beginNeighborhood,neighborhoodBuilding,finishNeighborhood} from './neighborhood.js';
import {groundDetail,classifiedGround,airfieldFixtures,runwayWear} from './ground-detail.js';
import {loadMaterials,scannedMaterial} from './materials.js';
import {cityBuilding,finishCity,cityLand,streetDetails,addCanopy} from './city.js';
import {featureActive,detailedFootprints,buildMappedDetails,addWaveRoof} from './airport-details.js';
let detailData,airfieldData,fixtureData;
const detailHelpers=()=>({polygon,path,box,cylinder,inside,centroid,area,mat,buildingShadow,surfaceUV,runways:airfieldData?.features.filter(f=>f.kind==='runway')||[]});
// Use tags and footprints copied from the archived OSM extracts. County
// outlines supply the building height. The façade grid is a visual treatment,
// not a claim that room/window locations were surveyed.
const CONTEXT_BUILDINGS=[{"id":"way/1512666351","use":"office","name":null,"p":[-1782.56,140.23,-1779.49,165.03,-1820.09,170.07,-1823.17,145.27,-1782.56,140.23]},{"id":"way/1512666352","use":"office","name":null,"p":[-1850.85,148.32,-1825.11,145.21,-1822.02,170.64,-1847.77,173.76,-1850.85,148.32]},{"id":"way/1512666353","use":"office","name":null,"p":[-1860.27,121.76,-1832.29,118.24,-1829.05,144.0,-1853.35,147.05,-1853.97,142.08,-1857.65,142.55,-1860.27,121.76]},{"id":"way/413226323","use":"office","name":null,"p":[-645.23,1268.11,-624.31,1268.0,-614.52,1267.95,-614.5,1270.19,-598.96,1270.11,-598.96,1268.94,-592.87,1268.9,-592.87,1270.08,-591.84,1270.07,-591.81,1277.92,-591.8,1279.65,-614.42,1279.77,-614.41,1281.95,-645.16,1282.12,-645.17,1278.42,-645.23,1268.11]},{"id":"way/413226259","use":"hotel","name":"Hyatt Regency Los Angeles International Airport","p":[753.99,-311.21,753.98,-314.92,760.16,-314.95,760.14,-320.67,762.86,-320.68,762.86,-314.85,780.1,-314.89,780.08,-320.75,783.09,-320.75,783.11,-314.97,797.29,-315.0,797.28,-320.55,799.97,-320.56,799.98,-314.77,806.06,-314.78,806.07,-308.55,839.65,-308.63,839.66,-305.24,840.39,-305.24,840.42,-296.58,842.98,-296.59,842.97,-302.29,843.95,-302.29,843.95,-303.08,848.45,-303.09,857.18,-303.12,857.18,-301.96,858.03,-301.96,858.05,-295.03,858.07,-289.47,884.03,-289.53,884.04,-287.29,891.44,-287.32,891.49,-268.44,888.23,-268.43,888.24,-266.71,836.31,-266.58,836.33,-260.29,836.34,-254.1,835.31,-254.09,835.32,-252.95,810.13,-252.89,810.12,-253.84,809.12,-253.84,809.1,-260.29,809.09,-266.69,806.23,-266.69,806.24,-263.61,754.2,-263.46,754.19,-268.63,745.78,-268.6,745.72,-288.09,753.93,-288.11,753.93,-290.02,740.17,-289.99,740.12,-311.17,744.3,-311.18,753.99,-311.21]},{"id":"way/413226316","use":"hotel","name":null,"p":[805.47,-332.5,796.85,-332.6,796.74,-322.98,786.53,-323.1,786.7,-336.93,791.93,-336.88,791.94,-337.63,791.55,-337.64,791.59,-340.67,791.9,-340.66,792.11,-359.24,805.78,-359.08,805.47,-332.5]},{"id":"way/413227693","use":"hotel","name":"Courtyard Los Angeles LAX/Century Boulevard","p":[944.47,-345.04,944.53,-346.14,942.98,-346.22,943.04,-347.15,941.9,-348.41,943.01,-349.57,942.97,-350.75,944.36,-350.78,944.33,-352.0,945.77,-352.04,945.75,-353.47,946.95,-353.51,946.95,-385.27,948.03,-385.27,947.97,-415.72,962.65,-415.75,962.65,-412.94,966.38,-412.95,966.42,-385.22,969.49,-385.23,969.53,-356.95,969.16,-356.02,968.16,-354.87,967.52,-353.71,967.63,-348.25,966.29,-348.22,966.49,-339.19,962.69,-339.1,962.08,-338.28,961.97,-331.18,961.78,-323.51,957.71,-323.58,957.7,-323.03,956.71,-323.05,956.72,-323.51,952.63,-323.6,952.83,-331.15,952.91,-337.53,953.63,-337.51,952.62,-338.1,951.69,-339.1,948.16,-339.14,948.18,-341.92,947.0,-341.98,947.07,-343.46,945.71,-343.52,945.78,-344.97,945.33,-344.99,944.47,-345.04]},{"id":"way/413227728","use":"hotel","name":null,"p":[764.83,-367.91,767.35,-367.83,767.74,-369.85,772.76,-369.93,773.21,-367.79,775.84,-367.76,776.32,-369.84,781.4,-369.89,782.01,-367.82,784.41,-367.87,784.83,-369.91,789.87,-369.93,790.39,-367.98,792.87,-367.93,793.35,-369.88,798.41,-369.95,798.87,-367.86,801.44,-367.81,801.87,-369.85,805.25,-369.88,805.26,-367.18,761.47,-367.17,761.46,-362.29,756.2,-362.38,756.34,-324.42,763.75,-324.44,763.77,-321.86,753.35,-321.81,753.35,-329.77,755.34,-330.3,755.35,-332.87,753.52,-333.21,753.42,-338.41,755.35,-338.82,755.27,-341.44,753.53,-341.83,753.6,-346.95,755.39,-347.32,755.36,-350.05,753.45,-350.45,753.42,-355.49,755.36,-355.89,755.4,-358.62,753.1,-359.06,753.08,-363.13,751.43,-363.15,751.47,-368.78,753.22,-368.78,753.21,-370.03,756.06,-370.04,756.06,-371.86,758.19,-371.85,758.21,-370.04,764.31,-370.09,764.83,-367.91]},{"id":"way/413227968","use":"hotel","name":null,"p":[763.9,-371.81,758.19,-371.85,756.06,-371.86,751.5,-371.9,751.47,-368.78,751.43,-363.15,751.4,-359.4,753.1,-359.06,755.4,-358.62,755.36,-355.89,753.42,-355.49,751.4,-355.08,751.44,-350.87,753.45,-350.45,755.36,-350.05,755.39,-347.32,753.6,-346.95,751.44,-346.51,751.43,-342.3,753.53,-341.83,755.27,-341.44,755.35,-338.82,753.42,-338.41,751.39,-337.98,751.39,-333.61,753.52,-333.21,755.35,-332.87,755.34,-330.3,753.35,-329.77,750.96,-329.14,751.11,-325.98,743.11,-325.59,742.95,-328.96,739.06,-330.12,739.06,-332.88,742.97,-333.77,742.86,-338.06,738.99,-338.96,738.96,-341.37,742.94,-342.42,742.87,-346.43,738.92,-347.45,738.92,-349.82,742.87,-350.95,742.72,-355.04,739.0,-355.95,738.89,-358.39,742.84,-359.49,742.84,-363.65,738.97,-364.58,738.94,-367.08,742.84,-368.14,742.85,-371.68,749.68,-371.66,749.68,-377.94,746.57,-377.94,746.58,-380.55,805.79,-380.5,805.78,-371.78,802.29,-371.79,801.87,-369.85,801.44,-367.81,798.87,-367.86,798.41,-369.95,797.99,-371.83,793.84,-371.86,793.35,-369.88,792.87,-367.93,790.39,-367.98,789.87,-369.93,789.38,-371.75,785.19,-371.75,784.83,-369.91,784.41,-367.87,782.01,-367.82,781.4,-369.89,780.85,-371.76,776.77,-371.88,776.32,-369.84,775.84,-367.76,773.21,-367.79,772.76,-369.93,772.36,-371.84,768.13,-371.85,767.74,-369.85,767.35,-367.83,764.83,-367.91,764.31,-370.09,763.9,-371.81]},{"id":"way/413226201","use":"office","name":"Airport Center","p":[1589.64,-258.61,1589.92,-320.65,1636.13,-319.68,1636.75,-257.97,1589.64,-258.61]},{"id":"way/413226210","use":"hotel","name":"Sonesta Los Angeles Airport LAX","p":[1353.57,-370.11,1364.68,-370.13,1364.66,-381.85,1370.66,-387.92,1379.69,-378.89,1375.2,-374.36,1380.92,-368.63,1377.93,-365.76,1380.93,-362.77,1383.98,-365.71,1397.76,-351.83,1393.8,-347.83,1396.64,-344.98,1397.83,-346.18,1406.28,-337.73,1406.38,-335.87,1402.98,-332.45,1402.57,-332.86,1401.72,-331.99,1406.26,-327.44,1406.19,-327.36,1404.06,-325.02,1404.1,-316.59,1404.47,-280.62,1404.3,-268.5,1406.32,-266.57,1401.76,-262.05,1402.65,-261.13,1403.08,-261.55,1406.52,-258.06,1406.36,-255.89,1397.86,-247.69,1387.12,-258.51,1385.02,-256.18,1378.71,-256.16,1376.38,-258.51,1372.32,-258.51,1366.06,-264.67,1366.18,-270.23,1355.42,-281.02,1354.58,-279.99,1353.75,-280.92,1353.57,-370.11]},{"id":"way/413227964","use":"hotel","name":"Residence Inn Los Angeles LAX/Century Boulevard","p":[1536.84,-265.85,1532.2,-265.81,1506.54,-291.85,1506.76,-296.0,1532.48,-321.97,1536.82,-321.89,1562.56,-295.96,1562.62,-291.7,1536.84,-265.85]},{"id":"way/413227974","use":"office","name":null,"p":[1318.37,-247.2,1310.13,-247.38,1295.92,-261.6,1295.7,-270.03,1324.1,-298.46,1332.47,-298.34,1346.64,-284.23,1346.76,-275.63,1318.37,-247.2]}];

import {PARKED_AIRCRAFT,PARKED_BUSINESS_JETS} from './traffic.js';
export {PARKED_AIRCRAFT} from './traffic.js';

// A modeled world, not a photograph: real coordinates, restrained materials.
const materials=new Map(),groundMaterials=new Map();
// Paint the coplanar apron/taxiway layers before 3D objects. They receive
// shadows, but never cast them or fight one another in the depth buffer.
function ground(mesh,y){if(y>=1)return mesh;const base=mesh.material;let m=groundMaterials.get(base.uuid);if(!m){m=base.clone();m.onBeforeCompile=base.onBeforeCompile;m.customProgramCacheKey=base.customProgramCacheKey;m.depthWrite=false;groundMaterials.set(base.uuid,m);}mesh.material=m;mesh.renderOrder=-2000+Math.round(y*1000);mesh.castShadow=false;return mesh;}
function mat(color,roughness=.9){
  const key=`${color}:${roughness}`;if(!materials.has(key)){
    const concrete=[0xb9b7a9,0xc7c8bf,0x707a7b,0xd9d0bc,0xa5aaa4,0xa5a9ac].includes(color),asphalt=[0x4f6068,0x172c3a,0x68777d,0x1b2c39,0x384854,0x53636a,0x868b88].includes(color),soil=[0xb39263,0xc79a5e,0xc5af8e,0x9a9b73].includes(color),grass=[0x467b43,0x67944c,0x52773e,0x76905b,0x83936a,0x7e9657,0x527a45,0x6d8354,0x8e9364,0x466744,0x668747,0x41684b,0x738c4e,0x5d8247,0x598449,0x4d7a43,0x588347,0x62964f,0x8d9762].includes(color),rooftop=[0x3e535a,0x8b7658,0xb17b55,0x4e687c,0x9c9d8a,0x8e8c7c,0x656e6e,0x728590,0x86897e,0x626f68,0x526b7a,0x5d707b,0x728b93,0x747c7d,0x968d78,0xac9278,0x71808c,0xa9a49a,0x6e8992].includes(color);
    const m=color===C.wall?scannedMaterial('plaster',color,{tile:5,brightness:1.4,normal:.32}):concrete?scannedMaterial('concrete',color,{tile:18,brightness:5.2,normal:.35}):asphalt?scannedMaterial('asphalt',color,{tile:9,brightness:3.2,normal:.55}):grass?scannedMaterial('grass',color,{tile:6,brightness:3.4,normal:.7}):soil?scannedMaterial('soil',color,{tile:9,brightness:2.8,normal:.65}):rooftop?scannedMaterial('gravel',color,{tile:6,brightness:3.5,normal:.4}):new THREE.MeshStandardMaterial({color,roughness,envMapIntensity:.45});
    // All glazed additions share the same sky-reflecting material response;
    // previously only one terminal color was glass and bridges stayed chalky.
    if([0x11657a,0x23728a,0x267b95,0x296b81,0x2b6179,0x345c72].includes(color)){m.color.setHex(0x376c80);m.roughness=.2;m.metalness=.24;m.envMapIntensity=.5;}
    // LAWA's wave-roof references use aluminum. Keep the roof visibly distinct
    // from matte paving and retain a broad, soft highlight along its curvature.
    if(color===0xc4d5d9){m.color.setHex(0xa8b7bc);m.roughness=.46;m.metalness=.35;m.envMapIntensity=.4;}
    materials.set(key,m);
  }return materials.get(key);
}
function surfaceUV(g){const p=g.attributes.position,a=[];for(let i=0;i<p.count;i++)a.push(p.getX(i)/72,p.getZ(i)/72);g.setAttribute('uv',new THREE.Float32BufferAttribute(a,2));}

const C={land:0x52773e,dunes:0xc79a5e,beach:0xf1d7a6,apron:0xb9b7a9,taxi:0x4f6068,runway:0x172c3a,runwayConcrete:0x707a7b,road:0x384854,curb:0xa5aaa4,white:0xfff9e9,yellow:0xffbc32,wall:0xede4d2,roof:0x6e8992,glass:0x11657a};
const contactShadow=new THREE.MeshBasicMaterial({color:0x152634,transparent:true,opacity:.34,depthWrite:false});
contactShadow.userData.noCast=true;
function polygon(group,p,color,y=0){const s=new THREE.Shape();for(let i=0;i<p.length;i+=2)i?s.lineTo(p[i],-p[i+1]):s.moveTo(p[i],-p[i+1]);s.closePath();const g=new THREE.ShapeGeometry(s);g.rotateX(-Math.PI/2);g.translate(0,y,0);surfaceUV(g);const m=new THREE.Mesh(g,mat(color));m.receiveShadow=true;ground(m,y);group.add(m);return m;}
function path(group,p,width,color,y=.02){
  if(p.length<4)return;const pos=[],idx=[];
  for(let i=0;i<p.length;i+=2){
    const a=Math.max(0,i-2),b=Math.min(p.length-2,i+2),dx=p[b]-p[a],dz=p[b+1]-p[a+1],d=Math.hypot(dx,dz)||1;
    const nx=-dz/d*width/2,nz=dx/d*width/2;pos.push(p[i]+nx,y,p[i+1]+nz,p[i]-nx,y,p[i+1]-nz);
    if(i){const n=i;idx.push(n-2,n,n-1,n-1,n,n+1);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();surfaceUV(g);const m=new THREE.Mesh(g,mat(color));m.receiveShadow=true;ground(m,y);group.add(m);return m;
}
function box(group,w,h,d,x,y,z,color,heading=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y+h/2,z);m.rotation.y=-heading;m.castShadow=true;m.receiveShadow=true;group.add(m);return m;}
function rect(group,length,width,x,z,heading,color,y=.07){const geometry=new THREE.PlaneGeometry(length,width);const uv=geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*length/72,uv.getY(i)*width/72);const m=new THREE.Mesh(geometry,mat(color));m.rotation.set(-Math.PI/2,0,-heading);m.position.set(x,y,z);m.receiveShadow=true;ground(m,y);group.add(m);return m;}
function inside(x,z,p){let result=false;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){if((p[i+1]>z)!==(p[j+1]>z)&&x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i])result=!result;}return result;}
function centroid(p){let x=0,z=0;for(let i=0;i<p.length;i+=2){x+=p[i];z+=p[i+1];}return [x/(p.length/2),z/(p.length/2)];}
function area(p){let a=0;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)a+=p[j]*p[i+1]-p[i]*p[j+1];return Math.abs(a)/2;}
function buildingShadow(group,p,height){
  const points=[];for(let i=0;i<p.length;i+=2){points.push([p[i],p[i+1]],[p[i]+height*1.286,p[i+1]+height*1.5]);}points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=pts=>{const h=[];for(const p of pts){while(h.length>1&&cross(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p);}h.pop();return h;};
  const outline=[...half(points),...half([...points].reverse())].flat();if(outline.length<6)return;
  const m=polygon(group,outline,0xffffff,.052);m.material=contactShadow;m.renderOrder=-1900;m.castShadow=false;m.receiveShadow=false;
}
function building(group,p,height,{terminal=false,hangar=false,city=false,urban=null}={}){
  if(p.length<6)return;if(city){neighborhoodBuilding(p,Math.max(3,height),{polygon,centroid,area,inside},urban);return cityBuilding(group,p,Math.max(3,height),{polygon,centroid,area,inside,buildingShadow});}const h=Math.max(3,height),s=new THREE.Shape();for(let i=0;i<p.length;i+=2)i?s.lineTo(p[i],-p[i+1]):s.moveTo(p[i],-p[i+1]);s.closePath();
  if(!city||h>7||area(p)>250)buildingShadow(group,p,h);
  // Shared materials and merged geometry keep thousands of real footprints inexpensive.
  const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,steps:1,curveSegments:1});g.rotateX(-Math.PI/2);
  const bp=g.attributes.position,bn=g.attributes.normal,buv=[];for(let i=0;i<bp.count;i++){const vertical=Math.abs(bn.getY(i))<.5;buv.push((vertical&&Math.abs(bn.getX(i))>.5?bp.getZ(i):bp.getX(i))/72,(vertical?bp.getY(i):bp.getZ(i))/72);}g.setAttribute('uv',new THREE.Float32BufferAttribute(buv,2));
  const wall=new THREE.Mesh(g,mat(city?0xd7c6ac:C.wall));wall.castShadow=true;wall.receiveShadow=true;group.add(wall);
  const roofColor=city?[0x607c87,0xb99974,0x9c765a,0xaba494][Math.abs(Math.round(p[0]+p[1]))%4]:C.roof;const roof=polygon(group,p,roofColor,h+.04);
  if(urban){
    // Verified hotel/office uses keep the Century Boulevard skyline distinct
    // from aircraft hangars. Regular fenestration and trim are interpretations.
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const dx=p[i]-p[j],dz=p[i+1]-p[j+1],len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(len<4)continue;
      const x=(p[i]+p[j])/2,z=(p[i+1]+p[j+1])/2;
      for(let y=3.4;y<h-1.8;y+=3.4){
        if(urban==='office')box(group,len-.5,2.25,.18,x,y,z,0x2b6179,a);
        else for(let d=2;d<len-1;d+=3.25)box(group,1.45,1.9,.2,p[j]+dx*d/len,y,p[j+1]+dz*d/len,0x345c72,a);
        box(group,len,.2,.34,x,y-.3,z,0xd6c9ab,a);
      }
      box(group,len,.6,.7,x,h-.6,z,0xa0b4bb,a);
      if(len>10)box(group,len*.8,2.2,.2,x,.5,z,0x476573,a);
    }
  }
  if(!city){
    // Glazed concourses are continuous facades; hangars have large service doors.
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const dx=p[i]-p[j],dz=p[i+1]-p[j+1],len=Math.hypot(dx,dz);if(len<8)continue;const a=Math.atan2(dz,dx),x=(p[i]+p[j])/2,z=(p[i+1]+p[j+1])/2;
      if(hangar){if(len>35){box(group,len*.74,h*.75,.22,x,.2,z,0x52626a,a);for(let d=len*.14;d<len*.86;d+=4)box(group,.16,h*.74,.32,p[j]+dx*d/len,.3,p[j+1]+dz*d/len,0x8a989c,a);box(group,len*.8,.55,.65,x,h*.78,z,0xbbbfb9,a);}}
      else {const glassHeight=Math.min(h*.68,18),base=h*.18;box(group,len-.8,glassHeight,.18,x,base,z,C.glass,a);for(let d=4;d<len-2;d+=5)box(group,.18,glassHeight,.3,p[j]+dx*d/len,base,p[j+1]+dz*d/len,0xabb9bc,a);for(let y=base+4.2;y<base+glassHeight;y+=4.2)box(group,len-.8,.18,.32,x,y,z,0xabb9bc,a);box(group,len+.8,.4,2.1,x,base+glassHeight+.6,z,0xcbd0c9,a);}
    }
    // Parapets, service plant, skylights and roof seams give the footprint depth.
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const dx=p[i]-p[j],dz=p[i+1]-p[j+1],len=Math.hypot(dx,dz),a=Math.atan2(dz,dx);if(len<5)continue;box(group,len,.6,.45,(p[i]+p[j])/2,h,(p[i+1]+p[j+1])/2,0xb8bdbb,a);}
    const [x,z]=centroid(p);if(inside(x,z,p)&&area(p)>350){
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const xx=x+i*18,zz=z+j*16;if(!inside(xx-6,zz-4,p)||!inside(xx+6,zz+4,p))continue;
        box(group,10,1.2,6,xx,h+.08,zz,0x66757b);box(group,10.4,.2,6.4,xx,h+1.28,zz,0xc2c9c9);
        for(const dx of [-2.7,2.7]){const fan=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.5,.12,16),mat(0x3f4c52));fan.position.set(xx+dx,h+1.55,zz);group.add(fan);}
      }
    }
  }
  return roof;
}
function textGround(group,text,x,z,heading,width=17,length=37){
  const c=document.createElement('canvas');c.width=256;c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#f3f0df';ctx.textAlign='center';ctx.font='700 205px Arial';const parts=text.match(/(\d+)([LR]?)/);ctx.fillText(parts?.[1]||text,128,245);ctx.font='700 140px Arial';if(parts?.[2])ctx.fillText(parts[2],128,420);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(width,length),new THREE.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-1}));m.rotation.set(-Math.PI/2,0,-heading);m.position.set(x,.085,z);ground(m,.085);group.add(m);
}
function runway(group,x0,z0,x1,z1,width,west,east,surface){
  const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),h=Math.atan2(dz,dx),fx=dx/len,fz=dz/len,rx=-fz,rz=fx;
  rect(group,len+120,width+28,(x0+x1)/2,(z0+z1)/2,h,0xa5a9ac,.045);
  rect(group,len,width,(x0+x1)/2,(z0+z1)/2,h,surface==='concrete'?C.runwayConcrete:C.runway,.06);
  const at=(d,s=0)=>[x0+fx*d+rx*s,z0+fz*d+rz*s];
  for(const side of [-1,1]){const a=at(0,side*(width/2-1.2)),b=at(len,side*(width/2-1.2));path(group,[...a,...b],.45,C.white,.08);}
  for(let d=160;d<len-160;d+=60){const p=at(d);rect(group,30,.9,...p,h,C.white,.081);}
  for(const end of [0,1]){
    const sign=end?-1:1,origin=end?len:0;
    const stripesPerSide=width>=59?8:6; // FAA AIM 2-3-3: 60 m = 16; 45 m = 12.
    for(const side of [-1,1])for(let i=0;i<stripesPerSide;i++){const p=at(origin+sign*24,side*(4.7+i*2.9));rect(group,30,1.7,...p,h,C.white,.082);}
    const title=at(origin+sign*75);textGround(group,end?east:west,...title,h+(end?-Math.PI/2:Math.PI/2));
    for(const side of [-1,1]){const p=at(origin+sign*305,side*12);rect(group,45,6,...p,h,C.white,.082);}
    for(const d of [150,450,600])for(const side of [-1,1])for(let i=0;i<(d===150?3:d===450?2:1);i++){const p=at(origin+sign*d,side*(8+i*3.2));rect(group,22,1.8,...p,h,C.white,.082);}
  }
}
function airportPavement(group){
  // Join the mapped terminal-apron envelope so unmapped strips between apron
  // polygons are paved, rather than grass under gates. This connecting surface
  // is an explicitly interpreted envelope; individual apron edges remain OSM.
  const apronPoints=detailData.features.filter(f=>f.kind==='apron'&&f.closed&&f.p.every((v,i)=>i%2?v>-600&&v<600:v>-810&&v<1700)).flatMap(f=>{const out=[];for(let i=0;i<f.p.length;i+=2)out.push([f.p[i],f.p[i+1]]);return out;});
  if(apronPoints.length){apronPoints.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),half=pts=>{const h=[];for(const p of pts){while(h.length>1&&cross(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p);}h.pop();return h;};polygon(group,[...half(apronPoints),...half([...apronPoints].reverse())].flat(),C.apron,-.035);}
  // Quiet base surfaces first; one consistent line weight for the real taxi graph.
  for(const a of detailData.features.filter(f=>f.kind==='apron'&&f.closed&&featureActive(f)))polygon(group,a.p,C.apron,.014);
  const taxiways=airfieldData.features.filter(f=>f.kind==='taxiway');
  for(const t of taxiways)path(group,t.p,Number(t.tags.width)||23,t.tags.surface==='concrete'?C.apron:C.taxi,.028);
  // F has no mapped width. Its mapped runway-hold bar spans 47.6 m, so a
  // uniform 23 m fallback left that real marking painted on grass. Derive an
  // asymmetric paved flare from the actual bar ends; the short tapers and
  // 2.5 m shoulder allowance are explicitly interpreted cross sections.
  const fWay=taxiways.find(t=>t.id==='way/727108654'),fHold=detailData.features.find(f=>f.id==='way/1282990281');
  if(fWay&&fHold){
    const p=fHold.p,cx=p[2],cz=p[3],dx=p.at(-2)-p[0],dz=p.at(-1)-p[1],len=Math.hypot(dx,dz),rx=dx/len,rz=dz/len,fx=rz,fz=-rx;
    const side=(distance,width)=>[cx+fx*distance+rx*width,cz+fz*distance+rz*width];
    const left=(p[0]-cx)*rx+(p[1]-cz)*rz-2.5,right=(p.at(-2)-cx)*rx+(p.at(-1)-cz)*rz+2.5;
    polygon(group,[...side(-39,-11.5),...side(-39,11.5),...side(-18,right),...side(14,right),...side(36,11.5),...side(36,-11.5),...side(14,left),...side(-18,left)],C.taxi,.029);
  }
  for(const t of taxiways)path(group,t.p,.23,C.yellow,.043);
  const refs=new Map();for(const r of airfieldData.features.filter(f=>f.kind==='runway'&&f.tags.runway!=='displaced_threshold'))refs.set(r.tags.ref,{w:Number(r.tags.width),p:r.p,surface:r.tags.surface});
  for(const [ref,r]of refs){const p=[];for(let i=0;i<r.p.length;i+=2)p.push([r.p[i],r.p[i+1]]);p.sort((a,b)=>a[0]-b[0]);const [west,east]=ref.split('/');runway(group,...p[0],...p.at(-1),r.w,west,east,r.surface);}
  // These mapped runway extensions precede the landing threshold; omitting
  // them removed 713 m of real pavement from 06R/24L and 07L/25R. Their ends
  // and widths are source geometry; arrow spacing is a standards-based model.
  for(const r of airfieldData.features.filter(f=>f.kind==='runway'&&f.tags.runway==='displaced_threshold')){
    const main=refs.get(r.tags.ref);if(!main)continue;
    const ends=[main.p.slice(0,2),main.p.slice(-2)],sourceEnds=[r.p.slice(0,2),r.p.slice(-2)],nearest=p=>Math.min(...ends.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));
    const [a,b]=nearest(sourceEnds[0])<nearest(sourceEnds[1])?sourceEnds.reverse():sourceEnds;
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),h=Math.atan2(dz,dx),fx=dx/len,fz=dz/len,width=Number(r.tags.width)||main.w;
    const at=(d,side=0)=>[a[0]+fx*d-fz*side,a[1]+fz*d+fx*side];
    rect(group,len,width+28,...at(len/2),h,0xa5a9ac,.045);
    rect(group,len,width,...at(len/2),h,(r.tags.surface||main.surface)==='concrete'?C.runwayConcrete:C.runway,.06);
    for(const side of [-1,1])path(group,[...at(0,side*(width/2-1.2)),...at(len,side*(width/2-1.2))],.45,C.white,.08);
    const arrow=d=>{path(group,[...at(d-16),...at(d)],.8,C.white,.081);for(const side of [-1,1])path(group,[...at(d-5,side*3.4),...at(d)],.8,C.white,.081);};
    for(let d=36;d<len-27;d+=60)arrow(d);
    // FAA AIM 2-3-3: white heads across the width just before a 3 m bar.
    for(const side of [-1,0,1])for(const wing of [-1,1])path(group,[...at(len-15,side*width*.29+wing*3.4),...at(len-10,side*width*.29)],.8,C.white,.081);
    rect(group,3.05,width,...at(len+1.525),h,C.white,.082);
  }
  // The interpreted apron lead-out follows the same rounded axle path as the
  // guidance lights, then joins the mapped A6 centerline.
  path(group,taxi.samples.filter(p=>p.s<=130).flatMap(p=>[p.x,p.z]),.23,C.yellow,.045);
  for(let x=450;x<=580;x+=32)path(group,[x,1165,x,1121],.18,0xf0e6c4,.044);
}
const COAST=[-22000,-60000,-9000,-10000,-7200,-6000,-6100,-4500,-5100,-3000,-4400,-2000,-3960,-1000,-3575,0,-3240,1000,-2810,2300,-2300,3900,-1600,6100,-800,9000,7000,60000];
export async function buildTerrain(scene,renderer,onProgress=()=>{}){
  await loadMaterials(renderer);
  const group=new THREE.Group();scene.add(group);
  polygon(group,[...COAST,60000,60000,60000,-60000],0x7e877b,-.08);
  polygon(group,[-3020,-1130,560,-1160,2250,300,2250,1360,-1300,1460,-2800,970],C.land,-.06);
  path(group,COAST,150,C.beach,-.065);
  // Protected coastal dunes west of the airfield.
  polygon(group,[-3570,-850,-2950,-1000,-2630,1350,-2800,1650,-3060,1450,-3340,350],C.dunes,-.05);
  path(group,COAST,9,0xf1eee0,-.055);
  onProgress(.15);
  const [buildingData,roadData,details,airfield,cityData,canopyData,groundData,fixtures]=await Promise.all([
    fetch('assets/geography/buildings.json').then(r=>{if(!r.ok)throw new Error('Building geography unavailable');return r.json();}),
    fetch('assets/geography/roads.json').then(r=>{if(!r.ok)throw new Error('Street geography unavailable');return r.json();}),
    fetch('assets/geography/lax-details.json').then(r=>{if(!r.ok)throw new Error('Airport detail geography unavailable');return r.json();}),
    fetch('assets/geography/lax-airfield.json').then(r=>{if(!r.ok)throw new Error('Airfield geography unavailable');return r.json();}),
    fetch('assets/geography/city-landcover.json').then(r=>r.json()),
    fetch('assets/geography/city-canopy.json').then(r=>r.json()),
    fetch('assets/geography/ground-regions.json').then(r=>r.json()),
    fetch('assets/geography/airfield-fixtures.json').then(r=>r.json())
  ]);
  detailData=details;airfieldData=airfield;fixtureData=fixtures;
  cityLand(group,cityData,{polygon,centroid});classifiedGround(group,groundData);
  const roadGroup=new THREE.Group();group.add(roadGroup);
  for(const r of roadData.roads){
    // Airfield service roads are modeled separately; don't run a street through a runway.
    if(['Railroad','Planned Road','Pedestrian Walkway'].includes(r.t)||r.e==='Tunnel')continue;
    const [x,z]=centroid(r.p);if(x>-2900&&x<2200&&z>-1050&&z<1250)continue;
    const major=/Sepulveda|Century|Imperial|Lincoln|Airport|Vista Del Mar|Manchester|405|105/i.test(r.n||'');const width=r.t==='Freeway'?27:major?24:r.t==='Primary'?20:r.t==='Secondary'?15:9;
    path(roadGroup,r.p,width+5,C.curb,-.025);path(roadGroup,r.p,width,C.road,-.012);
  }
  for(const r of window.OSM_ROAD||[]){if(r.p.some((v,i)=>i%2&&v>430&&v<980))continue;path(roadGroup,r.p,Math.max(6,(r.l||2)*3.2),C.road,.021);}
  onProgress(.35);
  airportPavement(group);
  const city=new THREE.Group();group.add(city);let count=0;beginNeighborhood(roadData.roads);
  const mappedHangars=details.features.filter(f=>f.kind==='hangar'&&f.closed&&featureActive(f));
  const footprint=[...detailedFootprints(details),...mappedHangars,...(window.OSM_HANGAR||[])];
  for(const b of buildingData.buildings){const p=b.rings[0],a=area(p),[x,z]=centroid(p);if(a<38)continue;
    if(footprint.some(t=>inside(x,z,t.p))||Math.hypot(x-30,z+68)<42||Math.hypot(x-148,z+80)<48)continue;
    // Retain county footprint shapes and measured heights; simplify only tiny distant roofs.
    const context=CONTEXT_BUILDINGS.find(f=>inside(x,z,f.p));
    // A large footprint inside an airport-sized rectangle does not establish
    // a hangar. Keep unclassified county buildings neutral instead.
    building(city,p,Math.min(b.h,150),{city:true,urban:context?.use});count++;
  }
  onProgress(.8);batchMeshes(group,null,700);
  finishCity(group);streetDetails(group,roadData.roads,{path,centroid});addCanopy(group,canopyData);finishNeighborhood(group,roadData.roads,{centroid});
  return {group,textures:new Map(),failures:0,buildings:count};
}

function addCoastalPalms(group){
  const trunk=mat(0x8b7861),leaves=mat(0x526b52);
  for(let i=0;i<34;i++){
    const x=-800+i*75,z=1335+(i%2)*5,h=11+(i%4)*1.3;
    const tree=new THREE.Group();tree.position.set(x,0,z);group.add(tree);
    const stem=new THREE.Mesh(new THREE.CylinderGeometry(.22,.42,h,7),trunk);stem.position.y=h/2;stem.castShadow=true;tree.add(stem);
    for(let j=0;j<9;j++){const a=j/9*Math.PI*2,pos=[0,h,0,Math.cos(a)*2,h+.7,Math.sin(a)*2,Math.cos(a+.14)*3.9,h-1,Math.sin(a+.14)*3.9,Math.cos(a-.14)*3.9,h-1,Math.sin(a-.14)*3.9],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex([0,1,2,0,3,1]);g.computeVertexNormals();const m=new THREE.Mesh(g,leaves);m.material.side=THREE.DoubleSide;m.castShadow=true;tree.add(m);}
  }
}

function cylinder(group,r1,r2,h,x,y,z,color,sides=32){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,sides),mat(color,.65));m.position.set(x,y,z);m.castShadow=true;group.add(m);return m;}
function landmark(group){
  const theme=new THREE.Group();theme.position.set(148,0,-80);group.add(theme);
  for(let k=0;k<2;k++){const pts=[];for(let i=0;i<=40;i++){const t=i/40;pts.push(new THREE.Vector3(-43+t*86,39*Math.sin(Math.PI*t),0));}const a=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),80,1.8,10,false),mat(0xeeeade));a.rotation.y=k*Math.PI/2+Math.PI/4;a.castShadow=true;theme.add(a);}
  cylinder(theme,17.2,14,4,0,19,0,C.glass);cylinder(theme,18,18,1.5,0,21.8,0,C.white);cylinder(theme,9,12,17,0,8.5,0,0xd6d8da);
  const tower=new THREE.Group();tower.position.set(30,0,-68);group.add(tower);cylinder(tower,4.6,6.5,68,0,34,0,0xd6d8da,8);cylinder(tower,11.4,6.5,6,0,71,0,C.wall,10);cylinder(tower,11,11.4,7,0,77.5,0,C.glass,10);cylinder(tower,11.8,11.8,1.5,0,82,0,C.white,10);cylinder(tower,.25,.25,8,0,86,0,0xc6c8c4,8);
}
function signBoard(group,text,x,y,z,width=8,heading=0,background='#253440',color='#f4eac8'){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=180;const c=canvas.getContext('2d');c.fillStyle=background;c.fillRect(0,0,1024,180);c.fillStyle=color;c.font='600 105px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(text,512,95,950);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(width,width*.176),new THREE.MeshStandardMaterial({map:texture,roughness:.65,side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.y=-heading;group.add(m);return m;
}
function apronLight(group,x,z){
  cylinder(group,.16,.28,19,x,9.5,z,0x6d777b,10);box(group,5,.2,.4,x,19,z,0x59636b);
  for(const side of [-1,1]){const lamp=box(group,1.35,.4,1,x+side*1.8,18.65,z,0xc8cecb);lamp.rotation.z=side*.12;box(group,1.1,.08,.8,x+side*1.8,18.56,z,0xe9e8cd);}
}
function serviceVehicle(group,x,z,heading=0){
  const vehicle=new THREE.Group();vehicle.position.set(x,0,z);vehicle.rotation.y=-heading;group.add(vehicle);
  box(vehicle,5.5,.55,2.1,0,.55,0,0x49545b);box(vehicle,1.8,1.5,2.0,1.7,1.0,0,0xe4e6e2);box(vehicle,1.5,.8,2.04,1.75,1.65,0,0x294d61);box(vehicle,3.3,1.2,2.05,-1.05,1.08,0,0xd7d9d4);
  for(const xx of [-1.8,1.8])for(const zz of [-1.05,1.05]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,.26,12),mat(0x20272d));w.rotation.x=Math.PI/2;w.position.set(xx,.45,zz);vehicle.add(w);}
}
function closestBoundary(x,z,p){let best={distance:Infinity};for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const dx=p[i]-p[j],dz=p[i+1]-p[j+1],t=Math.max(0,Math.min(1,((x-p[j])*dx+(z-p[j+1])*dz)/(dx*dx+dz*dz||1))),xx=p[j]+dx*t,zz=p[j+1]+dz*t,distance=Math.hypot(x-xx,z-zz);if(distance<best.distance)best={x:xx,z:zz,distance};}return best;}
function gateDetails(group,a,jet){
  const f={x:Math.cos(a.heading),z:Math.sin(a.heading)},r={x:-f.z,z:f.x},s=jet.userData;
  const local=(x,z)=>[a.x+f.x*x+r.x*z,a.z+f.z*x+r.z*z];
  const nose=local(s.length/2-6,-s.radius-.8),terminal=(window.OSM_TERM||[]).filter(t=>t.r===a.terminal||a.terminal==='8'&&t.r==='7').map(t=>closestBoundary(...nose,t.p)).sort((a,b)=>a.distance-b.distance)[0];
  const portOffset=terminal?(terminal.x-a.x)*r.x+(terminal.z-a.z)*r.z:0;
  if(terminal&&terminal.distance<60&&portOffset<-s.radius-1){
    const dx=nose[0]-terminal.x,dz=nose[1]-terminal.z,len=Math.hypot(dx,dz),angle=Math.atan2(dz,dx),height=s.center-.7;
    box(group,len,2.6,3.25,(nose[0]+terminal.x)/2,height-1.3,(nose[1]+terminal.z)/2,0x84949a,angle);
    box(group,len,.2,3.7,(nose[0]+terminal.x)/2,height+1.3,(nose[1]+terminal.z)/2,0xc8cecb,angle);
    for(let d=3;d<len-2;d+=4){const x=terminal.x+dx*d/len,z=terminal.z+dz*d/len;box(group,.17,2.6,3.45,x,height-1.3,z,0xd0d4cf,angle);}
    box(group,4.3,2.7,3.8,...[nose[0],height-1.3,nose[1]],0x4d5b64,angle);cylinder(group,.35,.35,height,nose[0]-dx*.08,height/2,nose[1]-dz*.08,0x687880,12);
  }
  const tail=local(-s.length/2-8,0),front=local(s.length/2+8,0);path(group,[...tail,...front],.22,C.yellow,.052);
  for(const sign of [-1,1]){const p=local(-s.length/2-7,sign*(s.span/2+4)),q=local(s.length/2+6,sign*(s.span/2+4));path(group,[...p,...q],.17,0xc4b1a2,.05);}
  const truck=local(-4,s.span/2+7);serviceVehicle(group,...truck,a.heading);
}
function airportDetails(group){
  // Apron lights are placed from mapped street_lamp nodes in buildMappedDetails.
  signBoard(group,'ATLANTIC AVIATION',490,8.4,1223,38,Math.PI,'#d6dbd9','#173c58');
  for(const [text,x,z,h] of [['A6',519,1042,0],['A →',602,1008,0],['F',1928,845,0],['25L',1980,756,Math.PI/2]]){box(group,5,1.2,.32,x,.45,z,text==='25L'?0x972c32:0xe2bf44,h);signBoard(group,text,x,1.08,z-.18,4.8,h,text==='25L'?'#972c32':'#e2bf44',text==='25L'?'#ffffff':'#17232b');}
  serviceVehicle(group,444,1154,0);
  const lampMaterial=new THREE.MeshStandardMaterial({color:0x1a7cff,emissive:0x126dff,emissiveIntensity:.9,roughness:.3});
  for(let s=85;s<taxi.length-70;s+=32){const p=taxi.at(s),a=taxi.at(s-2),b=taxi.at(s+2),h=Math.atan2(b.z-a.z,b.x-a.x);for(const side of [-1,1]){const x=p.x-Math.sin(h)*side*13,z=p.z+Math.cos(h)*side*13;cylinder(group,.06,.09,.38,x,.19,z,0x667378,8);const lens=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),lampMaterial);lens.position.set(x,.43,z);group.add(lens);}}

  // Recessed slab joints, drainage channels and stand parking guidance.
  for(let x=390;x<730;x+=36){path(group,[x,1102,x,1210],.055,0x757971,.035);for(let z=1110;z<1200;z+=28)rect(group,1.4,.4,x+10,z,0,0x606a69,.045);}
  // Actual holding-position marking ways are drawn by buildMappedDetails.
  for(const t of window.OSM_TERM||[]){if(!t.r||t.r==='5')continue;const [x,z]=centroid(t.p);if(area(t.p)>1200)signBoard(group,t.r==='B'?'TOM BRADLEY':`TERMINAL ${t.r}`,x,(t.h||12)+1.6,z,Math.min(48,Math.sqrt(area(t.p))*.7),0);}
}
export function buildAirport(scene){
  const airport=new THREE.Group();scene.add(airport);const architecture=detailKit(700);
  for(const t of detailData.features.filter(f=>f.kind==='terminal'&&featureActive(f)&&f.tags.building!=='construction')){
    const wave=/Tom Bradley|Midfield Satellite/.test(t.tags.name||''),height=wave?20:Number(t.tags.height)||14;
    if(t.tags.ref||wave||/Connector|Terminal 1.5/.test(t.tags.name||''))terminalArchitecture(airport,t,height,detailHelpers(),architecture);else building(airport,t.p,height,{hangar:true});
    if(wave){addWaveRoof(airport,t,height,detailHelpers());waveStructure(airport,t,height,detailHelpers(),architecture);}
  }
  buildMappedDetails(airport,detailData,detailHelpers());
  for(const h of detailData.features.filter(f=>f.kind==='hangar'&&f.closed&&featureActive(f)))building(airport,h.p,Number(h.tags.height)||16,{hangar:true});
  landmark(airport);
  for(const a of PARKED_AIRCRAFT){const jet=makeAirliner(a.type,a.airline);jet.position.set(a.x,.13,a.z);jet.rotation.y=-a.heading;airport.add(jet);const truckX=a.x-Math.sin(a.heading)*(jet.userData.span/2+6),truckZ=a.z+Math.cos(a.heading)*(jet.userData.span/2+6);serviceVehicle(airport,truckX,truckZ,a.heading);}
  for(const p of PARKED_BUSINESS_JETS){const jet=makeG650();jet.position.set(p.x,.13,p.z);jet.rotation.y=-p.heading;airport.add(jet);}
  airportDetails(airport);
  terminalStreetLife(airport,architecture,detailHelpers());apronObjects(airport,detailData,detailHelpers(),architecture);groundDetail(airport,detailData,airfieldData,detailHelpers(),architecture);
  airfieldFixtures(airport,fixtureData,airfieldData,architecture);runwayWear(airport,airfieldData);batchMeshes(airport);architecture.finish(airport);return airport;
}
