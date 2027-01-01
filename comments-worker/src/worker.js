// Comments for Al-Maktaba al-Basiqa and the Ahl-e-Sunnat Video Library.
// Cloudflare Worker + D1 (binding name: DB). No sign-up: the first comment from a browser gets the
// next number (#1, #2, ...) and a private token kept in that browser; the number is the commenter's name.
//
//   POST /api/comments            add a comment            {token?, site, page, title, url, kind?, mistake?, answers?, body, t, website}
//   GET  /api/comments?site=&page= public comments on one page (newest first)
//   GET  /api/comments.json       all comments, for the daily report   (?since=ISO&site=&mistakes=1&limit=)
//   GET  /api/me?token=           the commenter's number and badges

import { ULAMA_SCHEMA, ulamaRoute } from "./ulama.js";
import { UPLOAD_SCHEMA, uploadRoute } from "./uploads.js";

const SITES = { maktaba: "المکتبۃ الباسقۃ", videos: "Ahl-e-Sunnat Video Library" };
const ORIGINS = ["https://abuameerkhusraw.github.io", "http://localhost:8000", "http://127.0.0.1:8000"];
const MAX_BODY = 1500;
const LIMIT_10MIN = 15, LIMIT_DAY = 100;   // a reader correcting a series of books may write many in a row

// labels for the ready-made questions (stored as codes, shown in Urdu in the report)
const Q = {
  found: { q: "مطلوبہ چیز آسانی سے ملی؟", a: { yes: "ہاں", some: "کچھ حد تک", no: "نہیں" } },
  improve: { q: "بہتری کے لیے سب سے ضروری", a: { more: "مزید کتب / ویڈیوز", search: "بہتر تلاش", speed: "تیز رفتار", order: "بہتر ترتیب اور زمرے", app: "موبائل ایپ", other: "کچھ اور" } },
  recommend: { q: "دوسروں کو بتائیں گے؟", a: { yes: "ضرور", maybe: "شاید", no: "نہیں" } },
};
const MISTAKES = {
  fann: "غلط فن / زمرہ", author: "مصنف یا عالم کا نام غلط", title: "نام غلط", maslak: "مسلک غلط",
  link: "لنک یا فائل کام نہیں کرتی", remove: "یہاں نہیں ہونی چاہیے", channel: "چینل کا نام غلط",
  play: "ویڈیو نہیں چلتی", other: "کوئی اور غلطی",
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (num INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL, created TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, site TEXT NOT NULL, page TEXT NOT NULL,
     page_title TEXT, url TEXT, user_num INTEGER NOT NULL, mistake TEXT, answers TEXT, body TEXT,
     created TEXT NOT NULL, ip TEXT, status TEXT NOT NULL DEFAULT 'visible')`,
  `CREATE INDEX IF NOT EXISTS c_page ON comments (site, page, created)`,
  `CREATE INDEX IF NOT EXISTS c_created ON comments (created)`,
  `CREATE INDEX IF NOT EXISTS c_ip ON comments (ip, created)`,
  `CREATE INDEX IF NOT EXISTS c_user ON comments (user_num)`,
];
let ready = null;
const setup = db => ready || (ready = db.batch([...SCHEMA, ...ULAMA_SCHEMA, ...UPLOAD_SCHEMA].map(s => db.prepare(s)))
  .then(() => db.prepare(`ALTER TABLE comments ADD COLUMN source TEXT`).run().catch(() => null))   // column for the source check
  .catch(e => { ready = null; throw e; }));

// Instant, free check of a reader's correction: the moment a mistake is reported on an archive.org
// book, read that item's own "creator" field and compare it with the author the library shows.
const normName = s => String(s || "").normalize("NFKC").toLowerCase().replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
  .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[ةهھ]/g, "ہ").replace(/[أإآ]/g, "ا").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const TITLES = /^(امام|علامہ|مولانا|مفتی|شیخ|پیر|حضرت|سید|ڈاکٹر|حافظ|قاری|محمد|imam|allama|maulana|molana|mufti|shaykh|sheikh|pir|peer|hazrat|syed|dr|hafiz|qari|muhammad|mohammad)$/;
const core = s => normName(s).split(" ").filter(w => w.length > 2 && !TITLES.test(w));
async function sourceCheck(db, id, page, shown) {
  const book = page.startsWith("book:") ? page.slice(5) : "";
  if (!book || book.includes(":")) return;                       // only archive.org items have a creator field to read
  let creator = "";
  try {
    const r = await fetch(`https://archive.org/metadata/${encodeURIComponent(book)}/metadata`, { cf: { cacheTtl: 3600 } });
    const m = (await r.json()).result || {};
    creator = Array.isArray(m.creator) ? m.creator.join(", ") : String(m.creator || "");
  } catch { return; }
  let verdict = "no_creator";
  if (creator) {
    const a = core(creator), b = core(shown.author);
    const ar = w => /[\u0600-\u06FF]/.test(w);
    // compare only words written in the same script: an English name on archive.org and an Urdu
    // name in the library can't be matched letter by letter
    const sameScript = a.some(w => b.some(x => ar(w) === ar(x)));
    verdict = !b.length ? "library_unknown" : a.some(w => b.includes(w)) ? "agrees" : sameScript ? "differs" : "other_script";
  }
  await db.prepare(`UPDATE comments SET source = ? WHERE id = ?`)
    .bind(JSON.stringify({ creator: creator.slice(0, 300), shown_author: shown.author, shown_maslak: shown.maslak, verdict, checked: new Date().toISOString() }), id).run();
}
const VERDICT = { agrees: "archive.org پر مصنف وہی ہے جو کتب خانے میں دکھایا گیا ہے", differs: "archive.org پر مصنف کچھ اور ہے: تبصرہ غالباً درست ہے",
  library_unknown: "کتب خانے میں مصنف نامعلوم ہے، archive.org پر نام موجود ہے", no_creator: "archive.org پر مصنف درج نہیں: خود دیکھنا ہوگا",
  other_script: "archive.org پر مصنف کا نام دوسری لکھائی (مثلاً انگریزی) میں ہے: خود دیکھنا ہوگا" };

