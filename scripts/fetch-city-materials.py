"""Fetch reusable CC0 material maps; no aerial map imagery is displayed."""
from pathlib import Path
from urllib.request import urlopen,Request
from concurrent.futures import ThreadPoolExecutor
import json
root=Path(__file__).resolve().parents[1]/'assets/materials';root.mkdir(exist_ok=True)
assets={'asphalt':'asphalt_04','concrete':'concrete_pavement_03','grass':'grass_ground','soil':'sparse_grass','plaster':'white_plaster_rough_01','roof':'clay_roof_tiles_02','gravel':'gravel_floor'}
def get(url):
 with urlopen(Request(url,headers={'User-Agent':'FlyingResume local asset preparation'}),timeout=45) as r:return r.read()
def task(item):
 name,id=item
 old=json.loads((root/'sources.json').read_text()) if (root/'sources.json').exists() else {}
 if name in old and old[name]['id']==id and all((root/f'{name}-{c}.jpg').exists() for c in ['color','normal','roughness']):return name,old[name]
 metadata=json.loads(get('https://api.polyhaven.com/files/'+id));record={'id':id,'license':'CC0','page':'https://polyhaven.com/a/'+id,'files':{}}
 for key,channel in [('Diffuse','color'),('nor_gl','normal'),('Rough','roughness')]:
  entry=metadata.get(key,{}).get('1k',{}).get('jpg')
  if not entry:continue
  file=root/(name+'-'+channel+'.jpg');file.write_bytes(get(entry['url']));record['files'][channel]={'path':file.name,'url':entry['url'],'md5':entry['md5']}
 print(name,'complete',flush=True);return name,record
with ThreadPoolExecutor(max_workers=4) as pool:records=dict(pool.map(task,assets.items()))
(root/'sources.json').write_text(json.dumps(records,indent=2))
