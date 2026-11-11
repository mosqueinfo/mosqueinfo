# Mosque Info

A mobile-first web app (installable) listing mosques with azan and jamat times, a Google map,
events, moderated discussion and committee logins. English and Urdu.

It runs in **demo mode** (sample mosques, data kept only in your browser) until you fill in `config.js`.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell |
| `config.js` | **Your settings**: Supabase URL and key, Google Maps key, site URL |
| `i18n.js` | All English and Urdu text (Urdu needs a native review) |
| `data.js` | Data layer: demo data, or Supabase when configured |
| `map.js` | Google map (created once per visit), or a drawn demo map |
| `app.js` | Screens: Home timetable, Map, Mosque page, Committee admin, Share, QR poster |
| `community.js` | Reviews (stars + facility questions), photos, update-times-from-photo, freshness, committee inbox |
| `mosqueinfo-phase2.sql` | Database for reviews, photos, timetable suggestions and photo storage |
| `supabase/functions/read-timetable` | AI timetable reader (server function) |
| `account.js` | Sign-in, Account screen, follow and reminders, settings (Hanafi/Shafi'i, method), committee requests, super admin |
| `extras.js` | Eid namaz times, Privacy and Terms pages, Delete my account, super admin quick-add and CSV import |
| `tv.js` | Mosque TV screen (`/tv/<mosque>`): clock, Hijri date, times, next-jamat countdown, announcements, QR |
| `volunteer.js` | Volunteer applications, the Google mosque worklist, and the super admin's Volunteers tab |
| `mosqueinfo-phase5.sql` | Database for volunteers and the worklist |
| `mosqueinfo-phase4.sql` | Database for Eid times, a 3rd Jumu'ah jamat and account deletion |
| `mosqueinfo-phase3.sql` | Database for accounts, follows, reminders, notifications, committee requests, trips |
| `supabase/functions/notify` | Sends Firebase push notifications (updates, jamat reminders, trip check-ins); run every 5 minutes |
| `journey.js` | Journey planner: routes, mosques along the way coloured by prayer period, stops sent to Google Maps |
| `styles.css` | Look and feel |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Installable app and offline support |
| `_redirects` | Makes share links like `/m/masjid-e-noor` work (Cloudflare Pages / Netlify) |

## Going live

1. **Database** – run `mosqueinfo-schema.sql` in Supabase → SQL Editor.
2. **Supabase settings**
   - Sign-ins are set up in step 6 below (users sign in to follow mosques; committees ask for access and you approve).
   - Copy Project URL and the anon / publishable key into `config.js`.
     Never put the `service_role` key in this app.
3. **Google Maps** – in Google Cloud, enable **Maps JavaScript API**, **Routes API** and **Places API (New)**, create a key, then:
   - Application restriction: Websites → `https://yourdomain/*`
   - API restriction: only those three APIs
   - Journey planner usage per trip: 1 route request, up to 4 "search along route" requests for Google-listed mosques,
     and place-search suggestions while typing. India pricing has large free monthly allowances; check the current price list.
   - Set a budget alert and a daily quota cap.
   Put the key in `config.js`.
4. **Domain** – set `SITE_URL` in `config.js` (used in WhatsApp shares and QR posters).
5. **Hosting** – upload this folder to Cloudflare Pages or Netlify (free, static, no build step).
   Both read `_redirects` automatically.

6. **Accounts, follows and notifications** – see the next section.

## Accounts, roles and notifications (phase 3)

**Who sees what**
- **Visitors** use everything without signing in (times, map, journey, reviews).
- **Users** sign in (Google or a code sent to their email) to follow mosques, get jamat reminders and updates,
  and keep their settings (Hanafi/Shafi'i Asr, calculation method, reminder time) on every phone.
- **Committee members** sign in the same way, then press *Request committee access*: name, email, mobile number,
  role, the mosque (or a new one with its location) and the undertaking. You approve it; they then see **Committee** for that mosque.
  A mosque can have several committee members.
- **Super admin** (you) gets the *Super admin* screen: approve or reject requests (with a reason), verify or suspend
  mosques, add or remove committee members by email, remove abusive ratings, add mosques.

**Setup**
1. Run `mosqueinfo-phase3.sql` in the SQL Editor (after phase 1 and 2).
2. Supabase → Authentication → Sign In / Providers:
   - **Email**: on, with "Allow new users to sign up" on. Under Email Templates → *Magic Link*, make sure the email
     shows `{{ .Token }}` so people get a 6-digit code.
   - **Google**: on. Create an OAuth client in Google Cloud (Web application), add the redirect URL Supabase shows,
     and paste the client ID and secret.
   - URL Configuration → Site URL = your domain.
3. Make yourself super admin after signing in once:
   ```sql
   insert into public.app_admins (user_id) select id from auth.users where email = 'you@gmail.com';
   ```
4. **Firebase Cloud Messaging** (use a *new* Firebase project, not the ERP one):
   - console.firebase.google.com → Add project → Project settings → *Your apps* → add a **Web app**; copy
     `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId` into `FIREBASE` in `config.js`.
   - Project settings → Cloud Messaging → *Web Push certificates* → Generate key pair → copy into `vapidKey`.
   - Project settings → Service accounts → *Generate new private key* (a JSON file). Keep it secret:
     ```
     supabase secrets set FIREBASE_SERVICE_ACCOUNT="$(cat service-account.json)"
     supabase secrets set CRON_SECRET=any-long-random-text
     supabase functions deploy notify --no-verify-jwt
     ```
   - Turn on the `pg_cron` and `pg_net` extensions (Database → Extensions), then run the `cron.schedule` block at
     the end of `mosqueinfo-phase3.sql` with your project URL and CRON_SECRET filled in. It calls `notify` every 5 minutes.
5. On iPhone, notifications work only after the user adds the site to the Home Screen (iOS 16.4+). Android and desktop work in the browser.

**What gets sent**
- A committee changes times → followers with "time changes" on get *New namaz times* (once per save).
- A new event or announcement → followers with "events" on.
- Jamat reminders → X minutes before the chosen prayers at followed mosques.
- Trip check-in → about 10 minutes after the planned leave time at each stop: *Back on the road? Tap to update your next stops.*

## Adding mosques by SQL (optional)

You can do all of this from the Super admin screen; SQL is handy for bulk imports.

```sql

-- add a mosque (status 'verified' makes it public)
insert into public.mosques (slug, name_en, name_ur, area_en, lat, lng, google_place_id, status)
values ('masjid-e-noor', 'Masjid-e-Noor', 'مسجدِ نور', 'Electronic City Phase 1', 12.8452, 77.6602, null, 'verified');

-- link a committee login (create the user in Authentication > Users first)
insert into public.mosque_admins (user_id, mosque_id)
select u.id, m.id from auth.users u, public.mosques m
where u.email = 'committee@example.com' and m.slug = 'masjid-e-noor';
```

The committee then signs in, opens **Committee**, enters the namaz times and they appear for everyone.

## Reviews, photos and timetable photos

1. Run `mosqueinfo-phase2.sql` in the SQL Editor (after the first script). It creates the tables, the private
   `mosque-photos` storage bucket and its access rules.
2. Deploy the AI timetable reader (needs the Supabase CLI and a Gemini API key from aistudio.google.com → Get API key;
   create it in a Google Cloud project with billing on, so photos aren't used for training and limits are higher):
   ```
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set GEMINI_API_KEY=AIza...
   supabase functions deploy read-timetable --no-verify-jwt
   ```
   Optional secrets: `OCR_MODEL` (default `gemini-flash-latest`; set a fixed model name if you want results that don't change when Google updates the alias), `OCR_HOURLY_PER_IP` (20), `OCR_DAILY_TOTAL` (500).
   Each photo read is one AI request; the daily cap protects your bill.

How it works:
- Visitors rate their visit (stars) and answer yes/no facility questions. Stars and answers count immediately (one review
  per phone per mosque). Written text and photos are shown only after the committee approves them.
- A facility (parking, women's section, wheelchair access…) is shown when the committee set it, or when at least 2 visitors
  said yes and yes-answers are at least twice the no-answers. The map filter chips use this.
- Times show how fresh they are: green up to 14 days, amber up to 45 days, red after that.
- A visitor at the mosque photographs the timetable board → the AI reads it → the visitor checks and sends it → the committee
  sees the photo with old and new times side by side in **Inbox** and accepts, edits or rejects it.
- Committees can use **Read times from a photo of the board** to fill the whole times form in one go, then press Save.

## Journey planner

Map → blue directions button (or "Journey" on a mosque card). Choose From / To, Car / Two-wheeler / Walk and a leave time.
Each route is coloured by the prayer period you will be in along the way (calculated times, Karachi method, Hanafi Asr).
Mosques within the chosen distance of the route are listed by prayer period with your arrival time. Registered mosques
use their own azan and jamat times (and their `timezone` column); Google-listed mosques are marked "estimated".
Add up to 8 mosques as stops (Google Maps allows 10 stops including start and end); later arrival times include the stop
time and any wait for a jamat that is close. "Start in Google Maps" opens the trip with those stops.

Prayer periods use each user's own settings (calculation method and Asr) from Account → Settings.

### Live trip (after "Start in Google Maps")

Stops take time, so the plan drifts. The app keeps the trip and re-checks it:
- **With the app open**, it follows the phone's position: arriving within 250 m of a stop marks *You are here*; moving
  500 m away marks it done. Otherwise the user taps *I'm here* / *Leaving now*.
- Arrival times for the remaining stops and the destination are recalculated from the real time and position.
  The header shows *On time* or *Running 40 min late*.
- If a stop now falls in a different prayer (planned for Dhuhr, now Asr) or its jamat will be missed, it turns amber,
  the phone vibrates, and the app suggests another mosque further along that still fits the planned prayer: **Swap** or **Keep**.
- Google Maps cannot be updated from outside, so after a swap the user taps **Reopen in Google Maps** (remaining stops only).
- **With the app closed**, the server sends *Back on the road?* about 10 minutes after each planned stop; tapping it opens the updated trip.
- A blue *Trip in progress* bar on the map brings the trip back; *End trip* clears it.

## Before launch (phase 4)

1. Run `mosqueinfo-phase4.sql` in the SQL Editor (after phases 1–3). All four scripts have been run end to end on
   PostgreSQL 16, with checks of who can write what, Eid notifications and account deletion.
2. Redeploy `notify` (it now sends Eid updates and deletes timetable-request addresses after 30 days).
3. In `config.js` set `CONTACT_EMAIL` and `OPERATOR_NAME`; they appear on the Privacy and Terms pages.
   Have both pages read by a lawyer before launch. Put the Privacy page link (`/#privacy`) in the Google sign-in
   consent screen (Google Cloud → OAuth consent screen) and later in the Play Store listing.

### Filling the app before launch (super admin)
- **At the mosque**: Super admin → Mosques → *Add mosque* → *Use my current location* → Add. The app opens the new
  mosque's times straight away: *Read times from a photo of the board*, check, *Save times*, then *Add next mosque*.
  About 2 minutes per mosque.
- **From a spreadsheet**: Super admin → Mosques → *Import CSV*. Download the template, fill one row per mosque
  (only `name_en`, `lat`, `lng` are required; times as `17:45` or `5:45 PM`), and import. Rows with problems are listed and skipped.

### Eid and Jumu'ah
- Committees add Eid times under Committee → Times → *Eid namaz*: which Eid, date, up to 4 jamats, place and a note.
  If the date moves after the moon sighting they edit it, and followers are notified.
- From 10 days before an Eid: a banner on the List screen, an *Eid namaz* chip on the map and an Eid page listing every
  mosque by its first jamat. From 30 days before, the mosque page shows its Eid card.
- Jumu'ah can have up to 3 jamats (the 3rd field is under the times grid).

### Account deletion
Account → *Delete my account* removes the sign-in, follows, reminders and settings. Times a committee member entered stay.

## Volunteers (phase 5)

1. Run `mosqueinfo-phase5.sql` after phases 1–4 (tested on PostgreSQL 16 together with the others).
2. In Google Cloud, the same Maps key also needs **Places API (New)** enabled (it already is if you followed step 3 of
   *Going live*). Each worklist search is one *Nearby Search* request returning up to 20 mosques.

How it works:
- A signed-in user taps **Become a volunteer** in Account (name, mobile, area, undertaking). You approve or reject
  them in Super admin → **Volunteers**; you can pause a volunteer later.
- A volunteer opens **Volunteer worklist**, presses *Find mosques near me* (1, 2 or 5 km) and sees Google's mosques
  that are not on Mosque Info yet, nearest first. *I'll visit* reserves a mosque for 2 days so two people don't go
  to the same one. At the mosque: *I'm here: add times* → photograph the board (the AI fills the times) → *Send for checking*.
  They can also mark a place *Not a mosque* or *Closed*.
- Entries stay hidden. In Super admin → Volunteers you see each entry with its times and a Google Maps link:
  **Verify and publish**, **Fix times**, or **Reject** (the mosque goes back on the worklist).
- Google's terms allow keeping only place IDs, so the worklist stores Google place IDs and our visit status; names and
  locations are fetched from Google on the volunteer's phone each time.

Spreadsheet alternative: OpenStreetMap data may be exported. At overpass-turbo.eu run
```
[out:csv(::lat,::lon,name,"name:ur","addr:street","addr:suburb";true;",")][timeout:90];
area["name"="Bengaluru"]["boundary"="administrative"]->.a;
nwr["amenity"="place_of_worship"]["religion"="muslim"](area.a);
out center;
```
then Export → raw data, and open the CSV in Excel (credit: © OpenStreetMap contributors).

## Mosque TV screen

Each mosque has a full-screen page for a TV in the mosque: `https://yourdomain/tv/<mosque-slug>`.
Committee → **Details** → *Mosque TV screen* builds the link with these options (all optional in the link):
`lang=both|en|ur`, `theme=auto|light|dark` (auto: light by day, dark from Maghrib to sunrise), `alert=0|3|5|10` (full-screen countdown minutes before jamat),
`silence=0` (hide the "switch off your phones" line), `hijri=-2..2` (days, to match the local moon sighting), `sun=0` (hide the Today strip), `fast=ramadan|always|off`, `arch=wide|framed|niche` (arch style, wide is the default).

The screen shows five prayer arches (Fajr, Dhuhr or Jumu'ah, Asr, Maghrib, Isha) and a **Today** panel calculated for the
mosque's location (Karachi method, Hanafi): Sunrise, Ishraq (20 minutes after sunrise), Jumu'ah times, Sunset, Awwabin
(after Maghrib until Isha azan) and the three Makruh times (20 minutes after sunrise, about 10 minutes before Zawal,
20 minutes before sunset); the Makruh box turns red during a Makruh time. In Ramadan (by the Hijri date, with the
adjustment above) a Sehri/Iftar box with a live countdown appears at the top of the panel; `fast=always` shows Sehri
and Iftar every day, `fast=off` hides them. `sun=0` hides the panel. Azan, the countdown before jamat and "Jamat in
progress" appear as a card over the blurred screen. Have a local scholar confirm the Ishraq/Makruh margins.

What it shows: live clock in the mosque's time zone, Gregorian and Hijri date, today's azan and jamat (Jumu'ah on Fridays,
2nd/3rd jamats), sunrise, the next jamat with a countdown, a full-screen countdown just before jamat, a quiet
"Jamat in progress" screen for about 12 minutes, an azan banner for 3 minutes, and a scrolling line of announcements,
events, Eid times and scheduled time changes, plus a QR code to the mosque's page.
It refreshes itself every 15 minutes, keeps the screen awake where the browser allows, shifts a few pixels every
3 minutes to avoid screen burn-in, and keeps showing saved times if the internet drops.
Works on landscape and portrait screens. Any smart TV browser, Android TV box or Fire TV Stick will do;
for a TV that must start the page by itself after a power cut, use a kiosk browser app (for example Fully Kiosk Browser)
with this link as its start page.

## Look and feel

The interface follows Google Maps' current design (Google Material 3) so it feels familiar:
- **Font**: Google Sans, self-hosted in `fonts/` (released by Google under the SIL Open Font License, see `fonts/OFL.txt`);
  Urdu uses Noto Naskh Arabic.
- **Icons**: Google's Material Symbols (Apache 2.0), drawn inline so they work offline.
- **Colours**: Google's Material 3 palette (blue `#0b57d0`, light-blue tonal buttons, green for the next jamat).
- **Layout**: white pill search bar with account avatar, elevated chips with icons, round layers button, square-cornered
  location and directions buttons, 28px-rounded bottom sheet, and a Material 3 bottom bar with a pill behind the active tab.
Mosque pins stay green (selected = red pin) so our mosques stand out from Google's grey mosque icons.
No Google logo or name is used as our own branding.

## Demo accounts

In demo mode, Account shows one-tap sign-ins: `aisha@demo.in` (user), `noor@demo.in`, `quba@demo.in`,
`bilal@demo.in` (committee; Bilal's mosque awaits verification) and `admin@demo.in` (super admin);
`zaid@demo.in` and `imran@demo.in` are volunteers and `farhan@demo.in` has asked to become one.
The journey's live trip has *Drive 1 hour* and *+20 min delay* buttons to simulate the road.
The demo has sample Eid ul-Adha times 6 days ahead at four mosques, only so the Eid screens can be seen.

## Not built yet

Ramadan mode (sehri/iftar, Taraweeh), Play Store app, usage numbers for committees, saved trips, server-side comment rate limiting.

### Sehri and Iftar every day
- The TV screen shows the Sehri/Iftar box every day by default (setting `fast`: always | ramadan | off). In Ramadan the box is labelled "Ramadan · Day N".
- On phones, the map card shows a one-line Sehri/Iftar strip, and the mosque page's Times tab shows Sehri/Iftar with a countdown, sunrise, Ishraq, sunset, Awwabin and the Makruh windows, calculated for the mosque's location.

### My masjid card and home TV
- People can follow many masjids but have one "My masjid" (kept on the device, key `mf_home`). The first masjid followed becomes My masjid; it can be changed with "Change" on the Following tab or "Make this my masjid" in a masjid's follow settings. Unfollowing it passes the role to another followed masjid.
- The Following tab shows the My masjid card at the top (live clock, next jamat, the five jamat times as small arches, Sehri/Iftar; dark after Maghrib), then the table of all followed masjids.
- **Full screen** opens the same TV screen on the phone (`/tv/<slug>?home=1`): upright on a phone held normally, the TV layout when turned sideways. Tap to show Back and Full screen; the QR code is hidden in this mode.
- **Show on TV** gives the link with steps for a smart TV browser, Chromecast/Google TV (cast the phone screen) or a laptop over HDMI.
- On screens wider than 16:9 the TV layout is kept at 16:9 and centred.

## Phones: installed app (PWA) on iOS and Android
| Topic | How it works |
|---|---|
| Install | Android: the browser's install prompt is offered from a banner on the list and a card on Account. iPhone/iPad: the same places open "Add to Home Screen" steps. Both hide once installed. |
| Icons | `icons/` has PNG icons (192/512), maskable icons for Android, `apple-touch-icon.png` (180) for iOS and a monochrome notification badge. `splash/` has iPhone/iPad launch screens. |
| Opening | The installed app opens on Following when a My masjid is set, otherwise on the map. Home-screen shortcuts (Android long-press): My masjid on screen, Following, Map. |
| Notifications | Android: works in the browser and the installed app. iPhone/iPad: only from the installed app on iOS 16.4+; the app explains this and shows the install steps. |
| iPhone storage | Safari and the installed app keep separate storage, so sign-in brings follows and My masjid across (My masjid is saved in the profile settings). |
| Full screen | The TV screen's Full screen button is hidden on iPhone (not supported there); the installed app is already full screen. On Android it hides the status bar. |
| TV Today strip | Sunrise, Ishraq, Jumuah, Sunset and Awwabin always show (Sunset also appears as Iftar in the green box). |
| Safe areas | Notch and home bar are respected everywhere, including the TV screen held sideways; the status bar colour follows the TV screen. |
| Staying fresh | When the app returns to the front after 20 minutes or on a new day, times reload (the TV screen reloads at the new day). |
| Forms | Fields use 16px text on phones so iPhone does not zoom in. |

## Project folder
| Path | What it is |
|---|---|
| `index.html`, `*.js`, `styles.css` | The app (no build step) |
| `manifest.webmanifest`, `sw.js`, `pwa.js`, `icons/`, `splash/` | Installed-app (PWA) support for iOS and Android |
| `fonts/` | Google Sans, self-hosted (OFL) |
| `mosqueinfo-*.sql` | Database scripts, run in order: schema, phase2 … phase5 |
| `supabase/functions/` | Server functions: `read-timetable` (Gemini) and `notify` (Firebase) |
| `tests/` | Headless-Chrome tests; see `tests/README.md` |

## Phase 6: anyone can add a mosque from the map
| Step | What happens |
|---|---|
| Setup | Run `mosqueinfo-phase6.sql` in the SQL Editor after phases 1–5, then redeploy the `notify` function (it now also alerts super admins). |
| On the map | Tap a Google mosque that isn't on Mosque Info: the sheet shows its name with **Add this mosque**, **I'm on its committee** and directions. |
| Any signed-in user | Confirms the name and area; the mosque is saved as *pending* (hidden from everyone else) and they can fill in its times straight away. Limit: 10 a day per person. |
| Super admin | Gets a notification (push + in-app). **Super admin → Approvals** lists new mosques with their times: *Verify and publish*, *Fix times* or *Reject*. A super admin's own additions go live at once. |
| Duplicates | A mosque already added (by anyone) can't be added twice; the user is told it is waiting for approval. |
| After approval | The person who added it gets a push notification, an in-app notice and an email ("Your mosque is now on Mosque Info"), and starts following the mosque. |
| Email setup | Supabase Edge Functions can't use SMTP, so these emails go through an HTTPS email API: **Zoho CPaaS (ZeptoMail)** with secrets `ZEPTO_TOKEN` (and `ZEPTO_API` if not on Zoho India), or **Brevo** with `BREVO_API_KEY`. Either way add `MAIL_FROM` (a verified sender) and optionally `MAIL_FROM_NAME`. Without them, push and in-app notices still work. |

## Map: mapped vs not-yet-mapped mosques
| Marker | Meaning |
|---|---|
| Green dome (big green pin when selected) | On Mosque Info, with checked times |
| Small red drop | A mosque on Google that isn't on Mosque Info yet; tap it to add it |

Whenever the map stops moving (zoom 12 or closer), the app asks Google (Places API New, *Nearby Search*) for up to 20 mosques around the centre of the screen and draws the ones not already on Mosque Info (matched by Google place ID, or within 60 m). Each view is searched once per visit, with at most 120 searches per visit. Google's own grey place-of-worship icons are hidden so mosques don't appear twice. Nearby Search is a "Pro" Places service: in India the first 35,000 searches a month are free; the daily quota on Places API (New) is the safety cap.

### Search covers Google too
Searching (e.g. "Camp Belgaum" or "Noorani Masjid") lists matching mosques on Mosque Info first (green, with the next jamat) and then Google's mosques that aren't on Mosque Info yet (red, "tap to add"). Area names are searched as "mosques in <area>"; mosque names prefer results near the map. Uses Places API (New) *Text Search* (India: 35,000 free a month). Filters such as Women's section only apply to Mosque Info mosques.

## Phase 7 – sign-in screen with 4-digit codes, passwords and Google

1. Run `mosqueinfo-phase7.sql` in the SQL Editor.
2. Edge Functions → Deploy a new function named `email-code` with `supabase/functions/email-code/index.ts`. Turn **Verify JWT off**.
   It uses the same mail secrets as `notify` (ZEPTO_TOKEN, MAIL_FROM, MAIL_FROM_NAME). Optional: CODE_PEPPER (any long random text), SITE_URL.
3. Codes are 4 digits, last 10 minutes, allow 5 wrong tries, 1 code a minute and 5 an hour per email.
4. Google sign-in: create an OAuth client in Google Cloud, turn on Google in Supabase → Authentication → Sign In / Providers,
   then set `GOOGLE_LOGIN: true` in `config.js`.

## Phase 8 – super admin console (/admin)

1. Run `mosqueinfo-phase8.sql` in the SQL Editor (after phase 7).
2. Open `https://mosqueinfo.zeoez.io/admin/` and sign in with a super admin account.
   Dashboard, approvals (new mosques and committee requests), mosques (edit, suspend, delete, committee),
   committees, users (search, block, make super admin, delete), volunteers and reviews.

## Phase 9 – times check-up, Janazah notices, Ramadan mode

1. Run `mosqueinfo-phase9.sql` in the SQL Editor (after phase 8).
2. Redeploy the `notify` edge function with the new `supabase/functions/notify/index.ts`.
3. Committees: Times tab shows "Are these times still right?" after 14 days; the notify job also nudges them after 25 days
   (daytime, at most every 10 days). Events tab has the Janazah notice; the new Ramadan tab holds Taraweeh, Khatm, Itikaf and nights.
4. Users: Account → Ramadan alerts (Sehri reminder, Iftar alert) for their My masjid.
5. Preview Ramadan mode any time with `?ramadan=1` (lasts until that browser tab is closed).
