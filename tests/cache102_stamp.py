from pathlib import Path
from tempfile import TemporaryDirectory
import sys,shutil,re
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from tools.cache_urls import stamp,ROOT
with TemporaryDirectory() as t:
    p=Path(t)
    for name in ["js","locales"]:shutil.copytree(ROOT/name,p/name)
    for name in ["index.html","style.css"]:shutil.copyfile(ROOT/name,p/name)
    stamp(p,check=True)
    assert not stamp(p)
    url=lambda s:re.search(r'src="(js/ui\.js\?v=[0-9a-f]{16})"',s)[1]
    loc=lambda s:re.search(r'name="capybara-locale-revision" content="([^"]+)"',s)[1]
    old=(p/"index.html").read_text()
    (p/"js/ui.js").write_text((p/"js/ui.js").read_text()+"\n// cache test\n")
    assert stamp(p)
    new=(p/"index.html").read_text()
    assert url(old)!=url(new) and loc(old)==loc(new)
    (p/"locales/en.json").write_text((p/"locales/en.json").read_text()+"\n")
    assert stamp(p)
    latest=(p/"index.html").read_text()
    assert url(new)==url(latest) and loc(new)!=loc(latest)
    (p/"style.css").write_text((p/"style.css").read_text()+"\n")
    assert stamp(p)
    assert not stamp(p)
    stamp(p,check=True)
print("PASS deterministic cache identifiers: JS, CSS and locale changes")
