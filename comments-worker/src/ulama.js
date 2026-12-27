// "علماء کا حصہ": books of other maslaks (for radd) are kept out of the public lists and shown
// only to signed-in Sunni scholars.
//
// How the books stay closed: the weekly/daily build seals them with a fresh AES key and wraps that
// key with this Worker's public RSA key (GET /api/ulama/pubkey). Only this Worker holds the private
// key (kept in D1), and it unwraps the AES key only for a signed-in scholar.
//
// Sign-up needs no manual check: an applicant who names a Sunni board (Tanzeem ul Madaris
// Ahl-e-Sunnat, Kanz ul Madaris) or another Sunni madrasa, and confirms he is a Sunni aalim who
// finished Dars-e-Nizami, gets access at once. Non-Sunni boards are refused.
//
//   GET  /api/ulama/pubkey                 public key for the build (JWK)
//   POST /api/ulama/signup                 {username, password, name, madrasa, board, board_other, year, sanad, sunni, website, t}
//   POST /api/ulama/login                  {username, password}
//   POST /api/ulama/unwrap                 {token, wrapped}  -> {key}   (base64 AES key)
//   GET  /api/ulama/me?token=              {ok, name}
//   POST /api/ulama/logout                 {token}

export const ULAMA_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS ulama (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL,
     pass TEXT NOT NULL, salt TEXT NOT NULL, name TEXT NOT NULL, madrasa TEXT, board TEXT, board_other TEXT,
     year INTEGER, sanad TEXT, status TEXT NOT NULL, created TEXT NOT NULL, ip TEXT)`,
  `CREATE TABLE IF NOT EXISTS ulama_sessions (token TEXT PRIMARY KEY, ulama_id INTEGER NOT NULL, created TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ulama_keys (id TEXT PRIMARY KEY, pub TEXT NOT NULL, priv TEXT NOT NULL, created TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS u_ip ON ulama (ip, created)`,
];

export const BOARDS = {
  tanzeem: "تنظیم المدارس اہلسنت پاکستان",
  kanz: "کنز المدارس پاکستان",
  other: "دیگر سنی مدرسہ / بورڈ",
};
// boards and madaris that are not Ahl-e-Sunnat wa Jama'at: an applicant naming one is refused
const NOT_SUNNI = /وفاق|دیوبند|دارالعلوم\s*دیوبند|ندو[ۃہ]|حقانی|بنوری|سلفی|اہل\s*حدیث|اہلحدیث|شیع|جعفری|رابط[ۃہ]|منہاج|نظام\s*المدارس|wifaq|deoband|nadwa|haqqani|binori|salafi|ahl[\s-]*e?[\s-]*hadith|ahlehadith|shia|jafaria|rabita|minhaj|nizam[\s-]*ul[\s-]*madaris/i;

const SESSION_DAYS = 365;
const SIGNUPS_PER_DAY = 5;

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, n);
const RSA = { name: "RSA-OAEP", hash: "SHA-256" };

async function hashPass(password, saltHex) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g).map(h => parseInt(h, 16))) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256);
  return { hash: hex(bits), salt: hex(salt) };
}

async function keys(db) {
  let row = await db.prepare(`SELECT pub, priv FROM ulama_keys WHERE id = 'main'`).first();
  if (!row) {
    const pair = await crypto.subtle.generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]);
    const pub = JSON.stringify(await crypto.subtle.exportKey("jwk", pair.publicKey));
    const priv = JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey));
    await db.prepare(`INSERT OR IGNORE INTO ulama_keys (id, pub, priv, created) VALUES ('main', ?, ?, ?)`).bind(pub, priv, new Date().toISOString()).run();
    row = await db.prepare(`SELECT pub, priv FROM ulama_keys WHERE id = 'main'`).first();
  }
  return row;
}

async function session(db, token) {
  if (!/^[0-9a-f]{48}$/.test(token || "")) return null;
  const since = new Date(Date.now() - SESSION_DAYS * 864e5).toISOString();
  return db.prepare(`SELECT u.id, u.name FROM ulama_sessions s JOIN ulama u ON u.id = s.ulama_id
                     WHERE s.token = ? AND s.created > ? AND u.status = 'approved'`).bind(token, since).first();
}

async function newSession(db, id) {
  const token = hex(crypto.getRandomValues(new Uint8Array(24)));
  await db.prepare(`INSERT INTO ulama_sessions (token, ulama_id, created) VALUES (?, ?, ?)`).bind(token, id, new Date().toISOString()).run();
  return token;
}

// Decide from the applicant's own details; nobody checks by hand.
export function eligible(d) {
  if (d.sunni !== true) return "not_sunni";
  if (!BOARDS[d.board]) return "board";
  if (d.board === "other" && clean(d.board_other, 200).length < 3) return "board";
  if (NOT_SUNNI.test(`${d.board_other || ""} ${d.madrasa || ""}`)) return "not_sunni_board";
  return "";
}

async function signup(req, env, json) {
  const d = await req.json().catch(() => ({}));
  if (d.website) return json({ error: "bad_request" }, 400);                  // robots fill the hidden field
  if (typeof d.t === "number" && d.t < 5000) return json({ error: "too_fast" }, 429);
  const username = clean(d.username, 40).toLowerCase();
  const password = String(d.password || "");
  const name = clean(d.name, 120), madrasa = clean(d.madrasa, 200), sanad = clean(d.sanad, 80);
  const year = parseInt(d.year, 10);
  if (!/^[a-z0-9_.]{3,40}$/.test(username)) return json({ error: "username" }, 400);
  if (password.length < 6 || password.length > 200) return json({ error: "password" }, 400);
  if (name.length < 3 || madrasa.length < 3) return json({ error: "details" }, 400);
  if (!(year >= 1950 && year <= new Date().getUTCFullYear())) return json({ error: "year" }, 400);
  const why = eligible(d);
  const db = env.DB;
  const ip = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode((req.headers.get("CF-Connecting-IP") || "?") + "|ulama")));
  const n = await db.prepare(`SELECT COUNT(*) n FROM ulama WHERE ip = ? AND created > ?`).bind(ip, new Date(Date.now() - 864e5).toISOString()).first();
  if ((n?.n || 0) >= SIGNUPS_PER_DAY) return json({ error: "rate_limited" }, 429);
  if (await db.prepare(`SELECT id FROM ulama WHERE username = ?`).bind(username).first()) return json({ error: "taken" }, 409);
  const { hash, salt } = await hashPass(password);
  const row = await db.prepare(`INSERT INTO ulama (username, pass, salt, name, madrasa, board, board_other, year, sanad, status, created, ip)
                                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`)
    .bind(username, hash, salt, name, madrasa, clean(d.board, 20), clean(d.board_other, 200), year, sanad,
      why ? "refused" : "approved", new Date().toISOString(), ip).first();
  if (why) return json({ error: "not_eligible", reason: why }, 403);
  return json({ ok: true, token: await newSession(db, row.id), name });
}

async function login(req, env, json) {
  const d = await req.json().catch(() => ({}));
  const username = clean(d.username, 40).toLowerCase();
  const u = await env.DB.prepare(`SELECT id, pass, salt, name, status FROM ulama WHERE username = ?`).bind(username).first();
  const { hash } = await hashPass(String(d.password || ""), u ? u.salt : "00".repeat(16));
  if (!u || hash !== u.pass) return json({ error: "wrong" }, 401);
  if (u.status !== "approved") return json({ error: "not_eligible" }, 403);
  return json({ ok: true, token: await newSession(env.DB, u.id), name: u.name });
}

async function unwrap(req, env, json) {
  const d = await req.json().catch(() => ({}));
  if (!(await session(env.DB, d.token))) return json({ error: "login" }, 401);
  const k = await keys(env.DB);
  const priv = await crypto.subtle.importKey("jwk", JSON.parse(k.priv), RSA, false, ["decrypt"]);
  try {
    const raw = await crypto.subtle.decrypt(RSA, priv, unb64(String(d.wrapped || "")));
    if (raw.byteLength !== 32) return json({ error: "bad_request" }, 400);
    return json({ ok: true, key: b64(raw) });
  } catch {
    return json({ error: "bad_request" }, 400);
  }
}

export async function ulamaRoute(req, env, url, json) {
  const p = url.pathname, db = env.DB;
  if (p === "/api/ulama/pubkey") return json({ key: JSON.parse((await keys(db)).pub) }, 200, "public, max-age=3600");
  if (p === "/api/ulama/signup" && req.method === "POST") return signup(req, env, json);
  if (p === "/api/ulama/login" && req.method === "POST") return login(req, env, json);
  if (p === "/api/ulama/unwrap" && req.method === "POST") return unwrap(req, env, json);
  if (p === "/api/ulama/me") {
    const s = await session(db, url.searchParams.get("token"));
    return json(s ? { ok: true, name: s.name } : { ok: false });
  }
  if (p === "/api/ulama/logout" && req.method === "POST") {
    const d = await req.json().catch(() => ({}));
    await db.prepare(`DELETE FROM ulama_sessions WHERE token = ?`).bind(String(d.token || "")).run();
    return json({ ok: true });
  }
  return null;
}
