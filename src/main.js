import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {updateDetailVisibility} from './detail-kit.js';
import {coastalDaylight} from './daylight.js';
import {prepareLiveries} from './liveries.js';
import {makeG650} from './aircraft.js';
import {buildTerrain,buildAirport,PARKED_AIRCRAFT} from './scenery.js';
import {sampleFlight,taxi,phaseStarts,timeline,duration,smooth,clamp,runwayHeading,flightTimeScale,cloudWorld} from './flight.js';
import {GuidedPilot,TakeoffPilot,takeoffHeading,requiredTaxiKey,parkingExitDistance} from './pilot.js';
import {createAtmosphere,createGuide} from './atmosphere.js';
import {createResumeFloor} from './resume-floor.js';

const $=id=>document.getElementById(id),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pilot=new GuidedPilot(),takeoffPilot=new TakeoffPilot(),flightOffset=new THREE.Vector3(),keys=new Set(),initial=sampleFlight(0);
let renderer,scene,camera,controls,jet,sun,atmosphere,guide,resumeFloor,terrain,airport;
let ready=false,active=false,paused=false,mode='ready',flightTime=0,rate=1,view='aircraft',intro=null,cameraTween=null,labelsVisible=false,zoom=1,pose=initial,revealStart=null,finished=false,departureElapsed=0;
const look=new THREE.Vector3(),target=new THREE.Vector3(),desired=new THREE.Vector3(),projected=new THREE.Vector3(),labels=[];
const chasePrevious=new THREE.Vector3();let chaseInitialized=false;
let takeoffOrigin=taxi.pose(taxi.length);
let audioContext,audioGain,engineOsc,soundOn=false;

