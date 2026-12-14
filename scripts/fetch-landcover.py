"""Archive the county's categorical land-cover layer and its legend."""
from pathlib import Path
from urllib.request import urlopen,urlretrieve
from urllib.parse import urlencode
import json
D=Path(__file__).resolve().parents[1]/'assets/geography'
service='https://image.gis.lacounty.gov/image/rest/services/LARIAC7/LANDCOVER_2023/MapServer'
request=dict(f='json',bbox='-118.455,33.906,-118.350,33.980',bboxSR=4326,imageSR=4326,size='3600,2540',format='png32',transparent='true',layers='show:0,1')
result=json.load(urlopen(service+'/export?'+urlencode(request),timeout=120))
if 'href' not in result:raise RuntimeError(result)
urlretrieve(result['href'],D/'landcover-mask.png')
(D/'landcover-source.json').write_text(json.dumps({'service':service,'request':request,'response':result},indent=2))
(D/'landcover-legend.json').write_text(json.dumps(json.load(urlopen(service+'/legend?f=pjson')),indent=2))
