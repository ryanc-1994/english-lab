#!/usr/bin/env bash
set -eu
cd "${ENLAB_DIR:-$HOME/enlab}"
python3 - "$@" <<'PY'
import fcntl, os, re, sys, tempfile, zipfile
from pathlib import Path

lock = open('.publish.lock','a')
fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
site = Path('site')
(site/'releases').mkdir(parents=True, exist_ok=True)
current, previous = site/'current', site/'previous'

def switch(link, target):
    tmp = site/('.'+link.name)
    tmp.unlink(missing_ok=True)
    tmp.symlink_to(target)
    tmp.replace(link)

if len(sys.argv)==3 and sys.argv[1]=='publish' and re.fullmatch('[0-9a-f]{40}',sys.argv[2]):
    sha = sys.argv[2]
    target = 'releases/'+sha
    dest = site/target
    with tempfile.TemporaryDirectory(dir='.') as work:
        stage = Path(work)/'new'
        stage.mkdir()
        with zipfile.ZipFile(Path.cwd().parent/(sha+'.zip')) as z:
            names=z.namelist()
            if not {'index.html','app.js','home.css'} <= set(names) or len(names)!=len(set(names)):
                sys.exit('不完整或重复的发布文件')
            for name in names:
                if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*[.](html|js|css|json|txt|ttf|webp)',name):
                    sys.exit('非静态包文件: '+name)
            z.extractall(stage)
            for path in re.findall(r'(?:src|href)="([^"?#]+)',(stage/'index.html').read_text()):
                if path not in names: sys.exit('缺少资源: '+path)
        (stage/'version.txt').write_text(sha+'\n')
        stage.chmod(0o755)
        for p in stage.iterdir(): p.chmod(0o644)
        if dest.exists():
            def contents(folder): return {p.name:p.read_bytes() for p in folder.iterdir()}
            if contents(stage)!=contents(dest): sys.exit('同一提交的文件不同，停止发布')
        else:
            stage.rename(dest)
elif sys.argv[1:]==['rollback'] and previous.is_symlink() and (previous/'index.html').is_file():
    target = os.readlink(previous)
else:
    sys.exit('请指定 publish <完整 SHA> 或 rollback（需要上一版本）')
if not current.is_symlink() or os.readlink(current)!=target:
    if current.is_symlink(): switch(previous,os.readlink(current))
    switch(current,target)
print('当前版本:',target)
PY
