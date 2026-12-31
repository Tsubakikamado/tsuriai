# Solves the same frames with PyNite and prints the largest relative difference.
# pip install PyNiteFEA==3.4.0 ; python compare/compare.py
import json,math,pathlib,subprocess
from Pynite import FEModel3D
C=json.loads(subprocess.run(['node',str(pathlib.Path(__file__).with_name('cases.js'))],capture_output=True,text=True,check=True).stdout); worst=dict(R=0,d=0,N=0,V=0,M=0)
for c in C:
    s=c['s']; m=FEModel3D(); G=8e7
    for i,n in enumerate(s['nodes']):
        m.add_node(f'n{i}',n['x'],n['y'],0); t=n['support']; m.def_support(f'n{i}',t in('fixed','pin'),t!='free',True,True,True,t=='fixed')
        for k,d in(('fx','FX'),('fy','FY'),('m','MZ')): m.add_node_load(f'n{i}',d,n[k])
    for i,b in enumerate(s['bars']):
        m.add_material(f'm{i}',b['E']*1e6,G,.3,0); m.add_section(f's{i}',b['A']*1e-4,1e-5,b['I']*1e-8,1e-5); m.add_member(f'b{i}',f"n{b['a']}",f"n{b['b']}",f'm{i}',f's{i}')
        if b['hingeB']: m.def_releases(f'b{i}',Rzj=True)
        A,B=s['nodes'][b['a']],s['nodes'][b['b']]; L=math.hypot(B['x']-A['x'],B['y']-A['y'])
        for l in b['loads']:
            if l['kind']=='line': d,g=('FY',-1) if l['dir']=='down' else ('FX',1); m.add_member_dist_load(f'b{i}',d,g*l['q1'],g*l['q2'])
            elif l['kind']=='point': m.add_member_pt_load(f'b{i}','FY',-l['p'],l['at']*L)
            else: m.add_member_pt_load(f'b{i}','MZ',l['m'],l['at']*L)
    m.analyze_linear() ; big=max(1,*(abs(v) for r in c['R'] for v in r)); dm=max(abs(v) for r in c['d'] for v in r[:2])
    for i,n in enumerate(s['nodes']):
        o=m.nodes[f'n{i}']; k=list(o.RxnFX)[0]
        for a,b_ in zip(c['R'][i],(o.RxnFX[k],o.RxnFY[k],o.RxnMZ[k])): worst['R']=max(worst['R'],abs(a-b_)/big)
        for a,b_ in zip(c['d'][i],(o.DX[k],o.DY[k])): worst['d']=max(worst['d'],abs(a-b_)/dm)
    for i,b in enumerate(s['bars']):
        o=m.members[f'b{i}']; x=o.L()*.37; N,V,M=c['mid'][i]
        for key,a,b_ in(('N',N,o.axial(x)),('V',V,o.shear('Fy',x)),('M',M,o.moment('Mz',x))): worst[key]=max(worst[key],min(abs(a-b_),abs(a+b_))/big)
print(len(C),'frames,',', '.join(f'{k} {v:.0e}' for k,v in worst.items()))
