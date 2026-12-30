# يشغّل كل اختبارات الواجهة بالترتيب، ويوقف عند أول فشل
import subprocess, sys, pathlib, os
d = pathlib.Path(__file__).resolve().parent
runs = [['ui_flow.py'], ['ui_edge.py'], ['ui_crawl.py', '1440'], ['ui_crawl.py', '390'], ['ui_monkey.py', '7', '250']]
for r in runs:
    print('==>', *r, flush=True)
    if subprocess.run([sys.executable, str(d / r[0]), *r[1:]], env={**os.environ, 'PYTHONIOENCODING': 'utf-8'}).returncode: sys.exit('FAILED ' + r[0])
print('ALL UI TESTS PASSED')
