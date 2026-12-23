#!/bin/sh
# run.sh <artifact-root-v122> <workdir>: patch a copy, then run the builder checks
set -e; here=$(cd "$(dirname "$0")" && pwd); rm -rf "$2/build"; cp -r "$1" "$2/build"; rm -rf "$2/build/mock"
python3 -I "$here/patch.py" "$2/build"; node --check "$2/build/components/bundle.js"
python3 -I - "$2/build" <<'P'
import sys,pathlib
r=pathlib.Path(sys.argv[1]); p=(r/'components/Playground/preview.html').read_text()
(r/'test.html').write_text('<!DOCTYPE html><html data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="components/bundle.css"><style>html,body{margin:0}body{background:var(--background);color:var(--foreground);font-family:var(--font-sans);overflow-x:hidden}</style></head><body><script src="components/bundle.js"></script><script>LitquidGlass.configure({effects:"full"},undefined,{persist:false})</script>'+p+'</body></html>')
P
(cd "$2/build" && python3 -I -m http.server 8779 --bind 127.0.0.1 >/dev/null 2>&1) & sleep 1
timeout 380 node "$here/test.js" "$2"; r=$?; pkill -f "http.server 8779"; exit $r
