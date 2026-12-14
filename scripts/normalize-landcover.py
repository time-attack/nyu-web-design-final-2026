"""Convert county categorical land cover into material regions; no photo texture."""
from pathlib import Path
from PIL import Image
import json,math
D=Path(__file__).resolve().parents[1]/'assets/geography'
im=Image.open(D/'landcover-mask.png');pixels=im.load();w,h=im.size
extent=json.load(open(D/'landcover-source.json'))['response']['extent']
x0=(extent['xmin']+118.404)*111320*math.cos(math.radians(33.9435));x1=(extent['xmax']+118.404)*111320*math.cos(math.radians(33.9435));z0=(33.9435-extent['ymax'])*111320;z1=(33.9435-extent['ymin'])*111320
# Preserve only confidently classified pixels, with 2x2 majority sampling.
classes={(192,255,160,255):1,(255,255,0,255):1,(128,82,0,255):2,(160,160,164,255):3,(0,0,0,255):4}
step=2;rows=[]
for y in range(0,h,step):
 row=[]
 for x in range(0,w,step):
  values=[classes.get(pixels[x+dx,y+dy],0) for dx,dy in [(0,0),(1,0),(0,1),(1,1)]];v=max(set(values),key=values.count);row.append(v if values.count(v)>=3 else 0)
 rows.append(row)
active={};rectangles=[]
for y,row in enumerate(rows):
 runs={};x=0
 while x<len(row):
  cls=row[x];end=x+1
  while end<len(row) and row[end]==cls:end+=1
  if cls:runs[(cls,x,end)]=True
  x=end
 for key,rect in active.items():
  if key not in runs:rectangles.append(rect)
 next_active={}
 for key in runs:
  if key in active:rect=active[key];rect[4]=y+1
  else:cls,a,b=key;rect=[cls,a,y,b,y+1]
  next_active[key]=rect
 active=next_active
rectangles+=active.values()
regions=[]
for cls,a,b,c,d in rectangles:
 xx=x0+a*step/w*(x1-x0);zz=z0+b*step/h*(z1-z0);ww=(c-a)*step/w*(x1-x0);dd=(d-b)*step/h*(z1-z0)
 # Airport pavement and landscaping retain the explicitly authored OSM layers.
 if xx<2300 and xx+ww>-3100 and zz<1350 and zz+dd>-1150:continue
 regions.append([cls,round(xx,2),round(zz,2),round(ww,2),round(dd,2)])
out={'source':'LARIAC7/LANDCOVER_2023/MapServer','classes':{'1':'Grass/shrubs and tall shrubs','2':'Bare soil','3':'Other paved','4':'Roads/railroads'},'method':'2x2 pixel majority (3 of 4 required), run rectangles merged vertically. Airport rectangle excluded to preserve current OSM/LAWA interpretation. Classification is not an as-built survey.','regions':regions}
(D/'ground-regions.json').write_text(json.dumps(out,separators=(',',':')));print(len(regions),'classified material rectangles')
