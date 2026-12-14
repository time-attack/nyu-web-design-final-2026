import {writeFile} from 'node:fs/promises';
const source='https://services.arcgis.com/RmCCgQtiZLDCtblq/arcgis/rest/services/eGIS_Addressing_ROAD_LINES/FeatureServer/0';
const origin={lat:33.9435,lon:-118.404},mx=111320*Math.cos(origin.lat*Math.PI/180),roads=[];
for(let offset=0;offset<20000;offset+=2000){
  const q=new URLSearchParams({f:'json',where:'1=1',geometry:'-118.46,33.916,-118.36,33.99',geometryType:'esriGeometryEnvelope',inSR:'4326',outSR:'4326',outFields:'OBJECTID,FullName,Type,Elevation',returnGeometry:'true',resultOffset:String(offset),resultRecordCount:'2000',orderByFields:'OBJECTID'});
  const data=await fetch(`${source}/query?${q}`,{signal:AbortSignal.timeout(60000)}).then(r=>r.json());
  if(data.error)throw new Error(JSON.stringify(data.error));
  for(const f of data.features||[])for(const path of f.geometry.paths)roads.push({n:f.attributes.FullName,t:f.attributes.Type,e:f.attributes.Elevation,p:path.flatMap(([lon,lat])=>[Math.round((lon-origin.lon)*mx),Math.round((origin.lat-lat)*111320)])});
  console.log(`${roads.length} street segments`);if(!data.exceededTransferLimit)break;
}
await writeFile(new URL('../assets/geography/roads.json',import.meta.url),JSON.stringify({source,attribution:'County of Los Angeles, CAMS',origin,roads}));
