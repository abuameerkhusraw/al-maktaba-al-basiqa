"""Kitabosunnat (kitabosunnat.com, Mohaddis library): Urdu books listed on the site's "latest books"
pages, 25 a page, newest first. Each card gives the title, author, subject tags, cover and book page.
The PDF address is only on the book's own page, so those pages are read for new books only and the
address is kept in a cache (.cache/kitabosunnat.json, restored between runs by GitHub Actions).

The site is an Ahl-e-Hadith library: a book whose author is not in data/authors.csv is labelled
ahlehadith from the site (see harvest.py)."""
import json
import os
import re
import urllib.parse

from .common import get, pmap

SITE = "https://kitabosunnat.com"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, ".cache", "kitabosunnat.json")
MAX_PAGES = int(os.environ.get("KOS_MAX_PAGES", "600"))
PDF_FETCH_LIMIT = int(os.environ.get("KOS_PDF_LIMIT", "1500"))  # book pages read per run
# subject tags that mark a madrasa syllabus (darsi) book
DARSI_TAGS = ("nisabi-kutub",)
# the site's main sections, used for the fann when the title and tags name none
SECTION_FANN = [
    ("Tafaseere-Quran", "tafsir"), ("quran-aor-ulumulquran", "quran"), ("hadith-aur-uloom-e-hadith", "hadith"),
    ("asool-e-fiqh", "usul_fiqh"), ("fiqh-o-asool-e-fiqh", "fiqh"), ("ibadaat-o-mumlaat", "fiqh"),
    ("zakat-w-sadqat", "fiqh"), ("halal-w-haram", "fiqh"), ("darul-iftaa", "fatawa"), ("aqeedah-o-manhaj", "aqaid"),
    ("islam-aur-tasawwuf", "tasawwuf"), ("akhlaq-w-adab", "tasawwuf"), ("seerat", "seerah"), ("tareekh", "tareekh"),
    ("ghazwat", "tareekh"), ("nahaw-w-saraf", "nahw"), ("grammer", "nahw"), ("mantaq-w-balagha", "mantiq"),
    ("islam-aur-falsfa", "mantiq"), ("zaban-o-adab", "lugha"),
]


def _text(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s or "")).strip()


def parse_list(html):
    """Book cards of one listing page."""
    out = []
    for b in html.split("horizontal-book-box-main")[1:]:
        num = re.search(r'horizontal-book-lable">\s*<span>\d+</span>\s*#(\d+)', b)
        link = re.search(r'<h2><a href="([^"]+)">([^<]+)', b)
        if not num or not link:
            continue
        author = re.search(r'مصنف : <a href="[^"]*">([^<]*)', b)
        cover = re.search(r'<img src="([^"]+)"', b)
        pages = re.search(r"صفحات:(\d+)", b)
        views = re.search(r"مشاہدات:\s*(\d+)", b)
        year = re.search(r"\(\S+ \d+ \S+ (\d{4})ء\)", b)
        publisher = re.search(r'ناشر : <a href="[^"]*">([^<]*)', b)
        tags = [(u.split("/kutub-library/", 1)[-1].replace("kutub-library/", ""), _text(l))
                for u, l in re.findall(r'<li><a href="([^"]+)" class="gradAll">([^<]+)', b)]
        out.append({
            "num": num.group(1),
            "page": link.group(1),
            "title": _text(link.group(2)),
            "author": _text(author.group(1)) if author else "",
            "cover": cover.group(1) if cover and "placeholder" not in cover.group(1) else "",
            "pages": pages.group(1) if pages else "",
            "views": int(views.group(1)) if views else 0,
            "year": year.group(1) if year else "",
            "publisher": _text(publisher.group(1)) if publisher else "",
            "tags": tags,
        })
    return out


def pdf_of(page_url):
    """PDF address from a book page ("" when the page gives none)."""
    html = get(page_url)
    m = re.search(r"download-book-pdf\?url=([^\"'& ]+)", html)
    if m:
        url = urllib.parse.unquote_plus(urllib.parse.unquote(m.group(1)))
        if url.startswith("https://books.kitabosunnat.com/"):
            return urllib.parse.quote(url, safe=":/")
    return ""


def load_cache():
    try:
        with open(CACHE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def harvest():
    first = get(f"{SITE}/latest-books")
    last = max([int(x) for x in re.findall(r"latest-books\?page=(\d+)", first)] or [1])
    last = min(last, MAX_PAGES)
    pages = [first] + pmap(lambda n: get(f"{SITE}/latest-books?page={n}"), range(2, last + 1))
    cards = {}
    for html in pages:
        for c in parse_list(html):
            cards.setdefault(c["num"], c)
    print(f"  kitabosunnat: {len(cards)} books on {last} listing pages")
    cache = load_cache()
    todo = [c for c in cards.values() if c["num"] not in cache][:PDF_FETCH_LIMIT]
    for c, pdf in zip(todo, pmap(lambda c: pdf_of(c["page"]), todo)):
        if pdf:
            cache[c["num"]] = pdf
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False)
    print(f"  kitabosunnat: read {len(todo)} book pages; {len(cache)} PDF addresses known")
    out = []
    for c in cards.values():
        tag_slugs = " ".join(s for s, _ in c["tags"])
        out.append({
            "id": "kitabosunnat:" + c["num"],
            "title": c["title"],
            "alt_title": "",
            "author": c["author"],
            "genre": " ".join(l for _, l in c["tags"]),
            "tags": tag_slugs,
            "description": c["publisher"],
            "cover": c["cover"].replace("_thumb.", ".") if c["cover"] else "",
            "page": c["page"],
            "reader": "",
            "pdf": cache.get(c["num"], ""),
            "lang": "ur",
            "year": c["year"],
            "views": c["views"],
            "darsiyat": any(t in tag_slugs for t in DARSI_TAGS),
            "classical_unknown": True,
            "fann_hint": next((f for key, f in SECTION_FANN if key.lower() in tag_slugs.lower()), ""),
        })
    return out
