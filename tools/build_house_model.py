#!/usr/bin/env python3
"""Build a FrameCraft JSON model from the checked Stage1/Stage2 first-floor layout."""
import json, math
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'examples' / 'karkas_pervogo_etazha.json'
W, D = 6000.0, 8000.0
Z_R1, Z_R2 = (300.0, 450.0), (450.0, 600.0)
STRIPS_X, FULL_STRIPS = [0.,1850.,3700.,5850.,8000.], [0.,3700.,8000.]
SIDE_X, LAG_W, LAG_STEP = [0.,6000.], 50.0, 400.0
LAG_XS = [200.0 + i*400.0 for i in range(15)]
SEG_A, SEG_B = (25.,3675.), (3725.,7975.)
Z_WALL0, Z_SILL = 600., 650.
Z_TOP1, Z_TOP2, Z_TOP3 = 3170.,3220.,3270.
Z_SEAM, Z_BLK = 1900., (1825.,1975.)
BLK_Y = [1275.,2475.,4875.,6075.,7275.]
TAGS = {
 'foundation':'Обвязка','joist':'Лаги пола','floor_block':'Перемычки пола',
 'lower':'Нижняя обвязка стен','stud':'Стойки','opening':'Усиление проёмов',
 'header':'Ригели и подоконники','wall_block':'Перемычки стен',
 'top':'Верхняя обвязка','brace':'Укосины'
}
COLORS = {'Обвязка':'#ae7545','Лаги пола':'#c28b59','Перемычки пола':'#8f9f6c',
'Нижняя обвязка стен':'#a9784e','Стойки':'#d5a06b','Усиление проёмов':'#d07d54',
'Ригели и подоконники':'#bb875d','Перемычки стен':'#879878','Верхняя обвязка':'#e1b77f','Укосины':'#8da2b0'}
boards=[]

def add_box(name, tag, x0,y0,z0,x1,y1,z1, rotX=0., rotZ=0.):
    if min(x1-x0,y1-y0,z1-z0) < .5: return
    boards.append({
      'id':f'b{len(boards)+1:04d}','name':name,'tag':tag,
      'pos':{'x':(x0+x1)/2,'y':(z0+z1)/2,'z':(y0+y1)/2},
      'size':{'x':x1-x0,'y':z1-z0,'z':y1-y0},'rot':0,
      'rotX':rotX,'rotZ':rotZ,'cut':None,'anchored':True,'fastened':False,'color':COLORS[tag]})

def piece(ax,a0,a1,c0,c1,z0,z1,name,tag,rotX=0.,rotZ=0.):
    if ax=='x': add_box(name,tag,a0,c0,z0,a1,c1,z1,rotX,rotZ)
    else: add_box(name,tag,c0,a0,z0,c1,a1,z1,rotX,rotZ)

# STAGE 1 — base beams, with the actual segmented notched upper-row members.
for cx in SIDE_X:
    x0=cx-75; label='запад' if cx==0 else 'восток'
    for z0,z1,split,row in [(300,450,5850,'р1'),(450,600,3700,'р2')]:
        add_box(f'{label} н {row}',TAGS['foundation'],x0,-75,z0,x0+150,split,z1)
        add_box(f'{label} в {row}',TAGS['foundation'],x0,split,z0,x0+150,D+75,z1)
for cy in STRIPS_X:
    add_box(f'y={int(cy)} р1',TAGS['foundation'],75,cy-75,300, W-75,cy+75,450)
# Slots leave the specified body under each joist; individual solid spans retain true extents.
side_sets={0.0:['north'],3700.0:['south','north'],8000.0:['south']}
for cy in FULL_STRIPS:
    y0,y1=cy-75,cy+75
    ranges=[('solid',75.,LAG_XS[0]-25.,None)]
    for i,cx in enumerate(LAG_XS):
        ranges.append(('notch',cx-25,cx+25,i+1))
        nxt=LAG_XS[i+1]-25 if i+1<len(LAG_XS) else W-75
        ranges.append(('solid',cx+25,nxt,None))
    for kind,a,b,idx in ranges:
        if kind=='solid':
            add_box(f'y={int(cy)} сплошн {int((a+b)/2)}',TAGS['foundation'],a,y0,450,b,y1,600)
        else:
            sides=side_sets[cy]
            ya=y0+50 if 'south' in sides else y0
            yb=y1-50 if 'north' in sides else y1
            add_box(f'y={int(cy)} тело у лаги {idx:02d}',TAGS['foundation'],a,ya,450,b,yb,600)
