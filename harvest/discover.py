"""Find new books for each of the library's fanns on archive.org and add them after checking them.

For every fann (data: classify.FANN_RULES) and language, search archive.org for books whose title or
subject names that fann and that the library does not list yet (the daily build keeps only the most
read uploads). Each new book is read and checked like in harvest/enrich.py. It joins the library only
when its author is a listed author of data/authors.csv whose name is in the book (so its maslak is
known); a non-Sunni author's book then goes only to the ulama-only section, as for every book. Every other find waits
in data/discovered.csv with status "review" and is not shown.

Results: data/discovered.csv (status "added" rows are added by harvest.py and harvest/quick.py) and
the AI check of each find in data/ai-checked.csv. Environment: PER_FANN (new books per fann and
language in a run), LANGS (ur,ar), CATALOGUE, MAX_RUN (books per run).
"""
import csv
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import enrich as E  # noqa: E402
import harvest as H  # noqa: E402
from classify import FANN_RULES, clean_title, detect_fann, is_generic, work_key, century_of  # noqa: E402

FOUND = os.path.join(H.ROOT, "data", "discovered.csv")
COLS = ["identifier", "lang", "title", "author", "fann", "maslak", "century", "downloads", "year", "status",
        "reason", "searched_fann", "checked"]
PER_FANN = int(os.environ.get("PER_FANN") or "3")
MAX_RUN = int(os.environ.get("MAX_RUN") or "150")
LANG_Q = {"ur": "language:(urd OR urdu OR Urdu)", "ar": "language:(ara OR arabic OR Arabic)"}
ARABIC = re.compile(r"[\u0600-\u06FF]")


def load():
    if not os.path.exists(FOUND):
        return {}
    with open(FOUND, encoding="utf-8") as f:
        return {r["identifier"]: r for r in csv.DictReader(f)}


def save(rows):
    with open(FOUND, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        for r in sorted(rows.values(), key=lambda r: (r["lang"], r["fann"], r["identifier"])):
            w.writerow({k: r.get(k, "") for k in COLS})


def terms(words, lang):
    out = []
    for w in words:
        if ARABIC.search(w) and len(w) >= 3 and (lang == "ur" or not re.search(r"[ٹڈڑںےۓھگچپژکیۃ]", w)):
            out.append('"' + w.replace('"', "") + '"')
    return out[:10]


def main():
    found, checked = load(), E.load_checked()
    known = set(found) | set(checked)
    for lang in E.LANGS:
        known |= {r[0] for r in json.loads(E._get(f"{E.CATALOGUE}/books-{lang}.json", timeout=120))}
    authors, uploaders = H.load_authors(), H.load_uploaders()
    ai = E.AI()
    todo = []
    for lang in E.LANGS:
        for key, _label, words in FANN_RULES:
            t = terms(words, lang)
            if not t:
                continue
            q = f"mediatype:texts AND {LANG_Q[lang]} AND (title:({' OR '.join(t)}) OR subject:({' OR '.join(t)}))"
            try:
                items = H.scrape(q, 400)
            except Exception as e:
                print(f"  {lang} {key}: search failed {e}")
                continue
            new = [it for it in items if it.get("identifier") and it["identifier"] not in known
                   and H.first(it.get("title")).strip()]
            print(f"{lang} {key}: {len(items)} found, {len(new)} not in the library")
            for it in new[:PER_FANN]:
                known.add(it["identifier"])
                todo.append((lang, key, it))
    todo = todo[:MAX_RUN]
    run_ids = []
    for lang, key, it in todo:
        if not ai.alive() or time.time() - E.START > 2 * E.BUDGET:
            print("time or free AI allowance used up for this run; the next run carries on")
            break
        ident = it["identifier"]
        title = clean_title(H.first(it.get("title")).strip()) or H.first(it.get("title")).strip()
        creator = H.first(it.get("creator")).strip()
        a, author, maslak = H.attribute(creator, title, key, authors, uploaders)
        row = [ident, title[:200], author[:120], "other", "", None, "", int(it.get("downloads") or 0),
               H.first(it.get("date"))[:4], "archive", "", ""]
        rec = {"identifier": ident, "lang": lang, "title": title[:200], "searched_fann": key,
               "downloads": row[7], "year": row[8], "checked": time.strftime("%Y-%m-%d")}
        try:
            details, text, src = E.read_book(row, lang)
        except Exception as e:
            rec.update(status="error", reason=str(e)[:150])
            found[ident] = rec
            continue
        prompt = E.PROMPT.format(fanns=", ".join(E.FANN_LABELS), maslaks=", ".join(E.MASLAKS), title=title,
                                 author=author or "-", details=details[:1000] or "-", text=text or "-")
        ans, model = ai.ask(prompt)
        if ans is None:
            continue
        d = E.decide(row, lang, details, text, ans, authors, uploaders)
        # the fann the book was found under (its title or subject names it) is surer than the AI's
        title_fann = detect_fann(title, " ".join(map(str, it.get("subject") or [])) if isinstance(it.get("subject"), list) else str(it.get("subject") or ""))
        fann = title_fann if title_fann != "other" else key
        new_author = d[2] or (author if a is not None and d[4] else "")
        new_maslak = d[4] or ""
        if new_author and new_maslak and d[0] == "auto":
            status, reason = "added", ""
        else:
            status = "review"
            reason = d[1] or ("no listed author found in the book" if not new_author else "maslak not known")
        au = next((x for x in authors if x["display"] == new_author), None)
        rec.update(author=new_author or str(ans.get("author") or "")[:120], fann=fann, maslak=new_maslak or
                   str(ans.get("maslak") or ""), century=century_of(au["death"]) if au and au["death"] else "",
                   status=status, reason=reason)
        found[ident] = rec
        checked = E.load_checked()
        checked[ident] = {"identifier": ident, "lang": lang, "title": title[:200], "old_author": author, "old_fann": key,
                          "old_maslak": "", "ai_author": str(ans.get("author") or "")[:120], "ai_fann": str(ans.get("fann") or ""),
                          "ai_maslak": str(ans.get("maslak") or ""), "ai_lang": str(ans.get("language") or "")[:5],
                          "ai_role": str(ans.get("role") or "")[:20], "confidence": str(ans.get("confidence") or ""),
                          "evidence": str(ans.get("evidence") or "")[:200], "text_from": src, "model": model,
                          "decision": "auto" if status == "added" else "review", "reason": "found by search; " + reason,
                          "author": new_author, "fann": fann if status == "added" else "", "maslak": new_maslak,
                          "checked": rec["checked"]}
        E.save_checked(checked)
        run_ids.append(ident)
        print(f"  {status:7} {lang} {key:12} {ident[:45]:45} {rec['author'][:30]} {rec['maslak']} {reason[:60]}")
    save(found)
    pub = sum(1 for i in run_ids if found[i]["status"] == "added")
    print(f"done: {len(run_ids)} new books read, {pub} added, {len(run_ids) - pub} held for review")


def rows_for(lang, have):
    """Library rows for this language's public finds that the library does not list yet."""
    out = []
    for r in load().values():
        if r.get("status") not in ("added", "public") or r["lang"] != lang or r["identifier"] in have:
            continue
        wk = work_key(r["title"])
        out.append([r["identifier"], r["title"][:200], r["author"][:120], r["fann"], r["maslak"],
                    int(r["century"]) if (r.get("century") or "").isdigit() else None, "" if is_generic(wk) else wk,
                    int(r.get("downloads") or 0), r.get("year", ""), "archive", "", ""])
    return out


if __name__ == "__main__":
    main()
