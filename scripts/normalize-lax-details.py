"""Normalize official OpenStreetMap map-API extracts without inventing geometry."""
from pathlib import Path
import xml.etree.ElementTree as ET
import math, json
from collections import Counter
from datetime import datetime, timezone

ROOT=Path(__file__).resolve().parent.parent
ORIGIN={'lat':33.9435,'lon':-118.404}
MX=111320*math.cos(math.radians(ORIGIN['lat']))
SOURCES=[
 {'file':'lax-detail-osm-raw.xml','url':'https://api.openstreetmap.org/api/0.6/map?bbox=-118.422,33.936,-118.392,33.949'},
 {'file':'lax-detail-east-osm-raw.xml','url':'https://api.openstreetmap.org/api/0.6/map?bbox=-118.392,33.929,-118.373,33.946'},
 {'file':'lax-detail-west-osm-raw.xml','url':'https://api.openstreetmap.org/api/0.6/map?bbox=-118.450,33.930,-118.422,33.956'},
 {'file':'lax-detail-south-osm-raw.xml','url':'https://api.openstreetmap.org/api/0.6/map?bbox=-118.422,33.927,-118.392,33.936'},
]
def project(lon,lat):return [round((lon-ORIGIN['lon'])*MX,2),round((ORIGIN['lat']-lat)*111320,2)]
elements={}
for source in SOURCES:
 path=ROOT/'assets/geography'/source['file']
 if path.exists():
  source['retrievedAtUtc']=datetime.fromtimestamp(path.stat().st_mtime,timezone.utc).isoformat()
  for e in ET.parse(path).getroot():
   if e.tag in ('node','way','relation'):elements[(e.tag,e.attrib['id'])]=e
nodes={k[1]:project(float(e.attrib['lon']),float(e.attrib['lat'])) for k,e in elements.items() if k[0]=='node'}
ways={k[1]:[nodes[n.attrib['ref']] for n in e.findall('nd') if n.attrib['ref'] in nodes] for k,e in elements.items() if k[0]=='way'}
def classify(t):
 a=t.get('aeroway')
 if a in ['gate','parking_position','holding_position','jet_bridge','apron','terminal','hangar','taxilane']:return a
 if t.get('amenity')=='parking':return 'parking'
 if t.get('natural') in ['tree','tree_row','scrub','sand','scree','beach','water','wetland']:return t['natural']
 if t.get('landuse') in ['grass','forest','construction','meadow']:return t['landuse']
 if t.get('leisure')=='garden':return 'garden'
 if t.get('highway')=='street_lamp':return 'street_lamp'
 if t.get('man_made') in ['storage_tank','pylon','tower']:return t['man_made']
 if t.get('railway') in ['monorail','station','platform']:return t['railway']
 if t.get('building:part'):return 'building_part'
 if t.get('barrier') in ['fence','wall','retaining_wall','kerb','hedge','guard_rail']:return t['barrier']
 if t.get('bridge') and (t.get('highway') or t.get('man_made')=='bridge'):return 'bridge'
 if t.get('building') in ['roof','train_station','fire_station','service','construction']:return 'building_'+t['building']
 return None
features=[]
for (typ,id),e in elements.items():
 tags={t.attrib['k']:t.attrib['v'] for t in e.findall('tag')};kind=classify(tags)
 if not kind:continue
 if typ=='node':paths=[[nodes[id]]]
 elif typ=='way':paths=[ways[id]]
 else:paths=[ways[m.attrib['ref']] for m in e.findall('member') if m.attrib['type']=='way' and m.attrib['ref'] in ways and m.attrib.get('role') in ('outer','')]
 paths=[p for p in paths if p]
 if not paths:continue
 # Join relation fragments by matching verified node coordinates.
 if typ=='relation':
  joined=[]
  while paths:
   p=paths.pop(0);changed=True
   while changed:
    changed=False
    for i,q in enumerate(paths):
     if p[-1]==q[0]:p+=q[1:]
     elif p[-1]==q[-1]:p+=list(reversed(q[:-1]))
     elif p[0]==q[-1]:p=q[:-1]+p
     elif p[0]==q[0]:p=list(reversed(q[1:]))+p
     else:continue
     paths.pop(i);changed=True;break
   joined.append(p)
  paths=joined
 for part,points in enumerate(paths):
  if not points:continue
  f={'id':f'{typ}/{id}','kind':kind,'tags':tags,'p':[v for pt in points for v in pt],'closed':len(points)>2 and points[0]==points[-1]}
  if len(paths)>1:f['part']=part
  if typ=='relation' and len(paths)==1:
   holes=[ways[m.attrib['ref']] for m in e.findall('member') if m.attrib['type']=='way' and m.attrib['ref'] in ways and m.attrib.get('role')=='inner']
   # Preserve individually closed source inner rings without fabricating joins.
   holes=[h for h in holes if len(h)>2 and h[0]==h[-1]]
   if holes:f['holes']=[[v for pt in h for v in pt] for h in holes]
  if typ=='relation' and id=='19971540':
   f['currentStatus']='construction'
   f['statusSource']='https://www.lawa.org/sites/lawa/files/2026-02/ASM%202026.02.pdf (ASM 2026 v8, effective 2026-12-03)'
  if kind=='pylon':f['excludeFromCurrentScene']=True;f['exclusionReason']='LAWA announced removal of the gateway pylon ring; OSM presence alone does not verify current installation.'
  features.append(f)
result={'schemaVersion':1,'origin':ORIGIN,'units':'metres; east +X, south +Z','projection':{'x':'(longitude - origin.lon) * 111320 * cos(origin.lat in radians)','z':'(origin.lat - latitude) * 111320'},'normalizedAtUtc':datetime.now(timezone.utc).isoformat(),'attribution':'© OpenStreetMap contributors, ODbL 1.0','sources':SOURCES,'features':features,'notes':['Geometry and tags are copied from official OpenStreetMap API responses; they are not surveyed/as-built guarantees.','No heights, colors, equipment dimensions or decorative positions have been fabricated. Missing dimensions must remain documented interpretations.','Relations are joined using matching source-node coordinates; retain closed=false for incomplete rings.','Pylons are explicitly excluded pending evidence of their current installation.']}
out=ROOT/'assets/geography/lax-details.json';out.write_text(json.dumps(result,separators=(',',':')))
print(len(features),Counter(f['kind'] for f in features),out.stat().st_size)
