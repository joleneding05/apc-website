# APC 2027 Website

Website for the AIESEC Asia Pacific Conference 2027 (Kuala Lumpur, 14-18 April 2027).
Plain HTML, CSS and JavaScript. No build step, no installs.

## What's in this folder
```
apc-website/
├── index.html       → Home
├── about.html       → About APC, AIESEC, Malaysia, committee
├── program.html     → Signature events, learning sessions, day-by-day
├── delegates.html   → Eligibility, fees, how to register, visa & entry guide
├── team.html        → Meet the organising committee
├── venue.html       → Venue, hotels, getting here, weather, packing
├── faq.html         → Expandable FAQ
├── css/style.css    → All styling (colours, layout, fonts)
├── js/config.js     → Settings: Google Sheet link, registration open date
├── js/script.js     → Countdown, delegate counter, mobile menu, Tepi chatbot
├── js/register.js   → The registration form (validation and sending)
├── google-apps-script/
│   ├── Code.gs      → Script you paste into Google Apps Script (saves rows to the Sheet)
│   └── SETUP.md     → Step-by-step guide to connect the form to a Sheet
├── assets/          → Put real photos and images here
└── README.md        → This file
```
Keep the `css/` and `js/` folders exactly as they are, or the pages will show unstyled.

## Open it in VS Code
1. Extract the zip, then **File > Open Folder** and choose `apc-website`.
2. Install the **Live Server** extension (by Ritwick Dey).
3. Right-click `index.html` > **Open with Live Server**. The browser refreshes every time you save.

## Finding what still needs confirming
Anything not yet confirmed by a department shows as a yellow dashed tag, for example **CONFIRM: exact dates**.
- In VS Code press **Ctrl+Shift+F** (Cmd+Shift+F on Mac) and search `class="confirm"` to list every one.
- When you get the real answer, replace the whole `<span class="confirm">…</span>` with the text.
- Do not launch until none are left.

Full list of what each department owes you: see `APC-Website-Content-Draft.md` (section 9).

## Things to change before launch
| What | Where |
|---|---|
| Real conference start date (set to 14 April 2027) | `js/script.js`, `CONFERENCE_START` |
| Registration open date/time | `js/config.js`, `REGISTRATION_OPENS` (also `REGISTRATION_OPENS_AT` in `Code.gs`) |
| Connect the form to Google Sheets | Follow `google-apps-script/SETUP.md`, then paste the URL into `js/config.js`, `SCRIPT_URL` |
| Hero photo | `css/style.css`, `.hero__photo`. Use `background-image: url('../assets/hero-photo.jpg'); background-size: cover; background-position: center;` |
| Tepi mascot artwork | Homepage "Meet Tepi" card (the SVG) and the chat button (`.tepi-bot` in the CSS) |
| Official SDG icons | Homepage, `sdg` section |
| Real testimonials | Homepage, `testimonials` section. Delete the section if you have none. |
| Privacy Policy link | `delegates.html`, the consent checkbox in the form |
| Google Maps | `venue.html`, the `map-embed` box |
| Tepi's answers | `js/script.js`, the `FAQ` list |
| Delegate counter | `js/script.js`, `DELEGATE_COUNT` and `COUNTRY_COUNT`. It stays hidden while `DELEGATE_COUNT` is 0. |

## How the countdown behaves
Before 1 Nov 2026 it counts down to registration opening. After that it switches by itself to counting down to the conference, and the "Notify Me" buttons change to "Register Now". Note: the "Notify Me" button currently just jumps to the registration section. If you want to collect emails before launch, add a small Google Form for that.

## Push to GitHub and host free with GitHub Pages
```bash
git init
git add .
git commit -m "APC 2027 website"
git branch -M main
git remote add origin <your-empty-github-repo-url>
git push -u origin main
```
Then on GitHub: **Settings > Pages**, choose the `main` branch and `/ (root)`, and Save. The site goes live at `https://<your-username>.github.io/<repo-name>/` within a minute or two.

## Notes
- The chatbot is rule-based, not AI, so it only says what you wrote in `FAQ`. Keep its answers in step with the pages.
- Visa rules change often. The Delegates page points to the official Malaysian Immigration Department rather than listing exemptions. Keep it that way unless Finance & Legalities confirms specifics.
- The mascot is the Malayan tapir, named Tepi.

## The registration form
The form on `delegates.html` is custom-built, has two steps (About you with a photo for the delegate tag, then Preferences), and saves every submission as a row in a Google Sheet (everything goes into one tab, so only share the Sheet with people who need it), through a small Google Apps Script. Setup is in `google-apps-script/SETUP.md`.
- Until 1 Nov 2026 the form is locked. Add `?test=1` to the address (`delegates.html?test=1`) to unlock it for testing. Delete test rows afterwards.
- If `SCRIPT_URL` in `js/config.js` is empty, the form says it isn't connected yet and saves nothing.
- Each delegate gets an ID like `APC27-0001`. Duplicate emails are refused.
- The homepage delegate counter reads live counts from the same script and stays hidden while the count is 0.
- If you add or rename a form field, update `js/register.js` and `Code.gs` too, then redeploy the script as a new version.

## Team page and merch
- **Team page (`team.html`):** shows the President, then each department with its Vice President and members. Each person shows their name, role and a Telegram link (the handles are public, so members may get unwanted messages: check everyone is happy with this). Emails are not published. Each person shows their initials until you add a photo: put `<img src="assets/team/name.jpg" alt="Name">` inside that person's `member__avatar` box and delete the `<span>`. Photos should be 600 x 600 px, JPG. Check each member agrees to being shown publicly.
- **Merch section (home page, `id="merch"`):** four placeholder cards. Fill in the product names and prices, replace each icon box with a product photo (800 x 800 px, JPG), and change the "Merch coming soon" button to a real link once Sales and Finance confirm how orders work.

## About page photo spots
Each place card on `about.html` has a grey photo box (`place-card__img`). Replace the icon with `<img src="assets/places/name.jpg" alt="Name of place">`. Use 800 x 500 px JPG files. The big box beside "A country of two halves" takes a 4:3 photo.

## Fonts
Body text uses **Lato**. Headings, buttons and numbers use **Sora**. The navigation bar and the big banners (home hero, page headers, "Welcome to Malaysia") keep **Inter**. To change them, edit `--font-body`, `--font-display` and `--font-banner` at the top of `css/style.css`, and the Google Fonts link in each page's `<head>`.

## Photos

Photos live in the `assets/` folder. Drop each file in with the exact name listed in `assets/README.md` and `assets-checklist.csv`, and it appears on the site automatically (no code edits). Missing photos fall back to coloured placeholders. File names are case-sensitive on GitHub Pages: use lowercase `.jpg`.

- Registration questions: see `delegates.html` (the form) and `google-apps-script/Code.gs`. The AIESEC email is each delegate's identifier.
- T-shirt size chart: put the image at `assets/merch/size-chart.png` (jpg or webp also work).

## Fonts and icons (privacy)

Fonts (Sora, Lato, Inter) and icons (Tabler) are hosted inside this project, in `assets/fonts/` and `css/fonts.css`. Visitors' browsers never contact Google or Cloudflare. If you add a new icon (`class="ti ti-something"`), the icon file has to be regenerated, so ask for help. Licences are in `assets/fonts/licenses/`.