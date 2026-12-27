"""Free automatic check of readers' corrections (runs with the daily build, no paid service).

For every mistake report on a book (from the comments Worker), compare what the library shows
with what the book's own source says: the archive.org "creator" field, and the author and maslak
that data/authors.csv gives for that creator. The result goes to site/data/review.json, which the
daily 8 PM report reads, so each report arrives with a "source agrees / differs" note.
"""
import json
import os
import urllib.parse
import urllib.request

COMMENTS = "https://basiqa-comments.abuameerkhusraw.workers.dev/api/comments.json?mistakes=1&site=maktaba&limit=2000"


def _get(url, timeout=20):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "basiqa-review"}), timeout=timeout) as r:
        return json.load(r)


def _creator(archive_id):
    try:
        m = _get(f"https://archive.org/metadata/{urllib.parse.quote(archive_id)}/metadata").get("result", {})
    except Exception:
        return ""
    c = m.get("creator", "")
    return ", ".join(c) if isinstance(c, list) else str(c or "")


def build(out_dir, corrections, authors, match_author, maslak_labels):
    try:
        comments = _get(COMMENTS).get("comments", [])
    except Exception as e:
        print(f"  review: comments not reachable ({e})")
        return
    rows = {}
    for name in os.listdir(out_dir):
        if name.startswith("books-") and name.endswith(".json") and not name.endswith("-top.json"):
            with open(os.path.join(out_dir, name), encoding="utf-8") as f:
                for r in json.load(f):
                    rows[r[0]] = r
    out = []
    for c in comments:
        if not c.get("page", "").startswith("book:"):
            continue
        bid = c["page"][5:]
        r = rows.get(bid)
        item = {"comment": c["id"], "user": c.get("user"), "created": c.get("created"), "book": bid,
                "title": c.get("page_title", ""), "mistake": c.get("mistake_ur") or c.get("mistake"),
                "body": c.get("body", ""), "fixed_by_hand": bid in corrections}
        if r is None:
            item["check"] = "کتاب اب عام فہرست میں نہیں (ہٹا دی گئی یا علماء کے حصے میں ہے)"
            out.append(item)
            continue
        item["now"] = {"author": r[2], "fann": r[3], "maslak": maslak_labels.get(r[4] or "", r[4] or "غیر متعین")}
        creator = "" if ":" in bid else _creator(bid)   # plain ids are archive.org items
        item["source_creator"] = creator
        a = match_author(creator, r[1], authors) if (creator or r[1]) else None
        if a:
            item["source_says"] = {"author": a["display"], "maslak": maslak_labels.get(a["maslak"], a["maslak"])}
            same_author = a["display"] == r[2]
            same_maslak = (a["maslak"] or "") == (r[4] or "")
            item["check"] = "ماخذ موجودہ اندراج سے متفق ہے" if same_author and same_maslak else "ماخذ کچھ اور کہتا ہے: تبصرہ غالباً درست ہے"
        elif creator:
            item["check"] = "ماخذ میں مصنف کا نام ہے مگر معروف مصنفین کی فہرست میں نہیں: خود دیکھنا ہوگا"
        else:
            item["check"] = "ماخذ میں مصنف درج نہیں: خود دیکھنا ہوگا"
        out.append(item)
    with open(os.path.join(out_dir, "review.json"), "w", encoding="utf-8") as f:
        json.dump({"items": out}, f, ensure_ascii=False, indent=0)
    print(f"  review: {len(out)} reader corrections checked against their sources")