# Floor joists: 15 lines, two actual segments each.
for i,cx in enumerate(LAG_XS,1):
    add_box(f'лага {i:02d} A',TAGS['joist'],cx-25,SEG_A[0],450,cx+25,SEG_A[1],600)
    add_box(f'лага {i:02d} B',TAGS['joist'],cx-25,SEG_B[0],450,cx+25,SEG_B[1],600)
# 5 rows of floor bridging, 14 spaces per row.
for cy in BLK_Y:
    for i,(c1,c2) in enumerate(zip(LAG_XS,LAG_XS[1:]),1):
        add_box(f'перемычка пола y={int(cy)} №{i:02d}',TAGS['floor_block'],c1+25,cy-25,450,c2-25,cy+25,600)

# STAGE 2 — wall layouts and openings exactly as in stage2_karkas_v2.
WALLS=[
 {'nm':'Южная','ax':'x','a0':75.,'a1':5925.,'c0':-75.,'c1':75.,'face':'out_min','ops':[
  {'id':'ОК-6','kind':'window','a0':1200.,'a1':2300.,'z0':920.,'z1':2520.},
  {'id':'ОК-1','kind':'window','a0':3650.,'a1':4750.,'z0':920.,'z1':2520.}]},
 {'nm':'Северная','ax':'x','a0':75.,'a1':5925.,'c0':7925.,'c1':8075.,'face':'out_max','ops':[
  {'id':'Д-1','kind':'door','a0':445.,'a1':1345.,'z0':620.,'z1':2720.},
  {'id':'ОК-2','kind':'window','a0':2900.,'a1':4100.,'z0':1520.,'z1':2520.}]},
 {'nm':'Западная','ax':'y','a0':-75.,'a1':8075.,'c0':-75.,'c1':75.,'face':'out_min','ops':[
  {'id':'ОК-3','kind':'window','a0':300.,'a1':1500.,'z0':1420.,'z1':2520.},
  {'id':'ОК-4','kind':'window','a0':6550.,'a1':7750.,'z0':1320.,'z1':2520.}]},
 {'nm':'Восточная','ax':'y','a0':-75.,'a1':8075.,'c0':5925.,'c1':6075.,'face':'out_min','ops':[
  {'id':'ОК-5','kind':'window','a0':5750.,'a1':6950.,'z0':1420.,'z1':2520.}]},
 {'nm':'Несущая y=3700','ax':'x','a0':75.,'a1':5925.,'c0':3625.,'c1':3775.,'face':'out_max','ops':[
  {'id':'П-1','kind':'door','a0':1875.,'a1':2525.,'z0':620.,'z1':2720.}]}
]

def stud_grid(a0,a1):
    arr=[]; c=a0+300
    while c+300<=a1+.5:
        arr.append(c);c+=600
    last=arr[-1] if arr else a0
    if a1-(last+300)>60: arr.append(a1-300)
    return arr

