import os, sys, collections, json
sys.path.insert(0, "harvest")
from sources import gdrive
from sources.common import get
p = get("https://drive.google.com/embeddedfolderview?id=1M2bYE-Bwx8fYBCDEPRgjfoiDaMhf4C5w#list")
print("RAW", len(p), p[:300].replace("\n"," "))
i = p.find("flip-entry"); print("ENTRY", p[i-200:i+900].replace("\n"," "))
out = gdrive.harvest()
print("TOTAL", len(out))
print("BYFANN", collections.Counter((b["lang"], b["fann_hint"]) for b in out).most_common())
for b in out[:8]: print("BOOK", json.dumps(b, ensure_ascii=False))
