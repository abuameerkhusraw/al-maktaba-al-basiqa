// "Add a book": a reader sends a PDF; it goes to the library's admin on Telegram and shows in the
// library only after the admin approves it (comments-worker/src/uploads.js). Opens from any element
// with data-upload, and from a button this file adds to the sidebar and the footer.
(() => {
  const API = "https://basiqa-comments.abuameerkhusraw.workers.dev";
  const MAX = 50 * 1024 * 1024;
  const FANN = [["fiqh", "فقہ"], ["fatawa", "فتاویٰ"], ["aqaid", "عقائد"], ["tafsir", "تفسیر"], ["quran", "علوم القرآن"],
    ["hadith", "حدیث"], ["sharh_hadith", "شروحِ حدیث"], ["seerah", "سیرت"], ["tasawwuf", "تصوف"], ["azkar", "دعا و اذکار"],
    ["naat", "نعت و شاعری"], ["tarajim", "تراجم و سوانح"], ["tareekh", "تاریخ"], ["usul_fiqh", "اصولِ فقہ"],
    ["nahw", "نحو و صرف"], ["lugha", "لغت و ادب"], ["mantiq", "منطق و فلسفہ"], ["other", "دیگر"]];
  const ERR = { too_big: "فائل 50 MB سے بڑی ہے۔", not_pdf: "صرف PDF فائل بھیجی جا سکتی ہے۔", rate_limited: "آج کے لیے حد پوری ہو گئی، کل دوبارہ کوشش کریں۔",
    missing: "کتاب کا نام اور فائل ضروری ہیں۔", not_ready: "یہ سہولت ابھی تیار ہو رہی ہے، کچھ دن بعد کوشش کریں۔" };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const css = `dialog.bqu{width:min(560px,94vw);max-height:92vh;border:0;border-radius:16px;padding:8px 20px 16px;background:Canvas;color:CanvasText}
dialog.bqu::backdrop{background:rgba(0,0,0,.45)}
.bqu .x{float:inline-end;font:inherit;background:transparent;border:1px solid rgba(127,127,127,.4);border-radius:14px;padding:2px 12px;cursor:pointer;color:inherit;margin-top:8px}
.bqu label{display:block;margin:10px 0 4px;font-weight:600}
.bqu input,.bqu select,.bqu textarea{width:100%;font:inherit;padding:8px;border:1px solid rgba(127,127,127,.45);border-radius:8px;background:transparent;color:inherit}
.bqu .hp{position:absolute;left:-9999px;width:1px;height:1px}
.bqu .note{font-size:.9em;opacity:.8;margin:6px 0}
.bqu .row{display:flex;gap:10px;align-items:center;margin-top:14px}
.bqu button.send{font:inherit;padding:8px 18px;border:0;border-radius:10px;background:#1f6b4f;color:#fff;cursor:pointer}
.bqu .msg.err{color:#c0392b}.bqu progress{width:100%}`;
  let t0 = 0;
  function form() {
    return `<button class="x" type="button">بند کریں</button><h3>کتاب شامل کریں</h3>
      <p class="note">آپ کی بھیجی ہوئی کتاب پہلے منتظم دیکھیں گے، منظوری کے بعد مکتبہ میں شامل ہوگی۔ صرف اہلِ سنت کی کتب اور وہی جنہیں شائع کرنے کی اجازت ہو۔</p>
      <form>
        <label>PDF فائل (50 MB تک)</label><input type="file" name="file" accept="application/pdf,.pdf" required>
        <label>کتاب کا نام</label><input name="title" maxlength="200" required dir="auto">
        <label>مصنف</label><input name="author" maxlength="120" dir="auto">
        <label>فن</label><select name="fann">${FANN.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select>
        <label>زبان</label><select name="lang"><option value="ur">اردو</option><option value="ar">عربی</option><option value="en">English</option></select>
        <label>مختصر تعارف (اختیاری)</label><textarea name="note" rows="2" maxlength="600" dir="auto"></textarea>
        <label>آپ کا نام (اختیاری)</label><input name="name" maxlength="80" dir="auto">
        <label>رابطہ: ای میل یا فون (اختیاری، صرف منتظم دیکھیں گے)</label><input name="contact" maxlength="120" dir="ltr">
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <progress hidden max="100" value="0"></progress>
        <div class="row"><button class="send" type="submit">بھیجیں</button><span class="msg" aria-live="polite"></span></div>
      </form>`;
  }
  function open() {
    if (!document.getElementById("bqu-css")) {
      const s = document.createElement("style"); s.id = "bqu-css"; s.textContent = css; document.head.appendChild(s);
    }
    let d = document.getElementById("bqu");
    if (!d) { d = document.createElement("dialog"); d.id = "bqu"; d.className = "bqu"; d.dir = "rtl"; document.body.appendChild(d); }
    d.innerHTML = form();
    d.querySelector(".x").onclick = () => d.close();
    const f = d.querySelector("form"), msg = d.querySelector(".msg"), bar = d.querySelector("progress");
    t0 = Date.now();
    f.onsubmit = e => {
      e.preventDefault();
      const file = f.file.files[0];
      msg.className = "msg";
      if (!file || !f.title.value.trim()) { msg.textContent = ERR.missing; msg.className = "msg err"; return; }
      if (file.size > MAX) { msg.textContent = ERR.too_big; msg.className = "msg err"; return; }
      const fd = new FormData(f);
      fd.set("t", String(Date.now() - t0));
      const btn = f.querySelector(".send"); btn.disabled = true;
      bar.hidden = false; msg.textContent = "بھیجی جا رہی ہے…";
      const x = new XMLHttpRequest();
      x.open("POST", API + "/api/upload");
      x.upload.onprogress = p => { if (p.total) bar.value = Math.round(p.loaded / p.total * 100); };
      x.onload = () => {
        let j = {}; try { j = JSON.parse(x.responseText); } catch {}
        if (x.status === 200 && j.ok) {
          f.innerHTML = `<p>جزاک اللہ! کتاب موصول ہو گئی۔ منظوری کے بعد مکتبہ میں نظر آئے گی (نمبر ${esc(j.id)})۔</p>`;
        } else { msg.textContent = ERR[j.error] || "بھیجنے میں مسئلہ ہوا، دوبارہ کوشش کریں۔"; msg.className = "msg err"; btn.disabled = false; bar.hidden = true; }
      };
      x.onerror = () => { msg.textContent = "انٹرنیٹ کا مسئلہ، دوبارہ کوشش کریں۔"; msg.className = "msg err"; btn.disabled = false; bar.hidden = true; };
      x.send(fd);
    };
    d.showModal();
  }
  document.addEventListener("click", e => {
    if (e.target.closest("[data-upload]")) { e.preventDefault(); open(); }
  });
  // the buttons stay hidden until the service says uploads are set up (bot and admin ready)
  fetch(API + "/api/upload/status").then(r => r.json()).then(j => {
    if (j && j.ready) document.querySelectorAll("[data-upload][hidden]").forEach(el => { el.hidden = false; });
  }).catch(() => null);
  window.BasiqaUpload = { open };
})();