const cors = (req, extra = {}) => {
  const o = req.headers.get("Origin") || "";
  return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin", ...extra };
};
const json = (req, data, status = 200, cache = "no-store") =>
  new Response(JSON.stringify(data), { status, headers: cors(req, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache }) });
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, n);
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const newToken = () => hex(crypto.getRandomValues(new Uint8Array(24)));

// Facebook-style encouragement tags for each commenter
function badges(num, count, mistakes) {
  const b = [];
  if (num === 1) b.push("پہلا تبصرہ نگار");
  else if (num <= 10) b.push("ابتدائی ساتھی");
  if (mistakes >= 5) b.push("نگرانِ کتب خانہ");
  else if (mistakes >= 1) b.push("اصلاح کنندہ");
  if (count >= 20) b.push("خاص معاون");
  else if (count >= 5) b.push("سرگرم ساتھی");
  else if (!b.length) b.push("نیا ساتھی");
  return b.slice(0, 3);
}

async function statsFor(db, nums) {
  const out = {};
  if (!nums.length) return out;
  const u = [...new Set(nums)].slice(0, 100);
  const rs = await db.prepare(`SELECT user_num n, COUNT(*) c, SUM(mistake IS NOT NULL AND mistake != '') m FROM comments
    WHERE status = 'visible' AND user_num IN (${u.map(() => "?").join(",")}) GROUP BY user_num`).bind(...u).all();
  for (const r of rs.results) out[r.n] = badges(r.n, r.c, r.m || 0);
  return out;
}

function shape(r, tags, full) {
  let answers = {};
  try { answers = JSON.parse(r.answers || "{}") || {}; } catch {}
  const c = {
    id: r.id, user: "#" + r.user_num, num: r.user_num, badges: tags[r.user_num] || badges(r.user_num, 1, r.mistake ? 1 : 0),
    mistake: r.mistake || null, answers, body: r.body || "", created: r.created,
  };
  if (full) {
    c.site = r.site; c.site_name = SITES[r.site] || r.site; c.page = r.page; c.page_title = r.page_title || ""; c.url = r.url || "";
    c.mistake_ur = r.mistake ? (MISTAKES[r.mistake] || r.mistake) : null;
    if (r.source) { try { const s = JSON.parse(r.source); c.source_check = { ...s, note: VERDICT[s.verdict] || "" }; } catch {} }
    c.answers_ur = Object.fromEntries(Object.entries(answers).filter(([k, v]) => Q[k] && Q[k].a[v]).map(([k, v]) => [Q[k].q, Q[k].a[v]]));
  }
  return c;
}

