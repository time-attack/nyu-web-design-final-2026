"""Normalize mapped land cover and sample LA County's 2023 classified canopy."""
import json,math,xml.etree.ElementTree as ET
from pathlib import Path
from collections import Counter,defaultdict
from PIL import Image
ROOT=Path(__file__).resolve().parents[1];D=ROOT/'assets/geography';lat=33.9435;lon=-118.404
project=lambda x,y:[round((x-lon)*111320*math.cos(math.radians(lat)),2),round((lat-y)*111320,2)]
features={}
for file in list(D.glob('city-*-osm.xml'))+list(D.glob('lax-detail*raw.xml')):
 root=ET.parse(file).getroot();nodes={n.attrib['id']:project(float(n.attrib['lon']),float(n.attrib['lat'])) for n in root.findall('node')}
 for w in root.findall('way'):
  t={a.attrib['k']:a.attrib['v'] for a in w.findall('tag')};kind=None
  if t.get('landuse') in ['residential','commercial','retail','industrial','grass','forest','meadow','recreation_ground']:kind=t['landuse']
  if t.get('leisure') in ['park','garden','golf_course','pitch','playground']:kind=t['leisure']
  if t.get('natural') in ['wood','scrub','water']:kind=t['natural']
  if t.get('amenity')=='parking' and t.get('parking') not in ['multi-storey','underground']:kind='parking'
  refs=[a.attrib['ref'] for a in w.findall('nd')]
  if not kind or len(refs)<4 or refs[0]!=refs[-1] or any(a not in nodes for a in refs):continue
  p=[v for ref in refs for v in nodes[ref]]
  if max(p[::2])-min(p[::2])>10000 or max(p[1::2])-min(p[1::2])>10000:continue
  features[w.attrib['id']]={'id':'way/'+w.attrib['id'],'kind':kind,'tags':t,'p':p}
out={'source':'OpenStreetMap API extracts archived beside this file','attribution':'© OpenStreetMap contributors, ODbL 1.0','origin':{'lat':lat,'lon':lon},'features':list(features.values())}
(D/'city-landcover.json').write_text(json.dumps(out,separators=(',',':')))
print('landcover',len(features),Counter(f['kind'] for f in features.values()))
# Exclude canopy pixels over measured building footprints, which can otherwise
# be roof/shadow classification artifacts. Trees represent sampled canopy, not
# surveyed trunks; species and dimensions are artistic interpretations.
bins=defaultdict(list)
for b in json.load(open(D/'buildings.json'))['buildings']:
 p=b['rings'][0]
 for x in range(math.floor(min(p[::2])/100),math.floor(max(p[::2])/100)+1):
  for z in range(math.floor(min(p[1::2])/100),math.floor(max(p[1::2])/100)+1):bins[x,z].append(p)
def inside(x,z,p):
 result=False;j=len(p)-2
 for i in range(0,len(p),2):
  if (p[i+1]>z)!=(p[j+1]>z) and x<(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1])+p[i]:result=not result
  j=i
 return result
im=Image.open(D/'canopy-mask.png');pix=im.load();w,h=im.size;trees=[]
for iy in range(3,h-3,4):
 for ix in range(3,w-3,4):
  if not pix[ix,iy][3] or sum(pix[ix+dx,iy+dy][3]>0 for dx in [-1,0,1] for dy in [-1,0,1])<6:continue
  x,z=project(-118.455+(ix+.5)/w*.105,33.980-(iy+.5)/h*.074)
  if any(inside(x,z,p) for p in bins[math.floor(x/100),math.floor(z/100)]):continue
  r=2.7+sum(pix[ix+dx,iy+dy][3]>0 for dx,dy in [(-3,0),(3,0),(0,-3),(0,3)])*.55
  trees.append([x,z,round(r,1)])
canopy={'source':'https://image.gis.lacounty.gov/image/rest/services/LARIAC7/TREE_CANOPY_2023/ImageServer','sourceYear':2023,'extent':[-118.455,33.906,-118.350,33.980],'method':'Nearest-neighbor classified canopy mask sampled every four pixels; at least six of nine neighboring pixels must be canopy; building footprints excluded. Sample points represent canopy clusters, not surveyed tree trunks. Species, height, crown shape and color are interpreted.','trees':trees}
(D/'city-canopy.json').write_text(json.dumps(canopy,separators=(',',':')));print('canopy clusters',len(trees))
