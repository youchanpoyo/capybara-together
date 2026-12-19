"""Create/update a separate GitHub Pages directory (never uploads or runs Git).
Normal edits replace only differing bytes. Existing unrelated files are untouched.
"""
import sys,shutil,argparse
from pathlib import Path
from build_runtime import ROOT,build
FILES=['README.md','CHANGELOG.md','docs/RELEASE_NOTES.md','index.html','style.css','capybara_master_v0.1.json','P3b-3_asset_manifest.json','ART-HUB-01_asset_manifest.json','validate_data.py','tools/build_runtime.py','tools/cache_urls.py','GITHUB_PAGES_GUIDE.md','LANG_GUIDE.md','EDIT_GUIDE.md','locales_context.json','PLAY-01_locale_delta.json','VIEW-01_locale_delta.json','QA-01_locale_delta.json','LANG-03_locale_delta.json','LANG-03_supplements.json','tools/import_locales.py','tools/prepare_pages.py','tools/verify_pages.py','.nojekyll','.gitignore']
def run(dest):
    _,changed=build(ROOT,verify_art=True)
    dest=dest.resolve()
    if dest==ROOT or ROOT in dest.parents:raise ValueError('Use a separate directory outside source')
    dest.mkdir(parents=True,exist_ok=True)
    files=[ROOT/x for x in FILES]
    for group in ('js','data','assets','locales'):files.extend(p for p in (ROOT/group).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
    written=[]
    for p in sorted(files):
        relative=p.relative_to(ROOT);q=dest/relative;q.parent.mkdir(parents=True,exist_ok=True)
        if not q.exists() or q.read_bytes()!=p.read_bytes():shutil.copyfile(p,q);written.append(str(relative))
    print(f'{len(files)} managed files; {len(written)} changed, {len(files)-len(written)} unchanged.')
    for p in written[:10]:print('  '+p)
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('destination',type=Path);args=parser.parse_args();run(args.destination)
