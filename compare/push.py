import json,numpy as np
from scipy.optimize import linprog
from scipy.sparse import lil_matrix
for o in json.load(open('/tmp/push.json')):
    three=o['dim']==3; nn=len(o['nodes']); comps=[0,1,2,3,4,5] if three else [0,1,5]; nc=len(comps)
    nb=len(o['bars']); nv=nb*6; react=[]
    for i,n in enumerate(o['nodes']):
        for k,h in enumerate(n['hold']):
            if h: react.append((i,k))
    lam=nv+len(react); A=lil_matrix((nn*nc,lam+1)); b=np.zeros(nn*nc); G=[];g=[];bounds=[(None,None)]*(lam)+[(0,None)]
    def put(row_node,vec_f,vec_m,col,s):
        for k,c in enumerate(comps):
            v=vec_f[c] if c<3 and vec_f is not None else (vec_m[c-3] if c>2 and vec_m is not None else 0)
            if v: 
                if col is None: b[row_node*nc+k]-=s*v
                else: A[row_node*nc+k,col]+=s*v
    for i,e in enumerate(o['bars']):
        x,y,z=[np.array(e[k]) for k in('ex','ey','ez')]; L=e['L']; N,Ma,Mb,Pa,Pb,T=range(i*6,i*6+6)
        # M(x)=Ma+(Mb-Ma)x/L , V=dM/dx ; free body: force on joint a from bar = N x + V y ; moment on joint a = +Ma z (as the bar pulls), on b = -Mb z
        put(e['a'],x,None,N,1);put(e['b'],x,None,N,-1)
        put(e['a'],y/L,None,Mb,-1*-1*1);put(e['a'],y/L,None,Ma,-1);put(e['b'],y/L,None,Mb,-1);put(e['b'],y/L,None,Ma,1)
        put(e['a'],None,z,Ma,1);put(e['b'],None,z,Mb,-1)
        if three:
            put(e['a'],z/L,None,Pb,1);put(e['a'],z/L,None,Pa,-1);put(e['b'],z/L,None,Pb,-1);put(e['b'],z/L,None,Pa,1)
            put(e['a'],None,-y,Pa,1);put(e['b'],None,-y,Pb,-1); put(e['a'],None,x,T,1);put(e['b'],None,x,T,-1)
        else:
            for q in(Pa,Pb,T): bounds[q]=(0,0)
        for end in(0,1):
            if e['hinge'][end]: bounds[[Ma,Mb][end]]=(0,0); bounds[[Pa,Pb][end]]=(0,0); bounds[T]=(0,0)
        U=lambda t:0; RM=lambda t:0; RP=lambda t:0; RN=lambda t:0
        q=np.zeros(6)
        for l in e['lines']: q+=np.array([l['u1'],l['u2'],l['v1'],l['v2'],l.get('w1',0),l.get('w2',0)])
        fa=x*L*(q[0]+q[1])/2+y*L*(2*q[2]+q[3])/6+z*L*(2*q[4]+q[5])/6; fb=y*L*(q[2]+2*q[3])/6+z*L*(q[4]+2*q[5])/6
        put(e['a'],fa,None,None,1);put(e['b'],fb,None,None,1)
        xs=[0,L] if not e['lines'] and not e['points'] else list(np.linspace(0,L,49))
        for t in xs:
            s=t/L; n0=(q[0]+q[1])/2*(L-t) # even loads only
            m0=-(q[2]+q[3])/2*t*(L-t)/2; p0=-(q[4]+q[5])/2*t*(L-t)/2
            for f in e['faces']:
                r=np.zeros(0); G.append({N:f[0],Ma:f[1]*(1-s),Mb:f[1]*s,Pa:f[2]*(1-s),Pb:f[2]*s}); g.append(1-f[0]*n0-f[1]*m0-f[2]*p0)
    for k,(i,c) in enumerate(react): A[i*nc+c,nv+k]=1
    for i,n in enumerate(o['nodes']):
        for k in range(nc): b[i*nc+k]-=n['load'][k]; A[i*nc+k,lam]+=n['more'][k]
    Gm=lil_matrix((len(G),lam+1))
    for r,d in enumerate(G):
        for c,v in d.items():
            if v: Gm[r,c]=Gm[r,c]+v
    c=np.zeros(lam+1);c[lam]=-1
    r=linprog(c,A_ub=Gm.tocsr(),b_ub=g,A_eq=A.tocsr(),b_eq=b,bounds=bounds,method='highs')
    print(o['name'],'limit',-r.fun if r.status==0 else r.message,'pushed',o['top'], (o['top']/-r.fun-1) if r.status==0 else '')
