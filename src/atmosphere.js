import * as THREE from 'three';
import {taxi,sampleFlight,phaseStarts,timeline,cloudWorld,smooth,destination} from './flight.js';

export function createAtmosphere(scene){
  const sky=new THREE.Mesh(new THREE.SphereGeometry(42000,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{realm:{value:0},sunDirection:{value:new THREE.Vector3(-1800,1400,-2100).normalize()}},vertexShader:'varying vec3 vDirection; void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 vDirection;uniform vec3 sunDirection;uniform float realm;void main(){vec3 d=normalize(vDirection);float h=max(d.y,0.);vec3 coast=mix(vec3(.48,.69,.82),vec3(.025,.25,.59),pow(h,.48));vec3 beyond=mix(vec3(.89,.92,.98),vec3(.12,.43,.76),pow(max(d.y+.06,0.),.5));vec3 col=mix(coast,beyond,realm);float sun=max(dot(d,sunDirection),0.);col+=vec3(1.,.67,.32)*pow(sun,120.)*.42;col+=vec3(1.,.86,.65)*smoothstep(.99945,.9998,sun)*2.;gl_FragColor=vec4(col,1.);}` }));sky.frustumCulled=false;sky.renderOrder=-5000;scene.add(sky);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(90000,90000),new THREE.ShaderMaterial({depthWrite:false,uniforms:{time:{value:0}},vertexShader:'varying vec3 vWorld;void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`uniform float time;varying vec3 vWorld;void main(){float a=sin(vWorld.x*.025+vWorld.z*.014+time*.45),b=sin(vWorld.x*.051-vWorld.z*.041-time*.32);float ripple=a*b;vec3 col=mix(vec3(.025,.25,.37),vec3(.055,.43,.54),.5+ripple*.16);float glint=pow(max(0.,sin(vWorld.x*.14+time)*sin(vWorld.z*.17-time*.4)),20.);col+=glint*.05;float haze=1.-exp(-distance(cameraPosition,vWorld)*.000025);gl_FragColor=vec4(mix(col,vec3(.54,.73,.85),haze),1.);}` }));water.rotation.x=-Math.PI/2;water.position.y=-4;water.renderOrder=-4000;scene.add(water);
  const clouds=new THREE.Group(),flightClouds=new THREE.Group(),arrivalClouds=new THREE.Group();scene.add(clouds);clouds.add(flightClouds,arrivalClouds);flightClouds.visible=arrivalClouds.visible=false;const textures=[7,23,59].map(seed=>{const texture=new THREE.TextureLoader().load(`assets/clouds/cloud-${seed}.png`);texture.colorSpace=THREE.SRGBColorSpace;return texture;});let seed=8;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  function add(parent,x,y,z,size,index,tint=0xffffff){const material=new THREE.SpriteMaterial({map:textures[index%3],transparent:true,opacity:.94,depthWrite:false,fog:false,color:tint});const sprite=new THREE.Sprite(material);sprite.position.set(x,y,z);sprite.scale.set(size,size*.52,1);parent.add(sprite);}
  for(let i=0;i<36;i++){const a=rnd()*Math.PI*2,r=5000+rnd()*6500;add(clouds,Math.cos(a)*r,850+rnd()*500,Math.sin(a)*r,700+rnd()*1000,i,0xffedd8);}
  // The bank carries the jet through a complete cloud bank. Los Angeles leaves
  // the scene while that bank is opaque, before the destination can be seen.
  for(let i=0;i<58;i++){const t=10+rnd()*35,p=sampleFlight(phaseStarts.climb+t),right=new THREE.Vector3(-Math.sin(p.heading),0,Math.cos(p.heading)),side=(i%2?1:-1)*(170+rnd()*250);add(flightClouds,p.x+right.x*side,85+rnd()*220,p.z+right.z*side,270+rnd()*360,i,i%4===0?0xffead9:0xeef7ff);}
  // A separate floating cloud sea surrounds the actual document. No city or
  // replacement ground plane exists here; the live page is the only runway.
  for(let i=0;i<72;i++){const a=rnd()*Math.PI*2,r=650+rnd()*3200;add(arrivalClouds,destination.x+Math.cos(a)*r,-170+rnd()*90,destination.z+Math.sin(a)*r,650+rnd()*1050,i,i%5===0?0xffe5d6:0xeaf5ff);}
  for(let i=0;i<24;i++){const p=sampleFlight(phaseStarts.approach+rnd()*timeline.approach),side=i%2?1:-1;add(arrivalClouds,p.x+side*(350+rnd()*700),-100+rnd()*180,p.z+(rnd()-.5)*700,420+rnd()*520,i);}
  const veilMaterial=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{amount:{value:0},time:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 vUv;uniform float amount;uniform float time;void main(){vec2 p=vUv*5.;float n=sin(p.x*2.1+sin(p.y*2.7)+time*.18)*cos(p.y*3.1+sin(p.x*1.6));vec3 col=mix(vec3(.79,.87,.94),vec3(1.,.97,.91),.65+n*.12+vUv.y*.12);gl_FragColor=vec4(col,smoothstep(0.,.8,amount)*min(1.,amount*1.4+n*.025));}`});
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(2,2),veilMaterial);veil.frustumCulled=false;veil.renderOrder=1000;veil.visible=false;scene.add(veil);
  return {sky,water,clouds,update(time,camera,pose){
    const realm=pose?cloudWorld(pose):0,u=pose?.phase==='climb'?pose.phaseProgress:-1;
    const mist=u<0?0:smooth((u-.16)/.16)*(1-smooth((u-.45)/.18));
    veil.visible=mist>.001;veilMaterial.uniforms.amount.value=mist;veilMaterial.uniforms.time.value=time;
    flightClouds.visible=!!pose&&pose.phase==='climb';arrivalClouds.visible=realm>0;water.visible=realm<.5;
    sky.material.uniforms.realm.value=realm;water.material.uniforms.time.value=time;sky.position.copy(camera.position);
  },setVisible(value){sky.visible=water.visible=clouds.visible=value;if(!value)veil.visible=false;}};
}

export function createGuide(scene){
  const points=taxi.samples;
  function strip(halfWidth,y){const positions=[],uv=[],indices=[];for(let i=0;i<points.length;i++){const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1;for(const side of [-1,1]){positions.push(points[i].x-dz/d*side*halfWidth,y,points[i].z+dx/d*side*halfWidth);uv.push(side,points[i].s);}if(i){const k=i*2;indices.push(k-2,k,k-1,k-1,k,k+1);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;}
  const group=new THREE.Group();scene.add(group);
  // A painted centreline and flush light fixtures physically belong to the
  // pavement. The small illuminated segment ahead is guidance, not a sky rail.
  const paint=new THREE.Mesh(strip(.14,.095),new THREE.MeshStandardMaterial({color:0xfcc33f,roughness:.85,side:THREE.DoubleSide,depthWrite:false}));paint.receiveShadow=true;paint.renderOrder=-1850;group.add(paint);
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{time:{value:0},progress:{value:0}},vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,fragmentShader:`
#include <logdepthbuf_pars_fragment>
varying vec2 vUv;uniform float time;uniform float progress;
void main(){
#include <logdepthbuf_fragment>
float edge=exp(-abs(vUv.x)*5.);float core=exp(-abs(vUv.x)*40.);float lamp=pow(max(0.,cos(vUv.y*6.283185/12.)),90.);float ahead=smoothstep(progress-8.,progress+4.,vUv.y)*(1.-smoothstep(progress+180.,progress+370.,vUv.y));float pulse=.8+.2*sin(vUv.y*.11-time*2.);gl_FragColor=vec4(vec3(.10,1.,.77),(edge*.24+core*.28+lamp*edge*1.1)*ahead*pulse);}`});
  const ribbon=new THREE.Mesh(strip(1.1,.12),material);ribbon.renderOrder=5;group.add(ribbon);
  // Dark housings and bright inset lenses sit every 12 metres along the route.
  const pos=[],idx=[];for(let s=12;s<taxi.length;s+=12){const p=taxi.at(s),base=pos.length/3;pos.push(p.x,.105,p.z);for(let j=0;j<=12;j++){const a=j/12*Math.PI*2;pos.push(p.x+Math.cos(a)*.27,.105,p.z+Math.sin(a)*.27);if(j<12)idx.push(base,base+j+1,base+j+2);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);const housings=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x233e45,side:THREE.DoubleSide,depthWrite:false}));housings.renderOrder=4;group.add(housings);
  group.visible=false;return {group,update(distance,time){material.uniforms.progress.value=distance;material.uniforms.time.value=time;}};
}