async function addComment(req, env, ctx) {
  let d;
  try { d = await req.json(); } catch { return json(req, { error: "bad_request" }, 400); }
  if (d.website) return json(req, { ok: true, hidden: true });            // honeypot: only robots fill it
  if (typeof d.t === "number" && d.t < 3000) return json(req, { error: "too_fast" }, 429);
  const site = SITES[d.site] ? d.site : null;
  const page = clean(d.page, 300);
  if (!site || !page) return json(req, { error: "bad_request" }, 400);
  const body = clean(d.body, MAX_BODY + 1);
  if (body.length > MAX_BODY) return json(req, { error: "too_long" }, 400);
  if ((body.match(/https?:\/\/|www\./gi) || []).length > 2) return json(req, { error: "too_many_links" }, 400);
  const answers = {};
  for (const k of Object.keys(Q)) if (d.answers && Q[k].a[d.answers[k]]) answers[k] = d.answers[k];
  const mistake = d.mistake && MISTAKES[d.mistake] ? d.mistake : null;
  if (!body && !Object.keys(answers).length && !mistake) return json(req, { error: "empty" }, 400);

  const db = env.DB;
  const now = new Date().toISOString();
  const ip = await sha((req.headers.get("CF-Connecting-IP") || "?") + "|basiqa");
  const recent = await db.prepare(`SELECT SUM(created > ?) a, COUNT(*) b FROM comments WHERE ip = ? AND created > ?`)
    .bind(new Date(Date.now() - 6e5).toISOString(), ip, new Date(Date.now() - 864e5).toISOString()).first();
  if ((recent?.a || 0) >= LIMIT_10MIN || (recent?.b || 0) >= LIMIT_DAY) return json(req, { error: "rate_limited" }, 429);
  const dup = await db.prepare(`SELECT id FROM comments WHERE ip = ? AND page = ? AND body = ? AND created > ?`)
    .bind(ip, page, body, new Date(Date.now() - 864e5).toISOString()).first();
  if (dup && body) return json(req, { error: "duplicate" }, 409);

  let token = typeof d.token === "string" && /^[0-9a-f]{48}$/.test(d.token) ? d.token : null;
  let user = token ? await db.prepare(`SELECT num FROM users WHERE token = ?`).bind(token).first() : null;
  if (!user) {
    token = newToken();
    user = await db.prepare(`INSERT INTO users (token, created) VALUES (?, ?) RETURNING num`).bind(token, now).first();
  }
  const row = await db.prepare(`INSERT INTO comments (site, page, page_title, url, user_num, mistake, answers, body, created, ip)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`)
    .bind(site, page, clean(d.title, 300), clean(d.url, 500), user.num, mistake, JSON.stringify(answers), body, now, ip).first();
  if (mistake && ctx) ctx.waitUntil(sourceCheck(db, row.id, page, { author: clean(d.now?.author, 200), maslak: clean(d.now?.maslak, 40) }).catch(() => null));
  const tags = await statsFor(db, [user.num]);
  return json(req, { ok: true, token, num: user.num, badges: tags[user.num] || [], comment: shape(row, tags, false) });
}

async function pageComments(req, env, url) {
  const site = url.searchParams.get("site"), page = url.searchParams.get("page");
  if (!SITES[site] || !page) return json(req, { error: "bad_request" }, 400);
  const rs = await env.DB.prepare(`SELECT * FROM comments WHERE site = ? AND page = ? AND status = 'visible' ORDER BY id DESC LIMIT 200`)
    .bind(site, page).all();
  const tags = await statsFor(env.DB, rs.results.map(r => r.user_num));
  return json(req, { comments: rs.results.map(r => shape(r, tags, false)) }, 200, "public, max-age=15");
}

async function allComments(req, env, url) {
  const p = url.searchParams, where = ["status = 'visible'"], args = [];
  if (p.get("since")) { where.push("created >= ?"); args.push(new Date(p.get("since")).toISOString()); }
  if (p.get("until")) { where.push("created < ?"); args.push(new Date(p.get("until")).toISOString()); }
  if (SITES[p.get("site")]) { where.push("site = ?"); args.push(p.get("site")); }
  if (p.get("mistakes") === "1") where.push("mistake IS NOT NULL AND mistake != ''");
  const limit = Math.min(Math.max(parseInt(p.get("limit") || "500", 10) || 500, 1), 2000);
  const rs = await env.DB.prepare(`SELECT * FROM comments WHERE ${where.join(" AND ")} ORDER BY id DESC LIMIT ${limit}`).bind(...args).all();
  const tags = await statsFor(env.DB, rs.results.map(r => r.user_num));
  const users = await env.DB.prepare(`SELECT COUNT(*) n FROM users`).first();
  return json(req, { generated: new Date().toISOString(), commenters: users?.n || 0, count: rs.results.length,
    comments: rs.results.map(r => shape(r, tags, true)) });
}

async function me(req, env, url) {
  const token = url.searchParams.get("token") || "";
  const u = /^[0-9a-f]{48}$/.test(token) ? await env.DB.prepare(`SELECT num FROM users WHERE token = ?`).bind(token).first() : null;
  if (!u) return json(req, { num: null });
  const tags = await statsFor(env.DB, [u.num]);
  return json(req, { num: u.num, badges: tags[u.num] || badges(u.num, 0, 0) });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req, { "Access-Control-Max-Age": "86400" }) });
    try {
      await setup(env.DB);
      if (url.pathname === "/api/comments" && req.method === "POST") return await addComment(req, env, ctx);
      if (url.pathname === "/api/comments" && req.method === "GET") return await pageComments(req, env, url);
      if (url.pathname === "/api/comments.json") return await allComments(req, env, url);
      if (url.pathname === "/api/me") return await me(req, env, url);
      if (url.pathname.startsWith("/api/ulama/")) {
        const r = await ulamaRoute(req, env, url, (data, status, cache) => json(req, data, status, cache));
        if (r) return r;
      }
      if (url.pathname.startsWith("/api/upload") || url.pathname.startsWith("/api/tg/")) {
        const r = await uploadRoute(req, env, url, (data, status, cache) => json(req, data, status, cache));
        if (r) return r;
      }
      if (url.pathname === "/") return new Response("Basiqa comments service v4 (uploads) (limit 15/10min, ulama login, source check). Public comments: /api/comments.json\n",
        { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      return json(req, { error: "not_found" }, 404);
    } catch (e) {
      return json(req, { error: "server_error", detail: String(e && e.message || e).slice(0, 200) }, 500);
    }
  },
};
