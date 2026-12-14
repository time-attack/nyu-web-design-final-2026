import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {sampleFlight,taxi,duration,phaseStarts,timeline,angleDelta,runwayHeading,cloudWorld,flightTimeScale,TAKEOFF_TIME_SCALE} from '../src/flight.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);

test('flight never teleports or changes heading abruptly at phase boundaries',()=>{
  for(const [name,t]of Object.entries(phaseStarts)){
    if(!t)continue;const a=sampleFlight(t-.001),b=sampleFlight(t+.001);
    assert.ok(distance(a,b)<.25,`${name}: position discontinuity`);
    assert.ok(Math.abs(angleDelta(a.heading,b.heading))<.002,`${name}: heading discontinuity`);
    assert.ok(Math.abs(a.pitch-b.pitch)<.01,`${name}: pitch discontinuity`);
    assert.ok(Math.abs(a.speed-b.speed)<.2,`${name}: speed discontinuity`);
  }
});
test('taxi follows a continuous rolling path with feasible nosewheel steering',()=>{
  let maxSteering=0;
  for(let t=1;t<taxi.duration-1;t+=.1){const p=sampleFlight(t),prev=sampleFlight(t-.1);assert.ok(p.speed>0);assert.ok(p.y===0);assert.ok(distance(prev,p)>0);maxSteering=Math.max(maxSteering,Math.abs(p.steering));assert.ok(Math.abs(angleDelta(prev.heading,p.heading))<.08);}
  assert.ok(maxSteering<Math.PI/3);
  assert.ok(taxi.length>1810&&taxi.length<1830);
});
test('taxi slows before corners with bounded acceleration and matching traveled distance',()=>{
  for(let t=.1;t<taxi.duration-.1;t+=.05){
    const a=taxi.atTime(t-.01),b=taxi.atTime(t+.01),p=taxi.atTime(t);
    assert.ok(Math.abs(b.speed-a.speed)/.02<=.601);
    assert.ok(Math.abs((b.distance-a.distance)/.02-p.speed)<.01);
  }
});
test('south apron and taxi route avoid terminal and hangar footprints',()=>{
  const d={};vm.runInNewContext(fs.readFileSync(new URL('../osm_lax_data.js',import.meta.url),'utf8'),d);
  function inside(x,z,poly){let result=false;for(let i=0,j=poly.length-2;i<poly.length;j=i,i+=2){const xi=poly[i],zi=poly[i+1],xj=poly[j],zj=poly[j+1];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)result=!result;}return result;}
  for(let s=0;s<taxi.length;s+=2){const p=taxi.pose(s);for(const building of [...d.OSM_TERM,...d.OSM_HANGAR])assert.equal(inside(p.x,p.z,building.p),false,`${building.n}: route enters building`);}
  const county=JSON.parse(fs.readFileSync(new URL('../assets/geography/buildings.json',import.meta.url))).buildings.map(b=>{
    const p=b.rings[0],xs=p.filter((_,i)=>i%2===0),zs=p.filter((_,i)=>i%2);
    return {...b,p,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
  }).filter(b=>b.maxX>450&&b.minX<2000&&b.maxZ>680&&b.minZ<1170);
  for(let s=0;s<taxi.length;s+=2){const p=taxi.pose(s);for(const b of county)if(p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ)assert.equal(inside(p.x,p.z,b.p),false,`County building ${b.id}: route enters footprint`);}
  assert.ok(Math.abs(sampleFlight(0).x-485)<3&&Math.abs(sampleFlight(0).z-1135)<3,'departure starts parked on the southern private-aviation apron');
});
test('departure bank and heading rate obey coordinated-turn relationship',()=>{
  for(let t=phaseStarts.climb+2;t<phaseStarts.approach-2;t+=1){const p=sampleFlight(t),next=sampleFlight(t+.01);const actual=angleDelta(p.heading,next.heading)/.01;const expected=9.81*Math.tan(p.bank)/p.speed;assert.ok(Math.abs(actual-expected)<.001);assert.ok(Math.abs(p.bank)<=.3);}
});
test('landing has extended gear, shallow approach, flare, and a decelerating rollout',()=>{
  const t0=phaseStarts.approach,T=timeline.approach;
  for(let t=t0+T*.5;t<t0+T;t+=.25){const p=sampleFlight(t),next=sampleFlight(t+.01);assert.equal(p.gear,1);assert.ok(p.y>=0);assert.ok(next.y<=p.y+.001);const descent=Math.atan2(p.y-next.y,distance(p,next));assert.ok(descent<4*Math.PI/180);}
  const touchdown=sampleFlight(phaseStarts.rollout);assert.equal(touchdown.y,0);assert.ok(touchdown.pitch>.05);
  for(let t=phaseStarts.rollout;t<phaseStarts.reveal;t+=.5){const a=sampleFlight(t),b=sampleFlight(t+.1);assert.equal(a.y,0);assert.ok(b.speed<=a.speed);}
  assert.equal(sampleFlight(duration).speed,0);assert.equal(sampleFlight(duration).done,true);
});
test('modeled geography contains finite local coordinates and physical building heights',()=>{
  const root=new URL('../assets/geography/',import.meta.url);
  const {buildings}=JSON.parse(fs.readFileSync(new URL('buildings.json',root)));
  const {roads}=JSON.parse(fs.readFileSync(new URL('roads.json',root)));
  assert.ok(buildings.length>20000);assert.ok(roads.length>5000);
  for(const b of buildings){assert.ok(Number.isFinite(b.h)&&b.h>=0&&b.h<150);for(const p of b.rings){assert.ok(p.length>=6&&p.length%2===0);assert.ok(p.every(v=>Number.isFinite(v)&&Math.abs(v)<20000));}}
  for(const r of roads)assert.ok(r.p.length>=4&&r.p.every(v=>Number.isFinite(v)&&Math.abs(v)<30000));
});

