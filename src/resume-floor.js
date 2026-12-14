import * as THREE from 'three';
import {CSS3DRenderer,CSS3DObject} from '../assets/vendor/CSS3DRenderer.js';
import {destination,arrivalForward} from './flight.js';

// The document in flight is the document after landing. No screenshot,
// navigation, iframe reparenting, or crossfade is involved in the handoff.
export function createResumeFloor(scene){
  const cssScene=new THREE.Scene(),css=new CSS3DRenderer();
  css.domElement.id='resumeScene';Object.assign(css.domElement.style,{position:'fixed',inset:'0',pointerEvents:'none',zIndex:'0',visibility:'hidden'});document.body.prepend(css.domElement);
  const element=document.createElement('div');element.className='resume-world-page';element.style.background='#f5f7f8';
  const frame=document.createElement('iframe');frame.title='Sina Matian résumé — the landing surface';frame.src='preview/resume.html?embedded=1';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;Object.assign(frame.style,{width:'100%',height:'100%',border:'0',display:'block',pointerEvents:'none'});element.append(frame);
  const object=new CSS3DObject(element);cssScene.add(object);
  const forward=new THREE.Vector3(arrivalForward.x,0,arrivalForward.z),right=new THREE.Vector3(-arrivalForward.z,0,arrivalForward.x),up=new THREE.Vector3(0,1,0);
  const basis=new THREE.Matrix4().makeBasis(right,forward,up);object.setRotationFromMatrix(basis);
  const mask=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0,opacity:0,blending:THREE.NoBlending,side:THREE.DoubleSide,depthWrite:true}));mask.setRotationFromMatrix(basis);mask.visible=false;scene.add(mask);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShadowMaterial({color:0x162231,opacity:.36,depthWrite:false}));contact.setRotationFromMatrix(basis);contact.receiveShadow=true;contact.visible=false;scene.add(contact);
  let landed=false,visible=false,loaded=false,scale=1,pageHeight=1400;const offset=new THREE.Vector3();
  function layout(){
    const w=innerWidth,h=innerHeight;scale=pageHeight/h;css.setSize(w,h);element.style.width=`${w}px`;element.style.height=`${h}px`;
    let runwayCenter=w<700?24:42;
    if(loaded){const r=frame.contentDocument.getElementById('runway')?.getBoundingClientRect();if(r?.width)runwayCenter=r.left+r.width/2;}
    object.scale.setScalar(scale);object.position.set(destination.x,0,destination.z).add(offset).addScaledVector(forward,350).addScaledVector(right,(w/2-runwayCenter)*scale);
    mask.position.copy(object.position);mask.position.y=.02;mask.scale.set(w*scale,h*scale,1);contact.position.copy(mask.position);contact.position.y=.045;contact.scale.copy(mask.scale);
    return {center:object.position.clone(),up:forward.clone(),altitude:pageHeight/(2*Math.tan(THREE.MathUtils.degToRad(43)/2)),scale};
  }
  const ready=new Promise(resolve=>{frame.addEventListener('load',()=>{loaded=true;layout();resolve();},{once:true});});layout();
  // CSS3DRenderer attaches the element on its first render. Attach it before
  // awaiting the iframe load, even while this layer is hidden.
  css.render(cssScene,new THREE.PerspectiveCamera(43,innerWidth/innerHeight,1,60000));
  return {frame,mask,object,ready,layout,setOffset(v){offset.copy(v);layout();},get landed(){return landed;},show(value){if(landed)return;visible=value;mask.visible=contact.visible=value;css.domElement.style.visibility=value?'visible':'hidden';},render(camera){if(visible&&!landed)css.render(cssScene,camera);},finish(){
    if(landed)return;landed=true;mask.visible=false;
    // Keep the iframe attached to the same parents so Chromium retains its
    // document, layout and scroll state. Only remove the perspective transforms.
    css.domElement.classList.add('resume-landed');css.domElement.style.visibility='visible';css.domElement.style.pointerEvents='auto';
    frame.style.pointerEvents='auto';frame.removeAttribute('aria-hidden');frame.removeAttribute('tabindex');
    document.body.classList.add('landed');document.title='Sina Matian — Researcher & builder';history.replaceState({},'','?board');
    frame.contentWindow?.scrollTo(0,0);
    frame.focus({preventScroll:true});frame.contentWindow?.focus();
  }};
}
