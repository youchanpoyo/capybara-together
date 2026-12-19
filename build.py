"""Build standalone preview and runtime data from the canonical master JSON."""
import json, re, base64, hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
from tools.build_runtime import build
art,_=build(p,verify_art=True)
html=re.sub(r"\?v=[0-9a-f]{16}(?=\")","",(p/'index.html').read_text()).replace('<link rel="preload" as="image" href="assets/title/background.png">','').replace('<script defer src=','<script src=')
# Standalone is a separate test artifact; production keeps original relative files.
inline={k:'data:image/png;base64,'+base64.b64encode((p/v['path']).read_bytes()).decode() for group in ('dots','title') for k,v in art[group].items()}
hd={k:'data:image/webp;base64,'+base64.b64encode((p/v['path']).read_bytes()).decode() for k,v in art['hd'].items()}
details={k:'data:image/webp;base64,'+base64.b64encode((p/v['path']).read_bytes()).decode() for k,v in art['details'].items()}
html=html.replace('<script src="js/art.generated.js"></script>','<script>globalThis.CAPY_DOT_INLINE = '+json.dumps(inline,separators=(',',':'))+';globalThis.CAPY_DETAIL_INLINE = '+json.dumps(details,separators=(',',':'))+';globalThis.CAPY_HD_INLINE = '+json.dumps(hd,separators=(',',':'))+';</script><script src="js/art.generated.js"></script>')
hub={str(f.relative_to(p/'assets/hub').with_suffix('')):'data:image/webp;base64,'+base64.b64encode(f.read_bytes()).decode() for f in (p/'assets/hub').rglob('*.webp')}
html=html.replace('<script src="js/hub-ui.js"></script>','<script>globalThis.CAPY_HUB_INLINE='+json.dumps(hub,separators=(',',':'))+';</script><script src="js/hub-ui.js"></script>')
packs={f.stem:f.read_text(encoding="utf-8") for f in (p/'locales').glob('*.json')}
html=html.replace('<script src="js/i18n.js"></script>','<script>globalThis.CAPY_LOCALE_INLINE='+json.dumps(packs,ensure_ascii=False).replace('<',r'\u003c')+';</script><script src="js/i18n.js"></script>')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+(p/'style.css').read_text()+'\n</style>')
for name in re.findall(r'<script src="js/([^"]+)\.js"></script>',html):
    html=html.replace(f'<script src="js/{name}.js"></script>','<script>\n'+(p/f'js/{name}.js').read_text().replace('</script','<\\/script')+'\n</script>')
(p/'capybara_LANG_preview.html').write_text(html,encoding='utf-8')
