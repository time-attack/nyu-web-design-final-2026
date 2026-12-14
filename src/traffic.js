// Representative traffic on mapped stand centerlines. Source coordinates and
// headings come from lax-details.json; these are not live gate assignments.
// `stop` is the terminal-side endpoint of the mapped lead-in, not a claim of an
// aircraft-specific stop mark. A 3 m nose setback is an artistic clearance.
const LENGTH={A321:44.51,A359:66.8,B738:39.47,B789:62.81};
function stand(type,airline,terminal,gate,sourceId,stop,approach){
  const heading=Math.atan2(stop[1]-approach[1],stop[0]-approach[0]),setback=LENGTH[type]/2+3;
  return {type,airline,terminal,gate,sourceId,stop,approach,x:stop[0]-Math.cos(heading)*setback,z:stop[1]-Math.sin(heading)*setback,heading};
}
export const PARKED_AIRCRAFT=[
  stand('A321','delta','3','38','way/1551199625',[-317.14,-384.96],[-304.53,-457.0]),
  stand('A359','delta','3','34','way/1551199622',[-375.38,-359.4],[-453.99,-431.7]),
  stand('A321','american','4','41','way/1526838612',[-299.35,204.46],[-356.64,211.72]),
  stand('B738','american','4','46B','way/1096142962',[-209.3,354.52],[-150.47,347.06]),
  stand('B789','united','7','76','way/1096142928',[449.66,319.7],[461.54,410.79]),
  stand('B738','united','8','83','way/1096142916',[592.22,201.08],[551.63,205.88]),
  stand('B738','southwest','1','13','way/1096143230',[289.84,-423.12],[331.17,-427.8]),
  stand('B789','qantas','B','150','way/1096142994',[-613.68,187.96],[-730.87,202.58]),
  stand('A321','delta','2','23A','way/1096143219',[46.78,-345.95],[127.08,-355.37]),
  stand('B738','southwest','1','16','way/1096143224',[209.07,-419.49],[157.91,-413.74]),
  stand('B738','united','7','70B','way/1096142922',[436.66,136.99],[478.46,132.05]),
  stand('A321','american','4','42A','way/1096142960',[-231.47,225.31],[-192.87,220.85])
];
// No individual FBO stop marks are mapped here. These two poses are expressly
// representative, inside the verified southern apron polygon way/19666764.
export const PARKED_BUSINESS_JETS=[
  {x:390,z:1135,heading:0,apronSourceId:'way/19666764',representative:true},
  {x:675,z:1110,heading:Math.PI,apronSourceId:'way/19666764',representative:true}
];
