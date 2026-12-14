from pathlib import Path
from urllib.request import urlopen
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[1]/'assets/geography'
cells=[]
for region,ys in [('north',[33.949,33.959,33.969]),('south',[33.908,33.918])]:
 for iy,y in enumerate(ys):
  for ix,x in enumerate([-118.450,-118.430,-118.410,-118.390]):cells.append((f'{region}-{ix}-{iy}',x,y,x+.02,y+.01))
def get(c):
 name,x0,y0,x1,y1=c;p=root/f'city-{name}-osm.xml'
 if p.exists() and p.stat().st_size>300:return
 try:
  u=f'https://api.openstreetmap.org/api/0.6/map?bbox={x0:.3f},{y0:.3f},{x1:.3f},{y1:.3f}'
  with urlopen(u,timeout=50) as r:data=r.read()
  p.write_bytes(data);print(name,len(data),flush=True)
 except Exception as e:print(name,str(e),flush=True)
with ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(get,cells))
