"""Classification helpers: fann (subject) detection, text normalisation, work keys."""
import re
import unicodedata

# Order matters: the first matching fann wins. Keywords are matched against
# the normalised title + subjects (Urdu, Arabic, English).
FANN_RULES = [
    ("fatawa",     "فتاویٰ",       ["فتاوی", "فتاوى", "فتوی", "فتوى", "fatawa", "fatwa", "fatawi", "fatawah"]),
    ("sharh_hadith","شروحِ حدیث",  ["شرح صحیح", "شرح صحيح", "شرح سنن", "شرح ریاض", "شرح رياض", "شرح الاربعین", "شرح الأربعين", "شرح مشکوة", "شرح مشکوۃ", "مرآۃ المناجیح", "مرآة المناجيح", "مراۃ المناجیح", "mirat ul manajih", "فتح الباری", "فتح الباري", "عمدة القاري", "عمدۃ القاری", "مرقاة", "مرقاۃ", "اشعۃ اللمعات", "نزہۃ القاری", "تحفۃ الاحوذی", "sharah bukhari", "sharh bukhari", "sharah sahih", "sharh sahih", "tafheem ul bukhari", "tafheem bukhari", "nuzhat ul qari"]),
    ("tafsir",     "تفسیر",        ["تفسیر", "تفسير", "tafsir", "tafseer", "tafheem", "تفہیم القرآن", "خزائن العرفان", "نور العرفان", "ضیاء القرآن", "معارف القرآن", "صراط الجنان", "maariful quran", "zia ul quran", "sirat ul jinan"]),
    ("usul_hadith","اصولِ حدیث",   ["مصطلح", "اصول حدیث", "اصول الحدیث", "علوم الحديث", "اسماء الرجال", "جرح", "rijal", "usool e hadees", "usul al-hadith"]),
    ("hadith",     "حدیث",         ["حدیث", "حديث", "احادیث", "أحاديث", "صحیح", "صحيح", "سنن", "مسند", "مشکوة", "مشکوۃ", "مشكاة", "موطا", "ریاض الصالحین", "رياض الصالحين", "اربعین", "حصن الحصين", "حصن الحصین", "hadith", "hadees", "ahadees", "sunan", "musnad", "mishkat", "riyad", "riyaz us", "riaz us", "riyadh us", "hisn al hasin", "hisn ul hasin", "hisnul hasin", "bukhari", "sahih muslim", "muwatta", "arbaeen", "forty hadith"]),
    ("usul_fiqh",  "اصولِ فقہ",    ["اصول فقہ", "اصول الفقه", "أصول الفقه", "usul al-fiqh", "usool e fiqh", "نور الانوار", "اصول الشاشی"]),
    ("tasawwuf",   "تصوف",         ["تصوف", "تصوّف", "سلوک", "سلوك", "اولیاء", "أولياء", "ملفوظات", "مکتوبات", "مكتوبات", "کشف المحجوب", "كشف المحجوب", "احیاء علوم", "إحياء علوم", "مثنوی", "مثنوي", "sufi", "tasawwuf", "kashf al mahjoob", "kashf ul mahjoob", "kashful mahjoob", "ihya", "masnavi", "mathnawi", "maktubat", "malfuzat", "malfoozat", "auliya", "awliya"]),
    ("fiqh",       "فقہ",          ["فقہ", "فقه", "مسائل", "احکام", "أحكام", "نماز", "صلاة", "زکوة", "زکوۃ", "زكاة", "طلاق", "نکاح", "نكاح", "میراث", "فرائض", "بہار شریعت", "بہشتی زیور", "جنتی زیور", "ہدایہ", "الہدایہ", "هداية", "قدوری", "قدوري", "کنز الدقائق", "رد المحتار", "hidaya", "hedaya", "quduri", "fiqh", "namaz", "salah", "zakat", "talaq", "nikah", "masail", "bahar e shariat", "bahare shariat", "bahishti zewar", "behishti zewar", "jannati zewar", "hanafi"]),
    ("aqaid",      "عقائد",        ["عقائد", "عقیدہ", "عقيدة", "العقائد", "توحید", "توحيد", "الإيمان", "تقویۃ الایمان", "علم الكلام", "بدعت", "شرک", "جاء الحق", "aqeedah", "aqida", "aqaid", "aqeeda", "creed", "tauheed", "tawheed", "shirk", "bidat", "jaa al haq", "taqwiyat"]),
    ("seerah",     "سیرت",         ["سیرت", "سيرة", "السيرة", "میلاد", "مولد", "شمائل", "نعت", "مدارج النبوۃ", "الرحیق المختوم", "الرحيق المختوم", "seerat", "seerah", "sirah", "milad", "mawlid", "naat", "shamail", "raheeq"]),
    ("quran",      "علوم القرآن",  ["علوم القرآن", "قرآن", "قران", "القرآن", "تجوید", "تجويد", "قراءات", "پارہ", "quran", "koran", "tajweed", "tajwid", "para "]),
    ("tareekh",    "تاریخ و تراجم", ["تاریخ", "تاريخ", "تذکرہ", "تذكرة", "طبقات", "تراجم", "سوانح", "history", "biography", "tareekh", "tarikh", "tazkira", "sawaneh"]),
    ("lugha",      "لغت و ادب",    ["لغت", "لغة", "قاموس", "معجم", "ادب", "أدب", "دیوان", "ديوان", "شعر", "شاعری", "گلستان", "بوستان", "dictionary", "gulistan", "bostan", "boostan", "poetry", "diwan", "divan", "adab"]),
    ("nahw",       "نحو و صرف",    ["نحو", "صرف", "الصرف", "بلاغت", "بلاغة", "grammar", "nahw", "sarf"]),
    ("mantiq",     "منطق و فلسفہ", ["منطق", "فلسفہ", "فلسفة", "logic", "philosophy", "mantiq"]),
]
FANN_LABELS = {k: label for k, label, _ in FANN_RULES}
FANN_LABELS["other"] = "دیگر"

