"""Free check of each book's own contents, to correct its author, fann and maslak.

For a book whose maslak is unidentified, whose fann is "other" or that shows no author, read its
first pages (title page, preface, contents): archive.org's own text of the scan, or the PDF's text,
or OCR of the first pages (tesseract) when the scan has no usable text. A free AI model then reads
that text and names the author, fann, maslak and language.

What is changed automatically is decided by data/authors.csv, never by the AI alone:
  - the author and maslak change only when the AI's author is a listed author AND that author's name
    really appears in the book's text or archive.org details;
  - a fann changes only from "other", when the AI is sure.
Everything else (a new author, a maslak guessed from the book's style, a different fann or language)
goes to the owner's review list and changes nothing.

Results: data/ai-checked.csv (every book read; decision "auto" rows are applied by harvest.py and
harvest/quick.py before the hand corrections in data/corrections.csv) and data/ai-report.md.

Free AI, in this order: Groq (secret GROQ_API_KEY, if set), then Pollinations (free, no key, one answer
every 45 seconds). Each model has a daily limit; when every model is
used up the run stops and the next run carries on.

Environment: LIMIT (books per run), LANGS (ur,ar), IDS (comma list, only these), CATALOGUE (base URL of
the live site/data folder), MIN_GAP (seconds between calls to one model).
"""
import csv
import gzip
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classify import FANN_LABELS, norm  # noqa: E402
import harvest as H  # noqa: E402

ROOT = H.ROOT
CHECKED = os.path.join(ROOT, "data", "ai-checked.csv")
REPORT = os.path.join(ROOT, "data", "ai-report.md")
CATALOGUE = os.environ.get("CATALOGUE", "https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/data")
LIMIT = int(os.environ.get("LIMIT") or "400")
LANGS = [x for x in (os.environ.get("LANGS") or "ur,ar").split(",") if x]
IDS = [x.strip() for x in (os.environ.get("IDS") or "").split(",") if x.strip()]
MIN_GAP = float(os.environ.get("MIN_GAP") or "46")
MAX_PDF = 80 * 1024 * 1024
BUDGET = float(os.environ.get("BUDGET_MIN") or "28") * 60   # minutes of reading per run; the next run carries on
START = time.time()
UA = {"User-Agent": "al-maktaba-al-basiqa-enrich/1.0 (free Islamic library catalogue)"}
FIELDS = ["identifier", "lang", "title", "old_author", "old_fann", "old_maslak", "ai_author", "ai_role", "ai_fann",
          "ai_maslak", "ai_lang", "confidence", "evidence", "text_from", "model", "decision", "reason",
          "author", "fann", "maslak", "checked"]
MASLAKS = ["ahlesunnat", "deobandi", "ahlehadith", "shia", "qadiani", "ghair_muslim", "other", "mutaqaddimin", "unknown"]
ARABIC = re.compile(r"[\u0600-\u06FF\u0750-\u077F]")


# ---------------------------------------------------------------- reading the book

def _get(url, timeout=60, rng=None, limit=None):
    h = dict(UA)
    if rng:
        h["Range"] = rng
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout) as r:
        size = int(r.headers.get("Content-Length") or 0)
        if limit and size > limit:
            raise ValueError(f"too big ({size} bytes)")
        return r.read(limit + 1 if limit else -1)


def _good(text):
    """Enough real letters to be worth reading (archive.org's Urdu OCR is often noise)."""
    letters = len(ARABIC.findall(text)) + len(re.findall(r"[A-Za-z]", text))
    words = re.findall(r"[\u0600-\u06FF]{2,}", text)
    long_ok = sum(1 for w in words if 2 <= len(w) <= 12)
    return letters >= 300 and (not words or long_ok / len(words) > 0.7)


def _clean(text, n=3000):
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines()]
    lines = [ln for ln in lines if len(re.findall(r"\w", ln)) >= 3]
    return "\n".join(lines)[:n]


def _ocr_pdf(path, lang):
    langs = {"ur": "urd+ara", "ar": "ara", "en": "eng", "hi": "hin+eng"}.get(lang, "urd+ara")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-f", "1", "-l", "8", "-r", "150", "-gray", "-png", path, os.path.join(tmp, "p")],
                       check=False, timeout=180, capture_output=True)
        out = []
        for name in sorted(os.listdir(tmp)):
            r = subprocess.run(["tesseract", os.path.join(tmp, name), "stdout", "-l", langs, "--psm", "3"],
                               capture_output=True, timeout=120, text=True)
            out.append(r.stdout)
        return "\n".join(out)


