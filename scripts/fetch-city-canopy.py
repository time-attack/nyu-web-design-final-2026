"""Download classified canopy data, not a photographic ground texture."""
from pathlib import Path
from urllib.request import urlopen,urlretrieve
from urllib.parse import urlencode
import json
root=Path(__file__).resolve().parents[1]/'assets/geography'
service='https://image.gis.lacounty.gov/image/rest/services/LARIAC7/TREE_CANOPY_2023/ImageServer'
params=dict(f='json',bbox='-118.455,33.906,-118.350,33.980',bboxSR=4326,imageSR=4326,size='3800,3200',format='png32',interpolation='RSP_NearestNeighbor',adjustAspectRatio='false')
metadata=json.load(urlopen(service+'/exportImage?'+urlencode(params),timeout=120))
if 'href' not in metadata:raise RuntimeError(metadata)
urlretrieve(metadata['href'],root/'canopy-mask.png')
(root/'canopy-source.json').write_text(json.dumps({'service':service,'request':params,'response':metadata},indent=2))
