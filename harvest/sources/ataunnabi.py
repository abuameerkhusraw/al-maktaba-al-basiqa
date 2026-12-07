"""ataunnabi.com (Blogger): Ahl-e-Sunnat book posts with proper Urdu titles, author, year and a
PDF link (mostly on archive.org). Read through the Blogger JSON feed, 150 posts per request."""
import html
import json
import re
import urllib.parse

from .common import get

SITE = "https://www.ataunnabi.com"
ARCHIVE = re.compile(r"https?://(?:www\.)?archive\.org/(?:download|details)/([^/\"'?#]+)")
PDF = re.compile(r'href="(https?://[^"]+?\.pdf)"', re.I)
DRIVE = re.compile(r'href="(https?://drive\.google\.com/[^"]+)"')
URDU = re.compile(r"[ٹڈڑںےۓہھگچپژ]")


def _text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def entry_to_book(e):
    title = _text(e.get("title", {}).get("$t", ""))
    content = e.get("content", {}).get("$t", "") or e.get("summary", {}).get("$t", "")
    pdf = PDF.search(content)
    drive = DRIVE.search(content)
    arch = ARCHIVE.search(content)
    if not title or not (pdf or drive or arch):
        return None
    text = _text(content)
    author = re.search(r"✍️\s*(.+?)\s+(?:موضوع|صفحات|سال)", text)
    year = re.search(r"سالِ? اشاعت\s*(\d{4})", text)
    link = next((l["href"] for l in e.get("link", []) if l.get("rel") == "alternate"), "")
    cats = [c.get("term", "") for c in e.get("category", [])]
    thumb = (e.get("media$thumbnail") or {}).get("url", "")
    archive_id = urllib.parse.unquote(arch.group(1)) if arch else ""
    return {
        "id": "ataunnabi:" + (re.sub(r"^https?://[^/]+/|\.html$", "", link).replace("/", "-") if link else title[:40]),
        "title": title,
        "alt_title": "",
        "author": author.group(1).strip()[:120] if author else "",
        "genre": " ".join(cats),
        "description": text[:400],
        "cover": re.sub(r"=s72-c$", "=s400", thumb),
        "page": link.replace("http://", "https://"),
        "pdf": pdf.group(1) if pdf else (drive.group(1) if drive else ""),
        "reader": f"https://archive.org/embed/{archive_id}" if archive_id else "",
        "archive_id": archive_id,
        "lang": "ur" if URDU.search(title + text[:200]) else "ar",
        "year": year.group(1) if year else "",
    }


def harvest():
    out, start = [], 1
    while True:
        raw = get(f"{SITE}/feeds/posts/default?alt=json&max-results=150&start-index={start}")
        try:
            entries = json.loads(raw)["feed"].get("entry", []) if raw else []
        except ValueError:
            entries = []
        if not entries:
            break
        out += [b for b in map(entry_to_book, entries) if b]
        start += len(entries)
    print(f"  ataunnabi: {len(out)} book posts")
    return out
