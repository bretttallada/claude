#!/bin/bash
# Build the shipped bundle: core + inputs + overlays + pickers + data (joined with newlines).
set -e
F=/tmp/claude-0/s/792485659336/scratchpad/final; SRC=$F/src; OUT=$F/project/components
for e in js css; do
  : > $OUT/bundle.$e.tmp
  first=1
  for p in core _src/inputs _src/overlays _src/pickers _src/data; do
    [ $first = 1 ] || printf '\n' >> $OUT/bundle.$e.tmp
    cat $SRC/$p.$e >> $OUT/bundle.$e.tmp; first=0
  done
  if grep -qiF '</script' $OUT/bundle.$e.tmp || grep -qF '<!--' $OUT/bundle.$e.tmp; then echo "FORBIDDEN sequence in bundle.$e"; rm $OUT/bundle.$e.tmp; exit 1; fi
  mv $OUT/bundle.$e.tmp $OUT/bundle.$e
done
node -e 'new Function(require("fs").readFileSync(process.argv[1],"utf8")); console.log("bundle.js syntax ok")' $OUT/bundle.js
node -e 'var s=require("fs").readFileSync(process.argv[1],"utf8"),d=0;for(var i=0;i<s.length;i++){if(s[i]=="{")d++;else if(s[i]=="}")d--;if(d<0)throw "brace underflow at "+i;} if(d)throw "unbalanced css braces "+d; console.log("bundle.css braces ok")' $OUT/bundle.css
wc -c $OUT/bundle.js $OUT/bundle.css
