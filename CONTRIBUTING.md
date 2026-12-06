# Contributing / تعاون

Thank you for helping improve Al-Maktaba al-Basiqa.

## Add or correct an author

Add a single row to [`data/authors.csv`](data/authors.csv); no Python code change is needed for ordinary author additions. Keep the existing columns and separate name/work variants with `|`:

`variants,display,maslak,death_hijri,works`

- Include well-attested Urdu, Arabic and English/transliteration name variants where available.
- Use only a school-of-thought (`maslak`) label that is widely known and verifiable. Leave it empty when uncertain.
- Enter a Hijri death year only when verified; otherwise leave it empty.
- Add distinctive known work titles where they can safely identify the author when an uploader name is used as the creator.
- Avoid duplicate variants and overly generic work titles.

ہر مصنف کے لیے `data/authors.csv` میں ایک نئی سطر کافی ہے۔ مسلک صرف معتبر اور قابلِ تصدیق معلومات کی بنیاد پر لکھیں؛ شک ہو تو خانہ خالی چھوڑیں۔ وفات کا ہجری سال بھی تصدیق کے بغیر شامل نہ کریں۔

## Tests

Run the standard-library regression tests with:

```sh
python -m unittest discover -s tests -v
```

For an end-to-end harvest smoke test, use small limits:

```sh
MAX_UR=800 MAX_AR=800 python harvest/harvest.py
```

The harvest requires access to archive.org and writes generated files under `site/data/`; do not commit that generated directory.
