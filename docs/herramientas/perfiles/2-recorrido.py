import json,heapq,math,sys,os
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
S=os.path.dirname(os.path.abspath(__file__))
E=json.load(open(S+"/etapas.json",encoding="utf-8"))
# Pasos obligados cuando hay variantes: la que describe la app.
VIA={("frances",1):[(43.1092,-1.2397),(43.0231,-1.2967)]}
def d(a,b):
    x=math.radians(b[1]-a[1])*math.cos(math.radians((a[0]+b[0])/2)); y=math.radians(b[0]-a[0]); return 6371*math.hypot(x,y)
def haz(r):
    ws=json.load(open(f"{S}/w-{r}.json",encoding="utf-8"))["elements"]; P={}; G=defaultdict(dict); fin=set()
    for w in ws:
        if w["type"]!="way" or "nodes" not in w or len(w.get("geometry",[]))!=len(w["nodes"]): continue
        prev=None
        for n,g in zip(w["nodes"],w["geometry"]):
            if not g: prev=None; continue
            P[n]=(g["lat"],g["lon"])
            if prev is not None and prev!=n:
                l=d(P[prev],P[n]); G[prev][n]=G[n][prev]=(l,l)
            prev=n
        fin|={w["nodes"][0],w["nodes"][-1]}
    comp={}
    for n in P:
        if n in comp: continue
        pila=[n]; comp[n]=n
        while pila:
            u=pila.pop()
            for v in G[u]:
                if v not in comp: comp[v]=n; pila.append(v)
    C=.008; rej=defaultdict(list)
    for n,p in P.items(): rej[int(p[0]//C),int(p[1]//C)].append(n)
    def cerca(p,k=2):
        a,b=int(p[0]//C),int(p[1]//C)
        for i in range(-k,k+1):
            for j in range(-k,k+1): yield from rej.get((a+i,b+j),())
    for n in fin:
        if n not in P or len(G[n])>1: continue
        mej={}
        for m in cerca(P[n],4):
            if comp[m]!=comp[n]:
                l=d(P[n],P[m])
                if l<2.6 and l<mej.get(comp[m],(9,))[0]: mej[comp[m]]=(l,m)
        for l,m in mej.values(): G[n].setdefault(m,(l,l*3+.05)); G[m].setdefault(n,(l,l*3+.05))
    def camino(a,b):
        ini=[(d(a,P[n]),n) for n in cerca(a,3)]; ini=sorted(x for x in ini if x[0]<1.8)
        fi={n:l for l,n in ((d(b,P[n]),n) for n in cerca(b,3)) if l<1.8}
        if not ini or not fi: return None
        D={};Q=[];pre={}
        for l,n in ini: D[n]=l*3; pre[n]=None; heapq.heappush(Q,(l*3,n))
        heapq.heappush(Q,(1e9,-1)); best=(1e9,None); hecho=set()
        while Q:
            c,u=heapq.heappop(Q)
            if c>=best[0]: break
            if u in hecho or u==-1: continue
            hecho.add(u)
            if u in fi and c+fi[u]*3<best[0]: best=(c+fi[u]*3,u)
            for v,(l,co) in G[u].items():
                n=c+co
                if n<D.get(v,1e9): D[v]=n; pre[v]=u; heapq.heappush(Q,(n,v))
        if best[1] is None: return None
        o=[];u=best[1]
        while u is not None: o.append(P[u]); u=pre[u]
        return [a]+o[::-1]+[b]
    es=[e for e in E if e["rutaId"]==r]; out={}; ant=(es[0]["latFrom"],es[0]["lonFrom"]); acum=[]; inf=[]
    for e in es:
        acum.append(e)
        if e.get("lat") is None: continue
        b=(e["lat"],e["lon"]); via=VIA.get((r,e["orden"]),[]); pp=[ant,*via,b]; tr=[camino(u,v) for u,v in zip(pp,pp[1:])]
        c=None if any(t is None for t in tr) else (tr[0] if len(tr)==1 else sum([(t[1:] if i else t)[:-1] if i<len(tr)-1 else t[1:] for i,t in enumerate(tr)],[])); ant=b; km=sum(x["km"] for x in acum)
        if not c: inf.append((acum[0]["orden"],"SIN CAMINO",km)); acum=[]; continue
        L=sum(d(x,y) for x,y in zip(c,c[1:])); hueco=max(d(x,y) for x,y in zip(c,c[1:]))
        inf.append((e["orden"],e["from"][:14],e["to"][:14],km,round(L,1),round(L/km,2),round(hueco,1)))
        out[str(e["orden"])]={"etapas":[x["orden"] for x in acum],"km":[x["km"] for x in acum],"L":L,"p":[[round(x,6),round(y,6)] for x,y in c]}; acum=[]
    json.dump(out,open(f"{S}/c-{r}.json","w")); return r,inf
if __name__=="__main__":
    with ProcessPoolExecutor(4) as x:
        for r,inf in x.map(haz,(sys.argv[1:] or ["plata","frances","norte","portugues","portugues-costa","ingles","primitivo","invierno","finisterre"])):
            mal=[i for i in inf if i[1]=="SIN CAMINO" or not .93<=i[-2]<=1.07]; print(r,len(inf),"bien",len(inf)-len(mal)); [print("   ",i) for i in mal]
