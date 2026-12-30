# GrihaPravesam · గృహప్రవేశం

A personalised Griha Pravesam invitation that works on phones.

1. A guest taps the link or scans the QR code on their poster. The film starts by itself; there is nothing to press.
2. A lamp is lit, Ganesha is drawn in light, a muggu draws itself and **the guest's name** is written on the ground.
3. The real house (from the Home 3D project) lights up floor by floor, and night turns to sunrise.
4. The timber gate slides open and the carved main door opens onto the invitation card: date, countdown, address, hosts, Directions, Save date and Replay.
5. **More details** opens the order of the day and the blessings with the family photo.
6. Guests can drag to look around, tap to throw petals, and switch day / evening and తెలుగు / English.
7. After the first visit, the invitation opens even without signal.

The previous invitation (the door and diya) is kept in `previous/`, and in full in the git branch `previous-door-invitation`.

There is no build step or server code. It is plain HTML, CSS and JS, and all artwork is original inline SVG.

## Pages

| Page | Who uses it | What it does |
|---|---|---|
| `index.html` | Guests | The film, then the invitation card and details. Reads the guest name from the link. Save date opens Google Calendar on Android, the Calendar "Add event" sheet on iPhone/iPad, and an .ics file on computers. |
| `card.html` | Guests | The guest's own poster, with the QR code made **tappable**: a pulsing ring, a tapping finger and a "Tap the QR" bubble show them where to tap, and the tap shows their invitation link with an **Open** button. The QR still scans as usual (and long-press → *Scan QR code* works too). The WhatsApp message links here. |
| `poster.html` | You (host) | Type a family name and get a **1080×1920 (9:16)** poster with their personal QR code, in **three looks taken from the film: Sunrise, The carved door, Lamps at night**. Share it directly to WhatsApp or Instagram, download it, or copy the link. **Batch posters**: paste a list of names and get every poster in one ZIP, plus a spreadsheet of links. |
| `config.html` | You (host) | Edit every line of text in **Telugu and English**, the date, map link and site link, the **order of the day**, the **blessings** (photo and messages), **music** and the default poster theme. Live phone preview; tap any text in it to jump to its box. |
| `admin.html` | You (host) | Dashboard showing how many invites you've prepared and shared, a countdown, and whether the site link and text are published. Also a searchable guest table with QR, name, language, time prepared, last shared and status. You can bulk-add guests, add notes, download QR codes, export to Excel (CSV), and back up or merge the list. |
| `config.js` | Published settings | What guests actually see. |

> The guest list is saved in the browser of the device where you prepare invites; nothing is uploaded. To combine lists from your phone and laptop, use **Admin → ⋯ → Back up** on one device and **Restore / merge** on the other.

## Setup (one time)

1. **Host the folder** anywhere static. The QR codes must point to a public address:
   - **GitHub Pages** (this repo, https://github.com/Naga2402/GrihaPravesh): Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)` → Save. After a minute the site is live at `https://naga2402.github.io/GrihaPravesh/`.
   - **Netlify Drop**: drag the project folder onto https://app.netlify.com/drop.
2. Open `https://your-site/config.html`, fill in the text, and set **Site link** to your public address (for GitHub Pages: `https://naga2402.github.io/GrihaPravesh/`).
3. Press **Export config.js**, replace `config.js` in the folder with the downloaded file, and redeploy.

   (Edits in the editor are saved on that device only, until you export and redeploy.)

## Sharing on the spot

Open `https://your-site/poster.html` on your phone, type the family name, choose తెలుగు or English and a theme, and tap **WhatsApp** or **Share poster**. The share sheet opens with the poster image and the invitation text; pick WhatsApp. (If WhatsApp drops the text, it is already copied, so just paste it.) **Copy link** copies the guest's link.

The WhatsApp message links straight to the film, so guests open it once. `card.html` (the poster with a tappable QR) still works for links already sent.

## Guest links

- `?k=…`: compact name (ASCII + Telugu, 1 byte per letter, keeps QR codes small), letters and digits only so WhatsApp never breaks the link
- `?u=…`: UTF-8 name for any other script, also letters and digits only
- `?n=…` / `?g=…`: the older formats, still understood
- `&t=m` / `&t=g`: the poster's theme (the film looks the same for every theme)
- `?to=Mr.%20Sudhakar%20and%20Family`: plain text; handy for typing by hand
- `&l=en` / `&l=te`: override the language for this guest

## Music

`assets/audio/griha-pravesam.mp3` is original music written for the film in raga Mohana, in the style of old Telugu devotional instrumentals: veena, violins, bansuri, dhol, mridangam, claps and strings at 137 beats a minute, all synthesised by `tools/music.py`. It follows the film and then repeats under the card. Phones block sound until a touch, so it starts with the guest's first touch.

To use another song, copy an MP3 into `assets/audio/`, add its file name to `assets/audio/tracks.json`, and pick it under **Edit text → Music**. It will loop, without following the film.

## Offline

`sw.js` caches the invitation, fonts and libraries after a guest's first visit, so it opens again without signal at the venue. It always fetches fresh files when online. After each deploy you can bump `VERSION` in `sw.js` to clear old copies.

## Fonts

- Telugu: **Ramaraja** (titles, names) and **Suravaram** (body)
- English: **Pinyon Script** and **Cormorant Garamond**
- Om: **Tiro Devanagari Sanskrit**

All are loaded from Google Fonts. The studio pages also use Tailwind CSS (Play CDN, with its reset disabled so it layers on top of `studio.css`).

## Test locally

On Windows, double-click **Open invitation.bat**. Opening `index.html` as a file shows only the card, because browsers do not load 3D scenes from a plain file.

```bash
python -m http.server 8123
```

Then open http://localhost:8123/poster.html. (Port 5173 is reserved by Windows on some machines, hence 8123.) QR codes will show a "local address" warning until the site link is set.

## Project layout

```
index.html          guest invitation (film, card, details)
poster.html         poster studio (single + batch ZIP)
config.html         text / date / schedule / blessings / music editor
admin.html          guest dashboard
config.js           published settings
sw.js               offline cache
assets/css/         film.css, studio.css, admin.css
assets/js/          core.js (links, fonts, guest list), film.js,
                    film-text.js (starting words of the film),
                    poster.js (canvas renderer), music.js, studio-*.js, admin.js, tw-config.js
assets/film/poster/  the house, photographed from the film for the posters and Admin
assets/audio/       film music, optional songs + tracks.json
assets/film/        the house, door, skies and Ganesha
tools/              how the house light and the music were made
previous/           the earlier door invitation
```
