"""Update the checklist for the two approved changes: no row grip, and the added Motion choice."""
import sys
W=sys.argv[1]
def edit(f,pairs):
    s=open(W+'/qa/'+f,encoding='utf8').read()
    for a,c in pairs:
        assert a in s,(f,a); s=s.replace(a,c)
    open(W+'/qa/'+f,'w',encoding='utf8').write(s)
edit('checks-data.js',[
 ("'Drag a grip to move a row'","'Drag a row from its name to move it (no grip)'"),
 ("const g=await rs.nth(0).locator('.lg-dt-rgrip').boundingBox()","const g=await rs.nth(0).locator('.lg-dt-name').boundingBox()"),
 ("'A grip click opens Move: top, up, down, bottom, to group'","'Enter on the checkbox cell opens Move: top, up, down, bottom, to group'"),
 ("await row(h,1).locator('.lg-dt-rgrip').click();","await row(h,1).locator('.lg-dt-cs').focus();await h.p.keyboard.press('Enter');"),
 ("await r.locator('.lg-dt-rgrip').click();","await r.locator('.lg-dt-cs').focus();await h.p.keyboard.press('Enter');"),
 ("grips are always shown","the row menu button is always shown"),
 ("const g=await r.locator('.lg-dt-rgrip').evaluate(e=>+getComputedStyle(e).opacity);return (a==='sheet'&&g>.3)||a+g","const g=await r.locator('.lg-dt-rmenu').evaluate(e=>+getComputedStyle(e).opacity);return (a==='sheet'&&g>.3)||a+g"),
])
edit('checks-core.js',[("Pill,Squircle,Balanced","Pill,Squircle,Off,Calm,Lively,Balanced"),("n==='34,4'","n==='39,5'")])