def _pdf_text(url, lang):
    data = _get(url, timeout=180, limit=MAX_PDF)
    if len(data) > MAX_PDF:
        raise ValueError("too big")
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        f.write(data)
        f.flush()
        r = subprocess.run(["pdftotext", "-f", "1", "-l", "14", "-enc", "UTF-8", f.name, "-"],
                           capture_output=True, timeout=120, text=True)
        if _good(r.stdout):
            return r.stdout, "pdf-text"
        return _ocr_pdf(f.name, lang), "ocr"


def read_book(row, lang):
    """(details from the source, first pages' text, where the text came from)."""
    ident = row[0]
    details, text, src = "", "", ""
    if ":" not in ident or ident.startswith("archivefile:"):
        aid = ident.split(":", 1)[1] if ident.startswith("archivefile:") else ident
        aid = aid.split("/")[0]
        m = json.loads(_get(f"https://archive.org/metadata/{urllib.parse.quote(aid)}", timeout=40))
        md = m.get("metadata", {})
        parts = []
        for k in ("title", "creator", "publisher", "subject", "description", "language", "date"):
            v = md.get(k)
            if v:
                v = " | ".join(map(str, v)) if isinstance(v, list) else str(v)
                parts.append(f"{k}: {re.sub('<[^>]+>', ' ', v)[:500]}")
        details = "\n".join(parts)
        files = m.get("files", [])
        pdfs = sorted((f for f in files if f.get("name", "").lower().endswith(".pdf")), key=lambda f: -int(f.get("size") or 0))
        txts = [f for f in files if f.get("name", "").endswith("_djvu.txt")]
        if ident.startswith("archivefile:") and "/" in ident.split(":", 1)[1]:
            want = ident.split(":", 1)[1].split("/", 1)[1]
            pdfs = [f for f in pdfs if f["name"] == want] or pdfs
            txts = [f for f in txts if f["name"].startswith(want.rsplit(".", 1)[0])] or txts
        elif pdfs:
            base = pdfs[0]["name"].rsplit(".", 1)[0]
            txts = [f for f in txts if f["name"].startswith(base)] or txts
        if txts:
            try:
                t = _get(f"https://archive.org/download/{urllib.parse.quote(aid)}/{urllib.parse.quote(txts[0]['name'])}",
                         timeout=60, rng="bytes=0-40000").decode("utf-8", "ignore")
                if _good(t):
                    text, src = t, "archive-text"
            except Exception:
                pass
        if not text and pdfs and int(pdfs[0].get("size") or 0) <= MAX_PDF:
            url = f"https://archive.org/download/{urllib.parse.quote(aid)}/{urllib.parse.quote(pdfs[0]['name'])}"
            text, src = _pdf_text(url, lang)
    else:
        pdf = row[15] if len(row) > 15 else ""
        details = f"title: {row[1]}\nalt title: {row[10] if len(row) > 10 else ''}\nsource: {row[12] if len(row) > 12 else row[9]}"
        if pdf and pdf.lower().split("?")[0].endswith(".pdf"):
            text, src = _pdf_text(pdf, lang)
    return details, _clean(text), src or "none"


# ---------------------------------------------------------------- the free AI

PROMPT = """You catalogue Islamic books for a Sunni Hanafi library. Below are the source details and the
first pages (title page, preface, contents; OCR, may be noisy) of one book. Answer ONLY a JSON object:
{{"author": name of the book's author as written in the book (empty if not stated),
 "role": one of "author","translator","commentator","compiler" (the person named in "author"),
 "fann": one of {fanns},
 "maslak": one of {maslaks} - the author's school of thought: "ahlesunnat" = Ahl-e-Sunnat wa Jamaat (Barelvi),
   "mutaqaddimin" = classical scholar before 1000 AH, "unknown" if the text does not show it,
 "language": two-letter code of the book's main language (ur, ar, fa, en, hi),
 "confidence": 0 to 1, how sure you are of author and maslak together,
 "evidence": a short exact quote (max 15 words) from the text that shows the author or maslak}}
Do not guess an author from the title alone. Never invent a quote.

Library title: {title}
Current author in library: {author}
Source details:
{details}

First pages:
{text}"""


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None   # a redirected POST would turn into a GET and lose the question


