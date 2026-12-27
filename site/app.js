// Al-Maktaba al-Basiqa — static front end. Data: data/meta.json + data/books-<lang>.json
// Record: [id, Urdu title, author, fann, maslak, century, workKey, downloads, year, source, uploadedTitle, sourceLanguageTitle]
(() => {
  const PER_PAGE = 30;
  const $ = s => document.querySelector(s);
  const state = { meta: null, lang: null, ui: "ur", books: {}, full: {}, loadingFull: {}, byId: {}, sec: {}, failFull: {}, groups: [], page: 1, current: null };

  const T = {
    ur: { dir: "rtl", openTg: "ٹیلی گرام پر کھولیں", source: "ماخذ", views: "دیکھا گیا", diedShort: d => `وفات ${d}ھ`, all2: "سب", report: "غلطی کی اطلاع", share: "WhatsApp پر بھیجیں", vol: n => `جلد ${n}`, death: d => `وفات: ${d}ھ`, authorBooks: n => `اس مصنف کی ${n} کتب`,
      warn: m => `تنبیہ: یہ کتاب ${m} کی ہے۔ یہ اہلِ علم کے کام کی ہے؛ عوامِ اہلسنت از خود اس کا مطالعہ نہ کریں۔`, reportBody: "درست معلومات یہاں لکھیں (نام / مصنف / فن / مسلک):",
      intro: (parts, all) => `یہاں ${andList(parts.map(([k, n]) => `${({ ur: "اردو", ar: "عربی", en: "انگریزی", hi: "ہندی" })[k] || k} کی ${n}`), " اور ")}، کل ${all} اسلامی کتب موجود ہیں۔ فن، مسلک یا صدی منتخب کر کے تلاش کریں، اور کتاب اس کی اصل ویب سائٹ سے پڑھیں یا ڈاؤن لوڈ کریں۔`,
      featured: "مشہور کتب", navHome: "شروع", navSearch: "تلاش", navSaved: "میری فہرست", navComments: "تبصرے", themeDark: "رات کا انداز (ڈارک موڈ)", themeLight: "دن کا انداز", byFann: "فنون", filtersBtn: "فلٹر", roman: "رومن اردو", openingReader: "کتاب کھل رہی ہے…",
      year: "سال", downloads: "ڈاؤن لوڈز", details: "تفصیل", contact: "تبصرے اور تجاویز", clear: "سب صاف کریں",
      copyright: "کتب کے جملہ حقوق ان کے ناشرین اور مصنفین کے پاس ہیں۔ اگر کوئی کتاب یہاں نہیں ہونی چاہیے تو اطلاع دیں، فہرست سے ہٹا دی جائے گی۔",
      brandName: "المکتبۃ الباسقۃ", brandSub: "مفت اسلامی کتب خانہ · پیشکش: ابو امیر خسرو", searchPh: "کتاب یا مصنف کا نام لکھیں…",
      fann: "فن", maslak: "مسلک", century: "صدی (ہجری)", sort: "ترتیب", pop: "زیادہ پڑھی گئی", byTitle: "نام کے لحاظ سے",
      allFann: "سب فنون", all: "سب", allCent: "سب صدیاں", books: n => `${n} کتب`, loading: "فہرست لوڈ ہو رہی ہے…",
      notReady: "فہرست ابھی تیار نہیں ہوئی۔ کچھ دیر بعد دوبارہ کوشش کریں۔", none: "کوئی کتاب نہیں ملی۔", waitFull: "پوری فہرست لوڈ ہو رہی ہے، ذرا انتظار کریں…", failFull: "پوری فہرست لوڈ نہیں ہو سکی (انٹرنیٹ کمزور ہے)۔", retry: "دوبارہ کوشش کریں", clearAll: "سب فلٹر ہٹائیں", sectionsHome: "خاص حصے", unknown: "مصنف نامعلوم",
      back: "← فہرست پر واپس", read: "پڑھیں", download: "ڈاؤن لوڈ (PDF / Word)", orig: "اصل صفحہ",
      filesLoading: "فائلیں تلاش ہو رہی ہیں…", noFiles: "اس نسخے میں PDF یا Word فائل نہیں ملی؛", filesErr: "فائلوں کی فہرست نہیں مل سکی؛",
      seeOrig: "اصل صفحہ دیکھیں۔", copies: n => `${n} نسخے / جلدیں`, prev: "پچھلا", next: "اگلا", page: (a, b) => `صفحہ ${a} از ${b}`,
      cent: c => `${c}ویں صدی`, updated: d => `فہرست ${d} کو تازہ کی گئی`, tabs: { ur: "اردو کتب", ar: "عربی کتب", en: "انگریزی کتب", hi: "ہندی کتب" }, tabsShort: { ur: "اردو", ar: "عربی", en: "انگریزی", hi: "ہندی" },
      footer: "یہ کتب خانہ کتابیں اپنے پاس نہیں رکھتا؛ ہر کتاب اپنی اصل ویب سائٹ (مثلاً archive.org) سے پڑھی اور ڈاؤن لوڈ کی جاتی ہے۔ فہرست ہر روز خود بخود تازہ ہوتی ہے۔",
      fannL: { fatawa: "فتاویٰ", tafsir: "تفسیر", quran: "علوم القرآن", sharh_hadith: "شروحِ حدیث", usul_hadith: "اصولِ حدیث", hadith: "حدیث", usul_fiqh: "اصولِ فقہ", fiqh: "فقہ", aqaid: "عقائد", tasawwuf: "تصوف", azkar: "دعا و اذکار", seerah: "سیرت", naat: "نعت و شاعری", tareekh: "تاریخ", tarajim: "تراجم و سوانح", lugha: "لغت و ادب", nahw: "نحو و صرف", mantiq: "منطق و فلسفہ", other: "دیگر" },
      maslakL: { ahlesunnat: "اہلسنت و جماعت", deobandi: "دیوبندی", ahlehadith: "اہلحدیث / سلفی", shia: "شیعہ", qadiani: "قادیانی", ghair_muslim: "غیر مسلم", other: "دیگر بدمذہب", none: "غیر متعین" } },
    ar: { dir: "rtl", openTg: "افتح في تيليغرام", source: "المصدر", views: "المشاهدات", diedShort: d => `ت ${d}هـ`, all2: "الكل", report: "الإبلاغ عن خطأ", share: "أرسل عبر واتساب", vol: n => `المجلد ${n}`, death: d => `الوفاة: ${d}هـ`, authorBooks: n => `${n} كتاب لهذا المؤلف`,
      warn: m => `تنبيه: هذا الكتاب من كتب ${m}. وهو لأهل العلم؛ فلا يطالعه عامة أهل السنة من تلقاء أنفسهم.`, reportBody: "اكتب المعلومات الصحيحة هنا (العنوان / المؤلف / الفن / المذهب):",
      intro: (parts, all) => `تضم المكتبة ${all} كتابًا إسلاميًا: ${andList(parts.map(([k, n]) => `${n} ${({ ur: "بالأردية", ar: "بالعربية", en: "بالإنجليزية", hi: "بالهندية" })[k] || k}`), " و")}. ابحث حسب الفن أو المذهب أو القرن، واقرأ الكتاب أو حمِّله من موقعه الأصلي.`,
      featured: "كتب مشهورة", navHome: "الرئيسية", navSearch: "بحث", navSaved: "قائمتي", navComments: "ملاحظات", themeDark: "الوضع الليلي", themeLight: "الوضع النهاري", byFann: "الفنون", filtersBtn: "التصفية", roman: "أردو بحروف لاتينية", openingReader: "جارٍ فتح الكتاب…",
      year: "السنة", downloads: "التحميلات", details: "الوصف", contact: "التعليقات والاقتراحات", clear: "مسح الكل",
      copyright: "حقوق الكتب محفوظة لناشريها ومؤلفيها. إن كان ينبغي إزالة كتاب فأخبرونا ليُحذف من الفهرس.",
      brandName: "المكتبة الباسقة", brandSub: "مكتبة إسلامية مجانية · تقديم: أبو أمير خسرو", searchPh: "اكتب اسم الكتاب أو المؤلف…",
      fann: "الفن", maslak: "المذهب", century: "القرن (الهجري)", sort: "الترتيب", pop: "الأكثر قراءة", byTitle: "حسب العنوان",
      allFann: "جميع الفنون", all: "الكل", allCent: "جميع القرون", books: n => `${n} كتاب`, loading: "جارٍ تحميل الفهرس…", waitFull: "جارٍ تحميل الفهرس الكامل…", failFull: "تعذّر تحميل الفهرس الكامل (الاتصال ضعيف).", retry: "أعد المحاولة", clearAll: "إزالة كل المرشحات", sectionsHome: "أقسام خاصة",
      notReady: "الفهرس غير جاهز بعد، حاول لاحقًا.", none: "لم يُعثر على كتاب.", unknown: "مؤلف غير معروف",
      back: "→ العودة إلى الفهرس", read: "اقرأ", download: "تحميل (PDF / Word)", orig: "الصفحة الأصلية",
      filesLoading: "جارٍ البحث عن الملفات…", noFiles: "لا يوجد ملف PDF أو Word في هذه النسخة؛", filesErr: "تعذر جلب قائمة الملفات؛",
      seeOrig: "انظر الصفحة الأصلية.", copies: n => `${n} نسخ / مجلدات`, prev: "السابق", next: "التالي", page: (a, b) => `صفحة ${a} من ${b}`,
      cent: c => `القرن ${c}`, updated: d => `حُدِّث الفهرس في ${d}`, tabs: { ur: "كتب أردية", ar: "كتب عربية", en: "كتب إنجليزية", hi: "كتب هندية" }, tabsShort: { ur: "أردو", ar: "عربي", en: "إنجليزي", hi: "هندي" },
      footer: "لا تحفظ هذه المكتبة الكتب لديها؛ يُقرأ كل كتاب ويُحمَّل من موقعه الأصلي (مثل archive.org). يُحدَّث الفهرس تلقائيًا كل يوم.",
      fannL: { fatawa: "الفتاوى", tafsir: "التفسير", quran: "علوم القرآن", sharh_hadith: "شروح الحديث", usul_hadith: "مصطلح الحديث", hadith: "الحديث", usul_fiqh: "أصول الفقه", fiqh: "الفقه", aqaid: "العقيدة", tasawwuf: "التصوف", azkar: "الأدعية والأذكار", seerah: "السيرة", naat: "المدائح والشعر", tareekh: "التاريخ", tarajim: "التراجم والسير", lugha: "اللغة والأدب", nahw: "النحو والصرف", mantiq: "المنطق والفلسفة", other: "أخرى" },
      maslakL: { ahlesunnat: "أهل السنة والجماعة", deobandi: "الديوبندية", ahlehadith: "أهل الحديث / السلفية", shia: "الشيعة", qadiani: "القاديانية", ghair_muslim: "غير المسلمين", other: "فرق أخرى", none: "غير محدد" } },
    en: { dir: "ltr", openTg: "Open in Telegram", source: "Source", views: "views", diedShort: d => `d. ${d} AH`, all2: "All", report: "Report a mistake", share: "Send on WhatsApp", vol: n => `Vol. ${n}`, death: d => `Died ${d} AH`, authorBooks: n => `${n} books by this author`,
      warn: m => `Caution: this book is by ${m}. It is meant for scholars; ordinary Ahl-e-Sunnat readers should not study it on their own.`, reportBody: "Write the correct details here (title / author / subject / school of thought):",
      intro: (parts, all) => `${all} Islamic books: ${andList(parts.map(([k, n]) => `${n} in ${({ ur: "Urdu", ar: "Arabic", en: "English", hi: "Hindi" })[k] || k}`), " and ")}. Browse by subject, school of thought or century, then read or download each book from its original website.`,
      featured: "Famous books", navHome: "Home", navSearch: "Search", navSaved: "My list", navComments: "Feedback", themeDark: "Dark mode", themeLight: "Light mode", byFann: "Subjects", filtersBtn: "Filters", roman: "Roman Urdu", openingReader: "Opening the book…",
      year: "Year", downloads: "Downloads", details: "Description", contact: "Comments and suggestions", clear: "Clear all",
      copyright: "All rights to the books belong to their publishers and authors. If a book should not be listed, tell us and it will be removed from the catalogue.",
      brandName: "Al-Maktaba al-Basiqa", brandSub: "A free Islamic library · Presented by Abu Ameer Khusraw", searchPh: "Search a book or author…",
      fann: "Subject", maslak: "School of thought", century: "Century (Hijri)", sort: "Sort", pop: "Most read", byTitle: "By title",
      allFann: "All subjects", all: "All", allCent: "All centuries", books: n => `${n} books`, loading: "Loading catalogue…", waitFull: "Loading the full catalogue…", failFull: "The full catalogue could not load (weak connection).", retry: "Try again", clearAll: "Clear all filters", sectionsHome: "Special sections",
      notReady: "The catalogue is not ready yet. Please try again later.", none: "No books found.", unknown: "Unknown author",
      back: "← Back to list", read: "Read", download: "Download (PDF / Word)", orig: "Original page",
      filesLoading: "Looking for files…", noFiles: "No PDF or Word file in this copy;", filesErr: "Could not get the file list;",
      seeOrig: "see the original page.", copies: n => `${n} copies / volumes`, prev: "Previous", next: "Next", page: (a, b) => `Page ${a} of ${b}`,
      cent: c => `Century ${c}`, updated: d => `Catalogue updated on ${d}`, tabs: { ur: "Urdu books", ar: "Arabic books", en: "English books", hi: "Hindi books" }, tabsShort: { ur: "Urdu", ar: "Arabic", en: "English", hi: "Hindi" },
      footer: "This library does not keep any books itself; every book is read and downloaded from its original website (such as archive.org). The catalogue updates itself every day.",
      fannL: { fatawa: "Fatawa", tafsir: "Tafsir", quran: "Quranic sciences", sharh_hadith: "Hadith commentaries", usul_hadith: "Hadith sciences", hadith: "Hadith", usul_fiqh: "Usul al-Fiqh", fiqh: "Fiqh", aqaid: "Aqeedah", tasawwuf: "Tasawwuf", azkar: "Duas & adhkar", seerah: "Seerah", naat: "Naat & poetry", tareekh: "History", tarajim: "Biographies", lugha: "Language & literature", nahw: "Grammar", mantiq: "Logic & philosophy", other: "Other" },
      maslakL: { ahlesunnat: "Ahl-e-Sunnat wa Jama'at", deobandi: "Deobandi", ahlehadith: "Ahl-e-Hadith / Salafi", shia: "Shia", qadiani: "Qadiani", ghair_muslim: "Non-Muslim", other: "Other sects", none: "Not identified" } },
  };
  Object.assign(T.ur, { saved: "میری فہرست", save: "فہرست میں رکھیں", savedOn: "فہرست میں ہے ✓", unsave: "فہرست سے نکالیں",
    savedEmpty: "آپ کی فہرست ابھی خالی ہے۔ کسی کتاب کے صفحے پر «فہرست میں رکھیں» دبائیں تو وہ یہاں آ جائے گی۔",
    savedNote: "یہ فہرست صرف اسی فون یا کمپیوٹر کے براؤزر میں محفوظ رہتی ہے۔",
    inSearch: "اس کتاب کے اندر تلاش", inSearchPh: "کوئی لفظ لکھیں، مثلاً نماز", inSearchBtn: "تلاش کریں",
    inSearchNote: "کتاب کا متن archive.org نے خودکار طریقے (OCR) سے پڑھا ہے، اس لیے ہو سکتا ہے کچھ الفاظ نہ ملیں۔", inSearchNone: "اس کتاب کا متن archive.org پر موجود نہیں، اس لیے اس کے اندر تلاش نہیں ہو سکتی۔ کتاب نیچے کھل گئی ہے، صفحے دیکھ لیں۔",
    textSearch: q => `«${q}» کو کتابوں کے متن کے اندر تلاش کریں (archive.org)`, install: "ایپ کی طرح انسٹال کریں",
    sections: "خاص حصے", secL: { darsiyat: "درسیات (تمام درسی کتب)", makhtutat: "مخطوطات (قلمی نسخے)", taaruf: "تعارفِ کتب (کتب کے بارے میں کتب)" } });
  Object.assign(T.ar, { saved: "قائمتي", save: "أضف إلى قائمتي", savedOn: "في قائمتي ✓", unsave: "احذف من قائمتي",
    savedEmpty: "قائمتك فارغة الآن. اضغط «أضف إلى قائمتي» في صفحة أي كتاب ليظهر هنا.",
    savedNote: "تُحفظ هذه القائمة في هذا المتصفح فقط.",
    inSearch: "البحث داخل هذا الكتاب", inSearchPh: "اكتب كلمة، مثل: الصلاة", inSearchBtn: "ابحث",
    inSearchNote: "نص الكتاب مأخوذ من التعرف الآلي على الحروف (OCR) في archive.org، فقد لا تُوجد بعض الكلمات.", inSearchNone: "لا يوجد نص لهذا الكتاب في archive.org، فلا يمكن البحث داخله. فُتح الكتاب أدناه لتصفح صفحاته.",
    textSearch: q => `ابحث عن «${q}» داخل نصوص الكتب (archive.org)`, install: "ثبّت المكتبة كتطبيق",
    sections: "أقسام خاصة", secL: { darsiyat: "الكتب الدراسية (الدرس النظامي)", makhtutat: "المخطوطات", taaruf: "التعريف بالكتب (الفهارس والببليوغرافيا)" } });
  Object.assign(T.en, { saved: "My list", save: "Add to my list", savedOn: "In my list ✓", unsave: "Remove from my list",
    savedEmpty: "Your list is empty. Press “Add to my list” on a book's page and it will appear here.",
    savedNote: "This list is kept in this browser only.",
    inSearch: "Search inside this book", inSearchPh: "Type a word", inSearchBtn: "Search",
    inSearchNote: "The book's text comes from archive.org's automatic text recognition (OCR), so some words may not be found.", inSearchNone: "archive.org has no text for this book, so it can't be searched inside. The book is open below to browse its pages.",
    textSearch: q => `Search for “${q}” inside the text of books (archive.org)`, install: "Install as an app",
    sections: "Special sections", secL: { darsiyat: "Darsiyat (madrasa syllabus)", makhtutat: "Manuscripts", taaruf: "Books about books (bibliographies)" } });
  const t = () => T[state.ui];
  // "a، b، c اور d": the last two joined by the language's "and"
  const andList = (xs, and) => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(state.ui === "en" ? ", " : "، ") + and + xs[xs.length - 1];

  // optional dark mode: saved per device; without a saved choice it follows the phone or computer setting
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const darkMq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  const savedTheme = () => { try { return localStorage.getItem("basiqa-theme"); } catch (e) { return null; } };
  const isDark = () => document.documentElement.dataset.theme === "dark";
  function setTheme(mode) {
    document.documentElement.dataset.theme = mode;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = mode === "dark" ? "#0c2219" : "#0f3d2e";
    themeLabels();
  }
  function themeLabels() {
    const L = T[state.ui] || {}, dark = isDark();
    document.querySelectorAll(".theme-btn").forEach(b => {
      b.innerHTML = dark ? SUN : MOON;  // the icon shows the mode a press switches to
      b.setAttribute("aria-pressed", String(dark));
      b.setAttribute("aria-label", dark ? (L.themeLight || "Light mode") : (L.themeDark || "Dark mode"));
      b.title = b.getAttribute("aria-label");
    });
  }
  if (darkMq && darkMq.addEventListener) darkMq.addEventListener("change", e => { if (!savedTheme()) setTheme(e.matches ? "dark" : "light"); });
  document.addEventListener("click", e => {
    if (!e.target.closest(".theme-btn")) return;
    const next = isDark() ? "light" : "dark";
    try { localStorage.setItem("basiqa-theme", next); } catch (err) { /* private mode: applies to this visit only */ }
    setTheme(next);
  });
  const num = n => Number(n).toLocaleString(state.ui === "en" ? "en-US" : state.ui === "ar" ? "ar-EG" : "ur-PK");

  const norm = s => String(s || "").normalize("NFKC").toLowerCase()
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ‌‍]/g, "")
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[ةهھۀ]/g, "ہ").replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و")
    .replace(/\u093c/g, "").replace(/[^\p{L}\p{N}\s\u0900-\u0963\u0966-\u097f]/gu, " ").replace(/\s+/g, " ").trim();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const enc = encodeURIComponent;

  async function loadJSON(p) {
    const r = await fetch(p, { cache: "no-cache" });
    if (!r.ok) throw new Error(p + " " + r.status);
    return r.json();
  }

  // Stable archive.org identifiers keep curated links attached to the same work across harvests.
  // famous books open as a search, so they keep working whichever uploads the weekly harvest finds
  const FEATURED = {
    ur: ["صحیح بخاری", "فتاوی رضویہ", "بہار شریعت", "کنز الایمان", "مرآۃ المناجیح", "حصن حصین", "کشف المحجوب", "احیاء العلوم", "ریاض الصالحین", "مدارج النبوۃ", "خزائن العرفان", "جاء الحق"],
    en: ["Kanz ul Iman", "Sahih Bukhari", "Riyad us Saliheen", "Seerah", "Hadith", "Tafsir", "Namaz", "Dua", "Islamic Manners", "Faizan e Sunnat"],
    hi: ["कुरआन", "नमाज़", "हदीस", "फ़ैज़ाने सुन्नत", "दुआ", "सीरत", "रमज़ान", "हज", "अक़ाइद", "इस्लाम"],
    ar: ["صحيح البخاري", "صحيح مسلم", "رد المحتار", "فتح الباري", "إحياء علوم الدين", "الهداية", "تفسير الجلالين", "رياض الصالحين", "الأذكار", "مشكاة المصابيح", "الشفا", "الموطأ"],
  };
  const isRoman = s => /^[\x00-\x7F\s]+$/.test(s || "") && /[a-z]/i.test(s || "");
  const titleFor = r => state.ui === "ur" ? r[1] : (r[11] || r[1]);
  const DIG = { "٠": 0, "١": 1, "٢": 2, "٣": 3, "٤": 4, "٥": 5, "٦": 6, "٧": 7, "٨": 8, "٩": 9, "۰": 0, "۱": 1, "۲": 2, "۳": 3, "۴": 4, "۵": 5, "۶": 6, "۷": 7, "۸": 8, "۹": 9 };
  const VOL_RE = /(?:جلد|ج|حصہ|حصه|الجزء|الجزء|المجلد|مجلد|jild|jilid|vol(?:ume)?|part|juz)[\s._#:-]*([0-9٠-٩۰-۹]{1,3})(?![0-9٠-٩۰-۹])/i;
  const volOf = r => { const m = `${r[10] || ""} ${r[1]} ${r[0].replace(/[_-]/g, " ")}`.match(VOL_RE); return m ? +m[1].replace(/[٠-٩۰-۹]/g, d => DIG[d]) : null; };
  const WARN = new Set(["deobandi", "ahlehadith", "shia", "qadiani", "ghair_muslim", "other"]);
  // Comments and mistake reports: comments.js (no account; see comments-worker/)
  const FB_KINDS = ["fann", "author", "title", "maslak", "link", "remove", "other"];
  const openComments = () => window.BasiqaComments && BasiqaComments.open({ site: "maktaba", page: "home",
    title: "المکتبۃ الباسقۃ", url: location.origin + location.pathname, lang: state.ui, kinds: FB_KINDS });
  const isTg = r => r[9] === "telegram";
  const tgUrl = r => `https://t.me/${r[0].slice(3)}`;
  const SRC = { archive: "archive.org", telegram: "Telegram", dawateislami: "دعوت اسلامی" };
  // books kept on other sites: r[12] site name, r[14] book page, r[15] PDF, r[16] cover
  // archive.org books, also those shown under their own uploader's name (e.g. دار اہل السنہ)
  const ARCHIVE_SRC = new Set(["archive", "idara"]);
  const isArch = src => ARCHIVE_SRC.has(src || "archive");
  const isSite = r => r[9] && !isArch(r[9]) && r[9] !== "telegram";
  const coverOf = r => isSite(r) ? (r[16] || "") : cover(r[0]);
  // sites whose PDFs refuse to open inside another page: those get Download only, no in-page reader
  const NO_FRAME = /^https?:\/\/(www\.)?islamtheworldreligion\.com\//i;
  const readUrl = r => { const u = r[17] || r[15] || ""; return NO_FRAME.test(u) ? "" : u; };
  const cover = id => `https://archive.org/services/img/${enc(id)}`;

  // "My list": book ids saved in this browser only (localStorage), per catalogue language
  const SAVE_KEY = "basiqa-saved";
  const savedAll = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") || {}; } catch { return {}; } };
  const savedIds = (lang = state.lang) => savedAll()[lang] || [];
  const isSaved = g => { const ids = savedIds(); return g.items.some(i => ids.includes(i[0])); };
  function toggleSave(g) {
    const all = savedAll(), ids = all[state.lang] || [];
    all[state.lang] = isSaved(g) ? ids.filter(id => !g.items.some(i => i[0] === id)) : [g.id, ...ids];
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(all)); } catch {}
    renderSavedLink();
  }
  const saveBtn = (g, big) => {
    const L = t(), on = isSaved(g);
    return big
      ? `<button class="btn ghost save-btn" data-save="${esc(g.id)}" aria-pressed="${on}" title="${esc(on ? L.unsave : L.save)}">${esc(on ? L.savedOn : L.save)}</button>`
      : `<button class="save" data-save="${esc(g.id)}" aria-pressed="${on}" title="${esc(on ? L.unsave : L.save)}" aria-label="${esc(on ? L.unsave : L.save)}">${on ? "★" : "☆"}</button>`;
  };
  function renderSavedLink() {
    const box = $("#sideSaved");
    if (!box || !state.lang) return;
    const n = savedIds().length, here = /\/saved$/.test(location.hash);
    box.innerHTML = `<button data-go="#/${state.lang}/saved" aria-pressed="${here}"><span>★ ${esc(t().saved)}</span><span class="n">${num(n)}</span></button>`
      + `<button data-comments="1" aria-pressed="false"><span>✎ ${esc(t().contact)}</span></button>`
      + `<button data-ulama="1" aria-pressed="false"><span>🔒 ${esc(({ ur: "علماء کا حصہ", ar: "قسم العلماء", en: "Scholars' section" })[state.ui] || "علماء کا حصہ")}</span></button>`;
  }

  function applyUI() {
    const L = t();
    document.documentElement.lang = state.ui;
    document.documentElement.dir = L.dir;
    document.body.className = "ui-" + state.ui;
    document.querySelectorAll("[data-t]").forEach(el => { const v = L[el.dataset.t]; if (typeof v === "string") el.textContent = v; });
    themeLabels();
    $("#q").placeholder = L.searchPh;
    document.querySelectorAll(".ui-lang button").forEach(b => b.setAttribute("aria-pressed", b.dataset.ui === state.ui));
    if (state.meta) {
      $("#updated").textContent = L.updated(state.meta.updated);
      renderTabs();
      renderSavedLink();
      if (state.lang && state.books[state.lang]) {
        state.books[state.lang].forEach(g => { g.title = titleFor(g.items[0]); });
        fillFilters(true);
        state.current ? showBook(state.current) : /\/saved$/.test(location.hash) ? showSaved() : render();
      }
    }
  }

  function renderTabs() {
    const L = t();
    $("#mTabs").innerHTML = Object.entries(state.meta.languages).map(([k, v]) =>
      `<button role="tab" data-lang="${k}" aria-selected="${k === state.lang}">${esc((L.tabsShort || {})[k] || L.tabs[k] || v.label)}</button>`).join("");
    $("#langTabs").innerHTML = Object.entries(state.meta.languages).map(([k, v]) =>
      `<button role="tab" data-lang="${k}" aria-selected="${k === state.lang}"><span>${esc(L.tabs[k] || v.label)}</span><span class="n">${num(v.group_count || v.count)}</span></button>`).join("");
  }

  // sidebar lists drive the (hidden) filter selects, so filtering keeps one source of truth
  function renderSidebar() {
    const L = t(), groups = state.books[state.lang] || [];
    const count = key => groups.reduce((m, g) => (m[g[key]] = (m[g[key]] || 0) + 1, m), {});
    const list = (id, sel, entries, counts) => {
      const cur = $(sel).value;
      $(id).innerHTML = [["", L.all2, groups.length], ...entries.map(([k, l]) => [k, l, counts[k] || 0])]
        .filter(([k, , n]) => k === "" || n)
        .map(([k, l, n]) => `<button data-sel="${sel}" data-v="${esc(k)}" aria-pressed="${String(cur === String(k))}"><span>${esc(l)}</span><span class="n">${num(n)}</span></button>`).join("");
    };
    list("#sideMaslak", "#fMaslak", Object.entries(L.maslakL), count("maslak"));
    // the public lists are Ahl-e-Sunnat only, so the maslak filter is shown only in the scholars' section
    const showMaslak = !!(window.BasiqaUlama && BasiqaUlama.signedIn());
    $("#sideMaslak").hidden = !showMaslak;
    if ($("#sideMaslak").previousElementSibling) $("#sideMaslak").previousElementSibling.hidden = !showMaslak;
    list("#sideFann", "#fFann", Object.entries(L.fannL), count("fann"));
    // special sections: Darsiyat (with sub-sections by fann), manuscripts, books about books
    const secNow = $("#fDars").value, fNow = $("#fFann").value, out = [];
    for (const [key, label] of Object.entries(L.secL)) {
      const sg = groups.filter(g => g.sec.has(key));
      if (!sg.length) continue;
      out.push(`<button data-sec="${key}" data-subfann="" aria-pressed="${secNow === key && !fNow}"><span>${esc(label)}</span><span class="n">${num(sg.length)}</span></button>`);
      if (key !== "darsiyat") continue;
      const dc = sg.reduce((m, g) => (m[g.fann] = (m[g.fann] || 0) + 1, m), {});
      for (const [k, l] of Object.entries(L.fannL).filter(([k]) => dc[k]))
        out.push(`<button class="sub" data-sec="${key}" data-subfann="${esc(k)}" aria-pressed="${secNow === key && fNow === k}"><span>${esc(l)}</span><span class="n">${num(dc[k])}</span></button>`);
    }
    $("#sideDars").innerHTML = out.join("");
    list("#sideSource", "#fSource", Object.entries({ ...SRC, ...((state.meta && state.meta.sources) || {}) }), count("src"));
    const cents = count("century");
    list("#sideCentury", "#fCentury", Object.keys(cents).filter(c => c !== "null").map(Number).sort((a, b) => a - b).map(c => [String(c), L.cent(num(c))]), cents);
  }

  function fillSelect(sel, all, entries, keep) {
    const old = sel.value;
    sel.innerHTML = `<option value="">${esc(all)}</option>` + entries.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("");
    if (keep) sel.value = old;
  }

  function fillFilters(keep) {
    const L = t(), groups = state.books[state.lang], aggregate = state.meta.languages[state.lang] || {};
    const fanns = new Set(Object.keys(aggregate.fann_counts || {}).length ? Object.keys(aggregate.fann_counts) : groups.map(g => g.fann));
    fillSelect($("#fFann"), L.allFann, Object.keys(L.fannL).filter(k => fanns.has(k)).map(k => [k, L.fannL[k]]), keep);
    const ms = new Set([...Object.keys(aggregate.maslak_counts || {}), ...groups.map(g => g.maslak)]);
    fillSelect($("#fMaslak"), L.all, Object.keys(L.maslakL).filter(k => ms.has(k)).map(k => [k, L.maslakL[k]]), keep);
    const cents = Object.keys(aggregate.century_counts || {}).length
      ? Object.keys(aggregate.century_counts).map(Number).sort((a, b) => a - b)
      : [...new Set(groups.map(g => g.century).filter(Boolean))].sort((a, b) => a - b);
    fillSelect($("#fCentury"), L.allCent, cents.map(c => [String(c), L.cent(num(c))]), keep);
  }

  function buildGroups(lang, rows) {
    const map = new Map();
    for (const r of rows) {
      const k = r[6] || r[0];
      if (!map.has(k)) map.set(k, { key: k, items: [], pop: 0 });
      const g = map.get(k);
      g.items.push(r); g.pop += r[7] || 0;
    }
    const byId = {};
    for (const g of map.values()) {
      g.items.sort((a, b) => b[7] - a[7]);
      const h = g.items[0];
      // volumes of one book in order (جلد 1، 2، 3 …) when most copies carry a volume number
      if (g.items.length > 1) {
        const v = new Map(g.items.map(i => [i, volOf(i)]));
        if ([...v.values()].filter(x => x != null).length * 2 >= g.items.length)
          g.items.sort((a, b) => (v.get(a) ?? 1e9) - (v.get(b) ?? 1e9) || b[7] - a[7]);
      }
      g.id = h[0]; g.title = titleFor(h); g.author = h[2]; g.fann = h[3]; g.src = h[9] || "archive";
      g.maslak = g.items.find(i => i[4])?.[4] || "none";
      if (g.maslak === "mutaqaddimin") g.maslak = "ahlesunnat";
      g.century = g.items.find(i => i[5])?.[5] || null;
      g.sec = new Set(Object.entries(state.sec[lang] || {}).filter(([, ids]) => g.items.some(i => ids.has(i[0]))).map(([k]) => k));
      g.roman = lang === "ur" && isRoman(h[1]);
      g.search = norm(g.items.map(i => `${i[1]} ${i[2]} ${i[10] || ""} ${i[11] || ""}`).join(" "));
      for (const i of g.items) byId[i[0]] = g;
    }
    state.books[lang] = [...map.values()];
    state.byId[lang] = byId;
  }

  // Start with a small popular-books file; fetch the full catalogue only when needed.
  async function ensureLang(lang) {
    if (state.books[lang]) return;
    $("#status").textContent = t().loading;
    if (!state.sec[lang]) {
      try { state.sec[lang] = Object.fromEntries(Object.entries(await loadJSON(`data/sections-${lang}.json`)).map(([k, ids]) => [k, new Set(ids)])); }
      catch { state.sec[lang] = {}; }
    }
    try { buildGroups(lang, await loadJSON(`data/books-${lang}-top.json`)); }
    catch { buildGroups(lang, (await loadJSON(`data/books-${lang}.json`)).concat(await ulamaRows(lang))); state.full[lang] = true; }
  }

  // books of other maslaks, only for signed-in Sunni scholars (see ulama.js)
  const ulamaRows = lang => (window.BasiqaUlama ? BasiqaUlama.rows(lang) : Promise.resolve([]));

  function requestFull(lang) {
    if (state.full[lang]) return Promise.resolve();
    if (state.loadingFull[lang]) return state.loadingFull[lang];
    state.failFull[lang] = false;
    state.loadingFull[lang] = loadJSON(`data/books-${lang}.json`).then(async rows => {
      buildGroups(lang, rows.concat(await ulamaRows(lang)));
      state.full[lang] = true;
      if (state.lang === lang) {
        fillFilters(true);
        state.pendingId ? route() : (state.current ? null : render());
      }
    }).catch(() => {
      state.failFull[lang] = true;
      if (state.lang === lang && !state.current) render();
    }).finally(() => { state.loadingFull[lang] = null; });
    return state.loadingFull[lang];
  }

  async function setLang(lang) {
    state.lang = lang; state.current = null;
    renderTabs();
    for (const el of [$("#list"), $("#book"), $("#home")]) el.className = el.className.replace(/\bc-\w+/g, "").trim() + " c-" + lang;
    await ensureLang(lang);
    fillFilters(false);
    state.page = 1;
    setTimeout(() => requestFull(lang), 300);
  }

  const activeFilters = () => $("#q").value.trim() || $("#fFann").value || $("#fMaslak").value || $("#fCentury").value || $("#fSource").value || $("#fDars").value;

  function filtered() {
    const q = norm($("#q").value), words = q ? q.split(" ") : [];
    const fann = $("#fFann").value, maslak = $("#fMaslak").value, cent = $("#fCentury").value, src = $("#fSource").value, dars = $("#fDars").value;
    const list = state.books[state.lang].filter(g => (!fann || g.fann === fann) && (!maslak || g.maslak === maslak) && (!src || g.src === src) && (!dars || g.sec.has(dars)) &&
      (!cent || String(g.century) === cent) && words.every(w => g.search.includes(w)));
    if ($("#fSort").value === "title") return list.sort((a, b) => a.title.localeCompare(b.title, state.lang));
    // an Ahl-e-Sunnat library: their books come first unless the visitor picks another maslak
    const rank = g => (maslak ? 0 : g.maslak === "ahlesunnat" ? 0 : 1);
    return list.sort((a, b) => rank(a) - rank(b) || b.pop - a.pop);
  }

  function chips(g) {
    const L = t();
    const out = [`<span class="chip">${esc(L.fannL[g.fann] || L.fannL.other)}</span>`];
    if (g.maslak !== "none") out.push(`<span class="chip gold">${esc(L.maslakL[g.maslak] || g.maslak)}</span>`);
    if (g.century) out.push(`<span class="chip">${esc(L.cent(num(g.century)))}</span>`);
    if (g.roman) out.push(`<span class="chip grey">${esc(L.roman)}</span>`);
    if (g.items.length > 1) out.push(`<span class="chip">${esc(L.copies(num(g.items.length)))}</span>`);
    return out.join("");
  }

  function secRow(L) {
    const sec = state.sec[state.lang] || {};
    const btns = Object.entries(L.secL || {}).filter(([k]) => sec[k] && sec[k].size)
      .map(([k, l]) => `<button data-sec="${k}">${esc(l)} <span class="n">${num(sec[k].size)}</span></button>`);
    return btns.length ? `<h2>${esc(L.sectionsHome)}</h2><div class="featured sections">${btns.join("")}</div>` : "";
  }

  function renderHome() {
    const L = t(), home = $("#home");
    if (activeFilters()) { home.hidden = true; return; }
    const counts = state.meta.languages[state.lang].fann_counts || {};
    if (!Object.keys(counts).length) {
      for (const g of state.books[state.lang]) counts[g.fann] = (counts[g.fann] || 0) + 1;
    }
    const fanns = Object.keys(L.fannL).filter(k => counts[k] && k !== "other");
    const featured = FEATURED[state.lang] || [];
    const langCount = k => { const m = state.meta.languages[k] || {}; return m.group_count || m.count || (state.books[k] || []).length || 0; };
    const parts = Object.keys(state.meta.languages).map(k => [k, langCount(k)]).filter(([, n]) => n);
    const total = parts.reduce((s, [, n]) => s + n, 0);
    home.hidden = false;
    home.innerHTML = `
      <p class="intro">${esc(L.intro(parts.map(([k, n]) => [k, num(n)]), num(total)))}</p>
      ${secRow(L)}
      ${featured.length ? `<h2>${esc(L.featured)}</h2><div class="featured">${featured.map(f => `<button data-q="${esc(f)}">${esc(f)}</button>`).join("")}</div>` : ""}
`;
  }

  // the active filters as chips above the list (the sidebar is hidden on phones)
  function renderActive() {
    const L = t(), box = $("#activeF"), out = [];
    const add = (sel, label) => { if ($(sel).value) out.push(`<button data-clear="${sel}">${esc(label)} ✕</button>`); };
    add("#fDars", (L.secL || {})[$("#fDars").value] || $("#fDars").value);
    add("#fFann", L.fannL[$("#fFann").value] || $("#fFann").value);
    add("#fMaslak", L.maslakL[$("#fMaslak").value] || $("#fMaslak").value);
    add("#fSource", $("#fSource").selectedOptions[0]?.textContent || $("#fSource").value);
    add("#fCentury", $("#fCentury").selectedOptions[0]?.textContent || $("#fCentury").value);
    if ($("#q").value.trim()) out.push(`<button data-clear="#q">“${esc($("#q").value.trim())}” ✕</button>`);
    if (out.length > 1) out.push(`<button class="all" data-clear="*">${esc(L.clearAll)}</button>`);
    box.innerHTML = out.join("");
    box.hidden = !out.length;
    const n = ["#fFann", "#fMaslak", "#fCentury", "#fSource", "#fDars"].filter(sel => $(sel).value).length;
    for (const b of [$("#filtersBtn"), $('#mNav [data-mnav="filters"]')]) if (n) b.dataset.n = n; else delete b.dataset.n;
    renderQuick(); setNav(out.length ? "search" : "home");
  }

  // phones: one scrollable row of section and subject chips under the search box
  function renderQuick() {
    const L = t(), sec = state.sec[state.lang] || {}, dars = $("#fDars").value, fann = $("#fFann").value;
    const counts = state.meta.languages[state.lang].fann_counts || {};
    const out = Object.entries(L.secL || {}).filter(([k]) => sec[k] && sec[k].size)
      .map(([k, l]) => `<button class="sec" data-qsec="${k}" aria-pressed="${dars === k}">${esc(l.replace(/\s*\(.*\)$/, ""))}</button>`);
    for (const [k, l] of Object.entries(L.fannL)) if (k !== "other" && (counts[k] || k === fann))
      out.push(`<button data-qfann="${k}" aria-pressed="${fann === k}">${esc(l)}</button>`);
    $("#quick").innerHTML = out.join("");
  }
  function setNav(k) { document.querySelectorAll("#mNav button").forEach(b => b.setAttribute("aria-current", String(b.dataset.mnav === k))); }

  function card(g) {
    const L = t(), href = `#/${state.lang}/book/${enc(g.id)}`;
    const d = ((state.meta.authors || {})[g.author] || {}).death;
    const by = [g.author || L.unknown, d ? L.diedShort(d) : ""].filter(Boolean).join(" · ");
    const vols = g.items.length > 1 ? `<span class="badge">${esc(L.copies(num(g.items.length)))}</span>` : "";
    const c = [`<span class="chip">${esc(L.fannL[g.fann] || L.fannL.other)}</span>`];
    if (g.maslak !== "none") c.push(`<span class="chip gold">${esc(L.maslakL[g.maslak] || g.maslak)}</span>`);
    if (g.roman) c.push(`<span class="chip grey">${esc(L.roman)}</span>`);
    return `
      <div class="card">
        <a class="open" href="${href}">
          <span class="cv${g.src === "telegram" ? " tg" : ""}">${g.src === "telegram" ? `<span class="tg-mark"><b>Telegram</b><small dir="auto">${esc(g.items[0][12] || "")}</small></span>` : `<img src="${coverOf(g.items[0])}" alt="" loading="lazy" onerror="this.onerror=null;this.removeAttribute('src')">`}${vols}</span>
          <h3 dir="auto">${esc(g.title)}</h3>
          <span class="by" dir="auto">${esc(by)}</span>
        </a>
        <span class="chips">${c.join("")}</span>
        <span class="acts">${g.src === "telegram" ? `<a class="primary" href="${tgUrl(g.items[0])}" target="_blank" rel="noopener">${esc(L.read)}</a>` : `<a class="primary" href="${href}/read">${esc(L.read)}</a>`}<a href="${href}">${esc(L.details)}</a>${saveBtn(g)}</span>
      </div>`;
  }

  function showAuthor(name) {
    const L = t(), lang = state.lang;
    state.current = null;
    const books = state.books[lang].filter(g => g.author === name).sort((a, b) => b.pop - a.pop);
    const info = (state.meta.authors || {})[name] || {};
    $("#list").hidden = true; $("#pager").hidden = true; $("#home").hidden = true;
    const b = $("#book");
    b.hidden = false;
    const line = [info.maslak ? L.maslakL[info.maslak] : "", info.death ? L.death(info.death) : "", L.authorBooks(num(books.length))].filter(Boolean).join(" · ");
    b.innerHTML = `
      <button class="back" id="back">${esc(L.back)}</button>
      <h2 dir="auto">${esc(name)}</h2>
      <p class="meta">${esc(line)}</p>
      <div class="list">${books.map(card).join("")}</div>`;
    document.title = `${name} — المکتبۃ الباسقۃ`;
    window.scrollTo({ top: 0 });
  }

  async function showSaved() {
    const L = t(), lang = state.lang;
    state.current = null;
    if (!state.full[lang] && savedIds().some(id => !state.byId[lang][id])) await requestFull(lang);
    if (state.lang !== lang) return;
    const books = [...new Set(savedIds().map(id => state.byId[lang][id]).filter(Boolean))];
    $("#list").hidden = true; $("#pager").hidden = true; $("#home").hidden = true;
    const b = $("#book");
    b.hidden = false;
    b.innerHTML = `
      <button class="back" id="back">${esc(L.back)}</button>
      <h2>★ ${esc(L.saved)}</h2>
      <p class="meta">${esc(books.length ? L.books(num(books.length)) + " · " + L.savedNote : L.savedEmpty + " " + L.savedNote)}</p>
      <div class="list">${books.map(card).join("")}</div>`;
    document.title = `${L.saved} — المکتبۃ الباسقۃ`;
    setNav("saved");
    renderSidebar(); renderSavedLink();
    window.scrollTo({ top: 0 });
  }

  function render() {
    const L = t();
    state.current = null;
    $("#book").hidden = true; $("#list").hidden = false; $("#pager").hidden = false;
    renderHome();
    renderSidebar();
    const list = filtered();
    state.groups = list;
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * PER_PAGE;
    $("#status").textContent = L.books(num(list.length)) + (state.full[state.lang] ? "" : " …");
    const q = $("#q").value.trim();
    const full = state.full[state.lang], failed = state.failFull[state.lang];
    if (!list.length && !full && !failed) requestFull(state.lang);
    const empty = full ? `<p>${esc(L.none)}</p>`
      : failed ? `<p>${esc(L.failFull)} <button class="btn ghost" data-retry="1">${esc(L.retry)}</button></p>`
      : `<p class="loading">${esc(L.waitFull)}</p>`;
    renderActive();
    $("#list").innerHTML = (list.slice(start, start + PER_PAGE).map(card).join("") || empty) +
      (q && state.page >= pages ? `<p class="textsearch"><a href="https://archive.org/search?query=${enc(q)}&sin=TXT" target="_blank" rel="noopener">${esc(L.textSearch(q))}</a></p>` : "");
    renderSavedLink();
    $("#pager").innerHTML = pages > 1 ? `
      <button ${state.page <= 1 ? "disabled" : ""} data-p="${state.page - 1}">${esc(L.prev)}</button>
      <span>${esc(L.page(num(state.page), num(pages)))}</span>
      <button ${state.page >= pages ? "disabled" : ""} data-p="${state.page + 1}">${esc(L.next)}</button>` : "";
  }

  function showBook(g) {
    const L = t();
    state.current = g;
    $("#list").hidden = true; $("#pager").hidden = true; $("#home").hidden = true;
    const b = $("#book");
    b.hidden = false;
    b.innerHTML = `
      <button class="back" id="back">${esc(L.back)}</button>
      <div class="book-head">
        ${g.src === "telegram" ? `<span class="cover big tg"><span class="tg-mark"><b>Telegram</b><small dir="auto">${esc(g.items[0][12] || "")}</small></span></span>` : `<img class="cover big" src="${coverOf(g.items[0])}" alt="" onerror="this.onerror=null;this.removeAttribute('src');this.classList.add('cover-fallback')">`}
        <div>
          <h2 dir="auto">${esc(g.title)}</h2>
          <p class="by" dir="auto">${g.author ? `<a href="#/${state.lang}/author/${enc(g.author)}">${esc(g.author)}</a>` : esc(L.unknown)}</p>
          <p class="chips">${chips(g)}</p>
          <p class="meta" id="bookMeta"></p>
          <div class="acts">
            <a class="btn ghost" href="https://wa.me/?text=${enc(g.title + "\n" + location.href)}" target="_blank" rel="noopener">${esc(L.share)}</a>
            ${saveBtn(g, true)}
            <button class="btn ghost" data-fb="1">${esc(L.report)}</button>
          </div>
        </div>
      </div>
      ${isArch(g.src) ? `<form class="insearch" id="inSearch">
        <label for="inTerm">${esc(L.inSearch)}</label>
        <div class="insearch-row">
          ${g.items.length > 1 ? `<select name="id" aria-label="${esc(L.inSearch)}">${g.items.filter(r => !isSite(r) && !isTg(r)).map(r => `<option value="${esc(r[0])}">${esc(volOf(r) != null ? L.vol(num(volOf(r))) : titleFor(r))}</option>`).join("")}</select>` : `<input type="hidden" name="id" value="${esc(g.id)}">`}
          <input id="inTerm" name="term" type="search" dir="auto" placeholder="${esc(L.inSearchPh)}" required>
          <button class="btn" type="submit">${esc(L.inSearchBtn)}</button>
        </div>
        <small>${esc(L.inSearchNote)}</small>
      </form>` : ""}
      ${WARN.has(g.maslak) ? `<p class="warn">${esc(L.warn(L.maslakL[g.maslak]))}</p>` : ""}
      <div id="desc" class="desc" dir="auto"></div>
      <div id="readerBox"></div>
      ${g.items.map(r => `
        <div class="edition">
          <strong dir="auto">${volOf(r) != null && g.items.length > 1 && !/جلد|المجلد|الجزء|jild|vol/i.test(titleFor(r)) ? `<span class="chip vol">${esc(L.vol(num(volOf(r))))}</span> ` : ""}${esc(titleFor(r))}</strong>
          ${isSite(r) ? `<span class="by" dir="auto">${esc(r[2])}${r[8] ? " · " + esc(r[8]) : ""} · ${esc(r[12] || "")}</span>
          <div class="acts">
            ${readUrl(r) ? `<button class="btn" data-readpdf="${esc(readUrl(r))}">${esc(L.read)}</button>` : ""}
            ${r[15] ? `<a class="btn ghost" href="${esc(r[15])}" target="_blank" rel="noopener">${esc(L.download)}</a>` : ""}
            <a class="btn ghost" href="${esc(r[14])}" target="_blank" rel="noopener">${esc(L.orig)}</a>
          </div>` : isTg(r) ? `<span class="by" dir="auto">${esc(r[12] || "")}${r[13] ? " · " + esc(r[13]) : ""}${r[8] ? " · " + esc(r[8]) : ""} · Telegram</span>
          <div class="acts"><a class="btn" href="${tgUrl(r)}" target="_blank" rel="noopener">${esc(L.openTg)}</a></div>` : `<span class="by" dir="auto">${esc(r[2])}${r[8] ? " · " + esc(r[8]) : ""} · ${esc(num(r[7] || 0))} ${esc(L.downloads)} · archive.org</span>
          <div class="acts">
            <button class="btn" data-read="${esc(r[0])}">${esc(L.read)}</button>
            <button class="btn ghost" data-files="${esc(r[0])}">${esc(L.download)}</button>
            <a class="btn ghost" href="https://archive.org/details/${enc(r[0])}" target="_blank" rel="noopener">${esc(L.orig)}</a>
          </div>`}
          <div class="files" id="files-${esc(r[0])}"></div>
        </div>`).join("")}
      <section id="fb"></section>`;
    document.title = `${g.title} — المکتبۃ الباسقۃ`;
    renderSidebar();
    window.scrollTo({ top: 0 });
    loadDetails(g);
    if (window.BasiqaComments) BasiqaComments.mount($("#fb"), { site: "maktaba", page: "book:" + g.id, title: g.title,
      url: location.href, lang: state.ui, kinds: FB_KINDS, now: { author: g.author || "", maslak: g.maslak || "" } });
  }

  const meta = {};
  async function getMeta(id) { return meta[id] || (meta[id] = loadJSON(`https://archive.org/metadata/${enc(id)}`)); }

  async function loadDetails(g) {
    if (!isArch(g.src)) return;
    const L = t();
    try {
      const j = await getMeta(g.id), m = j.metadata || {};
      if (state.current !== g) return;
      const parts = [];
      const yr = m.year || m.date;
      if (yr) parts.push(`${L.year}: ${esc(String(yr).slice(0, 10))}`);
      parts.push(`${L.downloads}: ${esc(num(g.pop))}`);
      $("#bookMeta").innerHTML = parts.join(" · ");
      let d = Array.isArray(m.description) ? m.description.join(" ") : (m.description || "");
      const tmp = document.createElement("div"); tmp.innerHTML = d; d = (tmp.textContent || "").trim();
      if (d) $("#desc").innerHTML = `<h3>${esc(L.details)}</h3><p>${esc(d.length > 900 ? d.slice(0, 900) + "…" : d)}</p>`;
    } catch {}
  }

  async function showFiles(id) {
    const L = t(), box = document.getElementById("files-" + id);
    const origLink = `<a href="https://archive.org/details/${enc(id)}" target="_blank" rel="noopener">${esc(L.seeOrig)}</a>`;
    box.textContent = L.filesLoading;
    try {
      const j = await getMeta(id);
      const files = (j.files || []).filter(f => /\.(pdf|docx?|epub)$/i.test(f.name) && !/_text\.pdf$/i.test(f.name));
      if (!files.length) { box.innerHTML = `${esc(L.noFiles)} ${origLink}`; return; }
      box.innerHTML = files.map(f => {
        const mb = f.size ? ` (${(f.size / 1048576).toFixed(1)} MB)` : "";
        return `<a href="https://archive.org/download/${enc(id)}/${f.name.split("/").map(enc).join("/")}" target="_blank" rel="noopener">⬇ ${esc(f.name)}${mb}</a>`;
      }).join("");
    } catch (e) {
      delete meta[id];
      box.innerHTML = `${esc(L.filesErr)} ${origLink}`;
    }
  }

  // PDF from another site, shown in the browser's own PDF viewer
  function readPdf(url) {
    const box = $("#readerBox");
    box.innerHTML = `<p class="loading">${esc(t().openingReader)}</p><iframe class="reader" src="${esc(url)}" title="${esc(t().read)}"></iframe>`;
    box.querySelector("iframe").addEventListener("load", () => box.querySelector(".loading")?.remove());
    box.scrollIntoView({ behavior: "smooth" });
  }

  // archive.org's own reader; with a term it opens with that word searched inside the book's text
  function read(id, term) {
    const box = $("#readerBox");
    const src = `https://archive.org/embed/${enc(id)}` + (term ? `/mode/2up/search/${enc(term)}` : "");
    box.innerHTML = `<p class="loading">${esc(t().openingReader)}</p><iframe class="reader" src="${src}" allowfullscreen title="${esc(t().read)}"></iframe>`;
    box.querySelector("iframe").addEventListener("load", () => box.querySelector(".loading")?.remove());
    box.scrollIntoView({ behavior: "smooth" });
  }

  // routing: #/ur  ·  #/ar  ·  #/ur/book/<archive id>  ·  #/ur/author/<name>  ·  #/ur/saved
  async function route() {
    const m = location.hash.match(/^#\/(\w+)(?:\/(book|author)\/(.+)|\/(saved))?$/);
    const langs = Object.keys(state.meta.languages);
    const lang = m && langs.includes(m[1]) ? m[1] : (state.lang || langs[0]);
    if (lang !== state.lang) await setLang(lang);
    renderSavedLink();
    if (m && m[4] === "saved") return showSaved();
    if (m && m[2] === "author") {
      const name = decodeURIComponent(m[3]);
      if (!state.full[lang]) { await requestFull(lang); }
      return showAuthor(name);
    }
    let id = m && m[2] === "book" ? decodeURIComponent(m[3]) : null, openReader = false;
    if (id && id.endsWith("/read")) { id = id.slice(0, -5); openReader = true; }
    if (id) {
      const g = state.byId[lang][id];
      if (g) { state.pendingId = null; showBook(g); if (openReader && isArch(g.src)) read(id); else if (openReader && readUrl(g.items[0])) readPdf(readUrl(g.items[0])); return; }
      if (!state.full[lang]) { state.pendingId = id + (openReader ? "/read" : ""); $("#status").textContent = t().loading; requestFull(lang); return; }
      state.pendingId = null;
    }
    document.title = "المکتبۃ الباسقۃ — Al-Maktaba al-Basiqa";
    const y = state.listScroll || 0;
    render();
    window.scrollTo({ top: y });
  }
  const go = h => { if (location.hash !== h) location.hash = h; else route(); };

  // events
  let timer;
  const refresh = () => { state.page = 1; go(`#/${state.lang}`); render(); requestFull(state.lang); };
  $("#q").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(refresh, 250); });
  ["#fFann", "#fMaslak", "#fCentury", "#fSort"].forEach(s => $(s).addEventListener("change", refresh));
  $("#activeF").addEventListener("click", e => {
    const b = e.target.closest("button[data-clear]");
    if (!b) return;
    const sels = b.dataset.clear === "*" ? ["#q", "#fFann", "#fMaslak", "#fCentury", "#fSource", "#fDars"] : [b.dataset.clear];
    sels.forEach(s => $(s).value = "");
    state.listScroll = 0; refresh();
  });
  $("#list").addEventListener("click", e => { if (e.target.closest("[data-retry]")) { requestFull(state.lang).then(() => render()); render(); } });
  $("#pager").addEventListener("click", e => { const p = e.target.closest("button")?.dataset.p; if (p) { state.page = +p; render(); requestFull(state.lang); window.scrollTo({ top: $("#list").offsetTop - 10 }); } });
  $("#list").addEventListener("click", () => { state.listScroll = window.scrollY; });
  $("#home").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.q) { $("#q").value = b.dataset.q; ["#fFann", "#fMaslak", "#fCentury", "#fSource", "#fDars"].forEach(s => $(s).value = ""); }
    if (b.dataset.fann) $("#fFann").value = b.dataset.fann;
    if (b.dataset.sec) { $("#fDars").value = b.dataset.sec; $("#fFann").value = ""; }
    state.listScroll = 0; refresh();
  });
  $("#book").addEventListener("click", e => {
    const el = e.target.closest("button");
    if (!el) return;
    if (el.id === "back") return state.stack.length > 1 ? history.back() : go(`#/${state.lang}`);
    if (el.dataset.read) return read(el.dataset.read);
    if (el.dataset.readpdf) return readPdf(el.dataset.readpdf);
    if (el.dataset.files) return showFiles(el.dataset.files);
    if (el.dataset.fb) { $("#fb").scrollIntoView({ behavior: "smooth" }); const m = $("#fb textarea"); if (m) m.focus({ preventScroll: true }); return; }
  });
  document.addEventListener("click", e => {
    const s = e.target.closest("[data-save]");
    if (s) {
      e.preventDefault();
      const g = state.byId[state.lang] && state.byId[state.lang][s.dataset.save];
      if (!g) return;
      toggleSave(g);
      const L = t(), on = isSaved(g);
      [...document.querySelectorAll("[data-save]")].filter(b => b.dataset.save === s.dataset.save).forEach(b => {
        b.setAttribute("aria-pressed", on);
        b.title = on ? L.unsave : L.save;
        if (b.classList.contains("save")) { b.textContent = on ? "★" : "☆"; b.setAttribute("aria-label", b.title); }
        else b.textContent = on ? L.savedOn : L.save;
      });
      return;
    }
    if (e.target.closest("[data-comments]")) { e.preventDefault(); drawer(false); return openComments(); }
    if (e.target.closest("[data-ulama]") && window.BasiqaUlama) { e.preventDefault(); drawer(false); return BasiqaUlama.open(state.ui, () => location.reload()); }
    const goto = e.target.closest("[data-go]");
    if (goto) { drawer(false); state.listScroll = window.scrollY; go(goto.dataset.go); }
  });
  $("#book").addEventListener("submit", e => {
    if (e.target.id === "inSearch") {
      e.preventDefault();
      const f = e.target, term = f.querySelector('[name="term"]').value.trim();
      const id = f.querySelector('[name="id"]').value;
      if (!term) return;
      // archive.org can search only books it has read as text (OCR); say so instead of an empty search
      getMeta(id).then(m => {
        const files = (m && m.files) || [];
        const hasText = !files.length || files.some(x => /(_djvu\.txt|_hocr_searchtext\.txt\.gz|_chocr\.html\.gz|_djvu\.xml)$/.test(x.name || ""));
        if (hasText) return read(id, term);
        read(id);
        $("#readerBox").insertAdjacentHTML("afterbegin", `<p class="warn">${esc(t().inSearchNone)}</p>`);
      }).catch(() => read(id, term));
      return;
    }
  });
  $("#mTabs").addEventListener("click", e => {
    const l = e.target.closest("button")?.dataset.lang;
    if (l) { $("#q").value = ""; ["#fFann", "#fMaslak", "#fCentury", "#fSource", "#fDars"].forEach(s => $(s).value = ""); state.listScroll = 0; go(`#/${l}`); }
  });
  $("#langTabs").addEventListener("click", e => {
    const l = e.target.closest("button")?.dataset.lang;
    if (l) { drawer(false); $("#q").value = ""; ["#fFann", "#fMaslak", "#fCentury", "#fSource", "#fDars"].forEach(s => $(s).value = ""); state.listScroll = 0; go(`#/${l}`); }
  });
  $("#quick").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const on = b.getAttribute("aria-pressed") === "true";
    if (b.dataset.qsec) { $("#fDars").value = on ? "" : b.dataset.qsec; if (!on) $("#fFann").value = ""; }
    if (b.dataset.qfann) $("#fFann").value = on ? "" : b.dataset.qfann;
    state.listScroll = 0; refresh(); window.scrollTo({ top: 0 });
  });
  $("#mNav").addEventListener("click", e => {
    const k = e.target.closest("button")?.dataset.mnav;
    if (!k) return;
    if (k === "home") { $("#q").value = ""; ["#fFann", "#fMaslak", "#fCentury", "#fSource", "#fDars"].forEach(s => $(s).value = ""); state.listScroll = 0; drawer(false); refresh(); window.scrollTo({ top: 0 }); }
    if (k === "search") { drawer(false); if (state.current || /\/(saved|author)/.test(location.hash)) go(`#/${state.lang}`); window.scrollTo({ top: 0 }); $("#q").focus(); }
    if (k === "filters") drawer(!$("#side").classList.contains("open"));
    if (k === "saved") { drawer(false); state.listScroll = window.scrollY; go(`#/${state.lang}/saved`); }
    if (k === "comments") { drawer(false); openComments(); }
  });
  $("#sideClose").addEventListener("click", () => drawer(false));
  const drawer = open => { $("#side").classList.toggle("open", open); $("#sideBackdrop").hidden = !open; $("#filtersBtn").setAttribute("aria-expanded", open); };
  $("#filtersBtn").addEventListener("click", () => drawer(!$("#side").classList.contains("open")));
  $("#sideBackdrop").addEventListener("click", () => drawer(false));
  $("#side").addEventListener("click", e => {
    const d = e.target.closest("button[data-sec]");
    if (d) {
      const on = d.getAttribute("aria-pressed") === "true";
      $("#fDars").value = on ? "" : d.dataset.sec;
      $("#fFann").value = on ? "" : d.dataset.subfann;
      state.listScroll = 0; drawer(false); refresh(); window.scrollTo({ top: 0 });
      return;
    }
    const b = e.target.closest("button[data-sel]");
    if (!b) return;
    const sel = $(b.dataset.sel);
    const v = sel.value === b.dataset.v ? "" : b.dataset.v;
    // keep the shown name on the option, so the filter chip reads e.g. «دار اہل السنہ» and not its key
    if (![...sel.options].some(o => o.value === v)) sel.add(new Option(b.querySelector("span")?.textContent || v, v));
    sel.value = v;
    state.listScroll = 0;
    drawer(false);
    refresh();
    window.scrollTo({ top: 0 });
  });
  document.querySelector(".ui-lang").addEventListener("click", e => {
    const u = e.target.closest("button")?.dataset.ui;
    if (!u) return;
    state.ui = u;
    try { localStorage.setItem("basiqa-ui", u); } catch {}
    applyUI();
  });
  let lastHash = location.hash;
  state.stack = [location.hash];
  window.addEventListener("hashchange", () => {
    state.cameFromList = !/\/(book|author)\//.test(lastHash) && /\/(book|author)\//.test(location.hash);
    const st = state.stack;
    if (st.length > 1 && st[st.length - 2] === location.hash) st.pop(); else st.push(location.hash);
    lastHash = location.hash;
    route();
  });

  // install as an app (Android / desktop Chrome and Edge offer this; on iPhone use Share → Add to Home Screen)
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; $("#installBtn").hidden = false; });
  $("#installBtn").addEventListener("click", async () => {
    if (!installEvt) return;
    installEvt.prompt();
    try { await installEvt.userChoice; } catch {}
    installEvt = null; $("#installBtn").hidden = true;
  });
  window.addEventListener("appinstalled", () => { $("#installBtn").hidden = true; });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

  // start
  (async () => {
    try { state.ui = localStorage.getItem("basiqa-ui") || "ur"; } catch {}
    if (!T[state.ui]) state.ui = "ur";
    applyUI();
    try {
      state.meta = await loadJSON("data/meta.json");
      applyUI();
      await route();
    } catch (e) {
      $("#status").textContent = t().notReady;
    }
  })();
})();
