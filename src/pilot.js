import {taxi,angleDelta,clamp,smooth,runwayHeading,TAKEOFF_TIME_SCALE} from './flight.js';
import {TAXIWAY_ENTRY} from './ground-route.js';

// Every input advances the same main-axle path. Incorrect controls cannot add
// lateral offset, change heading, accelerate independently, or reverse.
const BASE_TAXI_SPEED=10,BASE_EXIT_SPEED=8.02,BASE_PARKING_EXIT_SECONDS=20;
export const TAXI_TIME_SCALE=3.5,TAXI_SPEED=BASE_TAXI_SPEED*TAXI_TIME_SCALE,TAXI_EXIT_SPEED=BASE_EXIT_SPEED*TAXI_TIME_SCALE,PARKING_EXIT_SECONDS=BASE_PARKING_EXIT_SECONDS/TAXI_TIME_SCALE;
export function nearestTaxiPoint(x,z){
 let best={distance:Infinity,s:0,x:0,z:0,heading:0,crossTrack:0};
 for(let i=1;i<taxi.samples.length;i++){
  const a=taxi.samples[i-1],b=taxi.samples[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz,u=clamp(((x-a.x)*dx+(z-a.z)*dz)/(l2||1)),px=a.x+dx*u,pz=a.z+dz*u,d=Math.hypot(x-px,z-pz);
  if(d<best.distance)best={distance:d,s:a.s+(b.s-a.s)*u,x:px,z:pz,heading:Math.atan2(dz,dx),crossTrack:(dx*(z-pz)-dz*(x-px))/Math.sqrt(l2||1)};
 }return best;
}
export const parkingExitDistance=nearestTaxiPoint(...TAXIWAY_ENTRY).s;
// Prompts span the bends; mapped-line irregularities never add tutorial steps.
export const taxiControlZones=[];
for(let s=0;s<taxi.length;s+=1){const turn=angleDelta(taxi.pose(s-6).heading,taxi.pose(s+8).heading),key=Math.abs(turn)>.11?(turn>0?'d':'a'):'w';if(key==='w')continue;const last=taxiControlZones.at(-1);if(last&&last.key===key&&s-last.end<10)last.end=s+1;else taxiControlZones.push({start:s,end:s+1,key});}
export const requiredTaxiKey=distance=>taxiControlZones.find(z=>distance>=z.start&&distance<z.end)?.key||'w';
export const taxiTurnDirection=requiredTaxiKey;
const distances=[0,parkingExitDistance,taxi.length];for(let s=.5;s<taxi.length;s+=.5)distances.push(s);distances.sort((a,b)=>a-b);
const motion=distances.map(s=>{const curvature=Math.abs(angleDelta(taxi.pose(s-5).heading,taxi.pose(s+5).heading))/10;return {s,speed:Math.min(BASE_TAXI_SPEED,Math.sqrt(1.1/Math.max(curvature,.0001))),time:0};});
motion[0].speed=0;motion.at(-1).speed=BASE_EXIT_SPEED;
for(let i=1;i<motion.length;i++){const a=motion[i-1],b=motion[i];b.speed=Math.min(b.speed,Math.sqrt(a.speed*a.speed+2*1.2*(b.s-a.s)));}
for(let i=motion.length-2;i>=0;i--){const a=motion[i],b=motion[i+1];a.speed=Math.min(a.speed,Math.sqrt(b.speed*b.speed+2*1.2*(b.s-a.s)));}
let entryTime=0;for(let i=1;i<motion.length&&motion[i].s<=parkingExitDistance;i++){const a=motion[i-1],b=motion[i];entryTime+=2*(b.s-a.s)/(a.speed+b.speed);}
const exitScale=entryTime/BASE_PARKING_EXIT_SECONDS;
// Uniformly retime the existing profile: identical route, corner easing and
// prompts, with every section completing in 1/3.5 of its previous time.
for(const p of motion)p.speed*=(exitScale+(1-exitScale)*smooth((p.s-parkingExitDistance)/60))*TAXI_TIME_SCALE;
for(let i=1;i<motion.length;i++){const a=motion[i-1],b=motion[i];b.time=a.time+2*(b.s-a.s)/(a.speed+b.speed);}
function bracket(value,field){let lo=0,hi=motion.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(motion[mid][field]<value)lo=mid;else hi=mid;}return [motion[lo],motion[hi]];}
function profileTimeAtDistance(s){const [a,b]=bracket(s,'s'),f=(s-a.s)/(b.s-a.s||1),v=Math.sqrt(a.speed*a.speed+(b.speed*b.speed-a.speed*a.speed)*f);return a.time+2*(s-a.s)/(a.speed+v||1);}
const straights=taxiControlZones.map((zone,i)=>({start:i?taxiControlZones[i-1].end:0,end:zone.start}));
const longest=straights.reduce((a,b)=>b.end-b.start>a.end-a.start?b:a);
export const LONG_STRAIGHT={...longest,startTime:profileTimeAtDistance(longest.start),normalSeconds:3,totalSeconds:8};
const straightProfileEnd=profileTimeAtDistance(longest.end),boostStart=LONG_STRAIGHT.startTime+LONG_STRAIGHT.normalSeconds,boostSeconds=LONG_STRAIGHT.totalSeconds-LONG_STRAIGHT.normalSeconds;
const savedSeconds=straightProfileEnd-LONG_STRAIGHT.startTime-LONG_STRAIGHT.totalSeconds;
export const guidedTaxiDuration=motion.at(-1).time-savedSeconds;
// Integrate a cosine speed envelope. It starts and ends at the ordinary taxi
// rate with zero acceleration, traversing the remaining straight in five seconds.
function compressedProfileTime(time){
 if(time<=boostStart)return {time,playback:1,strength:0,fastForward:false,progress:0,remaining:0};
 const end=LONG_STRAIGHT.startTime+LONG_STRAIGHT.totalSeconds;
 if(time>=end)return {time:time+savedSeconds,playback:1,strength:0,fastForward:false,progress:1,remaining:0};
 const u=(time-boostStart)/boostSeconds,wave=1-Math.cos(2*Math.PI*u);
 return {time:time+savedSeconds*(u-Math.sin(2*Math.PI*u)/(2*Math.PI)),playback:1+savedSeconds/boostSeconds*wave,strength:wave/2,fastForward:true,progress:u,remaining:end-time};
}
function timeAtDistance(s){
 const raw=profileTimeAtDistance(s);if(raw<=boostStart)return raw;if(raw>=straightProfileEnd)return raw-savedSeconds;
 let lo=boostStart,hi=LONG_STRAIGHT.startTime+LONG_STRAIGHT.totalSeconds;
 for(let i=0;i<42;i++){const mid=(lo+hi)/2;if(compressedProfileTime(mid).time<raw)lo=mid;else hi=mid;}return (lo+hi)/2;
}
export function sampleGuidedTaxi(time){
 time=clamp(time,0,guidedTaxiDuration);const timing=compressedProfileTime(time),[a,b]=bracket(timing.time,'time'),dt=timing.time-a.time,acceleration=(b.speed-a.speed)/(b.time-a.time||1),distance=clamp(a.s+a.speed*dt+.5*acceleration*dt*dt,0,taxi.length);
 return {...taxi.pose(distance),distance,speed:(a.speed+acceleration*dt)*timing.playback,taxiPlayback:timing.playback,fastForward:timing.fastForward,boostStrength:timing.strength,boostProgress:timing.progress,boostRemaining:timing.remaining};
}
export class GuidedPilot {
 constructor(){this.reset();}
 reset(){this.seek(0);}
 seek(distance){
  this.distance=clamp(distance,0,taxi.length);this.elapsed=timeAtDistance(this.distance);this.done=false;this.speed=0;this.travelSpeed=0;this.crossTrack=0;this.offRoute=false;this.waiting=true;
  const p=taxi.pose(this.distance),axle=taxi.at(this.distance);this.x=axle.x;this.z=axle.z;this.heading=p.heading;this.steering=p.steering;
 }
 update(dt,keys=new Set()){
  const count=Math.max(1,Math.ceil(dt*120)),step=dt/count;let moved=0;
  for(let i=0;i<count&&!this.done&&step>0;i++){
   if(!keys.has(requiredTaxiKey(this.distance))){this.speed=this.travelSpeed=0;this.waiting=true;break;}
   const before=this.distance;this.elapsed=Math.min(guidedTaxiDuration,this.elapsed+step);const p=sampleGuidedTaxi(this.elapsed);
   this.distance=p.distance;this.speed=p.speed;this.heading+=angleDelta(this.heading,p.heading);this.steering=p.steering;this.waiting=false;moved+=this.distance-before;
   const axle=taxi.at(this.distance);this.x=axle.x;this.z=axle.z;
   if(this.elapsed>=guidedTaxiDuration-1e-7){this.done=true;this.distance=taxi.length;}
  }
  this.travelSpeed=dt>0?moved/dt:this.travelSpeed;
  const timing=compressedProfileTime(this.elapsed);
  return {x:this.x+2.3*Math.cos(this.heading),z:this.z+2.3*Math.sin(this.heading),heading:this.heading,steering:this.steering,curvature:Math.tan(this.steering)/12.3,speed:this.speed,distance:this.distance,crossTrack:0,offRoute:false,phase:this.done?'hold':'taxi',y:0,pitch:0,bank:0,gear:1,requiredKey:requiredTaxiKey(this.distance),waiting:this.waiting,taxiPlayback:timing.playback,fastForward:timing.fastForward,boostStrength:timing.strength,boostProgress:timing.progress,boostRemaining:timing.remaining};
 }
 skip(){this.seek(taxi.length);this.speed=TAXI_EXIT_SPEED;this.done=true;this.waiting=false;}
}
export const takeoffHeading=(heading,distance)=>heading+angleDelta(heading,runwayHeading)*smooth(distance/90);
export class TakeoffPilot {
  constructor(){this.reset();}
  reset(speed=0){this.distance=0;this.speed=speed;this.airborne=false;this.elapsed=0;this.timeScale=1;}
  update(dt){
    // Begin at the taxi's real world speed, then ease into cinematic pacing.
    // This removes the old instant 4× velocity change at the lineup handoff.
    const count=Math.max(1,Math.ceil(dt*120)),step=dt/count;
    for(let i=0;i<count&&step>0&&!this.airborne;i++){
      const scale=1+(TAKEOFF_TIME_SCALE-1)*smooth(this.elapsed+step*.5),before=this.speed;
      this.speed=Math.min(this.speed+1.84*step*scale,57.04);this.distance+=(before+this.speed)*.5*step*scale;
      this.elapsed+=step;this.timeScale=1+(TAKEOFF_TIME_SCALE-1)*smooth(this.elapsed);this.airborne=this.speed>=57.04;
    }
    return {distance:this.distance,speed:this.speed,airborne:this.airborne,timeScale:this.timeScale};
  }
}