NO_REDIRECT = urllib.request.build_opener(_NoRedirect)


class AI:
    def __init__(self):
        self.models = []
        if os.environ.get("GROQ_API_KEY"):
            # each model has its own free daily allowance; when one is used up the next one answers
            for m in ("meta-llama/llama-4-scout-17b-16e-instruct", "qwen/qwen3-32b", "openai/gpt-oss-120b",
                      "llama-3.3-70b-versatile", "meta-llama/llama-4-maverick-17b-128e-instruct", "llama-3.1-8b-instant"):
                self.models.append(("groq", m, "https://api.groq.com/openai/v1/chat/completions", os.environ["GROQ_API_KEY"]))
        # Pollinations: a free public AI service that needs no key or account: one answer every 45 seconds
        self.models.append(("pollinations", "openai", "https://text.pollinations.ai/openai", ""))
        self.dead, self.last, self.fails = set(), {}, {}

    def ask(self, prompt):
        for prov, model, url, key in self.models:
            if model in self.dead:
                continue
            wait = self.last.get(prov, 0) + (MIN_GAP if prov == "pollinations" else 2.5) - time.time()
            for _try in range(4):
                if wait > 0:
                    time.sleep(wait)
                got = self._call(prov, model, url, key, prompt)
                if isinstance(got, float):   # "retry after N seconds": wait, same model
                    wait = got
                    continue
                break
            else:
                continue
            if got is not None:
                return got
        return None, ""

    def _call(self, prov, model, url, key, prompt):
        body = {"model": model, "temperature": 0, "max_tokens": 400,
                "messages": [{"role": "user", "content": prompt}]}
        if prov == "pollinations":
            body["response_format"] = {"type": "json_object"}
        headers = {"Content-Type": "application/json", **UA}
        if key:
            headers["Authorization"] = "Bearer " + key
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers)
        self.last[prov] = time.time()
        try:
            with NO_REDIRECT.open(req, timeout=90) as r:
                raw = r.read()
            if r.headers.get("Content-Encoding") == "gzip":
                raw = gzip.decompress(raw)
            try:
                out = json.loads(raw)["choices"][0]["message"]["content"] or ""
            except (ValueError, KeyError, IndexError, TypeError):
                print(f"    {model}: unexpected answer {r.status} {raw[:200]!r}")
                self.fails[model] = self.fails.get(model, 0) + 1
                if self.fails[model] >= 3:
                    self.dead.add(model)
                return None
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308):
                print(f"    {model}: redirected to {e.headers.get('Location')}")
                self.dead.add(model)
                return None
            msg = e.read()[:300].decode("utf-8", "ignore")
            if not re.search(r"[Rr]etry after|try again in", msg):
                print(f"    {model}: HTTP {e.code} {msg[:160]}")
            if e.code in (401, 403, 404):
                self.dead.add(model)   # not available: try the next model
            elif e.code in (402, 413, 429) or "limit" in msg.lower():
                if re.search(r"per day|\bTPD\b|\bRPD\b", msg):
                    self.dead.add(model)   # this model's free daily allowance is used up
                    return None
                m = re.search(r"[Rr]etry after (\d+)|try again in (?:(\d+)m)?([\d.]+)s", msg)
                if m:
                    sec = float(m.group(1) or 0) + 60 * float(m.group(2) or 0) + float(m.group(3) or 0)
                    if sec <= 120:
                        return sec + 1
                self.fails[model] = self.fails.get(model, 0) + 1
                if self.fails[model] >= 3:
                    self.dead.add(model)   # used up for today: the next run carries on
            return None
        except Exception as e:
            print(f"    {model}: {e}")
            return None
        out = re.sub(r"<think>.*?</think>", "", out, flags=re.S)
        m = re.search(r"\{.*\}", out, re.S)
        if m:
            try:
                self.fails[model] = 0
                return json.loads(m.group(0)), model
            except ValueError:
                pass
        return None

    def alive(self):
        return any(m not in self.dead for _, m, _, _ in self.models)


