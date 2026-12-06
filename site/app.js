// المکتبۃ الباسقۃ — static front end. Data: data/meta.json + data/books-<lang>.json
// Record: [id, title, author, fann, maslak, century, workKey, downloads, year, source]
(() => {
  const PER_PAGE = 30;
  const $ = s => document.querySelector(s);
  const state = { meta: null, lang: null, books: {}, groups: [], page: 1 };

  const norm = s => String(s || "").toLowerCase()
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ‌‍]/g, "")
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[ةهھۀ]/g, "ہ").replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const urduNum = n => Number(n).toLocaleString("ur-PK");
  const centuryLabel = c => `${urduNum(c)}ویں صدی`;

  async function loadJSON(p) {
    const r = await fetch(p, { cache: "no-cache" });
    if (!r.ok) throw new Error(p + " " + r.status);
    return r.json();
  }

  function fillSelect(sel, all, entries) {
    sel.innerHTML = `<option value="">${all}</option>` + entries.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("");
  }

  async function setLang(lang) {
    state.lang = lang;
    document.querySelectorAll("#langTabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.lang === lang));
    if (!state.books[lang]) {
      $("#status").textContent = "فہرست لوڈ ہو رہی ہے…";
      const rows = await loadJSON(`data/books-${lang}.json`);
      // group volumes/editions by work key
      const map = new Map();
      for (const r of rows) {
        const k = r[6] || r[0];
        if (!map.has(k)) map.set(k, { key: k, items: [], pop: 0 });
        const g = map.get(k);
        g.items.push(r);
        g.pop += r[7] || 0;
      }
      for (const g of map.values()) {
        g.items.sort((a, b) => b[7] - a[7]);
        const h = g.items[0];
        g.title = h[1]; g.author = h[2]; g.fann = h[3];
        g.maslak = g.items.find(i => i[4])?.[4] || "none";
        g.century = g.items.find(i => i[5])?.[5] || null;
        g.search = norm(g.items.map(i => i[1] + " " + i[2]).join(" "));
      }
      state.books[lang] = [...map.values()];
    }
    const groups = state.books[lang];
    const fanns = [...new Set(groups.map(g => g.fann))];
    fillSelect($("#fFann"), "سب فنون", Object.entries(state.meta.fann).filter(([k]) => fanns.includes(k)));
    const maslaks = [...new Set(groups.map(g => g.maslak))];
    fillSelect($("#fMaslak"), "سب", Object.entries(state.meta.maslak).filter(([k]) => maslaks.includes(k)));
    const cents = [...new Set(groups.map(g => g.century).filter(Boolean))].sort((a, b) => a - b);
    fillSelect($("#fCentury"), "سب صدیاں", cents.map(c => [String(c), centuryLabel(c)]));
    state.page = 1;
    render();
  }

  function filtered() {
    const q = norm($("#q").value);
    const words = q ? q.split(" ") : [];
    const fann = $("#fFann").value, maslak = $("#fMaslak").value, cent = $("#fCentury").value;
    let list = state.books[state.lang].filter(g =>
      (!fann || g.fann === fann) && (!maslak || g.maslak === maslak) &&
      (!cent || String(g.century) === cent) && words.every(w => g.search.includes(w)));
    if ($("#fSort").value === "title") list = list.slice().sort((a, b) => a.title.localeCompare(b.title, "ur"));
    else list = list.slice().sort((a, b) => b.pop - a.pop);
    return list;
  }

  function chips(g) {
    const out = [`<span class="chip">${esc(state.meta.fann[g.fann] || "دیگر")}</span>`];
    if (g.maslak && g.maslak !== "none") out.push(`<span class="chip gold">${esc(state.meta.maslak[g.maslak])}</span>`);
    if (g.century) out.push(`<span class="chip">${esc(centuryLabel(g.century))}</span>`);
    if (g.items.length > 1) out.push(`<span class="chip">${urduNum(g.items.length)} نسخے / جلدیں</span>`);
    return out.join("");
  }

  function render() {
    $("#book").hidden = true;
    $("#list").hidden = false; $("#pager").hidden = false;
    const list = filtered();
    state.groups = list;
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    state.page = Math.min(state.page, pages);
    const slice = list.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
    $("#status").textContent = `${urduNum(list.length)} کتب`;
    $("#list").innerHTML = slice.map((g, i) => `
      <button class="card" data-i="${(state.page - 1) * PER_PAGE + i}">
        <h3>${esc(g.title)}</h3>
        <span class="by">${esc(g.author || "مصنف نامعلوم")}</span>
        <span class="chips">${chips(g)}</span>
      </button>`).join("") || `<p>کوئی کتاب نہیں ملی۔</p>`;
    $("#pager").innerHTML = pages > 1 ? `
      <button ${state.page <= 1 ? "disabled" : ""} data-p="${state.page - 1}">پچھلا</button>
      <span style="align-self:center">صفحہ ${urduNum(state.page)} از ${urduNum(pages)}</span>
      <button ${state.page >= pages ? "disabled" : ""} data-p="${state.page + 1}">اگلا</button>` : "";
  }

  function showBook(g) {
    $("#list").hidden = true; $("#pager").hidden = true;
    const b = $("#book");
    b.hidden = false;
    b.innerHTML = `
      <button class="back" id="back">← فہرست پر واپس</button>
      <h2>${esc(g.title)}</h2>
      <p class="by">${esc(g.author || "مصنف نامعلوم")}</p>
      <p class="chips">${chips(g)}</p>
      <div id="readerBox"></div>
      ${g.items.map(r => `
        <div class="edition">
          <strong>${esc(r[1])}</strong>
          <span class="by">${esc(r[2])}${r[8] ? " · " + esc(r[8]) : ""} · archive.org</span>
          <div class="acts">
            <button class="btn" data-read="${esc(r[0])}">پڑھیں</button>
            <button class="btn ghost" data-files="${esc(r[0])}">ڈاؤن لوڈ (PDF / Word)</button>
            <a class="btn ghost" href="https://archive.org/details/${encodeURIComponent(r[0])}" target="_blank" rel="noopener">اصل صفحہ</a>
          </div>
          <div class="files" id="files-${esc(r[0])}"></div>
        </div>`).join("")}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function showFiles(id) {
    const box = document.getElementById("files-" + id);
    box.textContent = "فائلیں تلاش ہو رہی ہیں…";
    try {
      const j = await loadJSON(`https://archive.org/metadata/${encodeURIComponent(id)}`);
      const files = (j.files || []).filter(f => /\.(pdf|docx?|epub)$/i.test(f.name) && !/_text\.pdf$/i.test(f.name));
      if (!files.length) { box.innerHTML = `اس نسخے میں PDF یا Word فائل نہیں ملی؛ <a href="https://archive.org/details/${encodeURIComponent(id)}" target="_blank" rel="noopener">اصل صفحہ</a> دیکھیں۔`; return; }
      box.innerHTML = files.map(f => {
        const mb = f.size ? ` (${(f.size / 1048576).toFixed(1)} MB)` : "";
        return `<a href="https://archive.org/download/${encodeURIComponent(id)}/${f.name.split("/").map(encodeURIComponent).join("/")}" target="_blank" rel="noopener">⬇ ${esc(f.name)}${mb}</a>`;
      }).join("");
    } catch (e) {
      box.innerHTML = `فائلوں کی فہرست نہیں مل سکی؛ <a href="https://archive.org/details/${encodeURIComponent(id)}" target="_blank" rel="noopener">اصل صفحہ</a> دیکھیں۔`;
    }
  }

  function read(id) {
    $("#readerBox").innerHTML = `<iframe class="reader" src="https://archive.org/embed/${encodeURIComponent(id)}" allowfullscreen title="کتاب پڑھیں"></iframe>`;
    $("#readerBox").scrollIntoView({ behavior: "smooth" });
  }

  // events
  let t;
  $("#q").addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.page = 1; render(); }, 250); });
  ["#fFann", "#fMaslak", "#fCentury", "#fSort"].forEach(s => $(s).addEventListener("change", () => { state.page = 1; render(); }));
  $("#pager").addEventListener("click", e => { const p = e.target.dataset.p; if (p) { state.page = +p; render(); window.scrollTo({ top: 0 }); } });
  $("#list").addEventListener("click", e => { const c = e.target.closest(".card"); if (c) showBook(state.groups[+c.dataset.i]); });
  $("#book").addEventListener("click", e => {
    if (e.target.id === "back") return render();
    if (e.target.dataset.read) return read(e.target.dataset.read);
    if (e.target.dataset.files) return showFiles(e.target.dataset.files);
  });

  // start
  (async () => {
    try {
      state.meta = await loadJSON("data/meta.json");
      const langs = Object.entries(state.meta.languages);
      $("#langTabs").innerHTML = langs.map(([k, v]) => `<button role="tab" data-lang="${k}">${esc(v.label)} (${urduNum(v.count)})</button>`).join("");
      $("#langTabs").addEventListener("click", e => { const l = e.target.dataset.lang; if (l) setLang(l); });
      $("#updated").textContent = `آخری تازہ کاری: ${state.meta.updated}`;
      await setLang(langs[0][0]);
    } catch (e) {
      $("#status").textContent = "فہرست ابھی تیار نہیں ہوئی۔ کچھ دیر بعد دوبارہ کوشش کریں۔";
    }
  })();
})();
