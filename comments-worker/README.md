# Comments service (Cloudflare Worker + D1)

No-sign-up comments for Al-Maktaba al-Basiqa and the Ahl-e-Sunnat Video Library.
The first comment from a browser gets the next number (#1, #2, ...), which is the commenter's name on both sites.
The widget both sites load is `site/comments.js` (copied as `comments.js` in the video library repo).

## Deploy again (Windows, PowerShell)

```powershell
cd $env:USERPROFILE
git clone https://github.com/abuameerkhusraw/al-maktaba-al-basiqa
cd al-maktaba-al-basiqa\comments-worker
npm install
npx wrangler login                     # Cloudflare opens in the browser: press Allow
npx wrangler deploy                    # prints https://basiqa-comments.<subdomain>.workers.dev
```

Live at https://basiqa-comments.abuameerkhusraw.workers.dev (D1 database `basiqa-comments`, id in `wrangler.toml`). To redeploy after a change, only `npx wrangler deploy` is needed.

Check: open `https://basiqa-comments.<subdomain>.workers.dev/api/comments.json` — it should show `{"generated":…,"commenters":0,"count":0,"comments":[]}`.

## API

- `POST /api/comments` — add a comment: `{token?, site: "maktaba"|"videos", page, title, url, answers, mistake, body, t, website}`
- `GET /api/comments?site=&page=` — comments on one page
- `GET /api/comments.json` — all comments, newest first (`?since=ISO time&until=&site=&mistakes=1&limit=`), used for the daily 8 PM report
- `GET /api/me?token=` — a commenter's number and tags

Spam protection: hidden robot field, at least 3 seconds on the form, 1,500 characters and 2 links at most,
4 comments per 10 minutes and 25 per day from one connection, no repeated comment.
To hide a comment: in the Cloudflare dashboard D1 console run `UPDATE comments SET status = 'hidden' WHERE id = N;`

## Scholars' section (علماء کا حصہ)

Books whose maslak is Deobandi, Ahl-e-Hadith, Shia, Qadiani, non-Muslim or other sects are kept out
of the public book lists. The build (`harvest/harvest.py` + `harvest/seal.mjs`) seals them in
`site/data/ulama-<lang>.json` with the Worker's public key (`/api/ulama/pubkey`, made on first use
and kept in D1). Only the Worker can open that key, and only for a signed-in scholar.

Sign-up asks for name, madrasa, board, year of completing Dars-e-Nizami, optional sanad/roll number,
and a confirmation that the applicant is a Sunni aalim. Tanzeem ul Madaris Ahl-e-Sunnat, Kanz ul
Madaris and "another Sunni madrasa/board" are let in at once; boards such as Wifaq ul Madaris,
Salafi, Shia, Rabita, Minhaj / Nizam ul Madaris are refused. Nobody checks by hand, so false details
cannot be caught.

Until this Worker version is deployed, the build finds no key and nothing is hidden.

See who signed up (D1 console):

    SELECT id, username, name, madrasa, board, board_other, year, sanad, status, created FROM ulama ORDER BY id DESC;

Block someone: `UPDATE ulama SET status='blocked' WHERE id=N;`
