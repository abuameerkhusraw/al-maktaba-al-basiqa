import json, urllib.request, urllib.parse
UA = {"User-Agent": "Mozilla/5.0 (compatible; AlMaktabaAlBasiqa probe)"}
def get(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r:
            return r.read().decode("utf-8", "replace")
    except Exception as e:
        return f"ERR {e}"
acct = "@idara_ahl_e_sunnat"
u = ("https://archive.org/services/search/beta/page_production/?" + urllib.parse.urlencode(
    {"user_query": "", "page_type": "account_details", "page_target": acct, "hits_per_page": 100, "page": 1}))
raw = get(u)
print("PAGE_PRODUCTION", raw[:600])
try:
    d = json.loads(raw)
    resp = d.get("response", {}).get("body", {})
    print("KEYS", list(d.keys()), list(resp.keys()) if isinstance(resp, dict) else type(resp))
    pd = resp.get("page_elements", {})
    print("PAGE_ELEMENTS", list(pd.keys()))
    print("UPLOADS_RAW", json.dumps(pd.get("uploads"))[:1500])
    for k, v in pd.items():
        if not isinstance(v, dict): continue
        hits = (v.get("hits") or {})
        print(k, "total", hits.get("total"), "n", len(hits.get("hits", [])))
        for h in hits.get("hits", [])[:100]:
            f = h.get("fields", {})
            print("  ", f.get("identifier"), "|", f.get("title"), "|", f.get("language"), "|", f.get("mediatype"), "|", f.get("subject"))
except Exception as e:
    print("PARSE", e)
