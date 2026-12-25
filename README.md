# GDG on Campus: Website and 3D Ticket Booking
---

An animated landing page for a GDG on Campus chapter, plus event ticket booking where students pick their exact seat in a 3D model of the auditorium.

> **Status:** the landing page and the 3D seat picker are built. Booked seats are fake data for now. Seat holding, payment, QR tickets and check-in are designed below but not built yet.

---

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Getting started](#getting-started)
4. [Project structure](#project-structure)
5. [System design](#system-design)
6. [Capacity and scaling](#capacity-and-scaling)
7. [Security](#security)
8. [Roadmap](#roadmap)

---

## Features

### Landing page (`/`)
| Section | Effect | How it is built |
|---|---|---|
| Preloader | The GDG `< >` logo pops in, a 0–100% counter runs, then "Enter" splits the logo apart and wipes the screen | GSAP timeline, SVG |
| Hero | Glossy 3D pills and brackets that float, follow the mouse and fly toward you as you scroll | React Three Fiber, GSAP ScrollTrigger (pin + scrub) |
| About | Each word lights up as you scroll | ScrollTrigger scrub on word spans |
| Stats | Numbers count up the first time they appear | ScrollTrigger `once` |
| Tech marquee | Two endless rows that speed up with scroll speed | `gsap.ticker` + Lenis velocity |
| Events | Vertical scroll moves cards sideways, with parallax numbers | Pinned horizontal scroll, `containerAnimation` |
| Call to action | A blue circle grows to fill the section, the title rises in letter by letter, and the button follows the cursor | `clip-path` scrub, SplitText |
| Always on screen | Nav that hides while scrolling down, Google-colour progress bar | Lenis direction, ScrollTrigger |

"I don't like animations" on the preloader skips the intro and turns off smooth scrolling.

### Ticket booking (`/book`)
- 200 theatre chairs in 10 curved, stepped rows (A–J) facing a stage and screen.
- All chairs render as **one instanced mesh** (one draw call), so it runs smoothly on phones.
- Hover a seat to highlight it. Click to select it, and the camera flies to the **view from that seat**.
- Price tiers: rows A–C ₹499, D–G ₹299, H–J ₹199. Up to 4 seats per booking.
- Drag to orbit and scroll to zoom. The camera can't go under the floor.

### Member portal (`/login`, `/dashboard`, `/admin`, `/team`)
Stored in **Cloud Firestore**, reached only by the server through the Firebase Admin SDK.

- **Anyone can sign up with Google.** They get a profile but are **not** club members: no task boards, not on the team page. Admins see them under **Sign-ups** (search, CSV download, "Make member").
- **Member accounts are created by admins**, with a random first password shown once. A member can also just use Google sign-in with the same email.
- **Profile pictures** can be uploaded (shrunk in the browser, stored in Firestore).
- **First sign in forces a password change.** Until they set their own password, every member page redirects to `/change-password`.
- **Members** edit their own profile: name, photo URL, bio, branch, year, phone, skills, GitHub, LinkedIn, website.
- **Admins** can add members, change designation, team, role (member/admin) and team-page order, hide someone from the team page, reset a password, remove a member from the website (blocks sign in, can be restored) and delete removed members permanently.
- **`/team`** is the public team page: active members with "show on team page" on, sorted by order.
- Safety:
  - Passwords hashed with bcrypt; signed, httpOnly, SameSite session cookie.
  - One connection gets 5 tries per email and 20 logins in total per 15 minutes (counters stored in Firestore). Signing out ends the account's sessions on every device.
  - Every page and server action re-checks the account and its permissions in the database, so removing someone or changing their role takes effect immediately. The club can never be left without an admin.
  - Injection: every input is validated with zod before it reaches the database, and IDs must look like real Firestore ids.
  - CSRF: server actions only accept requests from the site's own origin.
  - Security headers on every page (Content Security Policy, no framing, no MIME sniffing, HSTS in production). Member-only pages send `noindex`, and `robots.txt` keeps crawlers out of them.
- `/privacy` and `/terms` pages, linked from every footer and the login page. Set the club's contact email in `src/lib/site.ts`.

### Events and task boards (`/events`, `/admin/events`, `/events/[slug]/board`)
- **Admins create events** (type, date and time in India time, venue, summary, description, poster, registration link) and pick an **event lead**.
- **Draft** events are only visible to the team. **Published** ones appear on the public `/events` page; **Cancelled** ones stay listed with a badge.
- Every event has a **task board** (To do, Doing, Done). Admins and the event lead add tasks, assign them, set due dates and edit or delete them. Overdue tasks are marked in red.
- **Every signed-in member** can see every board. Members can move only the tasks assigned to them.
- Members see **My tasks** and **Upcoming events** on their profile page.

#### Setting it up
1. Copy `.env.example` to `.env.local` and fill in `SESSION_SECRET` and the Firestore settings (see below).
2. Create the first admin:
   ```bash
   npm run create-admin -- you@college.edu "Your Name"
   ```
    It prints a random first password once. Sign in at `/login` and set your own.
3. Add everyone else from `/admin`.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 16 (App Router), TypeScript | Static pages and API routes in one project, easy Vercel deploy |
| Styling | Tailwind CSS 4, Google Sans | Fast to build, Google look |
| Animation | GSAP 3 (ScrollTrigger, SplitText), `@gsap/react` | Industry standard for scroll animation. All plugins are free |
| Smooth scroll | Lenis | Smooth scrolling that stays in sync with ScrollTrigger |
| 3D | three.js, React Three Fiber, Drei | 3D written as React components |
| Data | Cloud Firestore (with vector search) | Accounts, events, tasks and AI search in one place |
| Sign-in | Firebase Authentication (Google) | One-tap Google accounts; the app keeps its own session |
| AI | Gemini API | The events assistant and embeddings |
| Booking backend *(planned)* | See System design | Not built yet |
| Payments *(planned)* | Razorpay | UPI and cards in India, simple webhooks |
| Email *(planned)* | Resend | Ticket emails with a QR code |
| Hosting | Vercel (frontend), Firebase (backend) | Free tiers cover a college event |

---

## Calendar

Every event has **Add to Google Calendar** and **.ics** buttons. `/calendar.ics` is a feed of all public events that calendar apps can subscribe to, and `/calendar` offers it to visitors. Set `NEXT_PUBLIC_SITE_URL` once the site is live so the subscribe buttons appear.

**Optional shared Google Calendar** that updates as soon as an event is saved:
1. In Google Calendar, create a calendar for the club. In its settings, turn on **Make available to public**.
2. Under **Share with specific people**, add the service account's email (the `client_email` in your key file) with **Make changes to events**.
3. Enable the **Google Calendar API** for your Firebase project at <https://console.cloud.google.com/apis/library/calendar-json.googleapis.com>.
4. Copy the **Calendar ID** (under *Integrate calendar*) into `GOOGLE_CALENDAR_ID`, restart, and press **Rebuild search and calendar** under Admin > Events.

## Community and Telegram bot

Put your Discord invite and bot username in `src/lib/site.ts`. Empty links stay hidden.

The bot answers `/events` and `/now` from the database, and other questions with the same AI assistant as `/ask`.
1. In Telegram, message **@BotFather**, send `/newbot`, and put the token in `TELEGRAM_BOT_TOKEN`.
2. Set `TELEGRAM_WEBHOOK_SECRET` to a long random string of letters and digits.
3. Try it on your computer with `npm run dev`, then `npm run telegram -- local` in a second terminal.
4. When the site is live with the same two settings: `npm run telegram -- connect https://your-site`.

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000
```

```bash
npm run build && npm start   # production build
npm run lint
npm test
```

The database tests are skipped unless a local Firestore emulator is available (needs Java and `firebase-tools`):

```bash
firebase emulators:exec --only firestore --project demo-local "npm test"
```

On Windows, if the emulator exits with "Unable to establish loopback connection", set `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/Users/Public` first.

Node 20 or newer is required.

### Editing content
All the text (college name, stats, events, the about statement, the next event) lives in **`src/lib/site.ts`**. You don't need to touch the components to change it.

---

## Deploying to Vercel

`vercel.json` runs the server in Mumbai (`bom1`), next to the database.

1. In Vercel, add the settings from `.env.local` under **Project > Settings > Environment Variables**, with two differences: leave out `GOOGLE_APPLICATION_CREDENTIALS`, and set `FIREBASE_SERVICE_ACCOUNT` to the whole contents of the key file. Use a new `SESSION_SECRET` for the live site.
2. Deploy, then set `NEXT_PUBLIC_SITE_URL` to the site's address and deploy again. `NEXT_PUBLIC_` values only take effect on a new deployment.
3. In Firebase, add the site's domain under **Authentication > Settings > Authorized domains**, or Google sign-in will fail there.
4. If you use the Telegram bot: `npm run telegram -- connect https://your-site`.

## Project structure

```
src
├── app
│   ├── layout.tsx            # fonts, metadata
│   ├── globals.css           # theme colours, glass buttons
│   ├── page.tsx              # landing page
│   └── book/page.tsx         # ticket booking page
├── components
│   ├── Landing.tsx           # puts the landing sections together
│   ├── SmoothScroll.tsx      # Lenis + GSAP ticker
│   ├── Preloader.tsx
│   ├── Hero.tsx / HeroScene.tsx   # title + 3D floating shapes
│   ├── Statement.tsx, Stats.tsx, Marquee.tsx, Events.tsx, CTA.tsx
│   ├── Chrome.tsx            # nav, progress bar, footer
│   ├── Logo.tsx              # GDG < > mark (SVG)
│   ├── SeatPicker.tsx        # 3D auditorium + booking panel
│   └── SeatPickerClient.tsx  # browser-only loader for WebGL
└── lib
    ├── gsap.ts               # registers plugins, shared scroll state
    └── site.ts               # all editable content
```

---

## Google sign-in and the AI assistant

**Firestore (the database)**
1. In the Firebase console: **Firestore Database > Create database**, standard edition, **production mode** (this blocks all direct browser access, which is what we want), in a region near you such as `asia-south1` (Mumbai).
2. **Project settings > Service accounts > Generate new private key**. This file is a **secret** with full access to your data: keep it outside this folder.
3. In `.env.local` set `GOOGLE_APPLICATION_CREDENTIALS` to the file's full path. On Vercel, set `FIREBASE_SERVICE_ACCOUNT` to the file's whole contents instead.

**Firebase (Google sign-in)**
1. Create a project at <https://console.firebase.google.com> and add a **Web app**.
2. **Authentication > Sign-in method**: enable **Google**.
3. **Authentication > Settings > Authorized domains**: add your site's domain (`localhost` for development).
4. Copy the web app's `apiKey`, `authDomain` and `projectId` into `.env.local`. Sign-in itself needs no secret.

**Assistant (`/ask`)**
1. Get a key at <https://aistudio.google.com/apikey> and set `GEMINI_API_KEY`.
2. As an admin, open **Admin > Events** and press **Rebuild search index**.
3. Optional, for larger numbers of events: create the vector index (needs the Google Cloud CLI). Without it, search compares events in memory.
   ```bash
   gcloud firestore indexes composite create --project=YOUR_PROJECT_ID --collection-group=eventVectors --query-scope=COLLECTION --field-config=field-path=embedding,vector-config='{"dimension":"768","flat":"{}"}'
   ```

A coordinator agent delegates to an events agent and a club agent (in parallel when useful). Their tools are read-only and see only public data. Each question has a budget of 8 model calls; limits are 10 questions per connection per 10 minutes and 500 per day for the whole site.

---

## Booking system design (planned)

### Architecture

```mermaid
flowchart LR
  U[Student browser] -->|static pages| V[Vercel CDN]
  U -->|Sign in with Google| A[Firebase Auth]
  U -->|live seat map: onSnapshot| F[(Firestore)]
  U -->|hold seats| H[Cloud Function: holdSeats]
  H -->|transaction| F
  U -->|pay| R[Razorpay Checkout]
  R -->|webhook: payment.captured| W[Cloud Function: confirmBooking]
  W -->|transaction: held → booked| F
  W --> E[Resend: email QR ticket]
  S[Scheduled function every minute] -->|release expired holds| F
  C[Volunteer check-in page] -->|scan QR, mark used| F
```

The browser **never writes seat status directly**. It reads seats live, but every change goes through a Cloud Function, so the rules can't be bypassed from DevTools.

### Data model (Firestore)

```
events/{eventId}
  name, date, venue, rows, seatsPerRow, priceTiers, salesOpenAt, salesCloseAt
  stats: { available, held, booked }          # maintained by functions

events/{eventId}/seats/{seatId}               # e.g. "C12", one document per seat
  row, col, tier, price
  status: "available" | "held" | "booked"
  heldBy: uid | null
  holdExpiresAt: timestamp | null
  bookingId: string | null

bookings/{bookingId}
  uid, eventId, seatIds[], amount
  status: "pending" | "paid" | "failed" | "refunded" | "expired"
  razorpayOrderId, razorpayPaymentId
  ticketCode                                   # random, put in the QR code
  checkedInAt: timestamp | null
  createdAt

users/{uid}
  name, email, college, rollNo
```

**Why one document per seat?** Firestore can sustain about **1 write per second on a single document**. If all seats lived in one document, everyone would fight over that one document during a booking rush. With one document per seat, writes are spread out, and two students only conflict when they pick the *same* seat, which is exactly the conflict we want to detect.

### Booking flow (no double booking)

```mermaid
sequenceDiagram
  participant S as Student
  participant H as holdSeats()
  participant DB as Firestore
  participant RP as Razorpay
  participant C as confirmBooking()

  S->>H: hold ["C11","C12"]
  H->>DB: transaction: read both seats
  alt any seat booked, or held by someone else and not expired
    H-->>S: 409 "Seat just got taken"
  else all free
    H->>DB: set status=held, heldBy=uid, holdExpiresAt=now+8min
    H->>DB: create booking (pending)
    H->>RP: create order (amount computed on the server)
    H-->>S: orderId
  end
  S->>RP: pay (UPI / card)
  RP->>C: webhook payment.captured (signed)
  C->>C: verify signature
  C->>DB: transaction: seats held by this booking → booked, booking → paid
  C-->>S: email QR ticket
```

Rules this flow enforces:
1. **Transactions** read and write the seats together. If two students click C12 at the same moment, Firestore retries one transaction, which then sees `held` and fails cleanly.
2. **Holds expire after 8 minutes.** A scheduled function frees expired holds every minute. The client also treats `held` with a past `holdExpiresAt` as available, so seats free up even between runs.
3. **The price is calculated on the server** from the seat tiers. The client's total is only for display.
4. **Payment is confirmed only by the signed Razorpay webhook**, never by the browser saying "it worked". The webhook is idempotent: if it arrives twice for the same payment, nothing happens the second time.
5. **Late payment edge case:** if payment succeeds after the hold expired and someone else took the seat, mark the booking `refunded` and refund automatically through Razorpay.
6. **Limits:** at most 4 seats per booking and 1 active hold per user.

### Check-in
Each ticket's QR code holds the random `ticketCode`, not personal data. The volunteer page (volunteers only, enforced with an Auth custom claim) scans it, looks up the booking and sets `checkedInAt` in a transaction, so the same ticket can't be scanned in twice.

---

## Capacity and scaling

These are **estimates** for planning. Check them against current Firebase, Vercel and Razorpay pricing and limits before the event.

### What one event looks like
| Item | Typical college event | Large event |
|---|---|---|
| Seats | 200–500 | 2,000 |
| Students opening the page in the first 10 minutes | 1,000–2,000 | 10,000 |
| Peak booking attempts | 20–50 per second | 200 per second |

### Where the limits are
| Part | Limit | Effect on us |
|---|---|---|
| Static pages on the Vercel CDN | Effectively unlimited for this traffic | The landing page and 3D scene are static files, so traffic spikes are absorbed by the CDN |
| 3D rendering | Runs on the student's device | 200–2,000 instanced chairs = 1 draw call. Fine on mid-range phones |
| Firestore concurrent listeners | Up to about 1,000,000 per database | 10,000 people watching the seat map live is well within this |
| Firestore writes per document | About 1 per second sustained | One document per seat, so only same-seat clashes compete, and those are supposed to fail |
| Firestore writes per database | Thousands per second | A booking rush is 2–3 writes per booking (seats + booking) |
| Cloud Functions | Auto-scale to many instances | Set `minInstances: 1` during ticket sales to avoid cold starts |

### Read cost (the part that actually matters)
Each viewer that opens the live seat map reads **every seat document once**, plus one read per seat change after that.

- 500 seats × 2,000 viewers = **1,000,000 reads** just to open the page.
- The Firebase free (Spark) plan allows about **50,000 reads per day**, so a real launch needs the **Blaze** (pay-as-you-go) plan. At current rates that is roughly a few US dollars for this traffic. Set a **budget alert**.

To cut reads by about 99%, add a **summary document**: a single `events/{id}/seatmap/summary` document holding a compact status string for every seat (for example `"AAAHBB..."`), updated by the functions. Viewers listen to that one document instead of hundreds. A 2,000-seat map is about 2 KB, well under Firestore's 1 MB document limit. Keep the per-seat documents for transactions.

### Handling the opening rush
- Open sales at a set time (`salesOpenAt`) and show a countdown, so traffic doesn't hit before you're ready.
- Optional **queue**: when holds per second go over a threshold, put new visitors in a short virtual waiting room (a Firestore counter plus a client-side countdown).
- Rate limit `holdSeats` per user (for example 5 calls per minute) with Firebase App Check, to block bots.

### Performance targets
| Metric | Target |
|---|---|
| Landing page Largest Contentful Paint | < 2.5 s on 4G |
| 3D seat map interactive | < 3 s on a mid-range phone |
| Frame rate while orbiting | 60 fps desktop, 30+ fps phones (`dpr` capped at 1.5) |
| Hold response (click → seat turns blue) | < 500 ms |

---

## Security

- **Firestore rules:** clients can only *read* events and seats, and only read their *own* bookings and user document. All writes go through Cloud Functions using the Admin SDK.
- **Auth:** Google sign-in. Optionally restrict to the college email domain in `holdSeats`.
- **Payments:** verify the Razorpay webhook signature with the secret, which is kept in Firebase Secret Manager and never sent to the client.
- **App Check** on functions to block scripted abuse.
- **No personal data in QR codes or URLs.** The QR code holds only a random ticket code.
- **Secrets:** `.env.local` is git-ignored. Never commit Razorpay or Firebase service-account keys.

---

## Roadmap

- [x] Animated landing page
- [x] 3D auditorium with instanced chairs, hover, select and view-from-seat
- [x] Firebase Auth (Google sign-in)
- [x] AI events assistant with vector search
- [ ] Firestore seat data and the live seat map
- [ ] `holdSeats` function with transactions and hold expiry
- [ ] Razorpay order and webhook → `confirmBooking`
- [ ] QR ticket email (Resend)
- [ ] Volunteer check-in scanner
- [ ] Admin page: create events, set the seat layout and prices, export attendees
- [ ] Accessibility: a 2D list view of seats for screen readers and keyboard users
- [ ] Real chair and hall models (GLB from Blender)

---

*Built by the GDG on Campus team. This is a community project, not an official Google product.*

## RSVP, check-in and certificates

- People sign in and press **I'm going** on an event page. Set **Seats** on the event to cap it; extra people join a waitlist and move up when someone cancels. An event with an outside **Registration link** uses that link instead.
- Each place has a QR code. The event lead or an admin scans it with any phone camera (signed in to the site) and presses **Check in**. They can also check people in from **Task board > Attendees and feedback**. Check-in opens a day before the event.
- After the event, people who checked in get a certificate page (Print > Save as PDF) and can leave a rating and comment.

## Announcements and reminders

Both channels are optional.

- **Telegram:** people send the bot `/subscribe`. Run `npm run telegram -- connect <site>` again after updating, so the new commands appear in the menu.
- **Discord:** create a webhook for a channel and set `DISCORD_WEBHOOK_URL`.

A new event is announced the first time it is published. Day-before reminders are sent by a daily Vercel cron job (`vercel.json`, 18:00 India time), which needs `CRON_SECRET`.

## After the event, projects and points

- Add a recap, slides, recording and photo links under **After the event** on the edit page. The AI assistant can answer from the recap.
- **Projects** (`/projects`): members' posts appear at once; other sign-ups wait for an admin's approval.
- **Leaderboard** (`/leaderboard`): points come from check-ins and projects. People only appear if they turn it on.

## Paid events (Razorpay)

Set a **Price** on an event and people pay before they get a ticket. A seat is held for 15 minutes while they pay.

1. Create a Razorpay account and switch to **Test Mode**.
2. Generate API keys and set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Add a webhook to `<site>/api/razorpay` with a secret of your choosing (`RAZORPAY_WEBHOOK_SECRET`) and the events `payment.captured`, `order.paid` and `refund.processed`.
4. Keep **Payments Capture** on Automatic (the default).
5. Redeploy, then pay with Razorpay's test cards or UPI ids. No real money moves.

Refunds are made in the Razorpay dashboard. A full refund removes the person's ticket automatically. Events with payments can't be deleted, only cancelled.

Going live needs Razorpay's KYC and live keys. Vercel's free Hobby plan is for non-commercial use, so check it before taking real money.

## Organiser tools

- **Sign-up questions and teams:** set them on the event form. Teammates join with a 6-character code.
- **Door:** open the event's attendee list, then "Scan tickets with camera". "Download CSV" is there too (contact details are included for admins only).
- **Insights:** `/admin/insights` shows sign-ups, turnout, ratings and money collected.
- **Certificates:** anyone can check one at `/verify`.

## Email (optional)

Confirmations, waitlist updates and day-before reminders go out through [Brevo](https://www.brevo.com). Verify a sender
address there, then set `BREVO_API_KEY` and `EMAIL_FROM`. Without both, no email is sent. Reminders also need `CRON_SECRET`.

## Swag store

`/store` sells club merchandise through the same Razorpay keys as paid events. Add items under **Admin > Store**
(sizes and stock as `S:10, M:15`). Buyers get a pickup code; mark the order collected when you hand it over.
Unpaid orders hold stock for 15 minutes. Refunds are made in the Razorpay dashboard and return the stock.

## More features

- **Join a team** (`/apply`): signed-in non-members apply; accept or reject under Admin > Applications.
- **Member prices and coupons:** set a member price on an event or store item; make codes under Admin > Content.
- **Sponsors and resources** (`/sponsors`, `/resources`): managed under Admin > Content.
- **Pickup scanning:** Admin > Store > Scan pickups reads the QR code on a buyer's order.
- **Forgot password:** appears on the sign-in page once Brevo email and `NEXT_PUBLIC_SITE_URL` are set.
- **Activity** (Admin > Activity): who changed members, events, store items and content.
- **Contact and delivery pages:** set `contactEmail` and `contactPhone` in `src/lib/site.ts`.

## Community features

- **Announcements** (`/announcements`), **polls** (`/polls`) and **talk proposals** (`/propose`): managed under Admin > Community.
- **Volunteer shifts:** linked from each upcoming event; admins and the event lead add them.
- **Gallery** (`/gallery`): the photo links saved on events.
- **Receipts:** linked from the profile and store orders. They are payment receipts, not tax invoices.
- **Home screen app:** the site can be installed from the browser menu.

## More features

- **On-duty list:** Attendees page > On-duty list. Printable list of who was checked in, with roll numbers from their profiles.
- **LinkedIn:** certificate holders get an "Add to LinkedIn" button.
- **Photo upload:** on an event's admin page. Photos are shrunk in the browser and stored in Firestore.
- **Find a team** (`/teams`), **study tracks** (`/learn`, managed under Admin > Community) and **live questions** (linked from an event around the day it runs).
- **Money** (Admin > Money): spending and sponsor money, recorded by hand.

- **Team certificates:** on an event's volunteers page, after it ends.
- **Duplicate event:** on an event's admin page. Makes a draft a week later.
- **Message attendees:** on the attendees page. Needs the email settings.
- **Yearly report** (Admin > Report) and **equipment lending** (Admin > Equipment).
- **AI feedback summary:** on the attendees page once there are three comments. Needs the Gemini key.
- **Assistant:** also answers about announcements, shared resources and study track names.

## Running the site

- **Menu and pages:** **Admin > Setup** turns pages on and off.
- **Setup checklist:** the same page lists what is still missing.
- **Backup:** download from the same page, about once a month. Restore with `node --env-file=.env.local scripts/restore.ts <file> --live`. Passwords are not in the file.
- **Weekly backup by email:** set `BACKUP_EMAIL` and `BACKUP_PASSWORD` (12+ characters) with the Brevo settings and `CRON_SECRET`. The file is encrypted and leaves out uploaded pictures. Restore it the same way, with `BACKUP_PASSWORD` set. Without the password it cannot be opened.
- **Error alerts:** errors are listed on the same page. To be told about them, set `ALERT_WEBHOOK_URL` (a private Discord or Slack channel), or `ALERT_EMAIL` with the Brevo settings. At most 20 alerts a day.

## Sharing and sign-up

- Shared event links show a preview (poster, date, place). Event pages have **Share** and **Copy invite**.
- **Sign-up opens:** an optional time on an event. Signed-in people can ask to be emailed; the daily job sends it, so it can arrive up to a day later.
- People on a waitlist see their position, organisers see who didn't come, and past events can be searched.

## Accounts and photos

- **Admin > Setup > Send test email** checks that Brevo works.
- Members can download their data or delete their own account from their profile. Payment and store records are kept.
- Sign-up has a "don't post photos of me" tick. Organisers see it on the attendee list; respecting it is up to whoever takes and posts photos.

## Stage screen

`/events/<event>/stage` is a full-screen page for the projector: countdown timer, big message, slides, spinning wheel, random teams, scoreboard, sound effects with confetti, music and QR codes. Organisers also get the attendee names for the wheel and teams. What's typed there is saved in that browser only.

Music uses the services' own players. Spotify's personal plans are not licensed for public performance, so check your college's rules.

## Seats and festivals

- **Reserved seats** are blocked for everyone. **Front rows** can cost extra on paid events.
- **Team seats:** at free events, whoever starts a team can keep seats side by side. Unclaimed ones open to everyone a day before.
- **Room clashes:** the event's admin page warns when another event uses the same room name at the same time.
- **Offline ticket:** viewing a ticket saves it on the phone at `/offline/ticket.html`. Signing out removes it.

- **Seat choice:** on an event, pick the kind of place and tick "Let people choose their seat". People choose on the event page, see the view from it, and the count of free seats updates live.
- **Festival themes:** Christmas (15 Dec to 1 Jan), Pongal (12 to 17 Jan) and Onam (10 days before Thiruvonam to 3 days after) switch on by themselves. Visitors can turn them off. Preview any day with `?season=christmas`, `pongal` or `onam`. Onam dates are listed in `src/lib/season.ts`; check them each year.

## Contributors

Thanks to everyone who has helped build this site.

<a href="https://github.com/Chetan-Kumar-G/GDG-AVV-CHENNAI/graphs/contributors">
  <img src="https://contrib-circles.vercel.app/Chetan-Kumar-G/GDG-AVV-CHENNAI?padding=16&borders=none&transparent=true" alt="GDG on Campus site contributors">
</a>

![Repository activity](https://repobeats.axiom.co/api/embed/19aa148468bfa9af569b1ead6ec3e1033d3f5187.svg "Repobeats analytics image")
