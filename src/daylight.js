import * as THREE from 'three';
import {RGBELoader} from '../assets/vendor/RGBELoader.js';
// Sky-only CC0 HDR radiance for glass, polished aircraft and aluminum. The
// visible sky remains animated; no photographic ground/backdrop is displayed.
export async function coastalDaylight(scene,renderer){
 const texture=await new RGBELoader().loadAsync('assets/materials/coastal-sky.hdr');texture.mapping=THREE.EquirectangularReflectionMapping;
 const pmrem=new THREE.PMREMGenerator(renderer),environment=pmrem.fromEquirectangular(texture);scene.environment=environment.texture;texture.dispose();pmrem.dispose();
 scene.add(new THREE.HemisphereLight(0x72b0f2,0x566144,.55));return environment;
}
