"""Harvests book records (links only, no files) into site/data/*.json for Al-Maktaba al-Basiqa.

Runs weekly in GitHub Actions. Python standard library only.
Sources (phase 1): archive.org scrape API, Urdu and Arabic Islamic texts.
"""
import csv
import json
import os
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
from classify import FANN_LABELS, century_of, clean_title, detect_fann, is_generic, norm, work_key  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data")
UA = "AlMaktabaAlBasiqa/1.0 (free Islamic library catalog; links only)"

MASLAK_LABELS = {
    "ahlesunnat": "اہلسنت (بریلوی)",
    "mutaqaddimin": "متقدمین",
    "deobandi": "دیوبندی",
    "ahlehadith": "اہلحدیث / سلفی",
    "shia": "شیعہ",
    "qadiani": "قادیانی",
    "other": "دیگر",
    "none": "غیر متعین",
}

ISLAMIC_SUBJECTS = ("islam OR islamic OR muslim OR quran OR koran OR hadith OR hadees OR fiqh OR tafsir OR "
                    "tafseer OR fatawa OR fatwa OR seerat OR sirah OR tasawwuf OR sufism OR aqeedah OR hanafi")
ISLAMIC_WORDS = ("تفسیر OR تفسير OR حدیث OR حديث OR فقہ OR فقه OR فتاوی OR فتاوى OR قرآن OR القرآن OR سیرت OR سيرة OR "
                 "عقائد OR العقيدة OR تصوف OR نماز OR صلاة OR مسائل OR شرح OR رضویہ OR حنفی OR الحنفي")

# (language key, label, query, max records)
QUERIES = [
    ("ur", "اردو",
     f"mediatype:texts AND language:(urd OR urdu OR Urdu) AND (subject:({ISLAMIC_SUBJECTS}) OR title:({ISLAMIC_WORDS}) OR subject:({ISLAMIC_WORDS}))",
     int(os.environ.get("MAX_UR", "25000"))),
    ("ar", "عربی",
     f"mediatype:texts AND language:(ara OR arabic OR Arabic) AND (subject:({ISLAMIC_SUBJECTS}) OR title:({ISLAMIC_WORDS}) OR subject:({ISLAMIC_WORDS}))",
     int(os.environ.get("MAX_AR", "30000"))),
]
FIELDS = "identifier,title,creator,date,subject,downloads,language"


def get_json(url, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # network hiccup: wait and retry
            print("  retry", i + 1, e, file=sys.stderr)
            time.sleep(5 * (i + 1))
    raise RuntimeError("failed: " + url)


def scrape(query, limit):
    """archive.org scrape API with cursor paging, most-downloaded first."""
    items, cursor = [], None
    while len(items) < limit:
        params = {"q": query, "fields": FIELDS, "count": "10000", "sorts": "downloads desc"}
        if cursor:
            params["cursor"] = cursor
        # spaces must be %20, not "+": archive.org misreads "+" in this API
        data = get_json("https://archive.org/services/search/v1/scrape?"
                        + urllib.parse.urlencode(params, quote_via=urllib.parse.quote))
        batch = data.get("items", [])
        items.extend(batch)
        print(f"  {len(items)} / {data.get('total')}")
        cursor = data.get("cursor")
        if not cursor or not batch:
            break
        time.sleep(1)
    return items[:limit]


def first(v):
    if isinstance(v, list):
        return str(v[0]) if v else ""
    return str(v or "")


def load_authors():
    authors = []
    with open(os.path.join(ROOT, "data", "authors.csv"), encoding="utf-8") as f:
        for row in csv.DictReader(f):
            variants = [norm(v) for v in row["variants"].split("|") if v.strip()]
            works = [norm(v) for v in (row.get("works") or "").split("|") if v.strip()]
            authors.append({"variants": [v for v in variants if len(v) >= 4], "display": row["display"],
                            "works": [w for w in works if len(w) >= 4],
                            "maslak": row["maslak"].strip(), "death": row["death_hijri"].strip()})
    return authors


def match_author(creator, title, authors):
    """1) author name in the creator field, 2) a known work in the title,
    3) a long author name inside the title (e.g. 'Kashf al-Mahjoob by Data Ganj Bakhsh')."""
    c, t = norm(creator), " " + norm(title) + " "
    if c:
        for a in authors:
            if any(v in c for v in a["variants"]):
                return a
    # a commentary (sharh) on a known work is by someone else, so don't credit the original author
    def credited(w):
        return w in t and not any(f"{p} {w}" in t for p in ("شرح", "sharh", "sharah", "شروح", "تلخیص"))
    for a in authors:
        if any(credited(w) for w in a["works"]):
            return a
    for a in authors:
        if any(len(v) >= 8 and v in t for v in a["variants"]):
            return a
    return None


def main():
    os.makedirs(OUT, exist_ok=True)
    authors = load_authors()
    meta = {"updated": time.strftime("%Y-%m-%d"), "languages": {}, "fann": FANN_LABELS, "maslak": MASLAK_LABELS}
    for lang, label, query, limit in QUERIES:
        print("Harvesting", label)
        raw = scrape(query, limit)
        records, seen = [], set()
        for it in raw:
            ident = it.get("identifier")
            if not ident or ident in seen:
                continue
            seen.add(ident)
            title = first(it.get("title")).strip()
            if not title:
                continue
            creator = first(it.get("creator")).strip()
            subjects = it.get("subject") or []
            subjects = subjects if isinstance(subjects, list) else [subjects]
            fann = detect_fann(title, " ".join(map(str, subjects)))
            a = match_author(creator, title, authors)
            display = clean_title(title)
            wk = work_key(display)
            records.append([
                ident,                                   # 0 archive.org identifier
                display[:200],                           # 1 cleaned display title
                (a["display"] if a else creator)[:120],  # 2 author (display name if known)
                fann,                                    # 3 fann key
                a["maslak"] if a else "",                # 4 maslak key
                century_of(a["death"]) if a and a["death"] else None,  # 5 hijri century of author's death
                "" if is_generic(wk) else wk,            # 6 groups volumes / editions ("" = never group)
                int(it.get("downloads") or 0),           # 7 popularity
                first(it.get("date"))[:4],               # 8 year of upload/publication
                "archive",                               # 9 source
                title[:200] if display != title else "",  # 10 original uploaded title (for search)
            ])
        with open(os.path.join(OUT, f"books-{lang}.json"), "w", encoding="utf-8") as f:
            json.dump(records, f, ensure_ascii=False, separators=(",", ":"))
        # small first file (most-read books) so the page shows something at once on slow networks
        with open(os.path.join(OUT, f"books-{lang}-top.json"), "w", encoding="utf-8") as f:
            json.dump(records[:1500], f, ensure_ascii=False, separators=(",", ":"))
        meta["languages"][lang] = {"label": label, "count": len(records)}
        print(f"  saved {len(records)} records")
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    site = "https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/"
    with open(os.path.join(os.path.dirname(OUT), "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                f'<url><loc>{site}</loc><lastmod>{meta["updated"]}</lastmod><changefreq>weekly</changefreq></url>\n</urlset>\n')


if __name__ == "__main__":
    main()