const {GuidedPilot,TakeoffPilot,takeoffHeading,TAXI_SPEED,TAXI_EXIT_SPEED,TAXI_TIME_SCALE,LONG_STRAIGHT,nearestTaxiPoint,requiredTaxiKey,parkingExitDistance,PARKING_EXIT_SECONDS,sampleGuidedTaxi,guidedTaxiDuration}=await import('../src/pilot.js');
test('taxi stays parked until the highlighted control is held; other keys do nothing',()=>{
 const p=new GuidedPilot(),before={x:p.x,z:p.z,h:p.heading};
 for(const keys of [[],['a'],['d'],['s']])for(let i=0;i<120;i++)p.update(1/60,new Set(keys));
 assert.equal(p.distance,0);assert.equal(p.elapsed,0);assert.deepEqual({x:p.x,z:p.z,h:p.heading},before);
 p.update(1,new Set(['w']));assert.ok(p.distance>0);
});
test('the aircraft stays exactly on one main-axle path for the entire taxi',()=>{
 const p=new GuidedPilot();let frames=0;
 while(!p.done&&frames++<30000){const before=p.distance,key=requiredTaxiKey(p.distance);p.update(1/60,new Set([key]));assert.ok(p.distance>=before);const center=taxi.at(p.distance);assert.ok(Math.hypot(p.x-center.x,p.z-center.z)<1e-8);assert.equal(p.crossTrack,0);assert.equal(p.offRoute,false);assert.ok(nearestTaxiPoint(p.x,p.z).distance<1e-6);}
 assert.ok(p.done);assert.ok(p.elapsed>27&&p.elapsed<28);assert.equal(p.elapsed,guidedTaxiDuration);
});
test('turn prompts accept only the highlighted key and cannot be used to steer off route',()=>{
 const p=new GuidedPilot();while(requiredTaxiKey(p.distance)==='w')p.update(1/120,new Set(['w']));
 assert.equal(requiredTaxiKey(p.distance),'a');const distance=p.distance,heading=p.heading;
 for(const key of ['w','s','d'])p.update(1,new Set([key]));assert.equal(p.distance,distance);assert.equal(p.heading,heading);
 p.update(.5,new Set(['a']));assert.ok(p.distance>distance);assert.ok(angleDelta(heading,p.heading)<0);assert.ok(nearestTaxiPoint(p.x,p.z).distance<1e-6);
});
test('pause freezes taxi position and highlighted-key state',()=>{
 const p=new GuidedPilot();p.update(2,new Set(['w']));const before={...p};for(let i=0;i<60;i++)p.update(0,new Set(['a']));assert.deepEqual({...p},before);
 const takeoff=new TakeoffPilot();takeoff.reset(8.02);const pose=takeoff.update(0);assert.equal(pose.distance,0);assert.equal(pose.speed,8.02);assert.equal(pose.airborne,false);
});
test('parking to A6 is 3.5x faster with consistent timing at every frame rate',()=>{
 assert.equal(TAXI_TIME_SCALE,3.5);assert.equal(PARKING_EXIT_SECONDS,20/3.5);
 const times=[];for(const fps of [30,60,144]){const p=new GuidedPilot();let elapsed=0;while(p.distance<parkingExitDistance&&elapsed<7){p.update(1/fps,new Set([requiredTaxiKey(p.distance)]));elapsed+=1/fps;assert.equal(p.crossTrack,0);}assert.ok(elapsed>=PARKING_EXIT_SECONDS&&elapsed<PARKING_EXIT_SECONDS+.12,`${fps}fps: ${elapsed}s`);assert.ok(Math.abs(p.elapsed-PARKING_EXIT_SECONDS)<.04);assert.equal(p.done,false);assert.ok(taxi.length-p.distance>1700);times.push(elapsed);}
 assert.ok(Math.max(...times)-Math.min(...times)<.08);assert.ok(Math.abs(sampleGuidedTaxi(PARKING_EXIT_SECONDS).distance-parkingExitDistance)<1e-7);
});
test('parked pose clears the runway, other aircraft and mapped building footprints',()=>{
 const p=sampleFlight(0),end=taxi.at(taxi.length);assert.ok(Math.hypot(p.x-end.x,p.z-end.z)>1400);
 const apron=JSON.parse(fs.readFileSync(new URL('../assets/geography/lax-details.json',import.meta.url))).features.find(f=>f.id==='way/19666764');
 let inside=false;for(let i=0,j=apron.p.length-2;i<apron.p.length;j=i,i+=2){if((apron.p[i+1]>p.z)!==(apron.p[j+1]>p.z)&&p.x<(apron.p[j]-apron.p[i])*(p.z-apron.p[i+1])/(apron.p[j+1]-apron.p[i+1])+apron.p[i])inside=!inside;}assert.equal(inside,true);
});
test('the long straight runs normally for three seconds then finishes in eight total',()=>{
 const start=LONG_STRAIGHT.startTime;
 assert.equal(LONG_STRAIGHT.start,214);assert.equal(LONG_STRAIGHT.end,1574);
 for(let t=0;t<=3;t+=.05){const p=sampleGuidedTaxi(start+t);assert.equal(p.taxiPlayback,1);assert.equal(p.fastForward,false);}
 assert.equal(sampleGuidedTaxi(start+3.01).fastForward,true);
 for(let t=3.01;t<8;t+=.01){const p=sampleGuidedTaxi(start+t);assert.equal(requiredTaxiKey(p.distance),'w');assert.ok(p.taxiPlayback>=1);}
 const end=sampleGuidedTaxi(start+8);assert.ok(Math.abs(end.distance-LONG_STRAIGHT.end)<1e-7);assert.equal(end.taxiPlayback,1);assert.equal(end.fastForward,false);
 for(const fps of [30,60,144]){const p=new GuidedPilot();p.seek(LONG_STRAIGHT.start);let seconds=0;while(p.distance<LONG_STRAIGHT.end&&seconds<9){p.update(1/fps,new Set(['w']));seconds+=1/fps;}assert.ok(seconds>=8-1e-7&&seconds<8.04,`${fps}fps: ${seconds}`);assert.ok(Math.abs(p.elapsed-start-8)<.04);}
});
test('fast-forward preserves position and velocity through both ramps',()=>{
 const start=LONG_STRAIGHT.startTime;
 for(const time of [start+3,start+8]){const a=sampleGuidedTaxi(time-1e-5),b=sampleGuidedTaxi(time+1e-5);assert.ok(Math.abs(b.distance-a.distance)<.002);assert.ok(Math.abs(b.speed-a.speed)<.01);}
 for(let t=3.1;t<7.9;t+=.1){const p=sampleGuidedTaxi(start+t),a=sampleGuidedTaxi(start+t-1e-5),b=sampleGuidedTaxi(start+t+1e-5);assert.ok(Math.abs((b.distance-a.distance)/2e-5-p.speed)<.01);}
 const p=new GuidedPilot();p.seek(sampleGuidedTaxi(start+5).distance);const before={distance:p.distance,time:p.elapsed};p.update(1,new Set(['a']));p.update(0,new Set(['w']));assert.equal(p.distance,before.distance);assert.equal(p.elapsed,before.time);p.update(.1,new Set(['w']));assert.ok(p.distance>before.distance);p.reset();assert.equal(p.elapsed,0);assert.equal(p.update(0).fastForward,false);
});
test('automatic takeoff accelerates smoothly and joins flight at rotation speed',()=>{
 const pilot=new TakeoffPilot();pilot.reset(8.02);let last=pilot.speed;
 for(let i=0;i<4000&&!pilot.airborne;i++){const d=pilot.distance;pilot.update(1/120);assert.ok(pilot.speed>=last);assert.ok(pilot.speed-last<=1.84*TAKEOFF_TIME_SCALE/120+1e-9);assert.ok(pilot.distance>d);last=pilot.speed;}
 assert.ok(pilot.airborne);assert.equal(pilot.speed,57.04);assert.ok(Math.abs(sampleFlight(phaseStarts.takeoff+31).speed-pilot.speed)<.001);
});
test('short departure retains the existing cloud passage and live-page framing pace',()=>{
 const rest=(timeline.takeoff-31)/flightTimeScale('takeoff')+['climb','approach','rollout','reveal'].reduce((sum,p)=>sum+timeline[p]/flightTimeScale(p),0);
 assert.ok(rest>33&&rest<35);
});
test('the city is gone before approach and stays absent through the landing',()=>{
  assert.equal(cloudWorld(sampleFlight(phaseStarts.climb)),0);
  assert.equal(cloudWorld(sampleFlight(phaseStarts.climb+timeline.climb*.5)),1);
  for(const phase of ['approach','rollout','reveal'])assert.equal(cloudWorld(sampleFlight(phaseStarts[phase]+timeline[phase]*.5)),1);
});
const {PARKED_AIRCRAFT,PARKED_BUSINESS_JETS}=await import('../src/traffic.js');
test('additional traffic remains clear of the guided taxi and existing stands',()=>{
  assert.equal(PARKED_AIRCRAFT.length,12);assert.equal(PARKED_BUSINESS_JETS.length,2);
  const radius={A321:28.6,B738:26.7,B789:43.5,A359:46.6};
  for(let i=8;i<PARKED_AIRCRAFT.length;i++)for(let j=0;j<i;j++){
    const a=PARKED_AIRCRAFT[i],b=PARKED_AIRCRAFT[j];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>radius[a.type]+radius[b.type]+5);
  }
  for(const a of [...PARKED_AIRCRAFT,...PARKED_BUSINESS_JETS])for(const p of taxi.samples)assert.ok(Math.hypot(a.x-p.x,a.z-p.z)>50);
});

