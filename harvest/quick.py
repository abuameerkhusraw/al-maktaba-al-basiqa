"""Quick update of the live library, in about a minute (the full daily build takes ~45 minutes).

Starts from the live site's book lists, adds the books that are new in the library's own Hugging Face
dataset (Telegram group and readers' approved uploads, harvest/tg_mirror.py) and in data/local-books.csv,
and applies the AI check (data/ai-checked.csv) and the hand corrections (data/corrections.csv).
Nothing else is harvested: the other sources wait for the daily build.

A book whose maslak is shown only to logged-in ulama is left out of the public list here; the daily
build seals it into the ulama section (which is copied unchanged)."""
import gzip
import json
import os
import sys
import time
import urllib.error
import urllib.request
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harvest as H  # noqa: E402
import discover  # noqa: E402
from classify import century_of, detect_fann, is_generic, work_key  # noqa: E402
from sections import is_darsi, is_manuscript, is_taaruf  # noqa: E402
from sources import hf_books, local_books  # noqa: E402

LIVE = os.environ.get("CATALOGUE", "https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/data")
OUT = H.OUT


def get(name, required=True):
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{LIVE}/{name}?t={int(time.time())}",
                                    headers={"User-Agent": "basiqa-quick"}), timeout=120) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404 and not required:
            return None
        raise


def site_row(b, authors, uploaders):
    title = b["title"]
    fann = b.get("fann") or detect_fann(title + " " + b["alt_title"], b["genre"] + " " + b["description"][:200])
    a, author, maslak = H.attribute(b["author"], title + " " + b["alt_title"], fann, authors, uploaders)
    wk = work_key(title)
    return [b["id"], title[:200], author[:120], fann, maslak or b["site_maslak"],
            century_of(a["death"]) if a and a["death"] else None, "" if is_generic(wk) else wk,
            b.get("views") or 300, b["year"], b["source"], b["alt_title"][:200], "", b["site_label"], "",
            b["page"], b["pdf"], b["cover"], b.get("reader", "")]


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = json.loads(get("meta.json"))
    authors, uploaders = H.load_authors(), H.load_uploaders()
    corrections, ai_fixes = H.load_corrections(), H.load_ai_fixes()
    labels = {"hf": "المکتبۃ الباسقۃ (ٹیلیگرام / قارئین)", "local": "المکتبۃ الباسقۃ (براہِ راست)"}
    new_books = []
    for key, mod in (("hf", hf_books), ("local", local_books)):
        try:
            for b in mod.harvest():
                b.update(source=key, site_label=labels[key], site_maslak=b.pop("site_maslak_override", None) or "")
                new_books.append(b)
        except Exception as e:
            print(f"  {key} failed: {e}")
    for name in ("review.json",):
        data = get(name, required=False)
        if data:
            open(os.path.join(OUT, name), "wb").write(data)
    for lang in meta["languages"]:
        records = json.loads(get(f"books-{lang}.json"))
        sections = json.loads(get(f"sections-{lang}.json"))
        sealed = get(f"ulama-{lang}.json", required=False)
        if sealed:
            open(os.path.join(OUT, f"ulama-{lang}.json"), "wb").write(sealed)
        have = {r[0] for r in records}
        added = [site_row(b, authors, uploaders) for b in new_books if b["lang"] == lang and b["id"] not in have]
        added += discover.rows_for(lang, have | {r[0] for r in added})
        records += added
        for r in records:
            H.apply_ai(r, ai_fixes.get(r[0]), authors)
            fix = corrections.get(r[0])
            for col, i in (("title", 1), ("author", 2), ("fann", 3), ("maslak", 4)):
                v = ((fix or {}).get(col) or "").strip()
                if v:
                    if i == 1 and not r[10]:
                        r[10] = r[1]
                    r[i] = v
        records = [r for r in records if r[4] not in H.ULAMA_ONLY]
        records.sort(key=lambda r: -(r[7] or 0))
        for r in added:
            t = (r[1], r[10], "")
            for sec, test in (("darsiyat", is_darsi), ("makhtutat", is_manuscript), ("taaruf", is_taaruf)):
                if test(*t) and r[0] not in sections.get(sec, []):
                    sections.setdefault(sec, []).append(r[0])
        ids = {r[0] for r in records}
        sections = {k: [i for i in v if i in ids] for k, v in sections.items()}
        pref = {"ahlesunnat": 0, "mutaqaddimin": 0, "": 1, "none": 1}
        top = sorted(records, key=lambda r: pref.get(r[4] or "", 2))[:1500]
        full = json.dumps(records, ensure_ascii=False, separators=(",", ":")).encode()
        topb = json.dumps(top, ensure_ascii=False, separators=(",", ":")).encode()
        open(os.path.join(OUT, f"books-{lang}.json"), "wb").write(full)
        open(os.path.join(OUT, f"books-{lang}-top.json"), "wb").write(topb)
        with open(os.path.join(OUT, f"sections-{lang}.json"), "w", encoding="utf-8") as f:
            json.dump(sections, f, ensure_ascii=False, separators=(",", ":"))
        by_work = {}
        for row in records:
            g = by_work.setdefault(row[6] or row[0], {"fann": row[3], "maslak": "", "century": None})
            if not g["maslak"] and row[4]:
                g["maslak"] = row[4]
            if g["century"] is None and row[5]:
                g["century"] = row[5]
        m = meta["languages"][lang]
        if len(records) < 0.95 * (m.get("count") or 0) or len(full) < 1000:
            sys.exit(f"{lang}: list shrank from {m.get('count')} to {len(records)}; keeping the live site")
        m.update(count=len(records), group_count=len(by_work),
                 fann_counts=dict(Counter(g["fann"] for g in by_work.values())),
                 maslak_counts=dict(Counter(g["maslak"] or "none" for g in by_work.values())),
                 century_counts=dict(Counter(str(g["century"]) for g in by_work.values() if g["century"])),
                 section_counts={k: len(v) for k, v in sections.items()},
                 source_counts=dict(Counter(r[9] for r in records)),
                 full_bytes=len(full), full_gzip_bytes=len(gzip.compress(full, mtime=0)),
                 top_bytes=len(topb), top_gzip_bytes=len(gzip.compress(topb, mtime=0)))
        print(f"{lang}: {len(records)} books, {len(added)} new")
    meta["updated"] = time.strftime("%Y-%m-%d")
    meta["authors"] = {a["display"]: {"maslak": a["maslak"], "death": a["death"]} for a in authors}
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
