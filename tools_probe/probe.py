import json, re, sys, urllib.parse, urllib.request
sys.path.insert(0, "harvest")
from sources.common import get, sitemap_locs

# 1) Dawat-e-Islami English / Hindi book pages: raw structure
for u in ["https://www.dawateislami.net/bookslibrary/hi/ghussay-ka-ilaj", "https://www.dawateislami.net/bookslibrary/en/madani-will"]:
    p = get(u)
    print("=====", u, len(p))
    for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', p, re.S):
        print("LD", m[:1200].replace("\n", " "))
    for tag in ("og:title", "og:image", "og:description"):
        m = re.search(rf'<meta[^>]+property="{tag}"[^>]+content="([^"]*)"', p)
        print(tag, m.group(1) if m else None)
    m = re.search(r"<h1[^>]*>(.*?)</h1>", p, re.S); print("H1", m.group(1)[:300] if m else None)
    print("PDF", re.findall(r"https://data2\.dawateislami\.net/Data/Books/Download/[^\"' ]+", p)[:3])
    i = p.find("Author"); print("AUTHOR-CTX", p[max(0,i-300):i+600].replace("\n", " ") if i >= 0 else None)
for lang, m in (("en", "/sitemap-books-english1.xml"), ("hi", "/sitemap-books-hindi1.xml")):
    locs = sitemap_locs(get("https://www.dawateislami.net" + m))
    books = [u for u in locs if u.split("bookslibrary/", 1)[-1].count("/") == 1]
    print("DI", lang, len(locs), "book pages", len(books), "with page-1", sum(1 for u in locs if u.endswith("/page-1")))

# 2) Alahazrat Network: English books
locs = sitemap_locs(get("https://www.alahazratnetwork.org/wpdmpro-sitemap.xml"))
print("AHN pages", len(locs))
n = 0
for u in locs:
    p = get(u)
    m = re.search(r"<h1[^>]*>(.*?)</h1>", p, re.S)
    t = re.sub(r"<[^>]+>", "", m.group(1)).strip() if m else ""
    if t and not re.search(r"[؀-ۿ]", t):
        cats = re.findall(r'href="[^"]*/download-category/[^"]*"[^>]*>([^<]+)<', p)
        print("AHN-LATIN", t[:90], "|", cats[:4])
        n += 1
        if n >= 25:
            break

# 3) archive.org counts
def count(q):
    u = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode({"q": q, "fl[]": "identifier", "rows": "0", "output": "json"})
    try:
        return json.load(urllib.request.urlopen(u, timeout=60))["response"]["numFound"]
    except Exception as e:
        return str(e)
SUBJ = ("islam OR islamic OR muslim OR quran OR koran OR hadith OR hadees OR fiqh OR tafsir OR tafseer OR fatawa OR fatwa OR "
        "seerat OR sirah OR tasawwuf OR sufism OR aqeedah OR hanafi")
HI = "इस्लाम OR इस्लामी OR क़ुरआन OR कुरआन OR कुरान OR हदीस OR नमाज OR नमाज़ OR मुस्लिम"
for q in [f"mediatype:texts AND language:(eng OR english OR English) AND subject:({SUBJ})",
          "mediatype:texts AND language:(hin OR hindi OR Hindi)",
          f"mediatype:texts AND language:(hin OR hindi OR Hindi) AND (subject:({SUBJ}) OR title:({HI}) OR subject:({HI}))"]:
    print("IA", count(q), q[:140])
for lang, q in (("HI", f"mediatype:texts AND language:(hin OR hindi OR Hindi) AND (subject:({SUBJ}) OR title:({HI}) OR subject:({HI}))"),
                ("EN", f"mediatype:texts AND language:(eng OR english OR English) AND subject:({SUBJ})")):
    u = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode({"q": q, "fl[]": ["identifier", "title", "creator", "subject"], "rows": "60", "sort[]": "downloads desc", "output": "json"}, doseq=True)
    for d in json.load(urllib.request.urlopen(u, timeout=60))["response"]["docs"]:
        print("IA-" + lang, d.get("identifier"), "|", str(d.get("title"))[:80], "|", str(d.get("creator"))[:40], "|", str(d.get("subject"))[:60])

# 4) Rekhta language ids on the Islamiyat section
from sources import rekhta
html = rekhta._req("https://www.rekhta.org/ebooks/islamiyat?lang=ur")
for kw in ("Language", "Hindi", "ہندی"):
    i = html.find(kw); print("RK-CTX", kw, html[max(0, i-300):i+800].replace("\n", " ") if i >= 0 else None)
model = rekhta.model_of(html)
print("RK model", model)
for lid in ["1", "2", "5", "6"]:
    body = {"LangId": "3", "NavigateUrl": model["NavigateUrl"], "Category": model.get("Category", ""), "Title": "", "Author": "", "Publisher": "", "RekhtaRating": "",
            "Language": lid, "EditionYear": "", "Library": "", "PageIndex": "1", "ExecutionType": model.get("ExecutionType", ""), "SortBy": "title", "OrderBy": "asc", "Check": "ApplyFilter"}
    cards = rekhta.parse_cards(rekhta._req(rekhta.SITE + "/Home/EBookApplyFilter", urllib.parse.urlencode(body).encode()))
    print("RK", lid, len(cards), [c["title"][:40] for c in cards[:5]])
