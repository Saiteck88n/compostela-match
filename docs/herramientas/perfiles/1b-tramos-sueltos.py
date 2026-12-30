import json,subprocess,os,sys
S=os.path.dirname(os.path.abspath(__file__)); os.chdir(S)
ids={"primitivo":[2163938,19586861,19586860,19586862,19586858],"portugues-costa":[18091699,18091819,18165121,18168169,13079590,9071839,9523728]}
def baja(q,f):
    subprocess.run(["curl","-s","--ssl-no-revoke","-m","50","-A","route-profile-builder/1.0","--data-urlencode","data="+q,"https://overpass-api.de/api/interpreter","-o",f])
    return json.load(open(f,encoding="utf-8"))
bb={"primitivo":"42.7,-8.7,43.5,-5.7","portugues-costa":"41.0,-9.0,42.95,-8.4"}
for r,l in ids.items():
    sup='rel(19298101);rel(r)->.s;' if r=="primitivo" else ''
    j=baja(f'[out:json][timeout:45];{sup}(relation(id:{",".join(map(str,l))});{".s;" if sup else ""});way(r)({bb[r]});out skel geom qt;',"x.json")
    f=f"w-{r}.json"; k=json.load(open(f,encoding="utf-8")); v={e["id"] for e in k["elements"]}
    n=[e for e in j["elements"] if e["id"] not in v]; k["elements"]+=n; json.dump(k,open(f,"w")); print(r,"nuevos",len(n))
