"""Alahazrat Network (alahazratnetwork.org): books of Imam Ahmad Raza Khan and others, kept as
WP Download Manager pages listed in wpdmpro-sitemap.xml. Each page gives the title (h1), cover
(og:image), categories and a download link (?wpdmdl=<id>)."""
import html
import re

from .common import get, pmap, sitemap_locs

SITE = "https://www.alahazratnetwork.org"
URDU = re.compile(r"[ٹڈڑںےۓہھگچپژ]")
ARABIC = re.compile(r"[؀-ۿ]")


def _meta(page, prop):
    m = re.search(rf'<meta property="{prop}" content="([^"]*)"', page)
    return html.unescape(m.group(1)).strip() if m else ""


def book(url):
    page = get(url)
    if not page:
        return None
    m = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
    title = html.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip() if m else ""
    if not title or not ARABIC.search(title):  # English books are left out
        return None
    cats = [html.unescape(c).strip() for c in re.findall(r'href="[^"]*/download-category/[^"]*"[^>]*>([^<]+)<', page)]
    dl = re.search(r'\?wpdmdl=(\d+)', page)
    lang = "ur" if URDU.search(title) or any("Urdu" in c for c in cats) and not any("Arabic" in c for c in cats) else "ar"
    by_alahazrat = any("Alahazrat" in c or "Fatawa Razaviyyah" in c for c in cats)
    return {
        "id": "alahazratnetwork:" + (dl.group(1) if dl else url.rstrip("/").rsplit("/", 1)[-1][:60]),
        "title": title,
        "alt_title": _meta(page, "og:description")[:200],
        "author": "امام احمد رضا خان" if by_alahazrat else "",
        "genre": " ".join(cats),
        "description": "",
        "cover": _meta(page, "og:image"),
        "page": url,
        "pdf": f"{url.rstrip('/')}/?wpdmdl={dl.group(1)}" if dl else "",
        "reader": url,
        "lang": lang,
        "year": "",
    }


def harvest():
    urls = list(dict.fromkeys(sitemap_locs(get(SITE + "/wpdmpro-sitemap.xml"))))
    print(f"  alahazratnetwork: {len(urls)} download pages")
    return [b for b in pmap(book, urls) if b]