const details=JSON.parse(fs.readFileSync(new URL('../assets/geography/lax-details.json',import.meta.url)));
test('mapped detail preserves provenance, courtyard holes and current exclusions',()=>{
  assert.ok(details.features.length>4800);assert.equal(details.sources.length,4);
  const ids=new Set();for(const f of details.features){const key=f.id+':'+(f.part||0);assert.equal(ids.has(key),false,key);ids.add(key);assert.ok(f.p.every(Number.isFinite));if(f.closed)assert.deepEqual(f.p.slice(0,2),f.p.slice(-2));}
  assert.ok(details.features.find(f=>f.id==='relation/6168068').holes.length>=2);
  assert.ok(details.features.filter(f=>f.kind==='pylon').every(f=>f.excludeFromCurrentScene));
  assert.equal(details.features.find(f=>f.id==='relation/19971540').currentStatus,'construction');
});

test('manual heading unwrap never causes a full-circle spin while lining up takeoff',()=>{
 const start=-3.28;let prev=takeoffHeading(start,0);for(let d=1;d<100;d++){const h=takeoffHeading(start,d);assert.ok(Math.abs(h-prev)<.01);assert.ok(Math.abs(h-start)<.06);prev=h;}
});

test('all parked airliners retain mapped stand endpoints and clear every other aircraft',()=>{
 const radii={A321:28.6,B738:26.7,B789:43.5,A359:46.6};
 for(let i=0;i<PARKED_AIRCRAFT.length;i++){const a=PARKED_AIRCRAFT[i],source=details.features.find(f=>f.id===a.sourceId);assert.equal(source.kind,'parking_position');assert.equal(source.tags.ref,a.gate);assert.ok(source.p.some((v,j)=>!(j%2)&&Math.hypot(v-a.stop[0],source.p[j+1]-a.stop[1])<.02));for(let j=0;j<i;j++){const b=PARKED_AIRCRAFT[j];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>radii[a.type]+radii[b.type]+5);}}
});