def frame_wall(w):
    ax,a0,a1,c0,c1,nm=w['ax'],w['a0'],w['a1'],w['c0'],w['c1'],w['nm']
    ops=sorted(w['ops'],key=lambda o:o['a0']); grid=stud_grid(a0,a1)
    # continuous lower plate and the double top plate
    piece(ax,a0,a1,c0,c1,Z_WALL0,Z_SILL,f'{nm} нижняя обвязка',TAGS['lower'])
    yb0=c1-150
    piece(ax,a0,a1,yb0,c1,Z_TOP1,Z_TOP2,f'{nm} верх обвязка РЯД 1',TAGS['top'])
    piece(ax,a0,a1,yb0,c1,Z_TOP2,Z_TOP3,f'{nm} верх обвязка РЯД 2',TAGS['top'])
    # Rough openings: outside king studs, inside jacks, header, cripple studs and sill.
    for o in ops:
        ja0,ja1=o['a0'],o['a1']; oid=o['id']
        piece(ax,ja0-100,ja0-50,c0,c1,Z_SILL,Z_TOP1,f'{nm} {oid} корольковая слева',TAGS['opening'])
        piece(ax,ja1+50,ja1+100,c0,c1,Z_SILL,Z_TOP1,f'{nm} {oid} корольковая справа',TAGS['opening'])
        piece(ax,ja0-50,ja0,c0,c1,Z_SILL,o['z1'],f'{nm} {oid} подригельная слева',TAGS['opening'])
        piece(ax,ja1,ja1+50,c0,c1,Z_SILL,o['z1'],f'{nm} {oid} подригельная справа',TAGS['opening'])
        nboards=2 if ja1-ja0>=1000 else 1
        hz1=o['z1']+150; yc=(c0+c1)/2; hw=50*nboards
        for k in range(nboards):
            y0=yc-hw/2+k*50
            piece(ax,ja0-50,ja1+50,y0,y0+50,o['z1'],hz1,f'{nm} {oid} ригель {k+1}',TAGS['header'])
        if hz1<Z_TOP1-60:
            for c in stud_grid(ja0,ja1):
                piece(ax,c-25,c+25,c0,c1,hz1,Z_TOP1,f'{nm} {oid} стойка над',TAGS['stud'])
        if o['kind']=='window' and o['z0']-50>Z_SILL+60:
            piece(ax,ja0,ja1,c0,c1,o['z0']-50,o['z0'],f'{nm} {oid} подоконка',TAGS['header'])
            for c in stud_grid(ja0,ja1):
                piece(ax,c-25,c+25,c0,c1,Z_SILL,o['z0']-50,f'{nm} {oid} стойка подоконная',TAGS['stud'])
    blocked=[[o['a0']-101,o['a1']+101] for o in ops]
    cut=[[o['a0']-100,o['a1']+100] for o in ops]
    for c in grid:
        if any(c>ba and c<bb for ba,bb in blocked): continue
        piece(ax,c-25,c+25,c0,c1,Z_SILL,Z_TOP1,f'{nm} стойка',TAGS['stud'])
    # 50x150 wall blocking to back every 1900-mm OSB horizontal joint.
    borders=[]
    for c in grid:
        if any(c>ba and c<bb for ba,bb in blocked): continue
        borders += [c-25,c+25]
    borders=sorted(set(v for v in borders if v>=a0-.5 and v<=a1+.5))
    borders=sorted(set([a0]+borders+[a1]))
    y0=c0 if w['face']=='out_min' else c1-50
    nblock=0
    for sa,sb in zip(borders,borders[1:]):
        if sb-sa<120: continue
        if any(sb>ca+.5 and sa<cb-.5 for ca,cb in cut): continue
        piece(ax,sa,sb,y0,y0+50,Z_BLK[0],Z_BLK[1],f'{nm} перемычка ОСП {nblock+1:02d}',TAGS['wall_block'])
        nblock+=1
    # Diagonal bracing in open wall segments only; represented as true rotated rectangular lumber.
    seam_blocks=sorted([[o['a0']-100,o['a1']+100] for o in ops])
    free=[];cur=a0
    for ba,bb in seam_blocks:
        if ba-cur>1: free.append((cur,ba))
        cur=max(cur,bb)
    if a1-cur>1: free.append((cur,a1))
    brace_n=0
    for sa,sb in free:
        if sb-sa<800: continue
        z0,z1=Z_SILL,Z_TOP1
        length=math.hypot(sb-sa,z1-z0)
        angle=math.atan2(z1-z0,sa-sb)
        brace_n+=1
        if ax=='x':
            depth=c0+(c1-c0-50)/2+25
            # box long axis X, raised toward the low-a end
            add_box(f'{nm} укосина {brace_n}',TAGS['brace'],(sa+sb)/2-length/2,depth-25,(z0+z1)/2-25,
                    (sa+sb)/2+length/2,depth+25,(z0+z1)/2+25,rotZ=angle)
        else:
            xpos=c0+(c1-c0-50)/2+25
            # local long axis Z; rotation about X inclines it up toward low-a end
            rot_x=math.atan2(-(z1-z0),sa-sb)
            add_box(f'{nm} укосина {brace_n}',TAGS['brace'],xpos-25,(z0+z1)/2-25,(sa+sb)/2-length/2,
                    xpos+25,(z0+z1)/2+25,(sa+sb)/2+length/2,rotX=rot_x)

for wall in WALLS: frame_wall(wall)

assert len(boards)>0
settings={'length':6000,'width':8000,'height':2650,'spacing':600}
project={'format':'FrameCraft','version':1,'units':'mm','settings':settings,'boards':boards,'fasteners':[]}
OUT.parent.mkdir(parents=True,exist_ok=True)
OUT.write_text(json.dumps(project,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
from collections import Counter
print('Saved',OUT)
print('Boards:',len(boards))
print('By tag:',dict(Counter(b['tag'] for b in boards)))
print('Openings: south windows OK-6/OK-1; north door D-1/window OK-2; west OK-3/OK-4; east OK-5; bearing wall door P-1')
