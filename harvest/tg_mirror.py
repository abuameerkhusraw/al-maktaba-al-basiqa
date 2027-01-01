"""Copies book files from the library's own Telegram group/channel (and from books that readers sent
through the site and the admin approved) to a public Hugging Face dataset, so they open in the
library's own reader. Runs in GitHub Actions (.github/workflows/tg-mirror.yml).

Reads with a Telegram bot over MTProto (Telethon), so files up to 2 GB can be downloaded and old
posts are reached by their message numbers. The bot must be a member (admin) of each chat listed in
data/telegram-mirror.csv with mirror=1.

State lives next to the files, in manifest.json of the dataset: the last message number read per
chat, topic names, every copied book, and public channels that books were forwarded from.

Secrets (environment): HF_TOKEN (write), TG_API_ID, TG_API_HASH, TG_BOT_TOKEN.
Nothing happens when any of them is missing.
"""
import asyncio
import csv
import json
import os
import re
import sys
import tempfile
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKER = "https://basiqa-comments.abuameerkhusraw.workers.dev"
BOOK_EXT = re.compile(r"\.(pdf|epub|docx?)$", re.I)
SKIP = re.compile(r"rekhta|ریختہ", re.I)        # Rekhta does not allow its books to be copied
RUN_BYTES = int(os.environ.get("RUN_BYTES", 6 * 1024**3))   # per run; the rest waits for the next run
RUN_SECONDS = int(os.environ.get("RUN_SECONDS", 75 * 60))
MAX_FILE = 1900 * 1024**2
BATCH_FILES, BATCH_BYTES = 20, 1500 * 1024**2
EMPTY_BATCHES_STOP = 4      # 400 message numbers with nothing in them = end of the chat


def hf_repo(api):
    with open(os.path.join(ROOT, "data", "huggingface.json"), encoding="utf-8") as f:
        repo = (json.load(f).get("repo") or "").strip()
    return repo or os.environ.get("HF_REPO") or f"{api.whoami()['name']}/al-maktaba-al-basiqa"


def chats():
    with open(os.path.join(ROOT, "data", "telegram-mirror.csv"), encoding="utf-8") as f:
        return [r for r in csv.DictReader(f) if (r.get("chat") or "").strip() and (r.get("mirror") or "1").strip() == "1"]


def load_manifest(api, repo):
    from huggingface_hub import hf_hub_download
    try:
        with open(hf_hub_download(repo, "manifest.json", repo_type="dataset", token=api.token), encoding="utf-8") as f:
            m = json.load(f)
    except Exception as e:  # first run: no dataset or no manifest yet
        print("  no manifest yet:", str(e)[:120])
        m = {}
    for k, v in (("chats", {}), ("books", []), ("uploads", []), ("found", {})):
        m.setdefault(k, v)
    return m


def approved_uploads():
    try:
        req = urllib.request.Request(WORKER + "/api/uploads/approved", headers={"User-Agent": "basiqa-mirror"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r).get("uploads", [])
    except Exception as e:
        print("  uploads list not readable:", e)
        return []


def file_name(msg):
    f = msg.file
    return (f.name or "") if f else ""


class Committer:
    def __init__(self, api, repo, manifest):
        self.api, self.repo, self.m = api, repo, manifest
        self.ops, self.size, self.added = [], 0, 0

    def add(self, local, path_in_repo, size):
        from huggingface_hub import CommitOperationAdd
        self.ops.append((CommitOperationAdd(path_in_repo=path_in_repo, path_or_fileobj=local), local))
        self.size += size
        if len(self.ops) >= BATCH_FILES or self.size >= BATCH_BYTES:
            self.flush()

    def flush(self, force=False):
        from huggingface_hub import CommitOperationAdd
        if not self.ops and not force:
            return
        self.m["updated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        ops = [o for o, _ in self.ops] + [CommitOperationAdd(path_in_repo="manifest.json",
               path_or_fileobj=json.dumps(self.m, ensure_ascii=False, indent=0).encode("utf-8"))]
        self.api.create_commit(self.repo, ops, repo_type="dataset",
                               commit_message=f"{len(self.ops)} books from Telegram")
        self.added += len(self.ops)
        for _, local in self.ops:
            try:
                os.remove(local)
            except OSError:
                pass
        print(f"  committed {len(self.ops)} files ({self.size / 1048576:.0f} MB)")
        self.ops, self.size = [], 0


