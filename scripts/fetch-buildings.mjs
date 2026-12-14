import {writeFile,mkdir} from 'node:fs/promises';
const source='https://services.arcgis.com/RmCCgQtiZLDCtblq/arcgis/rest/services/Countywide_Building_Outlines_%282020%29/FeatureServer/0';
const origin={lat:33.9435,lon:-118.404},mx=111320*Math.cos(origin.lat*Math.PI/180);
const buildings=[];
for(let offset=0;offset<30000;offset+=2000){
  const q=new URLSearchParams({f:'json',where:'1=1',geometry:'-118.447,33.922,-118.367,33.980',geometryType:'esriGeometryEnvelope',inSR:'4326',outSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'OBJECTID,HEIGHT',returnGeometry:'true',resultOffset:String(offset),resultRecordCount:'2000',orderByFields:'OBJECTID'});
  const data=await fetch(`${source}/query?${q}`,{signal:AbortSignal.timeout(60000)}).then(r=>r.json());
  if(data.error)throw new Error(JSON.stringify(data.error));
  for(const f of data.features||[]){
    const rings=f.geometry.rings.map(r=>r.flatMap(([lon,lat])=>[Math.round((lon-origin.lon)*mx*10)/10,Math.round((origin.lat-lat)*111320*10)/10]));
    buildings.push({id:f.attributes.OBJECTID,h:Math.round((f.attributes.HEIGHT||20)*.3048*10)/10,rings});
  }
  console.log(`${buildings.length} building footprints`);
  if(!data.exceededTransferLimit)break;
}
await mkdir(new URL('../assets/geography/',import.meta.url),{recursive:true});
await writeFile(new URL('../assets/geography/buildings.json',import.meta.url),JSON.stringify({source,attribution:'County of Los Angeles, LARIAC 2020',origin,buildings}));
