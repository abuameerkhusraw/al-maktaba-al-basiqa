"""Special sections shown beside the fanns: Darsiyat, manuscripts (مخطوطات) and introductions (مقدمات).

Darsiyat (درسیات): madrasa syllabus books (Dars-e-Nizami texts, their commentaries and notes).

A book is darsi when its source marks it so (a Dars-e-Nizami collection on archive.org listed with
darsiyat=1 in data/archive-items.csv, Kitabosunnat's "nisabi kutub" tag) or when its title names
Dars-e-Nizami or one of the syllabus texts below. Within the section books are grouped by fann."""
from classify import norm

MARKERS = ["درس نظامی", "درس نظامي", "درسیات", "درسی کتب", "نصابی کتب", "dars e nizami", "dars i nizami",
           "darse nizami", "darsenizami", "darsiyat", "darsiat", "الدرس النظامی"]

# syllabus texts (matn names); their shuruh and notes carry the same name and match too
TEXTS = [
    # sarf, nahw
    "میزان الصرف", "منشعب", "پنج گنج", "علم الصیغہ", "فصول اکبری", "مراح الارواح", "صرف میر", "نحو میر",
    "ہدایۃ النحو", "ہدایہ النحو", "کافیہ", "شرح جامی", "شرح مائۃ عامل", "مائۃ عامل", "شرح ماۃ عامل",
    "تسہیل المصادر", "ارشاد الصرف", "اجراء الصرف", "تمرین الصرف", "تمرین النحو", "زبدۃ النحو",
    "mizan us sarf", "meezan us sarf", "panj ganj", "ilm us seegha", "ilm us sigha", "fusool e akbari",
    "nahw meer", "nahw mir", "nahve meer", "sarf meer", "hidayat un nahw", "hidaya tun nahw", "kafiya", "kafia",
    "sharh jami", "sharah jami",
    # balagha, adab
    "تلخیص المفتاح", "مختصر المعانی", "دروس البلاغہ", "مقامات حریری", "مقامات الحریری", "نفحۃ العرب",
    "دیوان متنبی", "دیوان المتنبی", "دیوان حماسہ", "الحماسہ", "سبع معلقات", "السبع المعلقات", "المعلقات السبع",
    "القراءۃ الراشدۃ", "معلم الانشاء", "نصاب الادب", "talkhees ul miftah", "mukhtasar ul maani",
    "duroos ul balagha", "maqamat e hariri", "nafhat ul arab", "diwan e mutanabbi", "saba muallaqat",
    # mantiq, falsafa
    "ایساغوجی", "مرقات", "تہذیب المنطق", "شرح تہذیب", "قطبی", "سلم العلوم", "ملا حسن", "حمد اللہ", "میر زاہد",
    "تعلیم المنطق", "تیسیر المنطق", "میبذی", "ہدیہ سعیدیہ", "isaghoji", "mirqat", "sharh tahzeeb", "qutbi",
    "sullam ul uloom", "taleem ul mantiq", "taiseer ul mantiq",
    # usul al-fiqh, fiqh
    "اصول الشاشی", "اصول شاشی", "نور الانوار", "حسامی", "التوضیح والتلویح", "توضیح و تلویح", "مسلم الثبوت",
    "قدوری", "کنز الدقائق", "شرح وقایہ", "شرح الوقایہ", "الہدایہ", "ہدایہ اولین", "ہدایہ اخیرین", "نور الایضاح",
    "سراجی", "السراجی", "usool ush shashi", "usul ash shashi", "noor ul anwar", "husami", "quduri", "qudoori",
    "kanz ud daqaiq", "sharh wiqaya", "sharah wiqaya", "noor ul aizah", "noor ul idah", "sirajee", "siraji",
    # aqaid, tafsir, hadith
    "عقیدہ طحاویہ", "العقیدۃ الطحاویۃ", "شرح عقائد", "شرح العقائد", "جلالین", "الجلالین", "بیضاوی", "تفسیر مدارک",
    "الفوز الکبیر", "نخبۃ الفکر", "شرح نخبہ", "نزہۃ النظر", "مشکوۃ المصابیح", "مشکاۃ المصابیح", "مشکوۃ شریف",
    "مقدمہ شیخ عبد الحق", "aqeedah tahawiyyah", "sharh aqaid", "sharah aqaid", "jalalain", "jalalayn", "baizawi",
    "baidawi", "al fauz ul kabeer", "nukhbat ul fikr", "nukhba tul fikr", "mishkat ul masabih", "mishkat sharif",
]
_MARKERS = [" " + norm(m) + " " for m in MARKERS]
_TEXTS = [" " + norm(t) + " " for t in TEXTS if len(norm(t)) >= 4]


def is_darsi(*texts):
    t = " " + norm(" ".join(str(x or "") for x in texts)) + " "
    return any(m in t for m in _MARKERS) or any(x in t for x in _TEXTS)


# manuscripts: hand-written copies (a title or the archive.org subject says so)
_MANUSCRIPT = [" " + norm(w) + " " for w in (
    "مخطوط", "مخطوطہ", "مخطوطة", "مخطوطات", "قلمی نسخہ", "نسخہ قلمی", "قلمی نسخے", "نسخۃ خطیۃ", "نسخہ خطیہ", "خطی نسخہ",
    "makhtoot", "makhtota", "makhtuta", "makhtutat", "makhtootah", "manuscript", "manuscripts", "qalmi nuskha")]
# introductions written to other books (مقدمہ، تقدیم، تقریظ، پیش لفظ) when the title starts with one
_INTRO_START = [norm(w) + " " for w in (
    "مقدمہ", "مقدمۃ", "مقدمات", "تقدیم", "تقریظ", "تقاریظ", "پیش لفظ", "دیباچہ", "تمہید",
    "muqaddima", "muqaddimah", "muqaddama", "muqadma", "muqaddimat", "introduction to", "taqreez", "taqariz")]


def is_manuscript(*texts):
    t = " " + norm(" ".join(str(x or "") for x in texts)) + " "
    return any(m in t for m in _MANUSCRIPT)


def is_intro(*titles):
    return any((norm(t) + " ").startswith(w) for t in titles if t for w in _INTRO_START)
