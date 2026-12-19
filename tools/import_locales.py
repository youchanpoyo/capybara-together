"""Validate and install Gemini's translation ZIP; only locale files are changed."""
import json,re,sys,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
CODES=('en','ko','th','es','pt-BR')
MAX=2*1024*1024
PARTICLES={"text.de77c92e70001383":"は","text.e3b21956ce958d25":"が"}
def unique(pairs):
    obj={}
    for k,v in pairs:
        if k in obj:raise ValueError('duplicate key: '+k)
        obj[k]=v
    return obj
def decode(raw):
    v=json.loads(raw.decode('utf-8-sig'),object_pairs_hook=unique)
    if not isinstance(v,dict):raise ValueError('Expected object')
    return v
def variables(value):return sorted(re.findall(r'\{p\d+\}',value))
def install(filename):
    ja=decode((ROOT/'locales/ja.json').read_bytes())
    expected={c+'.json' for c in CODES}
    optional=set()
    for delta in [ROOT/'PLAY-01_locale_delta.json',ROOT/'VIEW-01_locale_delta.json',ROOT/'QA-01_locale_delta.json',ROOT/'LANG-03_locale_delta.json']:
        if delta.exists():optional.update(decode(delta.read_bytes()))
    if not optional<=set(ja):raise ValueError('Unknown optional delta ID')
    supplements_path=ROOT/"LANG-03_supplements.json"
    supplements=decode(supplements_path.read_bytes()) if supplements_path.exists() else {}
    pending={}
    ready={}
    with zipfile.ZipFile(filename) as z:
        names=z.namelist()
        if set(names)!=expected or len(names)!=len(expected):raise ValueError('Expected exactly: '+', '.join(sorted(expected)))
        for name in names:
            if z.getinfo(name).file_size>MAX:raise ValueError(name+': exceeds 2 MiB')
            d=decode(z.read(name))
            missing=set(ja)-set(d);extra=set(d)-set(ja)
            if missing-optional or extra:raise ValueError(name+': missing '+str(len(missing-optional))+' required / extra '+str(len(extra))+' IDs')
            for k,v in supplements.get(name.removesuffix(".json"),{}).items():
                if k not in optional:raise ValueError("Supplement must be an optional delta ID: "+k)
                if k in missing:d[k]=v
            missing=set(ja)-set(d)
            if missing:pending[name]=sorted(missing)
            for k,v in d.items():
                if not isinstance(v,str) or (not v.strip() and not (v==" " and PARTICLES.get(k)==ja[k])) or variables(v)!=variables(ja[k]):raise ValueError(name+': invalid text/placeholders at '+k)
            ready[name]=json.dumps(d,ensure_ascii=False,indent=2)+'\n'
    for name,text in ready.items():
        p=ROOT/'locales'/name
        if not p.exists() or p.read_text(encoding='utf-8')!=text:p.write_text(text,encoding='utf-8')
    print('Installed',len(ready),'language files. No game code/data changed.')
    for name,ids in pending.items():print(name+': '+str(len(ids))+' optional strings pending; Japanese fallback.')
if __name__=='__main__':install(sys.argv[1])