_DIAC = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ‌‍‎‏]")
_VOL = re.compile(r"(جلدیں|جلد|ج|الجزء|جزء|حصہ|حصه|المجلد|مجلد|jild|jilid|juz|vol\.?|volume|part|v\.)[\s._#:-]*[\d٠-٩۰-۹]+", re.I)


def volume_of(*texts) -> int | None:
    """Volume number named in a title or identifier ("جلد 3", "jild-03", "Vol. 2"), else None."""
    for t in texts:
        m = _VOL.search(re.sub(r"[_-]", " ", str(t or "")))
        if m:
            d = re.search(r"[\d٠-٩۰-۹]+$", m.group(0)).group(0)
            return int(d.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")))
    return None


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


_ROMAN_PHRASES = {
    "riaz us saliheen": "ریاض الصالحین", "riyaz us saliheen": "ریاض الصالحین",
    "riyad us saliheen": "ریاض الصالحین", "riyadh us saliheen": "ریاض الصالحین",
    "gulistan by shaykh saadi": "گلستان شیخ سعدی", "gulistan by sheikh saadi": "گلستان شیخ سعدی",
    "kashf al mahjoob": "کشف المحجوب", "kashf ul mahjoob": "کشف المحجوب",
    "hisn ul hasin": "حصن حصین", "hisn al hasin": "حصن حصین", "hisnul hasin": "حصن حصین",
    "sahih bukhari": "صحیح بخاری", "saheeh bukhari": "صحیح بخاری",
    "bahar e shariat": "بہار شریعت", "bahare shariat": "بہار شریعت",
    "fatawa rizvia": "فتاویٰ رضویہ", "fatawa razvia": "فتاویٰ رضویہ",
    "mishkat al masabih": "مشکوٰۃ المصابیح", "mishkat ul masabih": "مشکوٰۃ المصابیح",
    "mirat ul manajih": "مرآۃ المناجیح", "tafseer e naeemi": "تفسیر نعیمی",
}
_ROMAN_WORDS = {
    "quran": "قرآن", "koran": "قرآن", "majeed": "مجید", "sahih": "صحیح", "saheeh": "صحیح",
    "bukhari": "بخاری", "gulistan": "گلستان", "shaykh": "شیخ", "sheikh": "شیخ", "saadi": "سعدی",
    "bahar": "بہار", "shariat": "شریعت", "fatawa": "فتاویٰ", "rizvia": "رضویہ", "razvia": "رضویہ",
    "hisn": "حصن", "hasin": "حصین", "mishkat": "مشکوٰۃ", "masabih": "المصابیح", "kashf": "کشف",
    "mahjoob": "المحجوب", "muhammad": "محمد", "urdu": "اردو", "arabic": "عربی", "farsi": "فارسی",
    "translation": "ترجمہ", "tarjamah": "ترجمہ", "tarjama": "ترجمہ", "tarjuma": "ترجمہ",
    "sharah": "شرح", "sharh": "شرح", "jild": "جلد", "volume": "جلد", "vol": "جلد", "volumes": "جلدیں",
    "complete": "مکمل", "pakistani": "پاکستانی", "print": "پرنٹ", "lines": "لائنز", "with": "کے ساتھ",
    "by": "بائے", "the": "دی", "of": "آف", "and": "اینڈ", "us": "اس", "ul": "ال", "al": "ال",
    "e": "اِ", "ibn": "ابن", "imam": "امام", "kitab": "کتاب", "books": "کتب", "book": "کتاب",
}
_ROMAN_DIGRAPHS = (
    ("kh", "خ"), ("gh", "غ"), ("sh", "ش"), ("ch", "چ"), ("zh", "ژ"),
    ("bh", "بھ"), ("dh", "دھ"), ("ph", "پھ"), ("th", "تھ"), ("aa", "آ"),
    ("ee", "ی"), ("ii", "ی"), ("oo", "و"), ("ou", "و"), ("ai", "اے"), ("au", "او"),
)
_ROMAN_LETTERS = {
    "a": "ا", "b": "ب", "c": "ک", "d": "د", "e": "ی", "f": "ف", "g": "گ", "h": "ہ",
    "i": "ی", "j": "ج", "k": "ک", "l": "ل", "m": "م", "n": "ن", "o": "و", "p": "پ",
    "q": "ق", "r": "ر", "s": "س", "t": "ت", "u": "و", "v": "و", "w": "و", "x": "کس",
    "y": "ی", "z": "ز",
}


def transliterate_roman_urdu(text: str) -> str:
    """Approximate Roman Urdu/Islamic names in Urdu script using only stdlib data."""
    n = norm(text)
    if not n or re.search(r"[؀-ۿ]", n):
        return str(text or "")
    for phrase in sorted(_ROMAN_PHRASES, key=len, reverse=True):
        n = re.sub(r"(?<!\w)" + re.escape(phrase) + r"(?!\w)", _ROMAN_PHRASES[phrase], n)
    result = []
    for token in n.split():
        if re.fullmatch(r"[a-z]+", token):
            if token in _ROMAN_WORDS:
                result.append(_ROMAN_WORDS[token])
                continue
            out, i = [], 0
            while i < len(token):
                for roman, urdu in _ROMAN_DIGRAPHS:
                    if token.startswith(roman, i):
                        out.append(urdu)
                        i += len(roman)
                        break
                else:
                    out.append(_ROMAN_LETTERS.get(token[i], token[i]))
                    i += 1
            result.append("".join(out))
        else:
            result.append(token)
    return " ".join(result)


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


GENERIC_KEYS = {norm(x) for x in [
    "collection", "collections", "quran", "quran majeed", "quran e majeed", "holy quran", "the holy quran", "al quran",
    "القرآن", "قرآن", "قران", "قرآن مجید", "قران مجید", "القرآن الکریم", "القران الکریم", "مجموع", "مجموعہ", "مجموعة",
    "کتاب", "كتاب", "کتب", "book", "books", "رسائل", "رسالہ", "رسالة", "majmua", "majmoa", "pdf", "urdu", "arabic", "ebook"]}


def is_generic(key: str) -> bool:
    """Titles too general to group different uploads together (e.g. 'Collection', 'القرآن')."""
    k = norm(key)
    return not k or k in GENERIC_KEYS or len(k) < 5


def detect_fann(text: str, subjects: str = "") -> str:
    """Title first (it names the book); archive.org subjects only when the title says nothing."""
    for part in (text, subjects):
        key = _detect(part)
        if key != "other":
            return key
    return "other"


def _detect(text: str) -> str:
    n = " " + norm(text) + " "
    for key, _label, words in FANN_RULES:
        for w in words:
            nw = norm(w)
            if not nw:
                continue
            # short Latin keywords must match whole words (e.g. "sarf", "adab")
            if nw.isascii() and len(nw) <= 5:
                if f" {nw} " in n:
                    return key
            elif nw in n:
                return key
    return "other"


def century_of(death_year_hijri):
    try:
        y = int(death_year_hijri)
    except (TypeError, ValueError):
        return None
    return (y - 1) // 100 + 1 if y > 0 else None
