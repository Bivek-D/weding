# Saving RSVPs and guests' notes in your Google Sheet

About 5 minutes, once. Until this is done, replies are only kept in files on your own computer, and an online
site will tell guests that their reply could not be saved.

1. Open https://sheets.new and give the sheet a name, for example "Wedding guests".
2. In the sheet, open **Extensions > Apps Script**. Delete what is there, paste in all of `docs/google-sheet.gs`, and save.
3. At the top, choose the function **setup** and press **Run**. Google asks for permission: it is your own script,
   so choose your account, then **Advanced > Go to (project name)**, and allow it.
4. The **Execution log** shows `Your SHEET_KEY is: ...`. Copy that key. Treat it like a password.
5. Press **Deploy > New deployment**, choose the type **Web app**, and set:
   - Execute as: **Me**
   - Who has access: **Anyone** (the key keeps strangers out)

   Press **Deploy** and copy the **Web app URL** (it ends in `/exec`).
6. Give the site both values:
   - online (for example Vercel): Project > Settings > Environment Variables, add `SHEET_URL` and `SHEET_KEY`, then redeploy
   - on your computer: put them in a file called `.env.local` next to `package.json`, then restart the site
     ```
     SHEET_URL=https://script.google.com/macros/s/.../exec
     SHEET_KEY=...
     ```
7. Send a test RSVP with a note, and look for it in the sheet and under the form on the page.

Never put the key in a file that goes to GitHub. `.env.local` is already left out.

## When the script changes

If you set this up before and `google-sheet.gs` is newer (hearts were added on 22 Dec 2026):

1. In Apps Script, replace everything with the new `google-sheet.gs` and save.
2. Run **setup** once more. It keeps your replies and your key, and adds what is new.
3. **Deploy > Manage deployments > pencil > Version: New version > Deploy**. The URL and key stay the same.

Until then the page works as before, only without the hearts.

## Using it

- **RSVP** tab: every reply. Add rows yourself for guests who phone.
- Notes appear on the page straight away. Untick **Show** to take one off (it goes within a minute or two); tick it to bring it back.
- **Hearts** column: how many hearts guests gave a note. The page counts them; no need to type there.
- **Totals** tab: how many people are coming.
- To share it with family, share the sheet as you would any other.
- To stop the emails, change `EMAIL_ME` to `false` in the script, then **Deploy > Manage deployments > Edit > New version**.
