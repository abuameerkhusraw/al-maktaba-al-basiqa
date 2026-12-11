# Comments and mistake reports

Every book page has a **comments and corrections** box. Readers do not need any account: the site
sends each note to a Google Form, and the form's answers are saved in the owner's Google Sheet.
The box, the "Report a mistake" button and the footer link stay hidden until the form is set up below.

## 1. Create the form (once)

Create a Google Form with exactly these five **Short answer** questions, in this order
(make question 4 a **Paragraph**), and turn off "Collect email addresses" and any sign-in requirement:

1. Book ID
2. Book details
3. Type
4. Comment
5. Name

Then: **Responses → Link to Sheets** (new spreadsheet).

## 2. Connect it to the site

In the form: **⋮ → Get pre-filled link**, type `1`, `2`, `3`, `4`, `5` in the five questions,
press **Get link** and copy it. Its `entry.NNNN=1` … `entry.NNNN=5` parts give the five entry numbers.
Put them, and the form address ending in `/formResponse`, into `FEEDBACK` at the top of `site/app.js`.

## 3. Show approved comments on the book page (optional)

Nothing a reader sends appears on the site until the owner approves it.

1. In the responses sheet, add a column after **Name** headed `Approve`; type `ہاں` in it for each
   comment that may be shown.
2. Add a new tab named `Public` and put this in cell A1 (change the tab name in quotes if the
   responses tab has another name):
   `=QUERY('Form Responses 1'!A:G,"select A,B,D,E,F where G = 'ہاں'",1)`
3. **File → Share → Publish to web**, choose the `Public` tab and **Comma-separated values (.csv)**,
   press Publish and copy the link into `FEEDBACK.list` in `site/app.js`.

Only the `Public` tab is published, so unapproved notes and the book-details column stay private.

## Applying corrections

A reader's correction (wrong subject, author, title or school of thought) is fixed by adding a row to
`data/corrections.csv`; it takes effect at the next weekly build.