function resize(){if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(resumeFloor){resumeFloor.layout();if(finished){frameResumeCamera(1);updateSun();renderer.render(scene,camera);}}}
function viewPose(name){if(name==='map')return {position:new THREE.Vector3(-380,innerWidth<700?6300:4700,1),target:new THREE.Vector3(-380,0,0)};if(name==='overview')return {position:new THREE.Vector3(1800,1800,2800),target:new THREE.Vector3(-400,0,100)};return {position:jet.position.clone().add(innerWidth<700?new THREE.Vector3(58,23,-72):new THREE.Vector3(34,12,-48)),target:jet.position.clone().add(new THREE.Vector3(0,innerWidth<700?-13:-8,0))};}
function chooseView(name,immediate=false){
  view=name;intro=null;document.body.classList.remove('intro');
  for(const [id,v] of [['overview','overview'],['mapView','map'],['aircraftView','aircraft']])$(id).setAttribute('aria-pressed',String(name===v));
  if(active)return;const p=viewPose(name);controls.enabled=true;camera.up.set(0,1,0);
  if(immediate||reduced){camera.position.copy(p.position);controls.target.copy(p.target);controls.update();cameraTween=null;}
  else cameraTween={start:performance.now(),from:camera.position.clone(),targetFrom:controls.target.clone(),...p};
  $('interactionHint').textContent=name==='aircraft'?'Drag to look around your G650ER':'Drag to explore · Scroll to zoom';
}
function updateIntro(now){
  if(!intro)return false;const t=clamp((now-intro)/7200),a=.55+t*.85,orbit=new THREE.Vector3(Math.sin(a)*2300,820,Math.cos(a)*2300),focus=viewPose('aircraft'),dive=smooth((t-.42)/.58);
  camera.position.lerpVectors(orbit,focus.position,dive);controls.target.lerpVectors(new THREE.Vector3(0,35,-30),focus.target,dive);camera.lookAt(controls.target);
  if(t>=1)chooseView('aircraft',true);return true;
}
function makeLabels(){$('mapLabels').hidden=true;for(const [text,x,y,z] of [['Tom Bradley',-560,30,50],['Delta · T3',-240,20,-280],['Southwest · T1',260,16,-340],['American · T4',-250,20,290],['United · T7 / T8',450,20,210],['Atlantic Aviation',490,20,1190]]){const el=document.createElement('span');el.className='map-label';el.textContent=text;$('mapLabels').append(el);labels.push({el,position:new THREE.Vector3(x,y,z)});}}
function updateLabels(){camera.updateMatrixWorld();if(labelsVisible&&!active)for(const l of labels){projected.copy(l.position).project(camera);l.el.style.left=`${(projected.x*.5+.5)*innerWidth}px`;l.el.style.top=`${(-projected.y*.5+.5)*innerHeight}px`;l.el.style.display=projected.z>1?'none':'';}const v=camera.position.clone().sub(controls.target);$('northArrow').style.transform=`rotate(${Math.atan2(v.x,v.z)}rad)`;}
function applyPose(p){jet.position.set(p.x,p.y+.1+2.3*Math.sin(p.pitch),p.z);jet.rotation.order='YXZ';jet.rotation.set(p.bank,-p.heading,p.pitch);jet.userData.noseGear.rotation.y=-p.steering;jet.userData.gear.visible=p.gear>.02;jet.userData.gear.scale.y=Math.max(.01,p.gear);jet.userData.gear.position.y=1.9*(1-p.gear);}
function updateSun(){
  const center=active?jet.position:controls.target,d=camera.position.distanceTo(controls.target),extent=clamp(d*.95,100,4600);
  sun.position.copy(center).add(new THREE.Vector3(-1800,1400,-2100));sun.target.position.copy(center);sun.target.updateMatrixWorld();
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});sun.shadow.camera.updateProjectionMatrix();
}
function chase(p,dt,force=false){
  const mobile=innerWidth<700,ground=['taxi','hold','takeoff'].includes(p.phase),f=new THREE.Vector3(Math.cos(p.heading),0,Math.sin(p.heading));
  const wide=zoom*(view==='overview'?1.5:view==='map'?2.2:1),behind=(mobile?104:ground?59:69)*wide,up=(mobile?22:ground?15:13)*wide;
  desired.copy(jet.position).addScaledVector(f,-behind);desired.y+=up;
  target.copy(jet.position).addScaledVector(f,mobile?24:22);target.y+=ground?2:4;
  if(force||!chaseInitialized){camera.position.copy(desired);look.copy(target);chaseInitialized=true;}
  else {
    // Follow translation immediately, ease only the framing and turn. A camera
    // that lags world position drifts far behind during acceleration.
    const movement=jet.position.clone().sub(chasePrevious);camera.position.add(movement);look.add(movement);
    camera.position.lerp(desired,1-Math.exp(-dt*4.5));look.lerp(target,1-Math.exp(-dt*6));
  }
  chasePrevious.copy(jet.position);camera.up.set(0,1,0);camera.lookAt(look);controls.target.copy(look);
}
function flightPose(t){const p=sampleFlight(t);return {...p,x:p.x+flightOffset.x,z:p.z+flightOffset.z};}
function startFlight(){if(!ready)return;if(reduced){location.href='preview/resume.html';return;}chooseView('aircraft');active=true;chaseInitialized=false;paused=false;mode='taxi';flightTime=0;departureElapsed=0;pilot.reset();takeoffPilot.reset();flightOffset.set(0,0,0);resumeFloor.setOffset(flightOffset);atmosphere.clouds.position.set(0,0,0);keys.clear();revealStart=null;zoom=1;cameraTween=null;controls.enabled=false;look.copy(controls.target);chasePrevious.copy(jet.position);chaseInitialized=true;document.body.classList.add('flying');$('flightPanel').hidden=false;$('departurePanel').hidden=true;$('flightOptions').open=false;$('taxiControl').focus();guide.group.visible=true;$('skipTaxi').hidden=false;updateFlight(0);}
function resetFlight(){if(finished)return;active=false;chaseInitialized=false;paused=false;mode='ready';$('flightOptions').open=false;updateSpeedUp(null);flightTime=0;departureElapsed=0;pilot.reset();takeoffPilot.reset();flightOffset.set(0,0,0);resumeFloor.setOffset(flightOffset);atmosphere.clouds.position.set(0,0,0);keys.clear();pose=initial;applyPose(pose);resumeFloor.show(false);guide.group.visible=false;atmosphere.setVisible(true);scene.background=new THREE.Color(0x86bbda);scene.fog=new THREE.Fog(0x86b0c4,4200,10500);terrain.group.visible=airport.visible=true;document.body.classList.remove('flying','arriving','beyond');document.body.style.removeProperty('--flight-ui-opacity');$('flightPanel').hidden=true;$('flightPanel').style.opacity='';$('departurePanel').hidden=false;chooseView('aircraft');if(audioGain)audioGain.gain.setTargetAtTime(0,audioContext.currentTime,.15);$('depart').focus();}
function skipTaxi(){if(!active||mode!=='taxi')return;pilot.skip();pose=pilot.update(0,keys);takeoffOrigin={...pose};mode='takeoff';flightTime=phaseStarts.takeoff;takeoffPilot.reset(pose.speed);keys.clear();$('skipTaxi').hidden=true;guide.group.visible=false;}
function updateSpeedUp(p){
  const enabled=mode==='taxi'&&!!p?.fastForward,stopped=paused||p?.waiting,fx=$('speedUp');
  fx.hidden=!enabled;fx.classList.toggle('is-paused',!!stopped);
  document.body.dataset.fastForward=enabled?(stopped?'paused':'active'):'off';
  if(enabled){
    fx.style.setProperty('--speed-strength',p.boostStrength.toFixed(3));
    fx.style.setProperty('--notice-opacity',Math.min(smooth(p.boostProgress*5/.24),smooth(p.boostRemaining/.32)).toFixed(3));
    $('speedUpTitle').textContent=stopped?'Fast-forward paused':p.boostRemaining<.8?'Slowing for the turn':'Speeding up';
    $('speedUpRemaining').textContent=`${Math.max(1,Math.ceil(p.boostRemaining))} s`;
    $('speedUpProgress').style.transform=`scaleX(${p.boostProgress})`;
  }
  const fov=43+(!reduced&&enabled?p.boostStrength*7:0);
  if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix();}
}
function syncUI(){
  const taxiing=mode==='taxi',key=taxiing?requiredTaxiKey(pilot.distance):'',button=$('taxiControl');
  $('flightPanel').dataset.flightMode=mode;
  if(!taxiing&&$('keyControls').contains(document.activeElement))$('pause').focus();
  $('keyControls').hidden=!taxiing;$('playbackRate').hidden=mode!=='airborne';$('skipTaxi').hidden=!taxiing;
  if(taxiing){
    for(const held of keys)if(held!==key)keys.delete(held);
    button.dataset.key=key;button.setAttribute('aria-label',`Hold ${key.toUpperCase()} to ${key==='w'?'move forward':key==='a'?'follow the left turn':'follow the right turn'}`);
    button.querySelector('kbd').textContent=key.toUpperCase()+' '+({w:'↑',a:'←',d:'→'}[key]);
    button.querySelector('span').textContent=key==='w'?'Hold to taxi':key==='a'?'Hold to turn left':'Hold to turn right';
    button.classList.toggle('held',keys.has(key)&&!paused);button.setAttribute('aria-pressed',String(keys.has(key)&&!paused));
  }
  const pauseLabel=paused?'Continue flight':'Pause flight';
  $('pause').dataset.paused=String(paused);$('pause').setAttribute('aria-label',pauseLabel);$('pause').title=pauseLabel;
  $('interactionHint').textContent=taxiing?'Hold the highlighted control · Space to pause':'Space to pause · Escape to return';
}
function frameResumeCamera(u){
  const end=resumeFloor.layout(),k=smooth(u);if(!revealStart){chase(flightPose(phaseStarts.reveal),1,true);revealStart={position:camera.position.clone(),target:look.clone()};}
  camera.position.lerpVectors(revealStart.position,end.center.clone().add(new THREE.Vector3(0,end.altitude,0)),k);look.lerpVectors(revealStart.target,end.center,k);
  camera.up.set(end.up.x*Math.sin(k*Math.PI/2),Math.cos(k*Math.PI/2),end.up.z*Math.sin(k*Math.PI/2));camera.lookAt(look);controls.target.copy(look);
  const opacity=1-smooth(u/.3);$('flightPanel').style.opacity=opacity;document.body.style.setProperty('--flight-ui-opacity',String(opacity));
}
function finishLanding(){
  if(finished)return;frameResumeCamera(1);resumeFloor.render(camera);resumeFloor.finish();finished=true;keys.clear();atmosphere.setVisible(false);terrain.group.visible=airport.visible=guide.group.visible=false;scene.background=null;scene.fog=null;renderer.setClearColor(0,0);updateSun();renderer.render(scene,camera);if(audioGain)audioGain.gain.setTargetAtTime(0,audioContext.currentTime,.15);
}
function updateFlight(dt){
  const step=paused?0:dt;let takeoffStep=step;if(mode==='taxi'||mode==='takeoff'){departureElapsed+=step;document.body.dataset.departureSeconds=departureElapsed.toFixed(2);}
  if(mode==='taxi'){pose=pilot.update(step,keys);document.body.dataset.taxiSeconds=pilot.elapsed.toFixed(2);document.body.dataset.routeDistance=pilot.distance.toFixed(2);document.body.dataset.groundStage=pilot.distance<parkingExitDistance?'parking-exit':'taxiway';if(pilot.done){takeoffOrigin={...pose};takeoffPilot.reset(pose.speed);mode='takeoff';takeoffStep=0;flightTime=phaseStarts.takeoff;$('skipTaxi').hidden=true;guide.group.visible=false;}}
  if(mode==='takeoff'){
    const motion=takeoffPilot.update(takeoffStep),start=takeoffOrigin;
    flightTime=phaseStarts.takeoff+Math.min(31,Math.sqrt(motion.distance/.92));
    pose={...start,x:start.x+Math.cos(runwayHeading)*motion.distance,z:start.z+Math.sin(runwayHeading)*motion.distance,y:0,heading:takeoffHeading(start.heading,motion.distance),bank:0,gear:1,steering:0,speed:motion.speed,pitch:.105*smooth((motion.speed/1.84-28)/7),phase:'takeoff'};
    if(motion.airborne){const delta=motion.distance-.92*31*31;flightOffset.set(start.x-taxi.pose(taxi.length).x+Math.cos(runwayHeading)*delta,0,start.z-taxi.pose(taxi.length).z+Math.sin(runwayHeading)*delta);resumeFloor.setOffset(flightOffset);atmosphere.clouds.position.copy(flightOffset);flightTime=phaseStarts.takeoff+31;mode='airborne';keys.clear();pose=flightPose(flightTime);}
  }else if(mode==='airborne'){flightTime=Math.min(duration,flightTime+step*rate*flightTimeScale(pose.phase));pose=flightPose(flightTime);}
  applyPose(pose);for(const wheel of jet.userData.wheels)wheel.rotation.z-=(mode==='taxi'?pilot.travelSpeed:pose.speed)*step*(mode==='taxi'?1:mode==='takeoff'?takeoffPilot.timeScale:flightTimeScale(pose.phase))/wheel.userData.radius;guide.update(pilot.distance,performance.now()/1000);
  const beyond=cloudWorld(pose);terrain.group.visible=airport.visible=beyond<.5;document.body.classList.toggle('beyond',beyond>=.5);
  resumeFloor.show(['approach','rollout','reveal'].includes(pose.phase)||(pose.phase==='climb'&&pose.phaseProgress>.75));
  updateSpeedUp(pose);
  if(pose.phase==='reveal'){document.body.classList.add('arriving');frameResumeCamera(pose.phaseProgress);}else chase(pose,dt);
  syncUI();if(audioGain){audioGain.gain.setTargetAtTime(soundOn&&!paused?.012+Math.min(pose.speed,100)*.00015:0,audioContext.currentTime,.2);engineOsc.frequency.setTargetAtTime(45+pose.speed*.8,audioContext.currentTime,.2);}
  if(pose.done)finishLanding();
}
async function toggleSound(){if(!audioContext){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioContext=new AC();audioGain=audioContext.createGain();audioGain.gain.value=0;audioGain.connect(audioContext.destination);engineOsc=audioContext.createOscillator();engineOsc.type='sawtooth';const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=160;engineOsc.connect(filter);filter.connect(audioGain);engineOsc.start();}await audioContext.resume();soundOn=!soundOn;$('sound').textContent=soundOn?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',String(soundOn));}
async function init(){
  renderer=new THREE.WebGLRenderer({canvas:$('world'),alpha:true,antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.94;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();scene.background=new THREE.Color(0x86bbda);scene.fog=new THREE.Fog(0x86b0c4,4200,10500);camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,1,60000);
  controls=new OrbitControls(camera,$('world'));controls.enableDamping=true;controls.dampingFactor=.075;controls.minDistance=35;controls.maxDistance=11000;controls.maxPolarAngle=Math.PI*.48;controls.minPolarAngle=.015;controls.addEventListener('start',()=>{intro=null;cameraTween=null;document.body.classList.remove('intro');});
  await coastalDaylight(scene,renderer);sun=new THREE.DirectionalLight(0xffe4c1,2.65);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-90,right:90,top:90,bottom:-90,near:100,far:9000});sun.shadow.bias=-.0001;sun.shadow.normalBias=.075;scene.add(sun,sun.target);
  atmosphere=createAtmosphere(scene);jet=makeG650();scene.add(jet);applyPose(initial);chooseView('overview',true);resize();
  terrain=await buildTerrain(scene,renderer,v=>{$('loadProgress').style.width=`${Math.round(v*85)}%`;$('loadText').textContent=`Preparing Los Angeles · ${Math.round(v*100)}%`;});await prepareLiveries();airport=buildAirport(scene);const shaded=new Set();scene.traverse(o=>{if(!o.material)return;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.isMeshStandardMaterial&&!shaded.has(m)){m.envMapIntensity*=m.metalness>.2?.72:.5;shaded.add(m);}});guide=createGuide(scene);resumeFloor=createResumeFloor(scene);await resumeFloor.ready;makeLabels();
  ready=true;window.FLIGHT_READY=true;document.body.dataset.sceneLoadMs=Math.round(performance.now());$('loadProgress').style.width='100%';$('loader').classList.add('done');setTimeout(()=>$('loader').hidden=true,500);$('depart').disabled=false;$('depart').firstElementChild.textContent=reduced?'Explore my work':'Start taxi';
  if(reduced)chooseView('aircraft',true);else {intro=performance.now()+300;controls.enabled=false;document.body.classList.add('intro');}
  let previous=performance.now(),hidden=false,frameSamples=[],reportAt=performance.now()+4000;document.addEventListener('visibilitychange',()=>{hidden=document.hidden;document.body.classList.toggle('flight-hidden',hidden);previous=performance.now();if(hidden){keys.clear();if(audioGain)audioGain.gain.setTargetAtTime(0,audioContext.currentTime,.1);}});
  function render(now){if(finished)return;requestAnimationFrame(render);if(hidden)return;const elapsed=now-previous,dt=Math.min(elapsed/1000,.05);previous=now;frameSamples.push(elapsed);if(now>reportAt){const sorted=frameSamples.sort((a,b)=>a-b);document.body.dataset.frameMs=sorted[Math.floor(sorted.length/2)].toFixed(1);document.body.dataset.drawCalls=renderer.info.render.calls;document.body.dataset.triangles=renderer.info.render.triangles;frameSamples=[];reportAt=now+4000;}
    if(active)updateFlight(dt);else if(!updateIntro(now)){if(cameraTween){const k=smooth((now-cameraTween.start)/1400);camera.position.lerpVectors(cameraTween.from,cameraTween.position,k);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.target,k);controls.update();if(k>=1)cameraTween=null;}else controls.update();}
    if(finished)return;updateDetailVisibility(camera);updateSun();atmosphere.update(now/1000,camera,active?pose:null);updateLabels();resumeFloor.render(camera);renderer.render(scene,camera);
  }requestAnimationFrame(render);
  window.FLIGHT_DEBUG={getState:()=>({ready,active,paused,mode,intro:!!intro,time:flightTime,pose,distance:pilot.distance,requiredKey:requiredTaxiKey(pilot.distance),keys:[...keys],duration,taxiLength:taxi.length,parked:PARKED_AIRCRAFT.length,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,resumeReady:!!resumeFloor.frame.contentDocument?.getElementById('runway'),landed:finished,view}),seek:(phase,u=0)=>{if(!active)startFlight();paused=true;revealStart=null;if(phase==='taxi'){mode='taxi';pilot.seek(taxi.length*u);}else{mode='airborne';flightTime=phaseStarts[phase]+timeline[phase]*u;}updateFlight(0);if(phase!=='reveal')chase(pose,1,true);updateSun();resumeFloor.render(camera);renderer.render(scene,camera);},view:name=>chooseView(name,true),reset:resetFlight,skipTaxi,finishIntro:()=>chooseView('aircraft',true),pageBounds:()=>resumeFloor.object.element.getBoundingClientRect().toJSON()};
  const debugParams=new URLSearchParams(location.search),debugPhase=debugParams.get('scene');if(Object.hasOwn(phaseStarts,debugPhase))window.FLIGHT_DEBUG.seek(debugPhase,Number(debugParams.get('at')||0));
  const detailViews={street:[-1250,3,-2200,-1200,10,-2170],facade:[-655,12,30,-815,19,115],city:[1300,15,-1500,1550,130,-1250],neighborhood:[-1250,5,-2200,-1050,85,-2050],tbit:[-570,30,50,-290,180,420],west:[-1015,20,0,-830,100,280],cta:[40,20,-60,570,370,520],cargo:[-1540,12,-70,-1280,120,130]};
  const detail=detailViews[debugParams.get('detail')];if(detail){chooseView('overview',true);controls.target.set(...detail.slice(0,3));camera.position.set(...detail.slice(3));controls.update();}
  const parked=Number(debugParams.get('parked'));if(debugParams.has('parked')&&PARKED_AIRCRAFT[parked]){chooseView('aircraft',true);const p=PARKED_AIRCRAFT[parked];controls.target.set(p.x,4,p.z);camera.position.set(p.x+45,18,p.z+65);controls.update();} 
}
$('depart').addEventListener('click',startFlight);$('skipIntro').addEventListener('click',()=>chooseView('aircraft'));$('overview').addEventListener('click',()=>chooseView('overview'));$('mapView').addEventListener('click',()=>chooseView('map'));$('aircraftView').addEventListener('click',()=>chooseView('aircraft'));$('labelToggle').addEventListener('click',()=>{labelsVisible=!labelsVisible;$('mapLabels').hidden=!labelsVisible;$('labelToggle').setAttribute('aria-pressed',String(labelsVisible));});
$('pause').addEventListener('click',()=>{paused=!paused;keys.clear();});$('exitFlight').addEventListener('click',resetFlight);$('skipTaxi').addEventListener('click',skipTaxi);$('sound').addEventListener('click',toggleSound);$('playbackRate').addEventListener('click',()=>{rate=rate===1?2:1;$('playbackRate').textContent=`${rate}× playback`;});
for(const [id,factor] of [['zoomIn',.8],['zoomOut',1.25]])$(id).addEventListener('click',()=>{if(!camera)return;if(active){zoom=clamp(zoom*factor,.75,2);return;}intro=null;cameraTween=null;camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();});
const keyMap={ArrowUp:'w',ArrowLeft:'a',ArrowRight:'d',ArrowDown:'s'};
const acceptsControl=key=>active&&!finished&&mode==='taxi'&&!$('flightOptions').open&&key===requiredTaxiKey(pilot.distance);
window.addEventListener('keydown',e=>{if(finished)return;const key=keyMap[e.key]||e.key.toLowerCase();if(active&&mode==='taxi'&&['w','a','s','d'].includes(key))e.preventDefault();if(acceptsControl(key))keys.add(key);if(e.code==='Escape'&&active){e.preventDefault();if($('flightOptions').open){$('flightOptions').open=false;$('flightOptions').querySelector('summary').focus();}else resetFlight();}if(e.code==='Space'&&active&&!e.target.closest('button,summary,a')){e.preventDefault();paused=!paused;keys.clear();}});
$('flightOptions').addEventListener('toggle',()=>{if($('flightOptions').open)keys.clear();});
$('flightOptions').addEventListener('click',e=>{if(e.target.closest('.flight-menu button')){$('flightOptions').open=false;if(active)$('flightOptions').querySelector('summary').focus();}});
document.addEventListener('pointerdown',e=>{if(!$('flightOptions').contains(e.target))$('flightOptions').open=false;});
window.addEventListener('keyup',e=>keys.delete(keyMap[e.key]||e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
for(const el of document.querySelectorAll('[data-key]')){el.addEventListener('pointerdown',e=>{if(!acceptsControl(el.dataset.key))return;e.preventDefault();keys.add(el.dataset.key);el.setPointerCapture(e.pointerId);});for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,()=>keys.delete(el.dataset.key));}
window.addEventListener('resize',resize);$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;$('loader').hidden=false;$('loader').classList.remove('done');$('loadText').textContent='The graphics connection was interrupted. Reload, or open the résumé below.';});
init().catch(e=>{console.error(e);$('loadText').textContent='The 3D flight couldn’t start. Your résumé is ready below.';});
