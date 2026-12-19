from pathlib import Path
import json,hashlib,zipfile,shutil,io
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
import argparse
parser=argparse.ArgumentParser(description="Rebuild P3b-3 HD assets from original Gemini sheets.")
parser.add_argument("originals",type=Path,help="Folder containing original IMG_*.webp")
parser.add_argument("art_zip",type=Path,help="Original ART-PROD-02 ZIP")
args=parser.parse_args()
p=Path(__file__).resolve().parent.parent
old=p
sha=lambda b:hashlib.sha256(b).hexdigest()
z=zipfile.ZipFile(args.art_zip)
meta=json.loads(z.read('management/素材対応・検証データ.json'))
src=args.originals
files={}; hashes={}
for f in src.glob('*.webp'):
 b=f.read_bytes();hashes[f.name]=sha(b);files[f.name]=Image.open(io.BytesIO(b)).convert('RGB');assert files[f.name].size==(1536,1536)
assert len(files)==38
assert all(hashes[a['source_file']]==a['source_sha256'] for a in meta['assets'])
out={}
def sprite(cell,old,size):
 a=np.asarray(cell).astype(np.int16);r,g,b=a.transpose(2,0,1)
 # Strong magenta key including holes in equipment and WebP fringe.
 key=(r>125)&(b>125)&(np.minimum(r,b)-g>45)&(abs(r-b)<115)
  # All original sprites use magenta matte. Trim disconnected flecks, keep meaningful separate components.
 fg=~key
 labels,n=ndi.label(fg);counts=np.bincount(labels.ravel());counts[0]=0
 fg=np.isin(labels,np.flatnonzero(counts>=max(12,counts.max()*.003)))
 # Remove remaining vivid key pixels on exterior edge, preserve interior details.
 edge=fg&ndi.binary_dilation(~fg,iterations=2)
 fg &= ~(edge&key)
 rgba=np.dstack([a.astype(np.uint8),fg.astype(np.uint8)*255])
 # Neutralize purple fringe at alpha border without affecting interior.
 fringe=fg&ndi.binary_dilation(~fg,iterations=2)&(np.minimum(r,b)-g>18)&(abs(r-b)<125)
 rgba[fringe,0]=np.minimum(r[fringe],g[fringe]+40);rgba[fringe,2]=np.minimum(b[fringe],g[fringe]+40)
 im=Image.fromarray(rgba,'RGBA');bbox=im.getbbox();assert bbox
 im=im.crop(bbox)
 # Match the approved 32px image's silhouette placement and dimensions, not the full cell.
 oldbox=old.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox()
 assert oldbox
 k=size/32; l,t,rr,bb=oldbox;dw=round((rr-l)*k);dh=round((bb-t)*k)
 scale=min(dw/im.width,dh/im.height);newsize=(max(1,round(im.width*scale)),max(1,round(im.height*scale)))
 im=im.resize(newsize,Image.Resampling.LANCZOS)
 canvas=Image.new('RGBA',(size,size));x=round((l+rr)*k/2-im.width/2);y=round(bb*k-im.height)
 canvas.alpha_composite(im,(x,y))
 return canvas,bbox
def tile(cell,a,size):
 c=a.get('tile_crop') or [0,0,384,384];im=cell.crop(c)
 if a.get('additional_tile_square_crop'):im=im.crop(a['additional_tile_square_crop'])
 elif a.get('additional_tile_crop_fraction'):im=im.crop(tuple(round(q*d) for q,d in zip(a['additional_tile_crop_fraction'],(im.width,im.height,im.width,im.height))))
 return im.resize((size,size),Image.Resampling.LANCZOS),c
for a in meta['assets']:
 k=a['asset_key'];category=a['category'];size=128 if category in ('hero','weapons','shields') else 64 if category in ('monsters','terrain','npcs_guards') or k=='common/water' else None
 if not size:continue
 c=a['source_cell']-1;cell=files[a['source_file']].crop((c%4*384,c//4*384,(c%4+1)*384,(c//4+1)*384))
 low=Image.open(old/a['target']).convert('RGBA')
 if a['processing']=='opaque_tile':im,bbox=tile(cell,a,size)
 else:im,bbox=sprite(cell,low,size)
 # Compare reduced HD to approved original: silhouette overlap or mean color agreement.
 ref=np.array(low);red=np.array(im.convert('RGBA').resize((32,32),Image.Resampling.BOX))
 if im.mode=='RGBA':
  aa=ref[:,:,3]>32;bb=red[:,:,3]>32
  iou=float((aa&bb).sum()/(aa|bb).sum());assert iou>.35,(k,iou)
  assert np.count_nonzero((np.minimum(np.asarray(im)[:,:,0],np.asarray(im)[:,:,2]).astype(int)-np.asarray(im)[:,:,1]>70)&(np.asarray(im)[:,:,3]>220))<size*size*.2,k
 else:
  iou=None
 path=f'assets/hd/{k}.webp';dest=p/path;dest.parent.mkdir(parents=True,exist_ok=True)
 im.save(dest,'WEBP',lossless=True,method=5)
 b=dest.read_bytes();check=Image.open(io.BytesIO(b));check.load();assert check.size==(size,size)
 out[k]={'path':path,'sha256':sha(b),'bytes':len(b),'id':a['id'],'size':size,'source_file':a['source_file'],'source_sha256':a['source_sha256'],'source_cell':a['source_cell'],'crop':list(bbox),'alpha_iou_32':round(iou,4) if iou is not None else None}
manifest=json.loads((old/'P3b-2_asset_manifest.json').read_text());manifest['hd']=out
(p/'P3b-3_asset_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('HD',len(out),'bytes',sum(a['bytes'] for a in out.values()))