# ---------------------------------------------------------------- deciding

def decide(row, lang, details, text, ans, authors, uploaders):
    """Return (decision, reason, author, fann, maslak) for the fields to apply automatically."""
    title, old_author, old_fann, old_maslak = row[1], row[2], row[3], row[4]
    ai_author = str(ans.get("author") or "").strip()
    if re.fullmatch(r"[-–—?.\s]*|(unknown|anonymous|not stated|n/?a|none)|مؤلف غير معروف|غير معروف|نامعلوم|مجهول", ai_author, re.I):
        ai_author = ""
    fann = str(ans.get("fann") or "").strip()
    maslak = str(ans.get("maslak") or "unknown").strip()
    try:
        conf = float(ans.get("confidence") or 0)
    except (TypeError, ValueError):
        conf = 0.0
    hay = " " + norm(details + " " + text) + " "
    new_author = new_fann = new_maslak = ""
    review = []
    if ai_author:
        fann_for_rules = fann if fann in FANN_LABELS else old_fann
        a, shown, list_maslak = H.attribute(ai_author, title, fann_for_rules, authors, uploaders)
        in_text = a is not None and any(len(v) >= 4 and v in hay for v in a["variants"])
        if a is not None and in_text:
            if not old_author or norm(old_author) != norm(a["display"]):
                new_author = a["display"]
            if list_maslak and list_maslak != old_maslak:
                if old_maslak:
                    review.append(f"listed author {a['display']} is {list_maslak}, library shows {old_maslak}")
                    new_author = ""
                else:
                    new_maslak = list_maslak
        elif a is not None:
            review.append(f"AI names listed author {a['display']} but the name is not in the text")
        elif not H.is_uploader(ai_author, uploaders):
            if maslak in MASLAKS and maslak != "unknown":
                review.append(f"new author «{ai_author}», AI thinks {maslak}")
            elif not old_author:
                review.append(f"new author «{ai_author}»")
    if fann in FANN_LABELS and fann != old_fann:
        if old_fann == "other" and fann != "other" and conf >= 0.7:
            new_fann = fann
        elif old_fann != "other" and fann != "other" and conf >= 0.85:
            review.append(f"AI fann {fann}, library {old_fann}")
    ai_lang = str(ans.get("language") or "").strip()[:2]
    if ai_lang and ai_lang != lang and conf >= 0.8 and len(text) > 500:
        review.append(f"AI language {ai_lang}")
    if new_author or new_fann or new_maslak:
        return ("auto" if not review else "auto+review"), "; ".join(review), new_author, new_fann, new_maslak
    if review:
        return "review", "; ".join(review), "", "", ""
    return "same", "", "", "", ""


# ---------------------------------------------------------------- main

def load_checked():
    if not os.path.exists(CHECKED):
        return {}
    with open(CHECKED, encoding="utf-8") as f:
        return {r["identifier"]: r for r in csv.DictReader(f)}


