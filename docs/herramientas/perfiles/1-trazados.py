import json,subprocess,sys,time,os,re
S=os.path.dirname(os.path.abspath(__file__)); os.chdir(S)
E=json.load(open("etapas.json",encoding="utf-8")); R={}
for e in E:
    p=R.setdefault(e["rutaId"],[])
    if e.get("latFrom") is not None: p.append((e["latFrom"],e["lonFrom"]))
    if e.get("lat") is not None: p.append((e["lat"],e["lon"]))
print({k:len(v) for k,v in R.items()}, [ (e["rutaId"],e["orden"]) for e in E if e.get("lat") is None])
srv=["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"]
t0=time.time()
for r,p in R.items():
    f=f"w-{r}.json"
    if os.path.exists(f): continue
    if time.time()-t0>95: print("falta",r); continue
    la=[a for a,_ in p]; lo=[b for _,b in p]; m=.06
    bb=f"{min(la)-m:.3f},{min(lo)-m:.3f},{max(la)+m:.3f},{max(lo)+m:.3f}"
    q=f'[out:json][timeout:60][bbox:{bb}];relation["route"~"hiking|foot"]["name"~"Camino|Camiño|Caminho|Chemin|Voie|Plata|Prata|Santiago|Fisterra|Finisterre|Muxía|GR 65",i]["network"~"iwn|nwn|rwn"];way(r)({bb});out skel geom qt;'
    for s in srv:
        subprocess.run(["curl","-s","--ssl-no-revoke","-m","60","-A","route-profile-builder/1.0","--data-urlencode","data="+q,s,"-o","t.json"])
        try: j=json.load(open("t.json",encoding="utf-8")); n=len(j["elements"])
        except Exception as x: print(r,"fallo",str(x)[:50],open("t.json",encoding="utf-8",errors="replace").read()[:80] if os.path.exists("t.json") else ""); continue
        if n: os.replace("t.json",f); print(r,n,os.path.getsize(f)//1024,"KB",round(time.time()-t0)); break
    time.sleep(2)
