import {mkdirSync,writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';
function cloudTexture(seed){
  // Bake a lit density volume into each cloud sprite. The light is integrated
  // through the volume, so the cloud has shaded depth rather than white circles.
  const c={width:256,height:160},pixels={data:new Uint8ClampedArray(256*160*4)};
  let n=seed;const rnd=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};
  const lobes=Array.from({length:13},(_,i)=>({x:(rnd()-.5)*1.8,y:(rnd()-.45)*.35,z:(rnd()-.5)*.7,rx:.35+rnd()*.4,ry:.25+rnd()*.25,rz:.35+rnd()*.4}));
  const N=48,data=new Float32Array(N*N*N);
  for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const px=x/(N-1)*3-1.5,py=y/(N-1)*1.8-.9,pz=z/(N-1)*2-1;let d=0;
    for(const l of lobes){const q=((px-l.x)/l.rx)**2+((py-l.y)/l.ry)**2+((pz-l.z)/l.rz)**2;if(q<4)d+=Math.exp(-q*2.5);}
    const turbulence=.16*Math.sin(px*23+pz*13)*Math.sin(py*29-pz*9)+.07*Math.sin(px*53+py*31)*Math.sin(pz*47-py*39);
    data[x+N*(y+N*z)]=Math.max(0,d-.38+turbulence)*1.4;
  }
  function density(x,y,z){x=(x+1.5)/3*(N-1);y=(y+.9)/1.8*(N-1);z=(z+1)/2*(N-1);if(x<0||y<0||z<0||x>=N-1||y>=N-1||z>=N-1)return 0;const a=x|0,b=y|0,c=z|0,fx=x-a,fy=y-b,fz=z-c;let d=0;for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++)d+=data[a+i+N*(b+j+N*(c+k))]*(i?fx:1-fx)*(j?fy:1-fy)*(k?fz:1-fz);return d;}
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const px=x/(c.width-1)*3-1.5,py=.9-y/(c.height-1)*1.8;let alpha=0,r=0,g=0,b=0;
    for(let z=-1;z<=1&&alpha<.995;z+=.05){const d=density(px,py,z);if(d<.01)continue;const shadow=density(px-.13,py+.23,z-.12)*.8+density(px-.28,py+.48,z-.26)*.5,light=.25+.75*Math.exp(-shadow*1.8),a=(1-Math.exp(-d*.16))*(1-alpha);r+=(.53+light*.46)*a;g+=(.62+light*.37)*a;b+=(.75+light*.24)*a;alpha+=a;}
    const i=(x+y*c.width)*4;if(alpha>0){pixels.data[i]=r/alpha*255;pixels.data[i+1]=g/alpha*255;pixels.data[i+2]=b/alpha*255;pixels.data[i+3]=alpha*255;}
  }
  return {width:c.width,height:c.height,data:pixels.data};
}

function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(name,data){const kind=Buffer.from(name),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([kind,data])));return Buffer.concat([size,kind,data,crc]);}
function png({width,height,data}){const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;const raw=Buffer.alloc(height*(width*4+1));for(let y=0;y<height;y++)Buffer.from(data.buffer,y*width*4,width*4).copy(raw,y*(width*4+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);}
mkdirSync(new URL('../assets/clouds/',import.meta.url),{recursive:true});
for(const seed of [7,23,59])writeFileSync(new URL(`../assets/clouds/cloud-${seed}.png`,import.meta.url),png(cloudTexture(seed)));
console.log('Baked three locally authored cloud textures.');