test('guided lineup preserves world position and speed when takeoff begins',()=>{
 for(const fps of [30,60,144]){
  const p=new GuidedPilot();let pose;while(!p.done)pose=p.update(1/fps,new Set([requiredTaxiKey(p.distance)]));
  const takeoff=new TakeoffPilot();takeoff.reset(pose.speed);const motion=takeoff.update(0);assert.equal(motion.distance,0);assert.equal(motion.speed,pose.speed);assert.equal(takeoffHeading(pose.heading,0),pose.heading);
  assert.ok(Math.hypot(p.x-taxi.at(taxi.length).x,p.z-taxi.at(taxi.length).z)<1e-6);
  const delta=angleDelta(pose.heading,runwayHeading);assert.ok(Math.abs(delta)<.002);
 }
});
test('skip taxi places the aircraft on the runway with forward rolling speed',()=>{
 const p=new GuidedPilot();p.skip();const pose=p.update(0);assert.equal(p.done,true);assert.equal(p.distance,taxi.length);assert.equal(pose.speed,TAXI_EXIT_SPEED);assert.ok(Math.abs(angleDelta(pose.heading,runwayHeading))<.001);
});

test('takeoff begins at taxi velocity instead of jumping to 4x travel speed',()=>{
 const p=new TakeoffPilot();p.reset(TAXI_EXIT_SPEED);const dt=1/144,m=p.update(dt);
 assert.ok(Math.abs(m.distance/dt-TAXI_EXIT_SPEED)<.03);
 let previous=m.distance/dt;
 for(let i=0;i<180;i++){const before=p.distance;p.update(dt);const speed=(p.distance-before)/dt;assert.ok(speed>=previous-1e-6);assert.ok(speed-previous<1.1);previous=speed;}
 assert.equal(p.timeScale,TAKEOFF_TIME_SCALE);
});