async def mirror_chat(client, row, m, com, tmp, budget):
    from telethon.tl.types import MessageActionTopicCreate, MessageActionTopicEdit, PeerChannel
    chat = row["chat"].strip()
    st = m["chats"].setdefault(chat, {"last_id": 0, "topics": {}})
    have = {b.get("doc") for b in m["books"]}
    entity = await client.get_entity(chat)
    st["title"] = getattr(entity, "title", chat)
    nid, empty = st["last_id"] + 1, 0
    print(f"{chat}: reading from message {nid}")
    while empty < EMPTY_BATCHES_STOP and budget["bytes"] > 0 and time.time() < budget["end"]:
        msgs = [x for x in await client.get_messages(entity, ids=list(range(nid, nid + 100))) if x]
        nid += 100
        if not msgs:
            empty += 1
            continue
        empty = 0
        for msg in msgs:
            a = getattr(msg, "action", None)
            if isinstance(a, (MessageActionTopicCreate, MessageActionTopicEdit)) and getattr(a, "title", None):
                st["topics"][str(msg.id)] = a.title
            fw = getattr(msg, "fwd_from", None)
            if fw and isinstance(getattr(fw, "from_id", None), PeerChannel):
                key = str(fw.from_id.channel_id)
                f = m["found"].setdefault(key, {"count": 0})
                f["count"] += 1
                if "username" not in f:
                    try:
                        src = await client.get_entity(fw.from_id)
                        f.update(username=getattr(src, "username", None) or "", title=getattr(src, "title", ""))
                    except Exception:
                        f.setdefault("username", None)
            if not msg.document:
                continue
            name, caption = file_name(msg), msg.message or ""
            pdf = (msg.file.mime_type or "") == "application/pdf"
            if not (pdf or BOOK_EXT.search(name)) or SKIP.search(name + " " + caption):
                continue
            if msg.document.id in have or msg.file.size > MAX_FILE:
                continue
            if msg.file.size > budget["bytes"] or time.time() >= budget["end"]:
                budget["bytes"] = 0
                break
            rt = msg.reply_to
            topic = ""
            if rt is not None and getattr(rt, "forum_topic", False):
                topic = st["topics"].get(str(rt.reply_to_top_id or rt.reply_to_msg_id), "")
            ext = (BOOK_EXT.search(name).group(0).lower() if BOOK_EXT.search(name) else ".pdf")
            path = f"telegram/{chat}/{msg.id}{ext}"
            local = os.path.join(tmp, f"{chat}-{msg.id}{ext}")
            await client.download_media(msg, file=local)
            size = os.path.getsize(local)
            budget["bytes"] -= size
            m["books"].append({"chat": chat, "msg": msg.id, "doc": msg.document.id, "path": path, "file": name[:200],
                               "size": size, "caption": caption[:600], "topic": topic,
                               "date": msg.date.strftime("%Y-%m-%d") if msg.date else "",
                               "fwd": str(fw.from_id.channel_id) if fw and isinstance(getattr(fw, "from_id", None), PeerChannel) else ""})
            have.add(msg.document.id)
            com.add(local, path, size)
            print(f"  + {msg.id} {name[:60]} ({size / 1048576:.1f} MB) {topic}")
        else:
            st["last_id"] = max(st["last_id"], max(x.id for x in msgs))
            continue
        break   # budget used up inside this batch: stop; unfinished numbers are read next run
    if empty >= EMPTY_BATCHES_STOP:
        print(f"  {chat}: up to date (last message {st['last_id']})")


async def mirror_uploads(client, m, com, tmp, budget):
    done = {u["id"] for u in m["uploads"]}
    for u in approved_uploads():
        if u["id"] in done or not u.get("tg_msg") or budget["bytes"] <= 0 or time.time() >= budget["end"]:
            continue
        msgs = await client.get_messages(None, ids=[int(u["tg_msg"])])
        msg = msgs[0] if msgs else None
        if not msg or not msg.document:
            print("  upload", u["id"], "file not found in the bot's chat")
            continue
        path = f"uploads/{u['id']}.pdf"
        local = os.path.join(tmp, f"upload-{u['id']}.pdf")
        await client.download_media(msg, file=local)
        size = os.path.getsize(local)
        budget["bytes"] -= size
        keep = {k: u.get(k, "") for k in ("id", "title", "author", "fann", "lang", "note", "name", "approved")}
        m["uploads"].append({**keep, "path": path, "size": size})
        com.add(local, path, size)
        print(f"  + upload {u['id']} {u.get('title', '')[:60]}")


async def main():
    need = ["HF_TOKEN", "TG_API_ID", "TG_API_HASH", "TG_BOT_TOKEN"]
    missing = [k for k in need if not os.environ.get(k)]
    if missing:
        print("Not set up yet, missing secrets:", ", ".join(missing))
        return 0
    from huggingface_hub import HfApi
    from telethon import TelegramClient
    from telethon.sessions import StringSession
    api = HfApi(token=os.environ["HF_TOKEN"])
    repo = hf_repo(api)
    api.create_repo(repo, repo_type="dataset", exist_ok=True, private=False)
    print("Hugging Face dataset:", repo)
    m = load_manifest(api, repo)
    com = Committer(api, repo, m)
    budget = {"bytes": RUN_BYTES, "end": time.time() + RUN_SECONDS}
    # TG_SESSION (optional): a user login, for public channels that the bot cannot be added to
    client = TelegramClient(StringSession(os.environ.get("TG_SESSION") or None), int(os.environ["TG_API_ID"]), os.environ["TG_API_HASH"])
    if os.environ.get("TG_SESSION"):
        await client.connect()
    else:
        await client.start(bot_token=os.environ["TG_BOT_TOKEN"])
    with tempfile.TemporaryDirectory() as tmp:
        try:
            for row in chats():
                try:
                    await mirror_chat(client, row, m, com, tmp, budget)
                except Exception as e:  # one chat failing must not stop the others
                    print(f"  {row['chat']} failed: {e}")
            await mirror_uploads(client, m, com, tmp, budget)
        finally:
            com.flush(force=True)   # always save what was read, even after an error
            await client.disconnect()
    found = [f"{v.get('username') or '(private)'} {v.get('title', '')} x{v['count']}" for v in m["found"].values()]
    if found:
        print("Forwarded from:", "; ".join(found[:50]))
    print(f"new files this run: {com.added}")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a") as f:
            f.write(f"new={com.added}\n")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
