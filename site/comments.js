// Comment section shared by Al-Maktaba al-Basiqa and the Ahl-e-Sunnat Video Library.
// No sign-up: the first comment from this browser gets the next number (#1, #2, ...), which is the
// commenter's name on both sites. The number and a private token are kept in this browser only.
//   BasiqaComments.mount(element, { site, page, title, url, lang, kinds })
//   BasiqaComments.open({ ...same })   // the same section in a pop-up (for general comments)
(function () {
  const API = "https://basiqa-comments.abuameerkhusraw.workers.dev";
  const KEY = "basiqa-commenter";
  const T = {
    ur: {
      dir: "rtl", title: "تبصرے", none: "ابھی کوئی تبصرہ نہیں۔ پہلا تبصرہ آپ کریں!", loading: "تبصرے لوڈ ہو رہے ہیں…",
      loadErr: "تبصرے لوڈ نہیں ہو سکے۔", you: n => `آپ کا نام: #${n}`, newbie: "کسی اکاؤنٹ کی ضرورت نہیں۔ پہلا تبصرہ کرتے ہی آپ کو ایک نمبر ملے گا، وہی آپ کا نام ہوگا۔",
      q1: "کیا آپ کو جو چاہیے تھا وہ آسانی سے مل گیا؟", a1: { yes: "ہاں", some: "کچھ حد تک", no: "نہیں" },
      q2: "کیا یہاں کوئی غلطی نظر آئی؟", a2no: "نہیں",
      q3: "پلیٹ فارم کو بہتر بنانے کے لیے سب سے ضروری کیا ہے؟", a3: { more: "مزید کتب / ویڈیوز", search: "بہتر تلاش", speed: "تیز رفتار", order: "بہتر ترتیب اور زمرے", app: "موبائل ایپ", other: "کچھ اور" },
      q4: "کیا آپ یہ پلیٹ فارم دوسروں کو بتائیں گے؟", a4: { yes: "ضرور", maybe: "شاید", no: "نہیں" },
      body: "کچھ اور کہنا ہو تو فرمائیے", bodyMistake: "غلطی کی تفصیل اور درست بات لکھ دیں",
      send: "تبصرہ بھیجیں", sending: "بھیجا جا رہا ہے…", thanks: n => `شکریہ! آپ کا تبصرہ #${n} کے نام سے شائع ہو گیا۔`,
      empty: "کسی سوال کا جواب دیں یا کچھ لکھیں۔", err: "تبصرہ نہیں بھیجا جا سکا۔ انٹرنیٹ دیکھ کر دوبارہ کوشش کریں۔",
      errs: { rate_limited: "آپ نے تھوڑی دیر میں بہت سے تبصرے کیے ہیں۔ کچھ دیر بعد کوشش کریں۔", too_long: "تبصرہ بہت لمبا ہے (زیادہ سے زیادہ 1500 حروف)۔",
        too_many_links: "تبصرے میں دو سے زیادہ لنک نہیں ہو سکتے۔", duplicate: "یہی تبصرہ پہلے بھیجا جا چکا ہے۔", too_fast: "ذرا ٹھہر کر بھیجیں۔" },
      mistake: "غلطی کی اطلاع", close: "بند کریں", count: n => `(${n})`,
      kinds: { fann: "غلط فن / زمرہ", author: "مصنف یا عالم کا نام غلط", title: "نام غلط", maslak: "مسلک غلط", link: "لنک یا فائل کام نہیں کرتی",
        remove: "یہاں نہیں ہونی چاہیے", channel: "چینل کا نام غلط", play: "ویڈیو نہیں چلتی", other: "کوئی اور غلطی" },
      ago: d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? `${m} منٹ پہلے` : m < 1440 ? `${Math.round(m / 60)} گھنٹے پہلے` : `${Math.round(m / 1440)} دن پہلے`; },
    },
    ar: {
      dir: "rtl", title: "التعليقات", none: "لا تعليقات بعد. كن أول من يعلّق!", loading: "جارٍ تحميل التعليقات…",
      loadErr: "تعذر تحميل التعليقات.", you: n => `اسمك: #${n}`, newbie: "لا يلزم أي حساب. مع أول تعليق تحصل على رقم يكون هو اسمك.",
      q1: "هل وجدت ما تبحث عنه بسهولة؟", a1: { yes: "نعم", some: "إلى حدٍّ ما", no: "لا" },
      q2: "هل رأيت هنا خطأً؟", a2no: "لا",
      q3: "ما أهم شيء لتحسين هذه المنصة؟", a3: { more: "مزيد من الكتب / المقاطع", search: "بحث أفضل", speed: "سرعة أكبر", order: "ترتيب وتصنيف أفضل", app: "تطبيق للجوال", other: "شيء آخر" },
      q4: "هل ستخبر غيرك بهذه المنصة؟", a4: { yes: "بالتأكيد", maybe: "ربما", no: "لا" },
      body: "إن أردت قول شيء آخر فتفضّل", bodyMistake: "اكتب تفصيل الخطأ والصواب",
      send: "أرسل التعليق", sending: "جارٍ الإرسال…", thanks: n => `شكرًا! نُشر تعليقك باسم #${n}.`,
      empty: "أجب عن سؤال أو اكتب شيئًا.", err: "تعذر الإرسال. تحقق من الاتصال وحاول مرة أخرى.",
      errs: { rate_limited: "أرسلت تعليقات كثيرة في وقت قصير. حاول بعد قليل.", too_long: "التعليق طويل جدًا (1500 حرف على الأكثر).",
        too_many_links: "لا يمكن وضع أكثر من رابطين.", duplicate: "أُرسل هذا التعليق من قبل.", too_fast: "تمهّل قليلًا ثم أرسل." },
      mistake: "إبلاغ عن خطأ", close: "إغلاق", count: n => `(${n})`,
      kinds: { fann: "الفن أو التصنيف خطأ", author: "اسم المؤلف أو العالم خطأ", title: "العنوان خطأ", maslak: "المذهب خطأ", link: "الرابط أو الملف لا يعمل",
        remove: "لا ينبغي إدراجه هنا", channel: "اسم القناة خطأ", play: "المقطع لا يعمل", other: "خطأ آخر" },
      ago: d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? `قبل ${m} دقيقة` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : `قبل ${Math.round(m / 1440)} يوم`; },
    },
    en: {
      dir: "ltr", title: "Comments", none: "No comments yet. Be the first!", loading: "Loading comments…",
      loadErr: "Could not load comments.", you: n => `Your name: #${n}`, newbie: "No account needed. Your first comment gives you a number, and that number is your name.",
      q1: "Did you find what you were looking for easily?", a1: { yes: "Yes", some: "Partly", no: "No" },
      q2: "Did you see a mistake here?", a2no: "No",
      q3: "What would improve this platform most?", a3: { more: "More books / videos", search: "Better search", speed: "Faster", order: "Better order and topics", app: "Mobile app", other: "Something else" },
      q4: "Will you tell others about this platform?", a4: { yes: "Surely", maybe: "Maybe", no: "No" },
      body: "Anything else you would like to say?", bodyMistake: "Describe the mistake and the correct information",
      send: "Post comment", sending: "Sending…", thanks: n => `Thank you! Your comment is posted as #${n}.`,
      empty: "Answer a question or write something.", err: "Could not send. Check your connection and try again.",
      errs: { rate_limited: "Too many comments in a short time. Please try again later.", too_long: "The comment is too long (1500 characters at most).",
        too_many_links: "A comment can hold at most two links.", duplicate: "This comment was already sent.", too_fast: "Please wait a moment before sending." },
      mistake: "Mistake report", close: "Close", count: n => `(${n})`,
      kinds: { fann: "Wrong subject / topic", author: "Wrong author or scholar name", title: "Wrong title", maslak: "Wrong school of thought", link: "Link or file doesn't work",
        remove: "Should not be listed here", channel: "Wrong channel name", play: "Video doesn't play", other: "Another mistake" },
      ago: d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; },
    },
  };
  // the encouragement tags come from the server in Urdu; English and Arabic names for them
  const TAGS = {
    en: { "پہلا تبصرہ نگار": "First commenter", "ابتدائی ساتھی": "Early supporter", "نگرانِ کتب خانہ": "Library guardian", "اصلاح کنندہ": "Corrector",
      "خاص معاون": "Top contributor", "سرگرم ساتھی": "Active member", "نیا ساتھی": "New member" },
    ar: { "پہلا تبصرہ نگار": "أول المعلّقين", "ابتدائی ساتھی": "من الأوائل", "نگرانِ کتب خانہ": "حارس المكتبة", "اصلاح کنندہ": "مصحّح",
      "خاص معاون": "معاون مميز", "سرگرم ساتھی": "عضو نشط", "نیا ساتھی": "عضو جديد" },
  };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const me = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
  const setMe = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
  const tag = (L, t, lang) => (TAGS[lang] && TAGS[lang][t]) || t;

  const CSS = `
.bqc{--bq-acc:#0b6e3c;--bq-gold:#b8862b;--bq-line:rgba(127,127,127,.28);--bq-card:rgba(127,127,127,.07);font-size:15px;line-height:1.6;margin-top:16px;border-top:2px solid var(--bq-line);padding-top:8px}
.bqc h3{margin:6px 0 4px;font-size:18px;color:var(--bq-acc)}
.bqc .bq-who{font-size:14px;opacity:.8;margin:0 0 8px}
.bqc form{display:flex;flex-direction:column;gap:10px;max-width:680px;margin:6px 0 14px}
.bqc fieldset{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.bqc legend{width:100%;font-weight:600;font-size:14.5px;margin-bottom:4px;padding:0}
.bqc .bq-opt input{position:absolute;opacity:0;pointer-events:none}
.bqc .bq-opt span{display:inline-block;padding:3px 12px;border:1px solid var(--bq-line);border-radius:16px;cursor:pointer;font-size:14px;user-select:none}
.bqc .bq-opt input:checked+span{background:var(--bq-acc);border-color:var(--bq-acc);color:#fff}
.bqc .bq-opt input:focus-visible+span{outline:2px solid var(--bq-gold);outline-offset:1px}
.bqc .bq-opt.bad input:checked+span{background:#b3261e;border-color:#b3261e}
.bqc textarea{font:inherit;font-size:15px;color:inherit;background:transparent;border:1px solid var(--bq-line);border-radius:12px;padding:8px 12px;min-height:96px;resize:vertical}
.bqc textarea:focus{outline:2px solid var(--bq-gold);outline-offset:1px}
.bqc .bq-hp{position:absolute;inset-inline-start:0;width:1px;height:1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);opacity:0;pointer-events:none}
.bqc .bq-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.bqc .bq-send{font:inherit;font-weight:600;background:var(--bq-acc);color:#fff;border:0;border-radius:18px;padding:6px 20px;cursor:pointer}
.bqc .bq-send:disabled{opacity:.6;cursor:default}
.bqc .bq-msg{font-size:14px}.bqc .bq-msg.err{color:#b3261e}
.bqc .bq-item{background:var(--bq-card);border:1px solid var(--bq-line);border-radius:12px;padding:8px 14px;margin:8px 0}
.bqc .bq-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13.5px}
.bqc .bq-num{font-weight:700;font-size:15px}
.bqc .bq-tag{background:rgba(184,134,43,.16);color:var(--bq-gold);border-radius:10px;padding:0 8px;font-size:12.5px;font-weight:600}
.bqc .bq-mis{background:#b3261e;color:#fff;border-radius:10px;padding:0 8px;font-size:12.5px}
.bqc .bq-time{opacity:.65}
.bqc .bq-ans{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 0}
.bqc .bq-ans span{font-size:12.5px;border:1px solid var(--bq-line);border-radius:10px;padding:0 8px;opacity:.85}
.bqc .bq-body{margin:4px 0 0;white-space:pre-line;overflow-wrap:anywhere}
dialog.bqd{width:min(720px,94vw);max-height:90vh;border:0;border-radius:16px;padding:8px 20px 16px;background:Canvas;color:CanvasText}
dialog.bqd::backdrop{background:rgba(0,0,0,.45)}
dialog.bqd .bq-x{float:inline-end;font:inherit;background:transparent;border:1px solid rgba(127,127,127,.4);border-radius:14px;padding:2px 12px;cursor:pointer;color:inherit;margin-top:8px}
dialog.bqd .bqc{border-top:0}`;
  function css() {
    if (document.getElementById("bqc-css")) return;
    const s = document.createElement("style"); s.id = "bqc-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  const radios = (name, opts, cls = "") => Object.entries(opts).map(([v, l]) =>
    `<label class="bq-opt ${cls}"><input type="radio" name="${name}" value="${esc(v)}"><span>${esc(l)}</span></label>`).join("");

  function item(c, L, lang) {
    const ans = [["found", L.a1], ["improve", L.a3], ["recommend", L.a4]]
      .filter(([k, a]) => c.answers && a[c.answers[k]]).map(([k, a]) => `<span>${esc(a[c.answers[k]])}</span>`).join("");
    return `<div class="bq-item">
      <div class="bq-head"><span class="bq-num" dir="ltr">#${esc(c.num)}</span>${(c.badges || []).map(b => `<span class="bq-tag">${esc(tag(L, b, lang))}</span>`).join("")}
        ${c.mistake ? `<span class="bq-mis">${esc(L.mistake)}: ${esc(L.kinds[c.mistake] || c.mistake)}</span>` : ""}
        <span class="bq-time">${esc(L.ago(c.created))}</span></div>
      ${ans ? `<div class="bq-ans">${ans}</div>` : ""}
      ${c.body ? `<p class="bq-body" dir="auto">${esc(c.body)}</p>` : ""}
    </div>`;
  }

  function mount(el, o) {
    css();
    const lang = T[o.lang] ? o.lang : "ur", L = T[lang];
    const kinds = (o.kinds || ["fann", "author", "title", "link", "other"]).filter(k => L.kinds[k]);
    const m = me();
    el.classList.add("bqc"); el.dir = L.dir; el.lang = lang;
    el.innerHTML = `
      <h3>${esc(L.title)} <span class="bq-n"></span></h3>
      <p class="bq-who">${m && m.num ? esc(L.you(m.num)) : esc(L.newbie)}</p>
      <form novalidate>
        <fieldset><legend>${esc(L.q1)}</legend>${radios("found", L.a1)}</fieldset>
        <fieldset><legend>${esc(L.q2)}</legend><label class="bq-opt"><input type="radio" name="mistake" value=""><span>${esc(L.a2no)}</span></label>${radios("mistake", Object.fromEntries(kinds.map(k => [k, L.kinds[k]])), "bad")}</fieldset>
        <fieldset><legend>${esc(L.q3)}</legend>${radios("improve", L.a3)}</fieldset>
        <fieldset><legend>${esc(L.q4)}</legend>${radios("recommend", L.a4)}</fieldset>
        <textarea name="body" maxlength="1500" dir="auto" placeholder="${esc(L.body)}" aria-label="${esc(L.body)}"></textarea>
        <input class="bq-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="bq-row"><button class="bq-send" type="submit">${esc(L.send)}</button><span class="bq-msg" aria-live="polite"></span></div>
      </form>
      <div class="bq-list"><p class="bq-time">${esc(L.loading)}</p></div>`;
    const form = el.querySelector("form"), ta = el.querySelector("textarea"), hp = el.querySelector(".bq-hp"), msg = el.querySelector(".bq-msg"), list = el.querySelector(".bq-list"), btn = el.querySelector(".bq-send");
    const started = Date.now();
    let items = [];
    const draw = () => {
      el.querySelector(".bq-n").textContent = items.length ? L.count(items.length) : "";
      list.innerHTML = items.length ? items.map(c => item(c, L, lang)).join("") : `<p class="bq-time">${esc(L.none)}</p>`;
    };
    form.addEventListener("change", e => {
      if (e.target.name === "mistake") ta.placeholder = e.target.value ? L.bodyMistake : L.body;
    });
    fetch(`${API}/api/comments?site=${encodeURIComponent(o.site)}&page=${encodeURIComponent(o.page)}`)
      .then(r => r.ok ? r.json() : Promise.reject()).then(j => { items = j.comments || []; draw(); })
      .catch(() => { list.innerHTML = `<p class="bq-time">${esc(L.loadErr)}</p>`; });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const val = n => (form.querySelector(`[name="${n}"]:checked`) || {}).value || "";
      const answers = {}; ["found", "improve", "recommend"].forEach(k => { if (val(k)) answers[k] = val(k); });
      const body = ta.value.trim(), mistake = val("mistake");
      msg.className = "bq-msg";
      if (!body && !mistake && !Object.keys(answers).length) { msg.textContent = L.empty; msg.className = "bq-msg err"; return; }
      btn.disabled = true; msg.textContent = L.sending;
      try {
        const r = await fetch(`${API}/api/comments`, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: (me() || {}).token, site: o.site, page: o.page, title: o.title || "", url: o.url || location.href,
            answers, mistake, body, now: o.now || null, website: hp.value, t: Date.now() - started }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) { msg.textContent = (j.error && L.errs[j.error]) || L.err; msg.className = "bq-msg err"; btn.disabled = false; return; }
        if (j.token) { setMe({ token: j.token, num: j.num }); el.querySelector(".bq-who").textContent = L.you(j.num); }
        if (j.comment) { items.unshift(j.comment); draw(); }
        form.reset(); ta.placeholder = L.body;
        msg.textContent = L.thanks(j.num);
      } catch { msg.textContent = L.err; msg.className = "bq-msg err"; }
      btn.disabled = false;
    });
    return el;
  }

  function open(o) {
    css();
    const L = T[o.lang] || T.ur;
    let d = document.getElementById("bqd");
    if (!d) { d = document.createElement("dialog"); d.id = "bqd"; d.className = "bqd"; document.body.appendChild(d);
      d.addEventListener("click", e => { if (e.target === d || e.target.closest(".bq-x")) d.close(); }); }
    d.dir = L.dir;
    d.innerHTML = `<button class="bq-x" type="button">${esc(L.close)}</button><section></section>`;
    mount(d.querySelector("section"), o);
    d.showModal();
  }

  window.BasiqaComments = { mount, open };
})();
