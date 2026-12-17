# Al-Maktaba al-Basiqa (المکتبۃ الباسقۃ)

A comprehensive free Islamic library — presented by Abu Ameer Khusraw.

المکتبۃ الباسقۃ اردو، عربی، انگریزی اور ہندی اسلامی کتابوں کا مفت آن لائن فہرست خانہ ہے۔ کتابیں فن، مسلک، زبان اور ہجری صدی کے لحاظ سے تلاش کریں، پھر انہیں ان کی اصل ویب سائٹ پر پڑھیں یا ڈاؤن لوڈ کریں۔ یہ منصوبہ کتابوں کی فائلیں اپنے پاس محفوظ نہیں کرتا۔

A free catalogue of Urdu, Arabic, English and Hindi Islamic books, browsable by subject (fann), school of thought (maslak), language and Hijri century. The library does not store any books itself: every book is read and downloaded from its original website. In the Urdu interface, Latin-script titles are shown in an approximate Urdu-script transliteration; the original title remains searchable and is shown in English/Arabic interfaces.

**Website:** https://abuameerkhusraw.github.io/al-maktaba-al-basiqa/

## How it works

- `harvest/harvest.py` runs automatically every day in GitHub Actions. It collects book links from archive.org (the most-read books plus everything uploaded in the last 120 days), the archive.org collections in `data/archive-items.csv`, every upload of the archive.org accounts in `data/archive-accounts.csv` (e.g. @idara_ahl_e_sunnat, listed as its own source «دار اہل السنہ»), and the book websites (Dawat-e-Islami, Alahazrat Network, alahazrat.net, Ataunnabi, Aswaja Books, Kitabosunnat, Al-Arifeen, Islam the World Religion), and rebuilds the catalogue in `site/data/`. New books land in their subject and section automatically.
- **Languages:** each language has its own tab (Urdu, Arabic, English, Hindi). English and Hindi books come from Dawat-e-Islami's English and Hindi libraries, Alahazrat Network's English and Hindi books, and archive.org uploads in those languages with an Islamic subject. Uploads that attack Islam or belong to other religions are left out of the English and Hindi lists (`OFF_TOPIC` in `harvest/harvest.py`). In those two lists the author is shown as the source writes the name. English and Hindi uploads that name a Salafi publisher or translator (Darussalam, Dawood Raaz, …) are labelled Ahl-e-Hadith (`SALAFI`).
- **Darsiyat (درسیات):** madrasa syllabus books, with sub-sections by subject. A book is listed there when its source marks it (a Dars-e-Nizami collection with `darsiyat=1` in `data/archive-items.csv`, Kitabosunnat's "nisabi kutub" tag) or its title names Dars-e-Nizami or a syllabus text (`harvest/darsiyat.py`).
- **Islam the World Religion** (islamtheworldreligion.com/books.php) lists the books of Peer Saien Ghulam Rasool Qasmi's platform as PDF downloads, in Urdu, Arabic and English. The site names no author or school of thought; its books are labelled Ahl-e-Sunnat from their titles (Milad, Dalail al-Khayrat, «اہل سنت کی پہچان»).
- **Kitabosunnat** is an Ahl-e-Hadith library: its books take the author's school of thought from `data/authors.csv`; an unlisted author's book is labelled Ahl-e-Hadith from the site, and a classical or Ahl-e-Sunnat author's book there (usually that group's translation) is left unidentified.
- `site/` is the website, hosted free on GitHub Pages.
- Each book page has a comments and corrections box. Readers need no account: their notes go to a Google Form whose answers land in the owner's Google Sheet, and approved comments can be shown back on the page. Setup: [`FEEDBACK.md`](FEEDBACK.md).
- `data/authors.csv` is the list of authors: name variants, school of thought and year of death (Hijri). A book's school of thought and century are taken from this list. New authors are added to this file.
- A commentary (sharh) takes the commentator's school of thought, not the original author's. A translation with a named translator takes the translator's. `data/uploaders.csv` lists uploaders and channels, which are never shown as authors.
- Readers can save books to "My list" (kept only in their own browser), search inside a book's text (archive.org books with OCR) and install the site as an app on a phone or computer.

School-of-thought keys: `ahlesunnat` (Ahl-e-Sunnat, Barelvi), `mutaqaddimin` (classical scholars), `deobandi`, `ahlehadith`, `shia`, `other`.

## Roadmap

1. ✅ Site structure, and Urdu and Arabic Islamic books from archive.org
2. Complete author list (school of thought and year of death)
3. Other library websites and public Telegram channels
4. MCP connector and mobile app
