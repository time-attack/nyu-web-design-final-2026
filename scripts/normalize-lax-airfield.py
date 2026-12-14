"""Normalize the same public OSM extracts into a reproducible airfield graph."""
import json, math, pathlib, xml.etree.ElementTree as ET
root=pathlib.Path(__file__).resolve().parents[1]
data_dir=root/'assets/geography'
nodes,ways={},{}
for file in sorted(data_dir.glob('lax-detail*osm-raw.xml')):
    osm=ET.parse(file).getroot()
    for n in osm.findall('node'):
        nodes[n.attrib['id']]=[round((float(n.attrib['lon'])+118.404)*111320*math.cos(math.radians(33.9435)),2),round((33.9435-float(n.attrib['lat']))*111320,2)]
    for w in osm.findall('way'):
        tags={t.attrib['k']:t.attrib['v'] for t in w.findall('tag')}
        if tags.get('aeroway') in ('runway','taxiway'):ways[w.attrib['id']]={'tags':tags,'nodes':[n.attrib['ref'] for n in w.findall('nd')]}
features=[]
for id,w in ways.items():
    if not all(n in nodes for n in w['nodes']):continue
    p=[v for n in w['nodes'] for v in nodes[n]]
    features.append({'id':'way/'+id,'kind':w['tags']['aeroway'],'tags':w['tags'],'p':p})
sources=json.loads((data_dir/'lax-details.json').read_text())['sources']
(data_dir/'lax-airfield.json').write_text(json.dumps({'origin':{'lat':33.9435,'lon':-118.404},'units':'metres, east +X, south +Z','sources':sources,'features':features},separators=(',',':'))+'\n')
print(len(features),'mapped airfield ways')
f=next(f for f in features if f['id']=='way/666526457');print('25L endpoints',f['p'][:2],f['p'][-2:])
