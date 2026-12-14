import * as THREE from 'three';
const maps=new Map();
export async function loadMaterials(renderer){
 const loader=new THREE.TextureLoader(),anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());
 await Promise.all(['asphalt','concrete','grass','soil','plaster','roof','gravel'].map(async name=>{
  const textures=await Promise.all(['color','normal','roughness'].map(async channel=>{const t=await loader.loadAsync(`assets/materials/${name}-${channel}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anisotropy;if(channel==='color')t.colorSpace=THREE.SRGBColorSpace;return t;}));maps.set(name,textures);
 }));
}
// All ground UVs are in world metres / 72. Separate texture scales preserve
// grain at aircraft height instead of stretching one low-frequency noise field.
export function scannedMaterial(kind,color,{tile=8,roughness=.9,normal=.55,brightness=1}={}){
 const textures=maps.get(kind);if(!textures)return new THREE.MeshStandardMaterial({color,roughness});
 const [map,normalMap,roughnessMap]=textures.map(t=>{const copy=t.clone();copy.repeat.set(72/tile,72/tile);copy.needsUpdate=true;return copy;});
 const m=new THREE.MeshStandardMaterial({color,map,normalMap,roughnessMap,normalScale:new THREE.Vector2(normal,normal),roughness,envMapIntensity:.5});
 // Material-grade color response retains the scanned aggregate but avoids
 // baking the photograph's brown exposure into every concrete surface.
 const tint=['grass','concrete','asphalt'].includes(kind)?.08:.55;
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 scannedAlbedo = diffuseColor.rgb / max(diffuse, vec3(.001));
 float scannedLuma = dot(scannedAlbedo, vec3(.2126,.7152,.0722));
 scannedAlbedo = mix(vec3(scannedLuma), scannedAlbedo, ${tint.toFixed(3)});
 diffuseColor.rgb = diffuse * clamp(mix(vec3(.28), pow(max(scannedAlbedo * ${brightness.toFixed(3)}, vec3(.001)),vec3(1.12)), .9), vec3(.12), vec3(1.4));`);};
 m.customProgramCacheKey=()=>`scanned-vivid-2-${kind}-${brightness}`;
 return m;
}
export function applyScan(m,kind,options={}){const source=scannedMaterial(kind,m.color,options);m.map=source.map;m.normalMap=source.normalMap;m.normalScale=source.normalScale;m.roughnessMap=source.roughnessMap;m.onBeforeCompile=source.onBeforeCompile;m.customProgramCacheKey=source.customProgramCacheKey;return m;}
