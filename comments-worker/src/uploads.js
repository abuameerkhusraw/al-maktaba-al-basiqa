// Readers' book uploads for Al-Maktaba al-Basiqa, held until the admin approves them.
//
//   GET  /api/upload/status      {ready}: true once the bot token is set and an admin has registered
//   POST /api/upload             multipart: file (PDF, up to 50 MB), title, author, fann, lang, note, name, contact
//   GET  /api/uploads/approved   approved uploads, read by harvest/tg_mirror.py (no contact, no IP)
//   POST /api/tg/hook            Telegram webhook (checked by its secret header)
//   GET  /api/tg/setup           points the bot's webhook at this worker (harmless to repeat)
//
// The file itself is never public before approval: the worker sends it to the admin in a private
// Telegram chat with the bot, with Approve / Reject buttons. An admin is anyone who is creator or
// admin of the library's Telegram group (TG_GROUP) and sends /start to the bot.
// Secrets/vars: TG_BOT_TOKEN (secret), TG_GROUP (var, the group's username).

export const UPLOAD_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS uploads (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT, fann TEXT,
     lang TEXT, note TEXT, name TEXT, contact TEXT, size INTEGER, tg_msg INTEGER, status TEXT NOT NULL DEFAULT 'pending',
     created TEXT NOT NULL, decided TEXT, ip TEXT)`,
  `CREATE INDEX IF NOT EXISTS u_ip ON uploads (ip, created)`,
  `CREATE TABLE IF NOT EXISTS tg_admins (chat_id INTEGER PRIMARY KEY, name TEXT, added TEXT NOT NULL)`,
];

const MAX = 50 * 1024 * 1024;               // Telegram bots can send files up to 50 MB
const PER_DAY = 5;
const FANN = new Set(["fiqh", "fatawa", "aqaid", "tafsir", "quran", "hadith", "sharh_hadith", "seerah", "tasawwuf", "azkar",
  "naat", "tarajim", "tareekh", "usul_fiqh", "nahw", "lugha", "mantiq", "other"]);
const LANG = new Set(["ur", "ar", "en"]);
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, n);
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

async function tg(env, method, body) {
  const isForm = body instanceof FormData;
  const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/${method}`, {
    method: "POST", body: isForm ? body : JSON.stringify(body || {}),
    headers: isForm ? undefined : { "Content-Type": "application/json" },
  });
  return r.json();
}
const hookSecret = env => sha("basiqa-hook|" + env.TG_BOT_TOKEN).then(h => h.slice(0, 48));
const admins = db => db.prepare(`SELECT chat_id FROM tg_admins ORDER BY added`).all().then(r => r.results.map(x => x.chat_id));

async function upload(req, env, json) {
  if (!env.TG_BOT_TOKEN) return json({ error: "not_ready" }, 503);
  const db = env.DB;
  const to = await admins(db);
  if (!to.length) return json({ error: "not_ready" }, 503);
  let f;
  try { f = await req.formData(); } catch { return json({ error: "bad_request" }, 400); }
  if (f.get("website")) return json({ ok: true, id: 0 });                 // honeypot
  if (Number(f.get("t") || 0) < 4000) return json({ error: "too_fast" }, 429);
  const file = f.get("file");
  const title = clean(f.get("title"), 200);
  if (!file || typeof file === "string" || !title) return json({ error: "missing" }, 400);
  if (file.size > MAX) return json({ error: "too_big" }, 413);
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  if (String.fromCharCode(...head) !== "%PDF-") return json({ error: "not_pdf" }, 400);
  const ip = await sha((req.headers.get("CF-Connecting-IP") || "?") + "|basiqa-up");
  const n = await db.prepare(`SELECT COUNT(*) n FROM uploads WHERE ip = ? AND created > ?`)
    .bind(ip, new Date(Date.now() - 864e5).toISOString()).first();
  if ((n?.n || 0) >= PER_DAY) return json({ error: "rate_limited" }, 429);

  const d = {
    title, author: clean(f.get("author"), 120), fann: FANN.has(f.get("fann")) ? f.get("fann") : "other",
    lang: LANG.has(f.get("lang")) ? f.get("lang") : "ur", note: clean(f.get("note"), 600),
    name: clean(f.get("name"), 80), contact: clean(f.get("contact"), 120),
  };
  const row = await db.prepare(`INSERT INTO uploads (title, author, fann, lang, note, name, contact, size, created, ip)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`)
    .bind(d.title, d.author, d.fann, d.lang, d.note, d.name, d.contact, file.size, new Date().toISOString(), ip).first();
  const caption = [`📥 نئی کتاب #${row.id}`, `نام: ${d.title}`, d.author && `مصنف: ${d.author}`, `فن: ${d.fann} · زبان: ${d.lang}`,
    d.note && `تعارف: ${d.note}`, (d.name || d.contact) && `بھیجنے والا: ${[d.name, d.contact].filter(Boolean).join(" · ")}`]
    .filter(Boolean).join("\n").slice(0, 1000);
  const keyboard = { inline_keyboard: [[{ text: "✅ منظور", callback_data: `up:a:${row.id}` }, { text: "❌ رد", callback_data: `up:r:${row.id}` }]] };
  let tgMsg = null;
  for (const chat of to) {
    const fd = new FormData();
    fd.append("chat_id", String(chat));
    fd.append("caption", caption);
    fd.append("reply_markup", JSON.stringify(keyboard));
    fd.append("document", new File([file], `upload-${row.id}.pdf`, { type: "application/pdf" }));
    const r = await tg(env, "sendDocument", fd);
    if (r.ok && tgMsg === null) tgMsg = r.result.message_id;
  }
  if (tgMsg === null) {
    await db.prepare(`DELETE FROM uploads WHERE id = ?`).bind(row.id).run();
    return json({ error: "server_error" }, 502);
  }
  await db.prepare(`UPDATE uploads SET tg_msg = ? WHERE id = ?`).bind(tgMsg, row.id).run();
  return json({ ok: true, id: row.id });
}

