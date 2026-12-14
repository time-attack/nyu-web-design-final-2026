import * as THREE from 'three';

const images=new Map(),materials=new Map();
export async function prepareLiveries(){
  await Promise.all(['delta','delta-symbol','american-wordmark','united-wordmark','united-globe','southwest-wordmark','qantas-wordmark','qantas-symbol'].map(async name=>{
    const image=new Image();image.src=`assets/liveries/${name}.svg`;await image.decode();images.set(name,image);
  }));
}
function texture(canvas){const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
export function wordmarkMaterial(airline){
  const key=`word-${airline}`;if(materials.has(key))return materials.get(key);
  const ratio=airline==='delta'?1000/154:airline==='american'?143/28:airline==='united'?670/88:airline==='southwest'?185/34:94/13;
  const c=document.createElement('canvas');c.width=2048;c.height=Math.round(2048/ratio);const x=c.getContext('2d'),img=images.get(airline==='delta'?'delta':`${airline}-wordmark`);
  x.drawImage(img,0,0,c.width,c.height);
  const m=new THREE.MeshStandardMaterial({map:texture(c),transparent:true,alphaTest:.04,depthWrite:false,side:THREE.DoubleSide,roughness:.38,metalness:.05,polygonOffset:true,polygonOffsetFactor:-2});materials.set(key,m);return m;
}
export function tailMaterial(airline,height){
  const key=`tail-${airline}-${height}`;if(materials.has(key))return materials.get(key);
  const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*height/11);const x=c.getContext('2d'),h=c.height;
  const colors={delta:'#082448',united:'#0745a1',american:'#d6dde2',southwest:'#304cb2',qantas:'#d00925'};
  x.fillStyle=colors[airline];x.fillRect(0,0,1024,h);
  if(airline==='delta'){const w=Math.min(h*.56,540);x.drawImage(images.get('delta-symbol'),550-w/2,h*.30,w,w*154/193);}
  if(airline==='united'){const w=h*.96;x.drawImage(images.get('united-globe'),510-w/2,h*.04,w,w);}
  if(airline==='qantas'){const w=Math.min(h*.48,500);x.drawImage(images.get('qantas-symbol'),510-w/2,h*.28,w,w*25.535/35);}
  if(airline==='american'){x.save();x.scale(1,h/1024);
    // The flag is a tail livery, not the corporate Flight Symbol. Diagonal
    // red/silver bars and alternating blue facets follow the actual scheme.
    for(let i=-3;i<13;i++){x.fillStyle=i%2?'#f2f4f7':'#c52636';x.beginPath();x.moveTo(0,i*95+220);x.lineTo(1024,i*95-250);x.lineTo(1024,i*95-185);x.lineTo(0,i*95+285);x.fill();}
    for(let i=0;i<7;i++){x.fillStyle=['#1a4e83','#245f9e','#3075b3'][i%3];x.beginPath();x.moveTo(0,i*92);x.lineTo(1024,i*92-450);x.lineTo(1024,i*92-375);x.lineTo(0,i*92+75);x.fill();}
  }
  if(airline==='american')x.restore();
  if(airline==='southwest'){x.save();x.scale(1,h/1024);
    x.fillStyle='#e51c35';x.beginPath();x.moveTo(0,1024);x.lineTo(0,740);x.bezierCurveTo(360,670,660,420,1024,80);x.lineTo(1024,1024);x.fill();
    x.strokeStyle='#f9b51b';x.lineWidth=100;x.beginPath();x.moveTo(-30,745);x.bezierCurveTo(360,670,660,420,1060,50);x.stroke();
  }
  if(airline==='southwest')x.restore();
  const m=new THREE.MeshStandardMaterial({map:texture(c),roughness:.4,metalness:.05,side:THREE.DoubleSide});materials.set(key,m);return m;
}
