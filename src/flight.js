// Deterministic path and kinematics. Metres and seconds; no rendering dependency.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
const lerpPoint=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
function quadratic(a,b,c,t){return lerpPoint(lerpPoint(a,b,t),lerpPoint(b,c,t),t);}
export function roundedRoute(points,radius=28) {
  const p=points.map(([x,z])=>({x,y:0,z})),samples=[p[0]];
  const appendLine=end=>{const start=samples.at(-1),n=Math.max(1,Math.ceil(dist(start,end)/2));for(let j=1;j<=n;j++)samples.push(lerpPoint(start,end,j/n));};
  for(let i=1;i<p.length-1;i++) {
    const a=p[i-1],b=p[i],c=p[i+1],d1=dist(a,b),d2=dist(b,c);
    const cut=Math.min(radius,d1*.4,d2*.4),start=lerpPoint(b,a,cut/d1),end=lerpPoint(b,c,cut/d2);
    appendLine(start);for(let j=1;j<=32;j++)samples.push(quadratic(start,b,end,j/32));
  }
  appendLine(p.at(-1));
  let length=0;for(let i=0;i<samples.length;i++){if(i)length+=dist(samples[i-1],samples[i]);samples[i].s=length;}
  function at(s) {
    s=clamp(s,0,length);let lo=0,hi=samples.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(samples[m].s<s)lo=m;else hi=m;}
    return lerpPoint(samples[lo],samples[hi],(s-samples[lo].s)/(samples[hi].s-samples[lo].s||1));
  }
  function pose(s) {
    s=clamp(s,0,length);
    const p=at(s),a=at(s-1),b=at(s+1),h=Math.atan2(b.z-a.z,b.x-a.x);
    const before=at(s-3),after=at(s+3);
    const h0=Math.atan2(p.z-before.z,p.x-before.x),h1=Math.atan2(after.z-p.z,after.x-p.x);
    const curvature=(s>3&&s<length-3)?angleDelta(h0,h1)/3:0;
    // The path tracks the main axle; the nose moves through the larger turn arc.
    return {...p,x:p.x+2.3*Math.cos(h),z:p.z+2.3*Math.sin(h),heading:h,curvature,steering:Math.atan(12.3*curvature)};
  }
  const schedule=[{time:0,s:0,speed:0}];let time=0;
  for(let s=2;s<=length+2;s+=2) {
    const d=Math.min(s,length),curv=Math.abs(pose(d).curvature);
    const speed=d===length?0:Math.min(10,Math.sqrt(.7/Math.max(curv,.0001)));
    schedule.push({time:0,s:d,speed});
  }
  // Brake before a bend, then accelerate out. A forward/backward speed envelope
  // limits longitudinal acceleration instead of changing speed at the corner.
  for(let i=1;i<schedule.length;i++){const a=schedule[i-1],b=schedule[i];b.speed=Math.min(b.speed,Math.sqrt(a.speed*a.speed+1.2*(b.s-a.s)));}
  for(let i=schedule.length-2;i>=0;i--){const a=schedule[i],b=schedule[i+1];a.speed=Math.min(a.speed,Math.sqrt(b.speed*b.speed+1.2*(b.s-a.s)));}
  for(let i=1;i<schedule.length;i++){const a=schedule[i-1],b=schedule[i];time+=2*(b.s-a.s)/(a.speed+b.speed);b.time=time;}
  function atTime(t) {
    t=clamp(t,0,time);let lo=0,hi=schedule.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(schedule[m].time<t)lo=m;else hi=m;}
    const a=schedule[lo],b=schedule[hi],dt=t-a.time,segmentTime=b.time-a.time||1;
    const acceleration=(b.speed-a.speed)/segmentTime,d=a.s+a.speed*dt+.5*acceleration*dt*dt;
    return {...pose(d),speed:a.speed+acceleration*dt,distance:d};
  }
  return {samples,length,duration:time,at,pose,atTime};
}

