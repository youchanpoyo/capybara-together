"""Deterministic cache identifiers for public scripts, CSS and translation packs."""
from pathlib import Path
import argparse, hashlib, re
ROOT=Path(__file__).resolve().parent.parent
ASSET=re.compile(r'(src=")(js/[\w.-]+\.js)(?:\?v=[0-9a-f]{16})?(")|(href=")(style\.css)(?:\?v=[0-9a-f]{16})?(")')
META=re.compile(r'(<meta name="capybara-locale-revision" content=")[^"]*(">)')
CODES=("ja","en","ko","th","es","pt-BR")
def stamp(root=ROOT,check=False):
    index=root/"index.html"
    original=index.read_text(encoding="utf-8")
    def asset(m):
        a,b,c=m.group(1,2,3) if m.group(1) else m.group(4,5,6)
        return a+b+"?v="+hashlib.sha256((root/b).read_bytes()).hexdigest()[:16]+c
    result,n=ASSET.subn(asset,original)
    assert n>1 and n==len(re.findall(r'(?:src="js/|href="style\.css)',original)), "Unexpected script/style reference"
    h=hashlib.sha256()
    for code in CODES:
        h.update(code.encode()+b"\0"+hashlib.sha256((root/"locales"/(code+".json")).read_bytes()).digest())
    result,n=META.subn(lambda m:m[1]+h.hexdigest()[:16]+m[2],result)
    assert n==1, "Missing or duplicate locale revision"
    if check:
        assert original==result, "Cache identifiers stale; run python tools/build_runtime.py"
    elif original!=result:
        index.write_text(result,encoding="utf-8")
    return original!=result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--check",action="store_true");a=p.parse_args()
    stamp(check=a.check)
    print("PASS cache URL identifiers")
