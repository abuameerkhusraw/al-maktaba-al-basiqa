"""Classification helpers: fann (subject) detection, text normalisation, work keys."""
import re
import unicodedata

# Order matters: the first matching fann wins. Keywords are matched against
# the normalised title + subjects (Urdu, Arabic, English).
FANN_RULES = [
    ("fatawa",     "فتاویٰ",       ["فتاوی", "فتاوى", "فتوی", "فتوى", "fatawa", "fatwa", "fatawi"]),
    ("tafsir",     "تفسیر",        ["تفسیر", "تفسير", "tafsir", "tafseer", "حاشیه علی تفسیر"]),
    ("quran",      "علوم القرآن",  ["علوم القرآن", "قرآن", "قران", "القرآن", "تجوید", "تجويد", "قراءات", "quran", "koran", "tajweed"]),
    ("sharh_hadith","شروحِ حدیث",  ["شرح صحیح", "شرح صحيح", "شرح سنن", "شرح مشکوة", "مرآة", "فتح الباری", "فتح الباري", "عمدة القاري", "مرقاة"]),
    ("usul_hadith","اصولِ حدیث",   ["مصطلح", "اصول حدیث", "اصول الحدیث", "علوم الحديث", "اسماء الرجال", "اسماء الرجال", "جرح", "rijal"]),
    ("hadith",     "حدیث",         ["حدیث", "حديث", "احادیث", "أحاديث", "صحیح", "صحيح", "سنن", "مسند", "مشکوة", "مشكاة", "موطا", "hadith", "hadees", "sunan", "musnad"]),
    ("usul_fiqh",  "اصولِ فقہ",    ["اصول فقہ", "اصول الفقه", "أصول الفقه", "usul al-fiqh"]),
    ("fiqh",       "فقہ",          ["فقہ", "فقه", "مسائل", "احکام", "أحكام", "نماز", "صلاة", "زکوة", "زكاة", "طلاق", "نکاح", "نكاح", "میراث", "فرائض", "hidaya", "ہدایہ", "هداية", "fiqh", "kanz", "قدوری", "قدوري"]),
    ("aqaid",      "عقائد",        ["عقائد", "عقیدہ", "عقيدة", "العقائد", "توحید", "توحيد", "ایمان", "الإيمان", "کلام", "علم الكلام", "aqeedah", "aqida", "creed"]),
    ("tasawwuf",   "تصوف",         ["تصوف", "تصوّف", "سلوک", "سلوك", "اولیاء", "أولياء", "ملفوظات", "مکتوبات", "مكتوبات", "sufi", "tasawwuf"]),
    ("seerah",     "سیرت",         ["سیرت", "سيرة", "السيرة", "میلاد", "مولد", "شمائل", "شمائل", "نعت", "seerat", "seerah", "sirah"]),
    ("tareekh",    "تاریخ و تراجم", ["تاریخ", "تاريخ", "تذکرہ", "تذكرة", "طبقات", "تراجم", "سوانح", "history", "biography"]),
    ("lugha",      "لغت و ادب",    ["لغت", "لغة", "قاموس", "معجم", "ادب", "أدب", "دیوان", "ديوان", "شعر", "dictionary"]),
    ("nahw",       "نحو و صرف",    ["نحو", "صرف", "الصرف", "بلاغت", "بلاغة", "grammar"]),
    ("mantiq",     "منطق و فلسفہ", ["منطق", "فلسفہ", "فلسفة", "logic", "philosophy"]),
]
FANN_LABELS = {k: label for k, label, _ in FANN_RULES}
FANN_LABELS["other"] = "دیگر"

_DIAC = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ‌‍‎‏]")
_VOL = re.compile(r"(جلد|ج|الجزء|جزء|حصہ|حصه|المجلد|مجلد|vol\.?|volume|part|v\.)\s*[\d٠-٩۰-۹]+", re.I)


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKC", str(s or "")).lower()
    s = _DIAC.sub("", s)
    s = (s.replace("ي", "ی").replace("ى", "ی").replace("ك", "ک").replace("ة", "ہ")
          .replace("ه", "ہ").replace("ھ", "ہ").replace("ۀ", "ہ").replace("أ", "ا")
          .replace("إ", "ا").replace("آ", "ا").replace("ٱ", "ا").replace("ؤ", "و"))
    s = re.sub(r"[^\w\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def work_key(title: str, author: str = "") -> str:
    """Key that groups volumes / editions of the same book together."""
    t = _VOL.sub(" ", str(title or ""))
    t = re.sub(r"[\d٠-٩۰-۹]+", " ", t)
    t = norm(t)
    words = t.split()
    arabic = [w for w in words if re.search(r"[؀-ۿ]", w)]
    if arabic:  # mixed titles like "Tafsir e Naeemi تفسیر نعیمی": the Urdu/Arabic part is the stable name
        words = arabic
    t = " ".join(words[:5])  # first words of the title are the stable part
    return t


_AR_RUN = re.compile(r"[؀-ۿ][؀-ۿݐ-ݿ\s\d٠-٩۰-۹\-\(\)،:/]*")
_JUNK_AR = re.compile(r"(مکمل|مكمل|کامل|كامل)\s*[\d٠-٩۰-۹]*\s*(جلدیں|جلدیں|جلد|مجلدات|اجزاء|حصے)?|\(\s*\)|پی ڈی ایف")
_JUNK_EN = re.compile(r"\b(pdf|complete|full|urdu|arabic|book|books|free download|download|ebook|scan(ned)?)\b|\[[^\]]*\]|\.(pdf|docx?)$", re.I)


def clean_title(title: str) -> str:
    """A readable display name: the Urdu/Arabic name when the uploader gave one, without
    transliterations, file words and 'complete N volumes' tails."""
    t = str(title or "").replace("_", " ").strip()
    runs = [r.strip(" -():،/") for r in _AR_RUN.findall(t)]
    runs = [r for r in runs if len(re.sub(r"[\s\d٠-٩۰-۹]", "", r)) >= 3]
    if runs:
        name = " ".join(runs)
        name = _JUNK_AR.sub(" ", name)
    else:
        name = _JUNK_EN.sub(" ", t)
        name = re.sub(r"\s*[-–|]+\s*$", "", name)
    name = re.sub(r"\s{2,}", " ", name).strip(" -–|,،:")
    return name or t


def detect_fann(text: str) -> str:
    n = norm(text)
    for key, _label, words in FANN_RULES:
        for w in words:
            if norm(w) in n:
                return key
    return "other"


def century_of(death_year_hijri):
    try:
        y = int(death_year_hijri)
    except (TypeError, ValueError):
        return None
    return (y - 1) // 100 + 1 if y > 0 else None
