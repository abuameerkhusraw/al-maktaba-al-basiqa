"""Harvests book records (links only, no files) into site/data/*.json for Al-Maktaba al-Basiqa.

Runs weekly in GitHub Actions. Python standard library only.
Sources (phase 1): archive.org scrape API, Urdu and Arabic Islamic texts.
"""
import csv
import gzip
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(__file__))
import telegram
from sources import alahazratnet, alahazratnetwork, archive_items, blogger, dawateislami
from classify import _VOL, FANN_LABELS, century_of, clean_title, detect_fann, is_generic, norm, volume_of, work_key  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data")
UA = "AlMaktabaAlBasiqa/1.0 (free Islamic library catalog; links only)"

MASLAK_LABELS = {
    "ahlesunnat": "اہلسنت و جماعت",
    "deobandi": "دیوبندی",
    "ahlehadith": "اہلحدیث / سلفی",
    "shia": "شیعہ",
    "qadiani": "قادیانی",
    "ghair_muslim": "غیر مسلم",
    "other": "دیگر بدمذہب",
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


def load_titles():
    """Hand-checked Urdu names for books uploaded with Roman/English titles (data/titles-ur.csv)."""
    path = os.path.join(ROOT, "data", "titles-ur.csv")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        return {r["identifier"].strip(): r["title_ur"].strip() for r in csv.DictReader(f) if r.get("title_ur", "").strip()}


def load_corrections():
    """Approved fixes from reports (data/corrections.csv); an empty cell leaves that field as harvested."""
    path = os.path.join(ROOT, "data", "corrections.csv")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        return {r["identifier"].strip(): r for r in csv.DictReader(f) if r.get("identifier", "").strip()}


ARABIC_SCRIPT = re.compile(r"[\u0600-\u06FF]")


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
    titles_ur = load_titles()
    corrections = load_corrections()
    meta = {"updated": time.strftime("%Y-%m-%d"), "languages": {}, "fann": FANN_LABELS, "maslak": MASLAK_LABELS}
    meta["authors"] = {a["display"]: {"maslak": a["maslak"], "death": a["death"]} for a in authors}
    # Telegram is off: its public previews list few real books and files cannot be read on the site
    tg_books = telegram.harvest() if os.environ.get("USE_TELEGRAM") == "1" else []
    # other book sites: (key, module, label shown on the site, maslak of the publisher or "")
    SITES = [
        ("dawateislami", dawateislami, "دعوت اسلامی", "ahlesunnat"),
        ("alahazratnetwork", alahazratnetwork, "اعلیٰ حضرت نیٹ ورک", "ahlesunnat"),
        ("alahazratnet", alahazratnet, "alahazrat.net", "ahlesunnat"),
        ("ataunnabi", blogger.Site("https://www.ataunnabi.com", "ataunnabi"), "عطاء النبی", "ahlesunnat"),
        ("aswajabooks", blogger.Site("https://www.aswajabooks.com", "aswajabooks"), "مكتبة أهل السنة والجماعة", ""),
        ("archivefile", archive_items, "archive.org (مجموعے)", ""),
    ]
    site_books = []
    for key, mod, site_label, site_maslak in SITES:
        if os.environ.get("SKIP_SITES") == "1":
            break
        print("Harvesting", key)
        try:
            for b in mod.harvest():
                b.update(source=key, site_label=site_label, site_maslak=b.pop("site_maslak_override", None) or site_maslak)
                site_books.append(b)
        except Exception as e:  # one broken site must not stop the weekly build
            print(f"  {key} failed: {e}")
    meta["sources"] = {"archive": "archive.org", "telegram": "Telegram", **{k: lbl for k, _, lbl, _ in SITES}}
    for lang, label, query, limit in QUERIES:
        print("Harvesting", label)
        raw = scrape(query, limit)
        records, seen = [], set()
        unmatched_creators = Counter()
        unmatched_samples = defaultdict(list)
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
            if a is None and creator:
                unmatched_creators[creator] += 1
                if len(unmatched_samples[creator]) < 3:
                    unmatched_samples[creator].append([ident, title[:180]])
            display_source = clean_title(title)
            # Roman titles stay as written: letter-by-letter conversion produced wrong names
            display = display_source
            wk = work_key(display_source)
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
                display_source[:200] if display != display_source else "",  # 11 source-language display title
            ])
        tg_count = 0
        for b in tg_books:
            title = telegram.book_title(b)
            if telegram.language_of(title + " " + b["caption"][:200]) != lang or f"tg:{b['post']}" in seen:
                continue
            seen.add(f"tg:{b['post']}")
            display = clean_title(title) or title
            a = match_author("", title + " " + b["caption"][:300], authors)
            wk = work_key(display)
            records.append([
                f"tg:{b['post']}", display[:200], a["display"] if a else "",
                detect_fann(title, b["caption"][:300]), a["maslak"] if a else "",
                century_of(a["death"]) if a and a["death"] else None,
                "" if is_generic(wk) else wk, b["views"], b["year"], "telegram",
                b["file"][:200], "", b["channel_title"][:80], b["size"],
            ])
            tg_count += 1
        print(f"  telegram books added: {tg_count}")
        site_count = 0
        by_ident = {r[0]: r for r in records}
        for b in site_books:
            if b["lang"] != lang or b["id"] in seen:
                continue
            arch = by_ident.get(b.get("archive_id") or "")
            if arch is not None:
                # the same archive.org upload: keep one entry, with the site's proper title and author
                if ARABIC_SCRIPT.search(b["title"]) and not ARABIC_SCRIPT.search(arch[1]):
                    arch[10] = arch[10] or arch[1]
                    arch[1] = b["title"][:200]
                if b["author"] and not arch[4]:
                    a2 = match_author(b["author"], b["title"], authors)
                    arch[2] = (a2["display"] if a2 else b["author"])[:120]
                    arch[4] = (a2["maslak"] if a2 else "") or b["site_maslak"]
                continue
            seen.add(b["id"])
            title = b["title"]
            display = title  # these sites give proper titles; clean_title would cut brackets etc.
            a = match_author(b["author"], title + " " + b["alt_title"], authors)
            wk = work_key(display)
            records.append([
                b["id"], display[:200], (a["display"] if a else b["author"])[:120],
                detect_fann(title + " " + b["alt_title"], b["genre"] + " " + b["description"][:200]),
                (a["maslak"] if a else "") or b["site_maslak"],
                century_of(a["death"]) if a and a["death"] else None,
                "" if is_generic(wk) else wk, 300, b["year"], b["source"],
                b["alt_title"][:200], "", b["site_label"], "", b["page"], b["pdf"], b["cover"], b.get("reader", ""),
            ])
            site_count += 1
        print(f"  other sites books added: {site_count}")
        records.sort(key=lambda r: -r[7])
        if lang == "ur" and titles_ur:
            # a checked Urdu name also serves the other copies/volumes grouped with that book;
            # each copy keeps its own volume number
            by_key = {r[6]: _VOL.sub("", titles_ur[r[0]]).strip() for r in records if r[0] in titles_ur and r[6]}
            for r in records:
                if r[0] in titles_ur:
                    name = titles_ur[r[0]]
                elif r[6] in by_key and not re.search(r"[\u0600-\u06FF]", r[1]):
                    vol = volume_of(r[10], r[1], r[0])
                    name = by_key[r[6]] + (f" جلد {vol}" if vol is not None else "")
                else:
                    continue
                if name != r[1]:
                    r[10] = r[10] or r[1]
                    r[1] = name
        for r in records:
            fix = corrections.get(r[0])
            if not fix:
                continue
            for col, i in (("title", 1), ("author", 2), ("fann", 3), ("maslak", 4)):
                v = (fix.get(col) or "").strip()
                if v:
                    if i == 1 and not r[10]:
                        r[10] = r[1]
                    r[i] = v
        with open(os.path.join(OUT, f"books-{lang}.json"), "w", encoding="utf-8") as f:
            json.dump(records, f, ensure_ascii=False, separators=(",", ":"))
        # small first file (most-read books) so the page shows something at once on slow networks
        with open(os.path.join(OUT, f"books-{lang}-top.json"), "w", encoding="utf-8") as f:
            json.dump(records[:1500], f, ensure_ascii=False, separators=(",", ":"))
        by_work = {}
        for row in records:
            group = by_work.setdefault(row[6] or row[0], {"fann": row[3], "maslak": "", "century": None})
            if not group["maslak"] and row[4]:
                group["maslak"] = row[4]
            if group["century"] is None and row[5]:
                group["century"] = row[5]
        fann_counts = Counter(g["fann"] for g in by_work.values())
        maslak_counts = Counter(g["maslak"] or "none" for g in by_work.values())
        century_counts = Counter(str(g["century"]) for g in by_work.values() if g["century"])
        meta["languages"][lang] = {
            "label": label,
            "count": len(records),
            "group_count": len(by_work),
            "fann_counts": dict(fann_counts),
            "maslak_counts": dict(maslak_counts),
            "century_counts": dict(century_counts),
            "unmatched_creators_top": [[name, count, unmatched_samples[name]] for name, count in unmatched_creators.most_common(30)],
        }
        with open(os.path.join(OUT, f"books-{lang}.json"), "rb") as f:
            full_bytes = f.read()
        with open(os.path.join(OUT, f"books-{lang}-top.json"), "rb") as f:
            top_bytes = f.read()
        full_gzip_bytes = len(gzip.compress(full_bytes, mtime=0))
        top_gzip_bytes = len(gzip.compress(top_bytes, mtime=0))
        meta["languages"][lang].update({
            "full_bytes": len(full_bytes),
            "full_gzip_bytes": full_gzip_bytes,
            "top_bytes": len(top_bytes),
            "top_gzip_bytes": top_gzip_bytes,
        })
        print(f"  saved {len(records)} records / {len(by_work)} groups; full {len(full_bytes):,} B / {full_gzip_bytes:,} B gzip; "
              f"top index {len(top_bytes):,} B / {top_gzip_bytes:,} B gzip")
        if by_work:
            none_pct = 100 * maslak_counts.get("none", 0) / len(by_work)
            other_pct = 100 * fann_counts.get("other", 0) / len(by_work)
            print(f"  maslak none: {none_pct:.1f}% | fann other: {other_pct:.1f}%")
        if unmatched_creators:
            print(f"  unmatched creator labels ({sum(unmatched_creators.values())} records; top 30):")
            for name, count in unmatched_creators.most_common(30):
                print(f"    {count:>6}  {name}")
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    site = "https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/"
    with open(os.path.join(os.path.dirname(OUT), "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                f'<url><loc>{site}</loc><lastmod>{meta["updated"]}</lastmod><changefreq>weekly</changefreq></url>\n</urlset>\n')


if __name__ == "__main__":
    main()
