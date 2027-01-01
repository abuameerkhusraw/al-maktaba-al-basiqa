"""Books kept in this repository itself (site/books/), listed by hand in data/local-books.csv:
PDFs sent straight to the library that live on no other site. Each opens in the browser's own PDF
viewer from the library's address and can be downloaded from there."""
import csv
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = "https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/books/"


def harvest():
    out = []
    with open(os.path.join(ROOT, "data", "local-books.csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            name = (r.get("file") or "").strip()
            if not name or not (r.get("title") or "").strip() or not os.path.exists(os.path.join(ROOT, "site", "books", name)):
                continue
            url = BASE + name
            out.append({
                "id": "local:" + os.path.splitext(name)[0],
                "title": r["title"].strip(), "alt_title": "", "author": (r.get("author") or "").strip(),
                "genre": "", "description": (r.get("note") or "").strip(), "cover": "",
                "page": url, "pdf": url, "reader": url,
                "lang": (r.get("lang") or "ur").strip(), "year": "", "fann": (r.get("fann") or "").strip(),
                "site_maslak_override": (r.get("maslak") or "").strip(),
            })
    return out