async function hook(req, env) {
  if (!env.TG_BOT_TOKEN || req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== await hookSecret(env)) return new Response("no", { status: 403 });
  const u = await req.json().catch(() => ({}));
  const db = env.DB;
  const msg = u.message;
  if (msg && msg.chat && msg.chat.type === "private" && /^\/start/.test(msg.text || "")) {
    const m = await tg(env, "getChatMember", { chat_id: "@" + env.TG_GROUP, user_id: msg.from.id });
    const ok = m.ok && ["creator", "administrator"].includes(m.result.status);
    if (ok) await db.prepare(`INSERT OR IGNORE INTO tg_admins (chat_id, name, added) VALUES (?, ?, ?)`)
      .bind(msg.chat.id, clean(msg.from.first_name, 80), new Date().toISOString()).run();
    await tg(env, "sendMessage", { chat_id: msg.chat.id, text: ok
      ? "آپ مکتبہ کے منتظم کے طور پر درج ہو گئے۔ قارئین کی بھیجی ہوئی کتب یہاں آئیں گی، منظور یا رد کر دیں۔"
      : "یہ بوٹ المکتبۃ الباسقۃ کے منتظمین کے لیے ہے۔" });
    return new Response("ok");
  }
  const cb = u.callback_query;
  if (cb && /^up:[ar]:\d+$/.test(cb.data || "")) {
    const isAdmin = (await admins(db)).includes(cb.from.id);
    if (!isAdmin) { await tg(env, "answerCallbackQuery", { callback_query_id: cb.id, text: "اجازت نہیں" }); return new Response("ok"); }
    const [, act, id] = cb.data.split(":");
    const status = act === "a" ? "approved" : "rejected";
    await db.prepare(`UPDATE uploads SET status = ?, decided = ? WHERE id = ? AND status = 'pending'`).bind(status, new Date().toISOString(), Number(id)).run();
    await tg(env, "answerCallbackQuery", { callback_query_id: cb.id, text: status === "approved" ? "منظور: اگلی تعمیر میں مکتبہ میں آ جائے گی" : "رد کر دی گئی" });
    if (cb.message) await tg(env, "editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: cb.message.message_id,
      reply_markup: { inline_keyboard: [[{ text: status === "approved" ? "✅ منظور شدہ" : "❌ رد شدہ", callback_data: "noop" }]] } });
    return new Response("ok");
  }
  if (cb) await tg(env, "answerCallbackQuery", { callback_query_id: cb.id });
  return new Response("ok");
}

export async function uploadRoute(req, env, url, json) {
  const p = url.pathname;
  if (p === "/api/upload/status") {
    const ready = !!env.TG_BOT_TOKEN && (await admins(env.DB)).length > 0;
    return json({ ready }, 200, "public, max-age=300");
  }
  if (p === "/api/upload" && req.method === "POST") return upload(req, env, json);
  if (p === "/api/uploads/approved") {
    const rs = await env.DB.prepare(`SELECT id, title, author, fann, lang, note, name, tg_msg, decided approved FROM uploads
      WHERE status = 'approved' ORDER BY id`).all();
    return json({ uploads: rs.results });
  }
  if (p === "/api/tg/hook" && req.method === "POST") return hook(req, env);
  if (p === "/api/tg/setup") {
    if (!env.TG_BOT_TOKEN) return json({ error: "not_ready" }, 503);
    const r = await tg(env, "setWebhook", { url: url.origin + "/api/tg/hook", secret_token: await hookSecret(env),
      allowed_updates: ["message", "callback_query"] });
    return json({ ok: !!r.ok, description: r.description || "" });
  }
  return null;
}
