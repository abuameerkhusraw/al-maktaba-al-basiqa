"""Books copied to the library's own Hugging Face dataset by harvest/tg_mirror.py: files from the
library's Telegram group/channel, and books that readers sent through the site and the admin approved.
They open in the site's own reader (site/reader.html), which reads the PDF straight from Hugging Face.

The dataset's manifest.json lists every file. Maslak: each chat's row in data/telegram-mirror.csv;
a topic name can be given a fann in data/telegram-topics.csv."""
import csv
import json
import os
import re
import urllib.parse
import urllib.request

import telegram

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SITE = "https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/"


def repo_name():
    with open(os.path.join(ROOT, "data", "huggingface.json"), encoding="utf-8") as f:
        repo = (json.load(f).get("repo") or "").strip()
    if repo or not os.environ.get("HF_TOKEN"):
        return repo
    req = urllib.request.Request("https://huggingface.co/api/whoami-v2", headers={"Authorization": "Bearer " + os.environ["HF_TOKEN"]})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["name"] + "/al-maktaba-al-basiqa"


def _csv(name, key):
    path = os.path.join(ROOT, "data", name)
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        return {(r.get(key) or "").strip(): r for r in csv.DictReader(f) if (r.get(key) or "").strip()}


def harvest():
    repo = repo_name()
    if not repo:
        return []
    base = f"https://huggingface.co/datasets/{repo}/resolve/main/"
    try:
        with urllib.request.urlopen(base + "manifest.json", timeout=60) as r:
            m = json.load(r)
    except Exception as e:  # dataset not made yet
        print("  hugging face manifest not readable:", e)
        return []
    chats, topics = _csv("telegram-mirror.csv", "chat"), _csv("telegram-topics.csv", "topic")
    out = []

    def book(key, path, title, lang, page, **kw):
        url = base + urllib.parse.quote(path)
        pdf = path.lower().endswith(".pdf")
        out.append({"id": "hf:" + key, "title": title, "alt_title": kw.get("alt", ""),
                    "author": kw.get("author", ""), "genre": kw.get("genre", ""), "description": kw.get("desc", ""),
                    "cover": "", "page": page or url, "pdf": url,
                    "reader": SITE + "reader.html?file=" + urllib.parse.quote(url, safe="") if pdf else "",
                    "lang": lang, "year": kw.get("year", ""), "fann": kw.get("fann", ""),
                    "site_maslak_override": kw.get("maslak", "")})

    for b in m.get("books", []):
        tb = {"caption": b.get("caption", ""), "file": b.get("file", "")}
        title = telegram.book_title(tb) or b["file"]
        topic = b.get("topic", "")
        fann = (topics.get(topic) or {}).get("fann", "").strip()
        chat = chats.get(b["chat"]) or {}
        book(f"{b['chat']}-{b['msg']}", b["path"], title[:200], telegram.language_of(title + " " + tb["caption"][:200]),
             f"https://t.me/{b['chat']}/{b['msg']}", alt=(re.sub(r"\.\w+$", "", b.get("file", "")) + " " + tb["caption"][:150]).strip()[:200],
             genre=topic, desc=tb["caption"][:300], year=(b.get("date") or "")[:4], fann=fann,
             maslak=(chat.get("maslak") or "").strip())
    for u in m.get("uploads", []):
        book(f"up-{u['id']}", u["path"], (u.get("title") or "")[:200], u.get("lang") or "ur", "",
             author=u.get("author", ""), desc=u.get("note", ""), fann=u.get("fann", ""),
             year=(u.get("approved") or "")[:4])
    return out
