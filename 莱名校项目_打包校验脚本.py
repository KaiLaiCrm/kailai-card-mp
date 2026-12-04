# -*- coding: utf-8 -*-
"""
莱名校/销售名片小程序 · 打包 + 校验脚本
用法：python 莱名校项目_打包校验脚本.py
产出（在 F:\_tmp\ 下）：
  <项目名>_pack.zip       完整源码包
  <项目名>_manifest.json  文件清单 + 每文件 SHA256
排除：node_modules / dist / .git 等可重建目录；其余源码/配置/资源/隐藏文件全保留。
"""
import os, json, hashlib, zipfile, io
from datetime import datetime

ROOT = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.basename(ROOT.rstrip(os.sep))
OUT_DIR = r"F:\_tmp"
os.makedirs(OUT_DIR, exist_ok=True)

EXCLUDE_DIRS = {'node_modules', 'dist', '.git', '.svn', '__pycache__', '.DS_Store'}
ZIP_PATH = os.path.join(OUT_DIR, PROJ + '_pack.zip')
MANIFEST_PATH = os.path.join(OUT_DIR, PROJ + '_manifest.json')

def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

files = []
for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
    for fn in filenames:
        full = os.path.join(dirpath, fn)
        rel = os.path.relpath(full, ROOT).replace('\\', '/')
        # 跳过产出物自身（若在工程内）
        if rel.endswith('_pack.zip') or rel.endswith('_manifest.json'):
            continue
        files.append((rel, full))

files.sort(key=lambda x: x[0])

manifest = {
    'project': PROJ,
    'generated_at': datetime.now().isoformat(timespec='seconds'),
    'root_hint': '原生微信小程序（app.json + pages/ + components/ + utils/ + images/），无 package.json',
    'total_files': len(files),
    'total_bytes': sum(os.path.getsize(f) for _, f in files),
    'exclude_dirs': sorted(EXCLUDE_DIRS),
    'files': []
}

with zipfile.ZipFile(ZIP_PATH, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for rel, full in files:
        z.write(full, PROJ + '/' + rel)
        manifest['files'].append({
            'path': rel,
            'size': os.path.getsize(full),
            'sha256': sha256(full)
        })

with io.open(MANIFEST_PATH, 'w', encoding='utf-8', newline='') as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)

print('PROJECT:', PROJ)
print('FILES:', manifest['total_files'])
print('BYTES:', manifest['total_bytes'])
print('ZIP:', ZIP_PATH, os.path.getsize(ZIP_PATH), 'bytes')
print('MANIFEST:', MANIFEST_PATH, os.path.getsize(MANIFEST_PATH), 'bytes')

# 关键文件自检
must = ['app.json', 'app.js', 'app.wxss', 'project.config.json', 'pages/parent/home/index.wxml',
        'pages/student/report/index.js', 'utils/parent-view-data.js']
missing = [m for m in must if not any(x['path'] == m for x in manifest['files'])]
print('MUST-HAVE MISSING:', missing if missing else 'NONE')
