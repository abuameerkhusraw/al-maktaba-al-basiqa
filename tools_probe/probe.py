import os, sys, re, collections, json
sys.path.insert(0, "harvest")
os.environ["REKHTA_DETAIL_LIMIT"]="12"
from sources import rekhta, scribd
print("SCRIBD", scribd.harvest())
html = rekhta._req("https://www.rekhta.org/ebooks/category/religions?lang=ur")
print("RELSUBS", sorted(set(re.findall(r'/ebooks/category/religions/([a-z0-9\-]+)', html))))
out = rekhta.harvest()
c = collections.Counter((b["lang"], b["fann_hint"]) for b in out)
print("COUNTS", len(out), c.most_common())
withd = [b for b in out if b["author"]]
for b in withd[:12]: print("WITHAUTHOR", json.dumps(b, ensure_ascii=False))
for b in [b for b in out if b["lang"]=="ar"][:5]: print("AR", b["title"], b["page"])
