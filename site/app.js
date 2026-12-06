// Al-Maktaba al-Basiqa — static front end. Data: data/meta.json + data/books-<lang>.json
// Record: [id, title, author, fann, maslak, century, workKey, downloads, year, source, originalTitle]
(() => {
  const PER_PAGE = 30;
  const $ = s => document.querySelector(s);
  const state = { meta: null, lang: null, ui: "ur", books: {}, groups: [], page: 1, current: null };

  const T = {
    ur: { dir: "rtl", brandSub: "جامع اسلامی کتب خانہ · پیشکش: ابو امیر خسرو", searchPh: "کتاب یا مصنف کا نام لکھیں…",
      fann: "فن", maslak: "مسلک", century: "صدی (ہجری)", sort: "ترتیب", pop: "زیادہ پڑھی گئی", byTitle: "نام کے لحاظ سے",
      allFann: "سب فنون", all: "سب", allCent: "سب صدیاں", books: n => `${n} کتب`, loading: "فہرست لوڈ ہو رہی ہے…",
      notReady: "فہرست ابھی تیار نہیں ہوئی۔ کچھ دیر بعد دوبارہ کوشش کریں۔", none: "کوئی کتاب نہیں ملی۔", unknown: "مصنف نامعلوم",
      back: "← فہرست پر واپس", read: "پڑھیں", download: "ڈاؤن لوڈ (PDF / Word)", orig: "اصل صفحہ",
      filesLoading: "فائلیں تلاش ہو رہی ہیں…", noFiles: "اس نسخے میں PDF یا Word فائل نہیں ملی؛", filesErr: "فائلوں کی فہرست نہیں مل سکی؛",
      seeOrig: "اصل صفحہ دیکھیں۔", copies: n => `${n} نسخے / جلدیں`, prev: "پچھلا", next: "اگلا", page: (a, b) => `صفحہ ${a} از ${b}`,
      cent: c => `${c}ویں صدی`, updated: d => `آخری تازہ کاری: ${d}`, tabs: { ur: "اردو کتب", ar: "عربی کتب" },
      footer: "یہ کتب خانہ کتابیں اپنے پاس نہیں رکھتا؛ ہر کتاب اپنی اصل ویب سائٹ (مثلاً archive.org) سے پڑھی اور ڈاؤن لوڈ کی جاتی ہے۔ فہرست ہر ہفتے خود بخود تازہ ہوتی ہے۔",
      fannL: { fatawa: "فتاویٰ", tafsir: "تفسیر", quran: "علوم القرآن", sharh_hadith: "شروحِ حدیث", usul_hadith: "اصولِ حدیث", hadith: "حدیث", usul_fiqh: "اصولِ فقہ", fiqh: "فقہ", aqaid: "عقائد", tasawwuf: "تصوف", seerah: "سیرت", tareekh: "تاریخ و تراجم", lugha: "لغت و ادب", nahw: "نحو و صرف", mantiq: "منطق و فلسفہ", other: "دیگر" },
      maslakL: { ahlesunnat: "اہلسنت (بریلوی)", mutaqaddimin: "متقدمین", deobandi: "دیوبندی", ahlehadith: "اہلحدیث", shia: "شیعہ", other: "دیگر", none: "غیر متعین" } },
    ar: { dir: "rtl", brandSub: "مكتبة إسلامية جامعة · تقديم: أبو أمير خسرو", searchPh: "اكتب اسم الكتاب أو المؤلف…",
      fann: "الفن", maslak: "المذهب", century: "القرن (الهجري)", sort: "الترتيب", pop: "الأكثر قراءة", byTitle: "حسب العنوان",
      allFann: "جميع الفنون", all: "الكل", allCent: "جميع القرون", books: n => `${n} كتاب`, loading: "جارٍ تحميل الفهرس…",
      notReady: "الفهرس غير جاهز بعد، حاول لاحقًا.", none: "لم يُعثر على كتاب.", unknown: "مؤلف غير معروف",
      back: "→ العودة إلى الفهرس", read: "اقرأ", download: "تحميل (PDF / Word)", orig: "الصفحة الأصلية",
      filesLoading: "جارٍ البحث عن الملفات…", noFiles: "لا يوجد ملف PDF أو Word في هذه النسخة؛", filesErr: "تعذر جلب قائمة الملفات؛",
      seeOrig: "انظر الصفحة الأصلية.", copies: n => `${n} نسخ / مجلدات`, prev: "السابق", next: "التالي", page: (a, b) => `صفحة ${a} من ${b}`,
      cent: c => `القرن ${c}`, updated: d => `آخر تحديث: ${d}`, tabs: { ur: "كتب أردية", ar: "كتب عربية" },
      footer: "لا تحفظ هذه المكتبة الكتب لديها؛ يُقرأ كل كتاب ويُحمَّل من موقعه الأصلي (مثل archive.org). يُحدَّث الفهرس تلقائيًا كل أسبوع.",
      fannL: { fatawa: "الفتاوى", tafsir: "التفسير", quran: "علوم القرآن", sharh_hadith: "شروح الحديث", usul_hadith: "مصطلح الحديث", hadith: "الحديث", usul_fiqh: "أصول الفقه", fiqh: "الفقه", aqaid: "العقيدة", tasawwuf: "التصوف", seerah: "السيرة", tareekh: "التاريخ والتراجم", lugha: "اللغة والأدب", nahw: "النحو والصرف", mantiq: "المنطق والفلسفة", other: "أخرى" },
      maslakL: { ahlesunnat: "أهل السنة (البريلوية)", mutaqaddimin: "المتقدمون", deobandi: "الديوبندية", ahlehadith: "أهل الحديث", shia: "الشيعة", other: "أخرى", none: "غير محدد" } },
    en: { dir: "ltr", brandSub: "A comprehensive Islamic library · Presented by Abu Ameer Khusraw", searchPh: "Search a book or author…",
      fann: "Subject", maslak: "School of thought", century: "Century (Hijri)", sort: "Sort", pop: "Most read", byTitle: "By title",
      allFann: "All subjects", all: "All", allCent: "All centuries", books: n => `${n} books`, loading: "Loading catalogue…",
      notReady: "The catalogue is not ready yet. Please try again later.", none: "No books found.", unknown: "Unknown author",
      back: "← Back to list", read: "Read", download: "Download (PDF / Word)", orig: "Original page",
      filesLoading: "Looking for files…", noFiles: "No PDF or Word file in this copy;", filesErr: "Could not get the file list;",
      seeOrig: "see the original page.", copies: n => `${n} copies / volumes`, prev: "Previous", next: "Next", page: (a, b) => `Page ${a} of ${b}`,
      cent: c => `Century ${c}`, updated: d => `Last updated: ${d}`, tabs: { ur: "Urdu books", ar: "Arabic books" },
      footer: "This library does not keep any books itself; every book is read and downloaded from its original website (such as archive.org). The catalogue updates itself every week.",
      fannL: { fatawa: "Fatawa", tafsir: "Tafsir", quran: "Quranic sciences", sharh_hadith: "Hadith commentaries", usul_hadith: "Hadith sciences", hadith: "Hadith", usul_fiqh: "Usul al-Fiqh", fiqh: "Fiqh", aqaid: "Aqeedah", tasawwuf: "Tasawwuf", seerah: "Seerah", tareekh: "History & biography", lugha: "Language & literature", nahw: "Grammar", mantiq: "Logic & philosophy", other: "Other" },
      maslakL: { ahlesunnat: "Ahl-e-Sunnat (Barelvi)", mutaqaddimin: "Classical scholars", deobandi: "Deobandi", ahlehadith: "Ahl-e-Hadith", shia: "Shia", other: "Other", none: "Not identified" } },
  };
  const t = () => T[state.ui];
  const num = n => Number(n).toLocaleString(state.ui === "en" ? "en-US" : state.ui === "ar" ? "ar-EG" : "ur-PK");

  const norm = s => String(s || "").toLowerCase()
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ‌‍]/g, "")
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[ةهھۀ]/g, "ہ").replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const enc = encodeURIComponent;

  async function loadJSON(p) {
    const r = await fetch(p, { cache: "no-cache" });
    if (!r.ok) throw new Error(p + " " + r.status);
    return r.json();
  }

  function applyUI() {
    const L = t();
    document.documentElement.lang = state.ui;
    document.documentElement.dir = L.dir;
    document.body.className = "ui-" + state.ui;
    document.querySelectorAll("[data-t]").forEach(el => { const v = L[el.dataset.t]; if (typeof v === "string") el.textContent = v; });
    $("#q").placeholder = L.searchPh;
    document.querySelectorAll(".ui-lang button").forEach(b => b.setAttribute("aria-pressed", b.dataset.ui === state.ui));
    if (state.meta) {
      $("#updated").textContent = L.updated(state.meta.updated);
      renderTabs();
      if (state.lang && state.books[state.lang]) { fillFilters(true); state.current ? showBook(state.current) : render(); }
    }
  }

  function renderTabs() {
    const L = t();
    $("#langTabs").innerHTML = Object.entries(state.meta.languages).map(([k, v]) =>
      `<button role="tab" data-lang="${k}" aria-selected="${k === state.lang}">${esc(L.tabs[k] || v.label)} (${num(v.count)})</button>`).join("");
  }

  function fillSelect(sel, all, entries, keep) {
    const old = sel.value;
    sel.innerHTML = `<option value="">${esc(all)}</option>` + entries.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("");
    if (keep) sel.value = old;
  }

  function fillFilters(keep) {
    const L = t(), groups = state.books[state.lang];
    const fanns = new Set(groups.map(g => g.fann));
    fillSelect($("#fFann"), L.allFann, Object.keys(L.fannL).filter(k => fanns.has(k)).map(k => [k, L.fannL[k]]), keep);
    const ms = new Set(groups.map(g => g.maslak));
    fillSelect($("#fMaslak"), L.all, Object.keys(L.maslakL).filter(k => ms.has(k)).map(k => [k, L.maslakL[k]]), keep);
    const cents = [...new Set(groups.map(g => g.century).filter(Boolean))].sort((a, b) => a - b);
    fillSelect($("#fCentury"), L.allCent, cents.map(c => [String(c), L.cent(num(c))]), keep);
  }

  async function setLang(lang) {
    state.lang = lang; state.current = null;
    renderTabs();
    for (const el of [$("#list"), $("#book")]) el.className = el.className.replace(/\bc-\w+/g, "").trim() + " c-" + lang;
    if (!state.books[lang]) {
      $("#status").textContent = t().loading;
      const rows = await loadJSON(`data/books-${lang}.json`);
      const map = new Map();
      for (const r of rows) {
        const k = r[6] || r[0];
        if (!map.has(k)) map.set(k, { key: k, items: [], pop: 0 });
        const g = map.get(k);
        g.items.push(r); g.pop += r[7] || 0;
      }
      for (const g of map.values()) {
        g.items.sort((a, b) => b[7] - a[7]);
        const h = g.items[0];
        g.title = h[1]; g.author = h[2]; g.fann = h[3];
        g.maslak = g.items.find(i => i[4])?.[4] || "none";
        g.century = g.items.find(i => i[5])?.[5] || null;
        g.search = norm(g.items.map(i => `${i[1]} ${i[2]} ${i[10] || ""}`).join(" "));
      }
      state.books[lang] = [...map.values()];
    }
    fillFilters(false);
    state.page = 1;
    render();
  }

  function filtered() {
    const q = norm($("#q").value), words = q ? q.split(" ") : [];
    const fann = $("#fFann").value, maslak = $("#fMaslak").value, cent = $("#fCentury").value;
    const list = state.books[state.lang].filter(g => (!fann || g.fann === fann) && (!maslak || g.maslak === maslak) &&
      (!cent || String(g.century) === cent) && words.every(w => g.search.includes(w)));
    return $("#fSort").value === "title" ? list.sort((a, b) => a.title.localeCompare(b.title, state.lang)) : list.sort((a, b) => b.pop - a.pop);
  }

  function chips(g) {
    const L = t();
    const out = [`<span class="chip">${esc(L.fannL[g.fann] || L.fannL.other)}</span>`];
    if (g.maslak !== "none") out.push(`<span class="chip gold">${esc(L.maslakL[g.maslak] || g.maslak)}</span>`);
    if (g.century) out.push(`<span class="chip">${esc(L.cent(num(g.century)))}</span>`);
    if (g.items.length > 1) out.push(`<span class="chip">${esc(L.copies(num(g.items.length)))}</span>`);
    return out.join("");
  }

  function render() {
    const L = t();
    state.current = null;
    $("#book").hidden = true; $("#list").hidden = false; $("#pager").hidden = false;
    const list = filtered();
    state.groups = list;
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * PER_PAGE;
    $("#status").textContent = L.books(num(list.length));
    $("#list").innerHTML = list.slice(start, start + PER_PAGE).map((g, i) => `
      <button class="card" data-i="${start + i}">
        <h3 dir="auto">${esc(g.title)}</h3>
        <span class="by" dir="auto">${esc(g.author || L.unknown)}</span>
        <span class="chips">${chips(g)}</span>
      </button>`).join("") || `<p>${esc(L.none)}</p>`;
    $("#pager").innerHTML = pages > 1 ? `
      <button ${state.page <= 1 ? "disabled" : ""} data-p="${state.page - 1}">${esc(L.prev)}</button>
      <span>${esc(L.page(num(state.page), num(pages)))}</span>
      <button ${state.page >= pages ? "disabled" : ""} data-p="${state.page + 1}">${esc(L.next)}</button>` : "";
  }

  function showBook(g) {
    const L = t();
    state.current = g;
    $("#list").hidden = true; $("#pager").hidden = true;
    const b = $("#book");
    b.hidden = false;
    b.innerHTML = `
      <button class="back" id="back">${esc(L.back)}</button>
      <h2 dir="auto">${esc(g.title)}</h2>
      <p class="by" dir="auto">${esc(g.author || L.unknown)}</p>
      <p class="chips">${chips(g)}</p>
      <div id="readerBox"></div>
      ${g.items.map(r => `
        <div class="edition">
          <strong dir="auto">${esc(r[1])}</strong>
          <span class="by" dir="auto">${esc(r[2])}${r[8] ? " · " + esc(r[8]) : ""} · archive.org</span>
          <div class="acts">
            <button class="btn" data-read="${esc(r[0])}">${esc(L.read)}</button>
            <button class="btn ghost" data-files="${esc(r[0])}">${esc(L.download)}</button>
            <a class="btn ghost" href="https://archive.org/details/${enc(r[0])}" target="_blank" rel="noopener">${esc(L.orig)}</a>
          </div>
          <div class="files" id="files-${esc(r[0])}"></div>
        </div>`).join("")}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function showFiles(id) {
    const L = t(), box = document.getElementById("files-" + id);
    const origLink = `<a href="https://archive.org/details/${enc(id)}" target="_blank" rel="noopener">${esc(L.seeOrig)}</a>`;
    box.textContent = L.filesLoading;
    try {
      const j = await loadJSON(`https://archive.org/metadata/${enc(id)}`);
      const files = (j.files || []).filter(f => /\.(pdf|docx?|epub)$/i.test(f.name) && !/_text\.pdf$/i.test(f.name));
      if (!files.length) { box.innerHTML = `${esc(L.noFiles)} ${origLink}`; return; }
      box.innerHTML = files.map(f => {
        const mb = f.size ? ` (${(f.size / 1048576).toFixed(1)} MB)` : "";
        return `<a href="https://archive.org/download/${enc(id)}/${f.name.split("/").map(enc).join("/")}" target="_blank" rel="noopener">⬇ ${esc(f.name)}${mb}</a>`;
      }).join("");
    } catch (e) {
      box.innerHTML = `${esc(L.filesErr)} ${origLink}`;
    }
  }

  function read(id) {
    $("#readerBox").innerHTML = `<iframe class="reader" src="https://archive.org/embed/${enc(id)}" allowfullscreen title="${esc(t().read)}"></iframe>`;
    $("#readerBox").scrollIntoView({ behavior: "smooth" });
  }

  // events
  let timer;
  $("#q").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { state.page = 1; render(); }, 250); });
  ["#fFann", "#fMaslak", "#fCentury", "#fSort"].forEach(s => $(s).addEventListener("change", () => { state.page = 1; render(); }));
  $("#pager").addEventListener("click", e => { const p = e.target.closest("button")?.dataset.p; if (p) { state.page = +p; render(); window.scrollTo({ top: 0 }); } });
  $("#list").addEventListener("click", e => { const c = e.target.closest(".card"); if (c) showBook(state.groups[+c.dataset.i]); });
  $("#book").addEventListener("click", e => {
    const el = e.target.closest("button");
    if (!el) return;
    if (el.id === "back") return render();
    if (el.dataset.read) return read(el.dataset.read);
    if (el.dataset.files) return showFiles(el.dataset.files);
  });
  $("#langTabs").addEventListener("click", e => { const l = e.target.closest("button")?.dataset.lang; if (l) setLang(l); });
  document.querySelector(".ui-lang").addEventListener("click", e => {
    const u = e.target.closest("button")?.dataset.ui;
    if (!u) return;
    state.ui = u;
    try { localStorage.setItem("basiqa-ui", u); } catch {}
    applyUI();
  });

  // start
  (async () => {
    try { state.ui = localStorage.getItem("basiqa-ui") || "ur"; } catch {}
    if (!T[state.ui]) state.ui = "ur";
    applyUI();
    try {
      state.meta = await loadJSON("data/meta.json");
      applyUI();
      await setLang(Object.keys(state.meta.languages)[0]);
    } catch (e) {
      $("#status").textContent = t().notReady;
    }
  })();
})();
