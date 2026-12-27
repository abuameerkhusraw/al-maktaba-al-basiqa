// "علماء کا حصہ": books of other maslaks (kept for radd) are not in the public lists. A Sunni aalim
// signs up once (name, madrasa, board, year of completing Dars-e-Nizami) and is let in at once when
// the details show a Sunni board or madrasa. The sealed list (data/ulama-<lang>.json) is opened
// only through the comments Worker, which unwraps its key for a signed-in scholar.
//   BasiqaUlama.rows(lang)  -> Promise<rows[]>  (empty when not signed in)
//   BasiqaUlama.open(lang)  -> the sign-in / sign-up dialog
//   BasiqaUlama.signedIn()  -> boolean
(function () {
  const API = "https://basiqa-comments.abuameerkhusraw.workers.dev/api/ulama";
  const KEY = "basiqa-ulama";
  const T = {
    ur: {
      title: "علماء کا حصہ", intro: "دیگر مسالک کی کتب (رد کے لیے) صرف سنی علمائے کرام کے لیے ہیں۔ درسِ نظامی کے فارغ التحصیل سنی عالم ایک بار اپنی تفصیل دے کر داخل ہو سکتے ہیں۔",
      login: "داخل ہوں", signup: "نیا اندراج", username: "صارف نام (انگریزی حروف/ہندسے)", password: "پاس ورڈ (کم از کم 6 حروف)",
      name: "پورا نام", madrasa: "جس مدرسے سے فراغت ہوئی", board: "بورڈ", year: "سالِ فراغت (عیسوی)", sanad: "سند یا رول نمبر (اگر ہو)",
      boardOther: "مدرسے / بورڈ کا نام", sunni: "میں اہلسنت و جماعت (سنی) کا عالم ہوں، درسِ نظامی مکمل کیا ہے، اور یہ تفصیل درست ہے۔",
      send: "اندراج کریں", enter: "داخل ہوں", close: "بند کریں", out: "باہر نکلیں", welcome: n => `خوش آمدید، ${n}۔ دیگر مسالک کی کتب اب فہرست میں شامل ہیں۔`,
      wait: "ذرا انتظار کریں…", boards: { tanzeem: "تنظیم المدارس اہلسنت پاکستان", kanz: "کنز المدارس پاکستان", other: "دیگر سنی مدرسہ / بورڈ" },
      errs: { username: "صارف نام 3 سے 40 انگریزی حروف یا ہندسوں کا ہو۔", password: "پاس ورڈ کم از کم 6 حروف کا ہو۔", details: "نام اور مدرسے کا نام لکھیں۔",
        year: "سالِ فراغت درست لکھیں۔", taken: "یہ صارف نام پہلے سے موجود ہے، کوئی اور لکھیں۔", wrong: "صارف نام یا پاس ورڈ درست نہیں۔",
        not_eligible: "معذرت، یہ حصہ صرف سنی مدارس سے فارغ التحصیل علمائے کرام کے لیے ہے۔", rate_limited: "آج کے لیے اندراج کی حد پوری ہو گئی، کل کوشش کریں۔",
        too_fast: "ذرا ٹھہر کر بھیجیں۔", login: "دوبارہ داخل ہوں۔", other: "کچھ مسئلہ ہوا، دوبارہ کوشش کریں۔" },
    },
    ar: {
      title: "قسم العلماء", intro: "كتب الفرق الأخرى (للرد) متاحة لعلماء أهل السنة فقط. يسجّل خريج الدرس النظامي مرة واحدة ثم يدخل.",
      login: "دخول", signup: "تسجيل جديد", username: "اسم المستخدم (حروف إنجليزية/أرقام)", password: "كلمة المرور (6 أحرف على الأقل)",
      name: "الاسم الكامل", madrasa: "المدرسة التي تخرجت منها", board: "الهيئة", year: "سنة التخرج (ميلادية)", sanad: "رقم الشهادة أو الجلوس (إن وجد)",
      boardOther: "اسم المدرسة / الهيئة", sunni: "أنا عالم من أهل السنة والجماعة، أتممت الدرس النظامي، وهذه البيانات صحيحة.",
      send: "سجّل", enter: "دخول", close: "إغلاق", out: "خروج", welcome: n => `أهلاً ${n}. كتب الفرق الأخرى أضيفت إلى القائمة.`,
      wait: "انتظر قليلاً…", boards: { tanzeem: "تنظيم المدارس أهل السنة باكستان", kanz: "كنز المدارس باكستان", other: "مدرسة / هيئة سنية أخرى" },
      errs: { username: "اسم المستخدم من 3 إلى 40 حرفًا إنجليزيًا أو رقمًا.", password: "كلمة المرور 6 أحرف على الأقل.", details: "اكتب الاسم واسم المدرسة.",
        year: "اكتب سنة التخرج صحيحة.", taken: "اسم المستخدم موجود، اختر غيره.", wrong: "اسم المستخدم أو كلمة المرور غير صحيحة.",
        not_eligible: "عذرًا، هذا القسم لخريجي مدارس أهل السنة فقط.", rate_limited: "اكتمل حد التسجيل اليوم، حاول غدًا.",
        too_fast: "تمهّل قليلاً ثم أرسل.", login: "سجّل الدخول مرة أخرى.", other: "حدث خطأ، حاول مرة أخرى." },
    },
    en: {
      title: "Scholars' section", intro: "Books of other sects (kept for refutation) are for Sunni scholars only. A graduate of Dars-e-Nizami signs up once and is let in.",
      login: "Sign in", signup: "New sign-up", username: "Username (English letters/digits)", password: "Password (at least 6 characters)",
      name: "Full name", madrasa: "Madrasa you graduated from", board: "Board", year: "Year of graduation", sanad: "Sanad or roll number (if any)",
      boardOther: "Name of madrasa / board", sunni: "I am an aalim of Ahl-e-Sunnat wa Jama'at, I completed Dars-e-Nizami, and these details are true.",
      send: "Sign up", enter: "Sign in", close: "Close", out: "Sign out", welcome: n => `Welcome, ${n}. Books of other sects are now in the list.`,
      wait: "Please wait…", boards: { tanzeem: "Tanzeem ul Madaris Ahl-e-Sunnat Pakistan", kanz: "Kanz ul Madaris Pakistan", other: "Another Sunni madrasa / board" },
      errs: { username: "Username: 3 to 40 English letters or digits.", password: "Password: at least 6 characters.", details: "Write your name and madrasa.",
        year: "Write a valid graduation year.", taken: "This username is taken; choose another.", wrong: "Wrong username or password.",
        not_eligible: "Sorry, this section is only for graduates of Sunni madaris.", rate_limited: "Today's sign-up limit is reached; try tomorrow.",
        too_fast: "Please wait a moment before sending.", login: "Please sign in again.", other: "Something went wrong; try again." },
    },
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const set = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const post = (path, body) => fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(r => r.json().catch(() => ({ error: "other" })));

  async function rows(lang) {
    const s = get();
    if (!s || !s.token || !window.crypto || !crypto.subtle || !window.DecompressionStream) return [];
    try {
      const r = await fetch(`data/ulama-${lang}.json`, { cache: "no-cache" });
      if (!r.ok) return [];
      const box = await r.json();
      const k = await post("/unwrap", { token: s.token, wrapped: box.wrapped });
      if (!k.ok) { if (k.error === "login") set(null); return []; }
      const aes = await crypto.subtle.importKey("raw", unb64(k.key), "AES-GCM", false, ["decrypt"]);
      const gz = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, aes, unb64(box.data));
      const text = await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
      return JSON.parse(text);
    } catch { return []; }
  }

  function css() {
    if (document.getElementById("bqu-css")) return;
    const st = document.createElement("style");
    st.id = "bqu-css";
    st.textContent = `dialog.bqu{max-width:30rem;width:calc(100% - 2rem);border:0;border-radius:14px;padding:1.2rem;background:var(--card,#fff);color:inherit;box-shadow:0 10px 40px rgba(0,0,0,.25)}
dialog.bqu::backdrop{background:rgba(0,0,0,.45)}dialog.bqu h3{margin:.1rem 0 .4rem}dialog.bqu p{margin:.3rem 0 .7rem;line-height:1.7}
.bqu-tabs{display:flex;gap:.4rem;margin:.5rem 0}.bqu-tabs button{flex:1;padding:.45rem;border-radius:9px;border:1px solid #c9b98f;background:none;color:inherit;font:inherit;cursor:pointer}
.bqu-tabs button[aria-pressed=true]{background:#0f5132;color:#fff;border-color:#0f5132}
dialog.bqu label{display:block;margin:.45rem 0 .15rem;font-size:.92em}dialog.bqu input,dialog.bqu select{width:100%;box-sizing:border-box;padding:.5rem;border-radius:8px;border:1px solid #c9b98f;font:inherit;background:transparent;color:inherit}
dialog.bqu .chk{display:flex;gap:.5rem;align-items:flex-start}dialog.bqu .chk input{width:auto;margin-top:.4rem}
dialog.bqu .row{display:flex;gap:.5rem;margin-top:.8rem}dialog.bqu .row button{padding:.5rem 1rem;border-radius:9px;border:0;font:inherit;cursor:pointer}
dialog.bqu .go{background:#0f5132;color:#fff}dialog.bqu .x{background:none;color:inherit;border:1px solid #c9b98f!important}
dialog.bqu .msg{min-height:1.2em;margin-top:.6rem}dialog.bqu .msg.err{color:#b42318}dialog.bqu .hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}`;
    document.head.appendChild(st);
  }

  function open(lang, onChange) {
    css();
    const L = T[lang] || T.ur, dir = lang === "en" ? "ltr" : "rtl";
    const d = document.createElement("dialog");
    d.className = "bqu"; d.dir = dir;
    const s = get();
    if (s && s.token) {
      d.innerHTML = `<h3>${esc(L.title)}</h3><p>${esc(L.welcome(s.name || ""))}</p>
        <div class="row"><button class="x" data-out>${esc(L.out)}</button><button class="go" data-close>${esc(L.close)}</button></div>`;
    } else {
      const boards = Object.entries(L.boards).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("");
      d.innerHTML = `<h3>${esc(L.title)}</h3><p>${esc(L.intro)}</p>
        <div class="bqu-tabs"><button data-tab="login" aria-pressed="true">${esc(L.login)}</button><button data-tab="signup" aria-pressed="false">${esc(L.signup)}</button></div>
        <form autocomplete="on">
          <label>${esc(L.username)}</label><input name="username" autocomplete="username" dir="ltr" required>
          <label>${esc(L.password)}</label><input name="password" type="password" autocomplete="current-password" dir="ltr" required>
          <div class="su" hidden>
            <label>${esc(L.name)}</label><input name="name">
            <label>${esc(L.madrasa)}</label><input name="madrasa">
            <label>${esc(L.board)}</label><select name="board">${boards}</select>
            <div class="bo" hidden><label>${esc(L.boardOther)}</label><input name="board_other"></div>
            <label>${esc(L.year)}</label><input name="year" inputmode="numeric" dir="ltr">
            <label>${esc(L.sanad)}</label><input name="sanad" dir="ltr">
            <label class="chk"><input type="checkbox" name="sunni"><span>${esc(L.sunni)}</span></label>
            <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          </div>
          <div class="row"><button class="go" type="submit">${esc(L.enter)}</button><button class="x" type="button" data-close>${esc(L.close)}</button></div>
          <div class="msg" role="status"></div>
        </form>`;
    }
    document.body.appendChild(d);
    const started = Date.now();
    let mode = "login";
    const f = d.querySelector("form"), msg = d.querySelector(".msg");
    const v = n => f.querySelector(`[name="${n}"]`);
    d.addEventListener("click", e => {
      if (e.target.closest("[data-close]")) d.close();
      if (e.target.closest("[data-out]")) { post("/logout", { token: get()?.token }); set(null); d.close(); onChange && onChange(); }
      const tab = e.target.closest("[data-tab]");
      if (tab) {
        mode = tab.dataset.tab;
        d.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-pressed", String(b === tab)));
        d.querySelector(".su").hidden = mode !== "signup";
        v("password").autocomplete = mode === "signup" ? "new-password" : "current-password";
        f.querySelector("[type=submit]").textContent = mode === "signup" ? L.send : L.enter;
      }
    });
    if (f) {
      v("board").addEventListener("change", () => { d.querySelector(".bo").hidden = v("board").value !== "other"; });
      f.addEventListener("submit", async e => {
        e.preventDefault();
        msg.className = "msg"; msg.textContent = L.wait;
        const body = mode === "signup"
          ? { username: v("username").value, password: v("password").value, name: v("name").value, madrasa: v("madrasa").value, board: v("board").value,
              board_other: v("board").value === "other" ? v("board_other").value : "", year: v("year").value, sanad: v("sanad").value,
              sunni: v("sunni").checked, website: v("website").value, t: Date.now() - started }
          : { username: v("username").value, password: v("password").value };
        const r = await post(mode === "signup" ? "/signup" : "/login", body).catch(() => ({ error: "other" }));
        if (!r.ok) { msg.className = "msg err"; msg.textContent = L.errs[r.error] || L.errs.other; return; }
        set({ token: r.token, name: r.name });
        msg.textContent = L.welcome(r.name);
        setTimeout(() => { d.close(); onChange && onChange(); }, 1200);
      });
    }
    d.addEventListener("close", () => d.remove());
    d.showModal();
  }

  window.BasiqaUlama = { rows, open, signedIn: () => !!(get() || {}).token };
})();
