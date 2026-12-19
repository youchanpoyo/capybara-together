"""Run selected current-contract checks. No network, no publication."""
import os
import subprocess
import sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent
def run(*args, env=None):
    subprocess.run(args, cwd=root, env=env, check=True)
run(sys.executable, 'validate_data.py')
run(sys.executable, 'build.py')
run(sys.executable, 'tools/cache_urls.py','--check')
run(sys.executable, 'tests/cache102_stamp.py')
for path in sorted((root/'tests').glob('*.test.cjs')):
    run('node', str(path))
run('node', 'tests/finalqa03_legacy.cjs')
env = dict(os.environ, CAPY_SPLIT_ROOT=str(root))
for name in ('imp02_ui.test.cjs','imp03_ui.test.cjs','finalqa03_ui.test.cjs','hotfix101_ui.test.cjs'):
    run('node', 'tests/'+name, env=env)
print('Release test suite passed.')
