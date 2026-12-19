"""Verify all static distribution paths at a local project-site subpath; no public bind."""
import sys,http.server,threading,urllib.request,pathlib,re,json,hashlib,concurrent.futures
root=pathlib.Path(sys.argv[1]).resolve()
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**k):super().__init__(*a,directory=str(root.parent),**k)
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/{root.name}/'
try:
    html=urllib.request.urlopen(url+'index.html').read().decode()
    refs=re.findall(r'(?:src|href)="([^"]+)"',html)
    assert all(not x.startswith(('/','http:','https:','data:')) for x in refs)
    m=json.loads((root/'P3b-3_asset_manifest.json').read_text());paths={v['path']:v['sha256'] for g in m.values() for v in g.values()}
    hub=json.loads((root/'ART-HUB-01_asset_manifest.json').read_text());paths.update({v["path"]:v["sha256"] for v in hub["assets"]})
    assert set(paths)=={p.relative_to(root).as_posix() for p in (root/"assets").rglob("*") if p.is_file()}
    all_paths={p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file() and "__pycache__" not in p.parts}
    def check(p):
        with urllib.request.urlopen(url+p,timeout=10) as r:
            data=r.read();assert r.status==200 and data==(root/p).read_bytes(),p
            if p in paths:assert hashlib.sha256(data).hexdigest()==paths[p]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e:list(e.map(check,all_paths))
    print(f'PASS: local subpath HTTP checked {len(all_paths)} paths including {len(paths)} exact asset bytes.')
    for ref in refs:
        with urllib.request.urlopen(url+ref,timeout=10) as r:assert r.read()==(root/ref.split('?',1)[0]).read_bytes(),ref
    print('Startup code/style/title payload:',sum((root/p.split('?',1)[0]).stat().st_size for p in set(refs))+len(html.encode()),'bytes (excluding lazy icons).')
finally:server.shutdown();server.server_close()
