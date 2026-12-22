import sys
W=sys.argv[1];b=open(W+'/components/bundle.js',encoding='utf8').read()
def rep(a,c,n=1):
    global b
    assert b.count(a)==1,(b.count(a),a[:90]); b=b.replace(a,c)
# --- cove light + squircle bars in the shader
rep("float ty=uBX[i].y;","float ty=uBX[i].y;bool sq=ty>7.5;if(sq)ty-=8.;")
rep("float d=sdb(bp,uB[i].zw,uBX[i].x);","float d=sq?sds(bp,uB[i].zw,uBX[i].x):sdb(bp,uB[i].zw,uBX[i].x);")
rep("if(ty>1.5){}else if(ty>.5){","""if(ty>2.5){float hh=uB[i].w;float v=clamp(bp.y/hh,-1.,1.);float lv=uBC[i].a;float e=max(-d,0.)/s;float wall=1.-smoothstep(1.1,2.3,e);float tw=wall*smoothstep(-.1,-.75,v),bw=wall*smoothstep(.1,.75,v);float lipT=1.-smoothstep(.35,.95,e);float fl=.5+.5*v;fl=fl*fl*(3.-2.*fl);',
    '  if(lv<.001){if(uLM>.5){c=mix(c,c*(.80+.11*fl)*(1.-.24*tw),a);c=mix(c,vec3(1.),a*bw*.75);}else{c=mix(c,c*(.18+.34*fl)*(1.-.75*tw)+vec3(.034)*bw,a);}}',
    '  else if(uLM>.5){vec3 q=uBC[i].rgb;vec3 k=mix(c*.86,mix(q*q*.9,mix(q,vec3(1.),.22),fl),.3+.7*lv);k*=1.-.38*tw;k=mix(k,vec3(1.),.7*bw);c=mix(c,k,a);}',
    '  else{vec3 q=uBC[i].rgb;vec3 k=mix(q*q*.46,q*1.2,fl);k*=1.-.72*tw;k+=mix(q,vec3(1.),.35)*.75*bw;c=mix(c,k*(.2+1.05*lv),a);}}',
    ' else if(ty>1.5){}else if(ty>.5){""")
# slider knob: one clear lens, bend limited so it never folds the groove into an inner shape
rep("float D=disp(hs,ior);","bool sk=uSC[i].w>7.5;float D=disp(hs,ior);if(sk)D=D/(1.+abs(D)/(.08*s));")
rep("float B=bev(i);float x=clamp(-d/B","float B=bev(i);if(uSC[i].w>7.5)B=min(B,2.4*s);float x=clamp(-d/B")
rep("float mk=mag/","if(sk){fr*=.15;Db=Db/(1.+abs(Db)/(.08*s));Dr=Dr/(1.+abs(Dr)/(.08*s));}float mk=mag/")
rep("(kn === 'knob' ? 4 : 0)]","(kn === 'knob' ? (n.classList.contains('lg-slider-thumb') ? 12 : 4) : 0)]")
rep("float nk=1.-.5*L.cov;","float nk=1.-.5*L.cov;if(sk){nk*=.22;rimK*=uLM>.5?.3:.25;}")
rep("float ds=sd(i,cp-vec2(0.,9.*s));c*=(1.-k*exp(","float ds=sd(i,cp-vec2(0.,9.*s));c*=(1.-k*(uSC[i].w>15.5?.35:1.)*exp(")
rep("var mg = Math.min(0.6, numP(d.litMagnify","var sf = n.classList.contains('lg-slider-thumb') ? (parseFloat(getComputedStyle(n).getPropertyValue('--lg-full')) || 0) : -1;\n        var mg = (function (m) { return sf < 0 ? m : Math.max(0, 0.2 + (m - 0.5) * 0.6 + 0 * sf); })(Math.min(0.6, numP(d.litMagnify")
rep("kind[2] * q.magnify / 0.06))","kind[2] * q.magnify / 0.06)))")
rep("n.getAttribute('data-lit-bar') === 'emit' ? 1 : 0]","((n.getAttribute('data-lit-bar') === 'emit' ? (n.classList.contains('lg-slider-fill') ? 3 : 1) : n.classList.contains('lg-slider-rail') ? 3 : 0) + (P.shape === 'squircle' ? 8 : 0))]")
rep("|| [0.5, 0.5, 0.5, 1];\n        B.set","|| [0.5, 0.5, 0.5, 1]; if (n.classList.contains('lg-slider-rail')) { c = [1, 1, 1, 0]; } if (n.classList.contains('lg-slider-fill')) { c = c.slice(); var lvl = parseFloat(getComputedStyle(n).getPropertyValue('--lg-dim')); c[3] = isFinite(lvl) ? lvl : 1; }\n        B.set")
open(W+'/components/bundle.js','w',encoding='utf8').write(b)
c=open(W+'/components/bundle.css',encoding='utf8').read()
open(W+'/components/bundle.css','w',encoding='utf8').write(c+open(sys.argv[2],encoding='utf8').read())
