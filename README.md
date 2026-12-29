# Anuj-weds-swati

A scrollable wedding invitation hosted on GitHub Pages:
https://anujsrivastava199701.github.io/Anuj-weds-swati/

It also has a "View as story" mode (top-left button) — a swipeable,
Instagram-Stories-style card deck (cover, invite, one card per day of
celebrations, RSVP nudge, thank-you) built from the same `DAYS`/`INFO`
settings as the main page, so there's nothing extra to maintain.

RSVPs (name + headcount) are saved to a private Google Sheet.

## 1. Fill in the details

Open `index.html` and edit the block under `/* Edit these details */`:

| Setting | What to put |
|---|---|
| `SHEET_URL` | The Apps Script web app link from step 2 (ends in `/exec`) |
| `PHONE` | WhatsApp number used as a backup, digits only, e.g. `91XXXXXXXXXX`. **This number is visible to anyone who opens the page**, so leave it `''` if you don't want it public |
| `PHOTOS` | Photo files added to the repo, e.g. `couple:'photos/couple.jpg'` |
| `INFO`, `DAYS` | Family lines, and each function's date, time, description, venue name and Google Maps share link (`venue`/`map` per entry in `DAYS` — each function can have its own venue). The countdown counts to the first function on the guest's invite |
| `INVITES` | Which functions each invite link shows |

## Invite links

Send each guest the link that fits them:

| Guest | Link |
|---|---|
| Full invite (Tilak, Haldi, Sangeet, Wedding) | https://anujsrivastava199701.github.io/Anuj-weds-swati/?c=f |
| Full invite, Delhi NCR guest (no stay question) | https://anujsrivastava199701.github.io/Anuj-weds-swati/?c=fn |
| Wedding only | https://anujsrivastava199701.github.io/Anuj-weds-swati/?c=w |
| Wedding only, Delhi NCR guest (no stay question) | https://anujsrivastava199701.github.io/Anuj-weds-swati/?c=wn |

A link with no `?c=` shows the full invite. Guests on the `f`/`w` links can still pick "Delhi NCR", which also hides the stay question. The Sheet records which link each guest used.
Which functions belong to each invite is set in `INVITES` in `index.html`; dates and times are in `DAYS`.

## 2. Connect the Google Sheet

1. Create a new Google Sheet (keep it **private**; don't share it with anyone who doesn't need it).
2. **Extensions > Apps Script**. Delete what's there and paste in all of `apps-script/Code.gs`. Save.
3. From the function dropdown pick **setup**, press **Run**, and allow the permissions. This creates the `RSVP` tab and a `Summary` tab with live headcount totals.
   - Google will warn "Google hasn't verified this app". That's normal for your own script: click **Advanced > Go to (project name) > Allow**.
   - Then pick **test** from the dropdown and press **Run**. The log at the bottom should say **PASSED**.
4. **Deploy > New deployment > Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Press **Deploy** and copy the web app URL.
5. Paste that URL into `SHEET_URL` in `index.html` and push.

"Anyone" only means anyone can *send* a reply. The script never returns sheet data, so nobody can read the list through it.
If you change `Code.gs` later, use **Deploy > Manage deployments > Edit > New version** so the URL stays the same.

## 3. Publish

Settings > Pages > Branch `main` / root. To test the WhatsApp preview, send the link to yourself. If an old preview shows, add `?v=2` to the end of the link.

## If something goes wrong

| What you see | What to do |
|---|---|
| `test` says FAILED | Run `setup` again, then `test` again |
| Guests see "Your reply was not saved" | Check `SHEET_URL` is the full link ending in `/exec`, and the deployment has access set to **Anyone** (not "Anyone with Google account") |
| Reply buttons show WhatsApp instead of "Send reply" | `SHEET_URL` is still empty in `index.html` |
| You edited `Code.gs` but nothing changed | Deploy > Manage deployments > Edit (pencil) > Version: **New version** > Deploy |
| Changes to `index.html` not showing on the site | Wait 1–2 minutes after pushing, then refresh |
| WhatsApp shows an old preview | Add `?v=2` (then `?v=3`...) to the end of the link |

Sending a test reply from your own phone is the best check: a new row should appear in the `RSVP` tab within a few seconds.

## Security notes

- The page is public static HTML. Anything you put in `index.html` (names, phone, venue) can be seen by anyone with the link. Never put passwords, API keys or private info in it.
- Guest replies only go to your private sheet. The web app validates and length-limits every field, blocks spreadsheet formula injection, ignores bots that fill a hidden field, and limits how many replies it accepts per minute and in total.
- The page sets a Content-Security-Policy that only lets it talk to Google Fonts and Google Apps Script, and asks search engines not to index it.
- Turn on two-factor authentication for both your GitHub and Google accounts. That protects the site and the sheet far more than anything in the code.
