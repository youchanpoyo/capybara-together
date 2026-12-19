"""Incremental runtime generator: no HTML embedding, no image regeneration."""
import json,sys,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
from validate_data import load
from tools.cache_urls import stamp
def write_changed(path,text):
    data=text.encode('utf-8')
    if path.exists() and path.read_bytes()==data:return False
    path.write_bytes(data);return True
def build(root=ROOT,verify_art=False):
    data=load(root/'data')
    master=root/'capybara_master_v0.1.json'
    changed=[]
    if not master.exists() or json.loads(master.read_text(encoding='utf-8'))!=data:
        if write_changed(master,json.dumps(data,ensure_ascii=False,indent=2)+'\n'):changed.append(master.name)
    if write_changed(root/'js/master.generated.js','globalThis.CAPY_MASTER = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n'):changed.append('js/master.generated.js')
    art=json.loads((root/'P3b-3_asset_manifest.json').read_text(encoding='utf-8'))
    if verify_art:
        for group in art.values():
            for v in group.values():
                b=(root/v['path']).read_bytes()
                assert len(b)==v['bytes'] and hashlib.sha256(b).hexdigest()==v['sha256'],v['path']
    if write_changed(root/'js/art.generated.js','globalThis.CAPY_ART = '+json.dumps({group:{k:v['path'] for k,v in art[group].items()} for group in ('dots','details','title','hd')},separators=(',',':'))+';\n'):changed.append('js/art.generated.js')
    if stamp(root):changed.append('index.html')
    return art,changed
if __name__=='__main__':
    _,changed=build(verify_art='--verify-art' in sys.argv)
    print('Updated: '+', '.join(changed) if changed else 'No runtime files changed.')