// A real parked-apron starting area, followed by the mapped taxiway network.
// Twenty seconds refers to parking → A6, not the full taxi or liftoff.
export {PARKED_ROUTE_POINTS as TAXI_POINTS} from './ground-route.js';
import {PARKED_ROUTE_POINTS} from './ground-route.js';
export const taxi=roundedRoute(PARKED_ROUTE_POINTS,36);
export const runwayHeading=Math.atan2(1095.76-682.48,-1387.09-1965.07);
const departure=taxi.pose(taxi.length);
const fwd={x:Math.cos(runwayHeading),z:Math.sin(runwayHeading)};
export const timeline={taxi:taxi.duration,hold:4,takeoff:38,climb:48,approach:48,rollout:18,reveal:7};
// Cinematic pace: 42 seconds from held takeoff thrust to the live page.
export const TAKEOFF_TIME_SCALE=4;
export const flightTimeScale=phase=>phase==='reveal'?1.75:4;
export const cloudWorld=pose=>pose.phase==='climb'?smooth((pose.phaseProgress-.33)/.1):['approach','rollout','reveal'].includes(pose.phase)?1:0;
export const phases=['taxi','hold','takeoff','climb','approach','rollout','reveal'];
let total=0;export const phaseStarts={};for(const phase of phases){phaseStarts[phase]=total;total+=timeline[phase];}export const duration=total;
function ahead(p,d,y=p.y){return {x:p.x+fwd.x*d,y,z:p.z+fwd.z*d};}
const rollDistance=38*38*.92;
const liftoffEnd=ahead(departure,rollDistance,24);
// Coordinated departure: heading rate is v*tan(bank)/g/radius equivalent.
// Preintegrate the same smooth roll-in/roll-out bank used by the model.
const climbSamples=[];
let cp={...liftoffEnd},ch=runwayHeading;
for(let i=0;i<=480;i++) {
  const t=i*.1,v=70+t*.5;
  const bank=.29*smooth((t-8)/10)*(1-smooth((t-33)/12));
  climbSamples.push({...cp,heading:ch,bank,speed:v});
  ch+=9.81*Math.tan(bank)/v*.1;
  const q=clamp((t+.1-40)/8),levelIntegral=8*(q*q*q-.5*q*q*q*q);
  cp={x:cp.x+Math.cos(ch)*v*.1,z:cp.z+Math.sin(ch)*v*.1,y:24+4.2*(t+.1-levelIntegral)};
}
const cruiseEnd=climbSamples.at(-1);
// Fictional portfolio destination ahead of the departure, never an in-place map flip.
const arrivalHeading=cruiseEnd.heading;
export const arrivalForward={x:Math.cos(arrivalHeading),z:Math.sin(arrivalHeading)};
const approachSpeedStart=cruiseEnd.speed,approachSpeedEnd=62;
const approachDistance=(approachSpeedStart+approachSpeedEnd)*.5*timeline.approach;
export const destination={x:cruiseEnd.x+arrivalForward.x*approachDistance,z:cruiseEnd.z+arrivalForward.z*approachDistance,heading:arrivalHeading};
function arrivalPoint(d,y){return {x:destination.x+arrivalForward.x*d,z:destination.z+arrivalForward.z*d,y};}
export function sampleFlight(time) {
  time=clamp(time,0,duration);let phase='reveal';for(const p of phases){if(time<phaseStarts[p]+timeline[p]){phase=p;break;}}
  const t=time-phaseStarts[phase],u=clamp(t/timeline[phase]);
  let pose={heading:runwayHeading,pitch:0,bank:0,gear:1,steering:0,speed:0};
  if(phase==='taxi') Object.assign(pose,taxi.atTime(t));
  if(phase==='hold')Object.assign(pose,departure);
  if(phase==='takeoff') {
    const d=.92*t*t,rotation=smooth((t-28)/7);
    Object.assign(pose,ahead(departure,d,24*Math.pow(clamp((t-31)/7),2)),{speed:1.84*t,pitch:.105*rotation,gear:1-smooth((t-35)/7)});
  }
  if(phase==='climb') {
    const i=Math.min(479,Math.floor(t*10)),k=t*10-i,a=climbSamples[i],b=climbSamples[i+1];
    Object.assign(pose,lerpPoint(a,b,k),{heading:mix(a.heading,b.heading,k),bank:mix(a.bank,b.bank,k),pitch:mix(.105,Math.atan2(4.2*(1-smooth((t-40)/8)),a.speed),smooth(t/5)),speed:mix(a.speed,b.speed,k),gear:1-smooth((t+3)/7)});
  }
  if(phase==='approach') {
    // Continuous altitude and forward motion. Shallow glideslope, roundout at 12 m.
    const traveled=timeline.approach*(approachSpeedStart*u+(approachSpeedEnd-approachSpeedStart)*(u*u*u-.5*u*u*u*u));
    const d=approachDistance-traveled,h=cruiseEnd.y,speed=mix(approachSpeedStart,approachSpeedEnd,smooth(u));
    // Stable ~3-degree approach with an eased intercept and roundout over the last 2%.
    const q=traveled/approachDistance;
    let integral,weight;
    if(q<.1){const k=q/.1;integral=.1*(k*k*k-.5*k*k*k*k);weight=smooth(k);}
    else if(q<.98){integral=q-.05;weight=1;}
    else {const k=(q-.98)/.02;integral=.93+.02*(k-k*k*k+.5*k*k*k*k);weight=1-smooth(k);}
    const y=h*(1-integral/.94),vy=-h/(.94*approachDistance)*weight*speed;
    Object.assign(pose,arrivalPoint(-d,Math.max(0,y)),{heading:arrivalHeading,speed,pitch:mix(Math.atan2(vy,speed)+.045*smooth(u/.15),.065,smooth((u-.82)/.18)),gear:smooth((u-.27)/.15)});
  }
  if(phase==='rollout') {
    const v0=approachSpeedEnd,d=v0*timeline.rollout*(u-u*u/2);
    Object.assign(pose,arrivalPoint(d,0),{heading:arrivalHeading,speed:v0*(1-u),pitch:.065*(1-smooth(t/4)),gear:1});
  }
  if(phase==='reveal') Object.assign(pose,arrivalPoint(approachSpeedEnd*timeline.rollout/2,0),{heading:arrivalHeading});
  return {...pose,phase,time,progress:time/duration,phaseProgress:u,done:time>=duration};
}