def save_checked(rows):
    with open(CHECKED, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in sorted(rows.values(), key=lambda r: (r.get("checked", ""), r["identifier"])):
            w.writerow({k: r.get(k, "") for k in FIELDS})


def write_report(rows, run_ids):
    def block(items):
        c = {}
        for r in items:
            c[r["decision"]] = c.get(r["decision"], 0) + 1
        return c
    allc, runc = block(rows.values()), block([rows[i] for i in run_ids if i in rows])
    lines = ["# AI categorization report", "",
             f"Last run: {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}, {len(run_ids)} books.", "",
             "| | this run | all |", "|---|---|---|"]
    for k, lbl in (("auto", "changed automatically"), ("auto+review", "changed, with a point to review"),
                   ("review", "review only (nothing changed)"), ("same", "nothing to change"),
                   ("notext", "no readable text"), ("error", "could not be read")):
        lines.append(f"| {lbl} | {runc.get(k, 0)} | {allc.get(k, 0)} |")
    lines += ["", "## This run", ""]
    for i in run_ids:
        r = rows.get(i)
        if not r:
            continue
        ch = ", ".join(x for x in (r["author"] and f"author → {r['author']}", r["fann"] and f"fann → {r['fann']}",
                                    r["maslak"] and f"maslak → {r['maslak']}") if x)
        lines.append(f"- `{i}` {r['title'][:70]} — **{r['decision']}** {ch} {('· ' + r['reason']) if r['reason'] else ''}")
    with open(REPORT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def candidates(checked):
    out = []
    for lang in LANGS:
        rows = json.loads(_get(f"{CATALOGUE}/books-{lang}.json", timeout=120))
        for r in rows:
            if IDS:
                if r[0] in IDS:
                    out.append((lang, r))
                continue
            if r[0] in checked or r[0].startswith(("tg:", "rekhta:", "scribd:")):
                continue
            if not r[4] or r[3] == "other" or not r[2]:
                out.append((lang, r))
    out.sort(key=lambda x: -(x[1][7] or 0))   # most-read first
    return out[:LIMIT]


def main():
    checked = load_checked()
    todo = candidates(checked)
    authors, uploaders = H.load_authors(), H.load_uploaders()
    ai = AI()
    if not ai.models:
        sys.exit("no free AI available")
    print(f"{len(todo)} books to read; models: {[m for _, m, _, _ in ai.models]}")
    run_ids = []

    def fetch(item):
        lang, row = item
        try:
            return item, read_book(row, lang), None
        except Exception as e:
            return item, None, str(e)[:200]

    def fetched():   # read 8 books at a time, so a stopped run does not wait for books it will not use
        with ThreadPoolExecutor(4) as pool:
            for i in range(0, len(todo), 8):
                yield from pool.map(fetch, todo[i:i + 8])

    if True:
        for (lang, row), got, err in fetched():
            if not ai.alive() or time.time() - START > BUDGET:
                print("time or free AI allowance used up for this run; the next run carries on")
                break
            rec = {"identifier": row[0], "lang": lang, "title": row[1][:200], "old_author": row[2], "old_fann": row[3],
                   "old_maslak": row[4], "checked": time.strftime("%Y-%m-%d")}
            if got is None:
                rec.update(decision="error", reason=err)
            else:
                details, text, src = got
                rec["text_from"] = src
                if len(text) < 150 and len(details) < 80:
                    rec.update(decision="notext")
                else:
                    prompt = PROMPT.format(fanns=", ".join(FANN_LABELS), maslaks=", ".join(MASLAKS), title=row[1],
                                           author=row[2] or "-", details=details[:1000] or "-", text=text or "-")
                    ans, model = ai.ask(prompt)
                    if ans is None:   # not recorded: tried again in a later run
                        if not ai.alive():
                            break
                        continue
                    else:
                        d = decide(row, lang, details, text, ans, authors, uploaders)
                        rec.update(ai_author=str(ans.get("author") or "")[:120], ai_role=str(ans.get("role") or "")[:20],
                                   ai_fann=str(ans.get("fann") or "")[:20], ai_maslak=str(ans.get("maslak") or "")[:20],
                                   ai_lang=str(ans.get("language") or "")[:5], confidence=str(ans.get("confidence") or ""),
                                   evidence=str(ans.get("evidence") or "")[:200], model=model,
                                   decision=d[0], reason=d[1], author=d[2], fann=d[3], maslak=d[4])
            checked[row[0]] = rec
            run_ids.append(row[0])
            print(f"  {rec['decision']:12} {row[0][:50]:50} {rec.get('author', '')} {rec.get('fann', '')} {rec.get('maslak', '')} {rec.get('reason', '')[:80]}")
    save_checked(checked)
    write_report(checked, run_ids)
    print(f"done: {len(run_ids)} books")


def merge(ours_checked, ours_found):
    """After another run changed the result files: add this run's rows on top of theirs."""
    import discover
    rows = load_checked()
    with open(ours_checked, encoding="utf-8") as f:
        rows.update({r["identifier"]: r for r in csv.DictReader(f)})
    save_checked(rows)
    if ours_found and os.path.exists(ours_found):
        found = discover.load()
        with open(ours_found, encoding="utf-8") as f:
            found.update({r["identifier"]: r for r in csv.DictReader(f)})
        discover.save(found)


if __name__ == "__main__":
    if sys.argv[1:2] == ["merge"]:
        merge(*sys.argv[2:4])
    else:
        main()
