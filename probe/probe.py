"""Temporary probe: saves raw source pages so the harvester can be written (not part of the site)."""
import urllib.parse
import io, json, os, re, sys, urllib.request, zipfile, xml.etree.ElementTree as ET
UA = "Mozilla/5.0 (compatible; AlMaktabaAlBasiqa/1.0)"
OUT = "probe/out"; os.makedirs(OUT, exist_ok=True)
def get(url, binary=False):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ur,en"})
        with urllib.request.urlopen(req, timeout=90) as r:
            data = r.read()
            info = f"{r.status} {r.geturl()} {r.headers.get('content-type')} {len(data)}"
            return data if binary else data.decode("utf-8", "replace"), info
    except Exception as e:
        return (b"" if binary else ""), f"ERR {e}"
def save(name, text):
    with open(f"{OUT}/{name}", "w", encoding="utf-8") as f: f.write(text)
# 1 kitabosunnat export
data, info = get("https://kitabosunnat.com/export_books_excel", True)
lines = [info]
if data[:2] == b"PK":
    z = zipfile.ZipFile(io.BytesIO(data)); lines.append(str(z.namelist()))
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", ns):
            shared.append("".join(t.text or "" for t in si.iter("{%s}t" % ns["m"])))
    sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rows = sheet.findall(".//m:row", ns); lines.append(f"rows {len(rows)}")
    for row in rows[:25] + rows[-3:]:
        vals = []
        for c in row.findall("m:c", ns):
            v = c.find("m:v", ns); is_ = c.find("m:is", ns)
            val = (v.text if v is not None else "") if c.get("t") != "s" else shared[int(v.text)]
            if is_ is not None: val = "".join(t.text or "" for t in is_.iter("{%s}t" % ns["m"]))
            vals.append(f"{c.get('r')}={val}")
        lines.append(" | ".join(vals))
else:
    lines.append(data[:3000].decode("utf-8", "replace"))
save("kitabosunnat-export.txt", "\n".join(lines))
# 2 pages
pages = {
    "kos-nisabi.html": "https://kitabosunnat.com/kutub-library/kutub-library/taleem-w-talum-aur-deeni-madaris/nisabi-kutub",
    "kos-book.html": "https://kitabosunnat.com/kutub-library/tafseer-ibne-kaseer-takhreej-shuda-1",
    "kos-sitemap.html": "https://kitabosunnat.com/sitemap.html",
    "kos-latest.html": "https://kitabosunnat.com/latest-books",
    "kos-sitemap.xml": "https://kitabosunnat.com/sitemap.xml",
    "fb1.html": "https://mbasic.facebook.com/rjalalalsnwaljma",
    "fb2.html": "https://mbasic.facebook.com/mhmd.slym.ansary.adrwy",
    "fb3.html": "https://mbasic.facebook.com/massam.qadiri",
    "fb1www.html": "https://www.facebook.com/rjalalalsnwaljma",
}
summary = []
for name, url in pages.items():
    text, info = get(url); summary.append(f"{name}: {info}"); save(name, text[:400000])
# 3 archive.org darsi items
q = "https://archive.org/advancedsearch.php?q=" + urllib.parse.quote('identifier:DarsENizami* OR title:("dars e nizami" OR "درس نظامی" OR "dars-e-nizami" OR darsiyat OR "درسیات" OR "الدرس النظامي")') + "&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=uploader&fl[]=imagecount&fl[]=language&rows=1000&output=json"
text, info = get(q); summary.append("archive darsi: " + info); save("archive-darsi.json", text)
save("summary.txt", "\n".join(summary))
