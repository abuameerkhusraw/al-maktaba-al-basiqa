import sys, re, json
sys.path.insert(0, "harvest")
from sources.common import get
from sources import islamtheworld as m
page = get(m.PAGE)
print("LEN", len(page))
i = page.find(".pdf")
print("SNIPPET1", page[max(0, i - 1500):i + 1200])
cat = get(m.PAGE + "?category=" + __import__("urllib.parse").parse.quote("تصوف"))
print("CATLEN", len(cat), cat.count(".pdf"))
books = m.harvest()
for b in books:
    print(json.dumps({k: b[k] for k in ("id", "title", "lang", "fann", "pdf", "cover")}, ensure_ascii=False))
