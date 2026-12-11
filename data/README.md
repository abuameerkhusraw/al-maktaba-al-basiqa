# Data

`authors.csv` lists authors with name variants, school of thought (maslak) and Hijri year of death. A book takes its school of thought and century from its author here. Add new authors as new rows.

## corrections.csv
Approved fixes from readers' reports (the comments box on each book page, whose answers go to the
library's Google Sheet; see `FEEDBACK.md`). One row per archive.org identifier; fill only the
fields to change (`title`, `author`, `fann` key, `maslak` key). Applied at the next weekly build.

## titles-ur.csv
Checked Urdu names for books uploaded with Roman/English titles (`identifier,title_ur`).

## telegram.csv
Public Telegram channels whose book posts (PDF/Word/EPUB) are listed, read from the public preview
`https://t.me/s/<channel>`. The `maslak` column is a note only: a book gets a maslak from a matched
author, never from the channel. Groups and private channels have no public preview and cannot be listed.
