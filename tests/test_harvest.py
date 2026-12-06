"""Regression tests for title classification, generic grouping and author matching."""
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "harvest"))

from classify import detect_fann, is_generic, transliterate_roman_urdu, work_key  # noqa: E402
from harvest import load_authors, match_author  # noqa: E402


class ClassificationTests(unittest.TestCase):
    def test_regression_titles(self):
        cases = {
            "Riaz Us Saliheen": "hadith",
            "Kashf al-Mahjoob": "tasawwuf",
            "Gulistan by Shaykh Saadi": "lugha",
            "مرآۃ المناجیح شرح مشکوٰۃ المصابیح": "sharh_hadith",
            "Hisn ul Hasin": "hadith",
            "Tafheem-ul-Bukhari Urdu Sharah Sahih al-Bukhari": "sharh_hadith",
        }
        for title, expected in cases.items():
            with self.subTest(title=title):
                self.assertEqual(detect_fann(title), expected)

    def test_archive_subject_is_used_when_title_is_uninformative(self):
        self.assertEqual(detect_fann("Untitled scan", "hadith collection"), "hadith")

    def test_generic_titles_are_not_grouped_but_volumes_are(self):
        for title in ("Collection", "Quran", "Holy Quran", "القرآن", "قرآن", "مجموع"):
            with self.subTest(title=title):
                self.assertTrue(is_generic(work_key(title)))
        self.assertEqual(work_key("Bahar e Shariat Jild 1"), work_key("Bahar e Shariat Jild 2"))

    def test_romanized_titles_are_rendered_in_urdu_script(self):
        self.assertEqual(transliterate_roman_urdu("Riaz Us Saliheen"), "ریاض الصالحین")
        self.assertTrue(transliterate_roman_urdu("Gulistan by Shaykh Saadi").startswith("گلستان شیخ سعدی"))


class AuthorMatchingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.authors = load_authors()

    def test_known_work_in_title_identifies_author(self):
        author = match_author("ISLAMIC-BOOKS-LIBRARY", "Tafsir e Naeemi", self.authors)
        self.assertIsNotNone(author)
        self.assertEqual(author["display"], "مفتی احمد یار خان نعیمی")
        self.assertEqual(author["maslak"], "ahlesunnat")

    def test_commentary_does_not_credit_original_author(self):
        author = match_author("unknown uploader", "شرح ریاض الصالحین", self.authors)
        self.assertIsNone(author)

    def test_jilani_transliteration_matches_known_uploader_alias(self):
        author = match_author("Shaykh Abdul Qadir Jilani", "Ghunyat al-Talibeen", self.authors)
        self.assertIsNotNone(author)
        self.assertEqual(author["display"], "شیخ عبد القادر جیلانی")
        self.assertEqual(author["maslak"], "mutaqaddimin")

    def test_m_awais_is_credited_only_for_identified_commentaries(self):
        author = match_author("M Awais Sultan", "SHARAH NOOR UL IZAH", self.authors)
        self.assertIsNotNone(author)
        self.assertEqual(author["display"], "ایم اویس سلطان")
        self.assertEqual(author["maslak"], "")
        self.assertIsNone(match_author("M Awais Sultan", "unrelated upload", self.authors))

    def test_ibn_khaldun_variant_matches_without_guessing_a_maslak(self):
        author = match_author("ALLAMAH IBN E KHALDUN (RA)", "Tareekh Ibn e Khaldoon", self.authors)
        self.assertIsNotNone(author)
        self.assertEqual(author["display"], "ابن خلدون")
        self.assertEqual(author["death"], "808")
        self.assertEqual(author["maslak"], "")


if __name__ == "__main__":
    unittest.main()
