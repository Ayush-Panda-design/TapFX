# TapFX: dynamic QR code platform

A full-stack QR code SaaS (brand name and tagline live in `src/lib/brand.ts`).

**What it does**

- **Free public generator** with live preview: Website, Text, WiFi, Contact (vCard), Email, SMS, Phone, Location.
- **Custom designs**: dot patterns (square, rounded, circle, **heart**, diamond), corner styles, colours, logo, export as SVG or PNG (up to 4096px).
- **Scan check**: every design is decoded with ZXing in the browser as you edit; unreliable designs are flagged before you print.
- **Dynamic QR codes**: the code encodes a short link (`/r/AbC1234`) that redirects, so the destination can be edited after printing, paused or deleted.
- **Scan analytics**: scans per day, unique scanners, countries, devices, OS, browsers, referrers. Bots and link-preview crawlers are filtered out.
- **Accounts**: log in with a **6-digit code sent by email** (no passwords; the first login creates the account). Contact number saved with every account. **Three roles**: admin, client, customer, each with its own area (`/admin`, `/client`, `/dashboard`). Admins are the emails in `ADMIN_EMAILS` and also need an **authenticator app** code. Only the admin creates client logins.
- **Email**: in development, emails are printed to the server console (no provider needed). In production set `RESEND_API_KEY` and `EMAIL_FROM` (Resend free tier; verify a sending domain first).
- **Online ordering** (`/order` → `/checkout`): choose a card, add its details and delivery address, pay online with **Razorpay Payment Links** (UPI, cards, net banking on Razorpay's own page). Prices always come from `src/lib/catalog.ts` on the server. A paid order is recorded **exactly once** (a conditional update, keyed by the Razorpay link, and a unique payment id), whether the customer returns to the site, the webhook arrives, or both. Customers follow their orders at `/orders` (status, tracking, design approval for Magic cards); the admin gets an email and a "new orders" alert, and updates status, courier and tracking at `/admin/orders`. Every status change emails the customer.
- **Payments setup**: set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`, and in the Razorpay dashboard add a webhook to `<APP_URL>/api/payments/razorpay/webhook` for the event `payment_link.paid`. Without keys, local and preview sites use a **built-in test gateway** (`/pay/test/...`, no money moves); the live site refuses checkout until keys are set.
- **Google sign-in setup** (optional): in Google Cloud Console create an OAuth client of type *Web application*, add the redirect URL `<APP_URL>/api/auth/google/callback` (and `http://localhost:3000/api/auth/google/callback` for local work), then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Without them the "Continue with Google" button is hidden. Google only proves the email: the account, its role and the admin authenticator step are the same as with the emailed code (`src/lib/sign-in.ts`). Preview links work only if their address is added to the OAuth client.
- **TapFX cards** (dynamic QR service, guide page 23): every printed card has a serial number (`TFX-M-000101`; C Common, M Master, G Magic, D Menu, B Business, V Vehicle) and a random 8-character short link, `/c/{code}` (`/v/{code}` for vehicle cards). The QR and the NFC chip hold that link; where it opens is saved in the `cards` table, so it can change without reprinting. A tap on an active card sends the phone straight to its link (302, never cached) and records the scan; a card nobody owns shows "Log in to activate", a stopped card shows "This card is not active" with a support contact. At `/admin/cards` the admin finds any card by serial number, changes its link, stops and restarts it, and sees its scans and full change history.
- **Card generator** (`/admin/generate`, guide page 24): choose the card type, Single or Bulk (up to 500), the card design and the QR design (Square, Rounded or Dots; black, navy, TapFX blue or another dark colour; optional TapFX or customer logo in the centre), with a live preview of the printed card. Generate gives the batch its serial numbers and short links, then offers a **print-ready PDF** (one page per card at finished size plus 3 mm bleed, TrimBox and BleedBox set, QR in vectors, serial under the QR) and the **NFC link list (CSV)**. From a paid order (`/admin/generate?order=…`) the form is filled in from the order and the cards belong to the customer, already active. Colours too light to scan are refused, the design is decode-tested on a sample card before any serial is used, and every QR in a PDF is decoded before the file is made. Templates, with the measured position of each design's QR area, are in `src/lib/cards/templates.ts`; the layout (`layout.ts`) is drawn by both the preview (`preview.ts`) and the PDF (`pdf.ts`, pdf-lib and sharp). The artwork today is the product images; replace them with the original print files for production runs.
- **Transfers and activation** (`/admin/transfer`, guide pages 5 and 25): the admin moves cards by serial number (single serials, lists, or ranges such as `TFX-M-000101 to TFX-M-000150`) to a **client** or straight to a **customer** email, with the contact number, date and sale amount saved on the transfer. Every unsold card has a one-time **activation code** (8 characters, no look-alike letters) for the card pack; the transfer offers the codes as a CSV. A client (`/client`) sees only the cards transferred to them and prepares each card's link; they cannot see other cards or users, prices, or the generator. A customer taps the card, sees "Log in to activate", logs in with their own email and enters the code: the card moves to them (`/my-cards`), the client's editing ends, and the prepared link goes live. Wrong codes are counted and the card locks after 10; the admin can make a new code. The full history (created, transferred, link changes, activated) stays on the admin card page.
- **My Cards and the multi-link page** (guide pages 26 to 29): `/my-cards` lists the owner's cards (serial, type, what it opens, scans; tiles for cards, scans today and this month), and `/my-cards/{serial}` shows one card with Download QR, its single link and its activity (today, 7 days, 30 days, recent scans by phone type, most tapped links). Master and Magic cards can open a **multi-link page** at `/p/{code}`: logo (cropped in the browser, re-encoded to WebP on the server), cover picture, name, short line, about, Light, Dark, own or logo-based colours with a readability check, list or icon grid, pill, rounded or square, filled or outline, five fonts, and links that can be added, reordered, switched off, highlighted or deleted. The editor (`src/components/link-page/`) has Design, Links and a live preview that is the public page itself; visitors see only what was **published**. Links are typed per platform (`src/lib/pages/platforms.ts`) and only ever become https, call, email or UPI links; a pasted link is recognised. Who may edit is decided inside every query (`canEditCard` in `src/lib/pages/service.ts`): the owner, the card's client until activation, and the admin; a client's published page goes live when the customer activates the card. Saving one link instead makes the card open that link; the page is kept and can be switched back. Taps on the page's buttons are counted by `sendBeacon` (`/p/{code}/tap`), without slowing the buttons down. Paid Master and Magic orders get their page made from the order when the cards are generated. The admin can hide or add platforms and replace their icons at `/admin/platforms`, and switch off "Powered by TapFX" per page. Platform logos come from Simple Icons (CC0) and generic icons from Lucide (ISC), copied into `src/components/link-page/icons.tsx`; logos are shown only in black or white, and the admin can replace them with the official files.
- **Reports, sales and expenses** (guide page 30): the admin dashboard (`/admin`) shows, for any month, cards generated, cards sold, active users (card owners with a scan in the last 30 days), scans by people, total sales, the month's sales, expenses and profit, a six-month sales and expenses chart, the most scanned cards and the scan rate (scans ÷ active cards over a day, a week and 30 days). `/admin/sales` lists every line behind the totals: paid online orders on the day they were paid, refunds taken off on the day the order was marked Refunded, and transfers with a sale amount on their date, plus the expenses the admin enters (date, category, amount, note); profit is sales minus expenses. `/admin/users` shows each person's cards, scans in 30 days, last scan and status; `/admin/cards` adds scans and filters by type, client and status. Each screen downloads as CSV for Excel (money out is negative, so the amount column sums to the profit). The counting rules are in `src/lib/reports/sales.ts` and the queries in `src/lib/reports/queries.ts`; months follow India time.
- **Free digital menu and business card** (guide pages 14 to 19): anyone signed in can make a free photo menu (`/my-cards/new/menu`: name, contact, up to 12 menu photos in order, made smaller in the browser and re-encoded to WebP on the server) or a business card (`/my-cards/new/business`: photo, name, business, about, contact number, email). Each is a card of its own (`origin` "free", serial D or B) with its short link and QR at once: the ready screen has Download QR (PNG, or SVG for printing), Copy link, Open and Order printed card. Guests scan the QR and see the menu pages to zoom and scroll, or the profile with Save contact, Call, WhatsApp and Email; a menu switched off shows "This menu is not available" with the contact. Editing later keeps the same QR (`/my-cards/{serial}/edit`; colours and more buttons in the full editor). A printed card order can name one of the customer's menus or profiles, and the admin downloads the print PDF from the order (as many copies as ordered, all with that card's QR); for an order without one, the admin makes the card. The printed designs are drawn in `src/lib/cards/layout.ts`: the purple Menu Card (logo and name, "Order now", the QR on white, table number; the admin can number the copies "Table 01", "Table 02"…) and the business card (TapFX front, then name, job title, phone, email, website and "Scan to save contact"; 85.6 × 54 mm with 3 mm bleed). The admin dashboard counts free cards apart from generated ones.
- **AI features and subscription** (guide pages 10, 11, 16, 20 and 21): the AI only ever writes a draft that a person edits; nothing is posted by itself.
  - **Review help** (Master and Magic): when a guest taps "Write a Google review" on the card's page, `/p/{code}/review` asks what was good and what could be better (Service, Quality, Price, Staff, Cleanliness, Waiting time) and an optional line, writes a short draft, then **Copy and open Google** or **Write it myself**. The guest always picks the stars on Google. The prompts forbid star ratings, gifts or discounts, staff names and wording set by the business; Magic cards write in English or Hindi.
  - **AI tools** (`/my-cards/ai`): the reply helper (paste a review, choose its stars and Friendly or Formal, edit and copy the reply) and the business's instructions (type of business, tone, words to avoid, language, and a switch for the guest helper).
  - **Smart menu** (`/my-cards/{serial}/menu-items`, menu plan): AI reads a menu photo into items (name, price, category, veg), writes one-line descriptions, translates to Hindi and suggests "Goes well with"; the owner edits prices, sold out and veg marks, adds a photo, ingredients, allergens, spice, labels, sizes and extras to any dish, puts dishes in order, picks one of six colour themes and four layouts, and publishes. Guests get categories, search (ingredients too), a veg filter and a language choice, and open a dish for its large photo and details. The owner's card page lists the most opened dishes. When the plan ends the same QR shows the photo menu again.
  - **Plans** (`/my-cards/subscription`): Master cards get 2 free AI months and Magic cards 3, from activation; then the "AI review plan" covers all the owner's Master and Magic cards, and the "Smart menu plan" their menus. Plans are bought as orders (same Razorpay checkout and `markPaid`), a new period starts when the current one ends, and cancelling or refunding the order ends it. Without a plan AI locks and the cards keep working. Prices and free months are in `src/lib/catalog.ts` (placeholders).
  - **Behind the scenes** (`src/lib/ai/`): AI runs only on the server: Google Gemini (`gemini-helium`, `gemini.ts`) with `GEMINI_API_KEY`, or Claude (`claude-opus-5-6`, `provider.ts`) with only `ANTHROPIC_API_KEY`. Both give structured answers that are checked again, and Gemini is told not to keep the texts (`store: false`). Every call checks the card, its plan, the admin's switch and the card's daily limit (India midnight); rude words in what guests type and in every answer are blocked and logged. The log keeps tokens and cost, never the text. `/admin/ai` checks the key, switches each feature off or on, sets its daily limit and shows usage and cost. If AI fails, the screens say so and offer to do it by hand. Without a key, local and preview sites use a **test AI** with sample answers; the live site shows AI as unavailable.
  - **Reminders**: `/api/cron/ai-reminders` (Vercel Cron, daily at 09:00 India time, `vercel.json`) emails owners 14 and 3 days before the free months end, once each. It needs `CRON_SECRET` (16+ characters) in Vercel. Subscription payments count in the sales report as their own lines, without cards.
- Plan limits for QR codes live in `src/lib/limits.ts`.

## Run it locally

Requires Node 20+ (tested on Node 24) and Docker Desktop (for the local PostgreSQL database).

```powershell
npm install
npm run db:up                     # starts PostgreSQL in Docker on port 5433
copy .env.example .env.local      # then edit IP_HASH_SALT to a long random string
npm run db:migrate                # creates the tables
npm run dev                       # http://localhost:3000
```

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server / production build / serve the build |
| `npm test` | Unit and round-trip tests (renders every design and decodes it with ZXing) |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations (uses `DATABASE_URL`) |
| `npm run db:up` / `db:down` | Start / stop the local PostgreSQL container |

## Architecture

```
src/
  app/
    page.tsx              public generator + marketing
    (auth)/               login (email code), admin security step, account details, server actions
    admin/  client/       role areas (dashboard/ is the customer area)
    dashboard/            list, create, edit + analytics, pause/delete (all owner-scoped)
    r/[code]/route.ts     THE HOT PATH: lookup -> 302 redirect -> log scan after response
    report/               public abuse reporting
    proxy.ts              optimistic auth redirect (real checks are in requireUser)
  components/qr/          designer UI (live preview, scan check, export)
  lib/qr/                 pure QR engine: content payloads, renderer, styles (shared client + server)
  lib/                    session + roles, login codes, authenticator codes, rate limiter, analytics, UA parser, safe-url
  db/                     Drizzle schema + client (PostgreSQL)
```

Design decisions worth knowing:

- **The QR renderer is one pure function** (`renderSvg`), so the preview, the download and the dashboard thumbnails are always identical.
- **Redirects are 302 + `no-store`** so edits apply instantly and browsers never cache a stale destination. Scan logging runs in `after()` and can never delay or break a redirect.
- **Cache Components is enabled** (Next 16). Anything reading cookies or the database sits under `<Suspense>`; session checks call `connection()`.
- **PostgreSQL via Drizzle**: Docker locally; a hosted database (e.g. Neon) for the test and live sites, with only `DATABASE_URL` changing. Timestamps are stored as epoch milliseconds.

## Security (implemented)

- Login codes: 6 digits, 10 minutes, single use, at most 5 tries, and only valid in the browser that asked (tied to an httpOnly cookie). Only a keyed hash is stored. Login and sign-up are one step, so nobody can find out which emails have accounts.
- Roles are checked on the server in every page and action (`requireRole`), not only by hiding links; another role is sent back to its own area. Admin rights come only from `ADMIN_EMAILS`, so a database edit can't make an admin.
- Admin second step: RFC 6238 authenticator codes, each accepted once; admin sessions last 12 hours and are not extended. Lost phone: `npm run admin:reset-2fa -- <email>`.
- Sessions: 256-bit random token in an `httpOnly`, `SameSite=Lax` (`Secure` in production) cookie; only its SHA-256 is stored.
- Every query for user data is scoped by `user_id` (verified: another account gets "not found").
- All input validated with Zod on the server; SVG output only ever contains validated hex colours and `data:` image logos.
- Rate limits (DB-backed, atomic): code requests (per IP and per email), code checks, authenticator checks, QR creation, abuse reports.
- Destinations: only `http(s)`, no embedded credentials, no loops to our own `/r/` links, and no private/internal addresses in production.
- Analytics privacy: raw IPs are never stored; a salted, daily-rotating hash gives unique counts.
- Headers: CSP, HSTS (prod), `X-Frame-Options`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP.

## Deploying for free

1. **Database (Neon or any PostgreSQL)**: create a database (one for the test site, one for the live site), set `DATABASE_URL=postgresql://...?sslmode=require`, and run `npm run db:migrate` once against it.
2. **Hosting**: deploy to Vercel (set `APP_URL` to your real URL and a strong `IP_HASH_SALT`). **Vercel's free Hobby plan is for non-commercial use only**: if this is a commercial product, use a paid plan or another host.
3. Point a short custom domain at it for nicer short links, and set `APP_URL` to it.

Free tiers have quotas. Heavy scan traffic will outgrow them: plan to upgrade the database/hosting when real usage arrives.

## Known gaps (not built yet)

- Plan prices are placeholders until the admin panel can set them; plans don't renew by themselves (the owner buys the next period).
- QR plan limits (placeholder single plan in `src/lib/limits.ts`).
- Refunds are made in the Razorpay dashboard and then marked here; there is no automatic refund sync yet.
- Public REST API, bulk CSV creation, teams, custom domains, hosted landing pages.
- Admin panel for abuse reports (they are stored in the `abuse_reports` table).
- Scan analytics use SQL over raw events (fine to ~millions of rows); add daily rollups beyond that.
- Strict nonce-based CSP (currently `'unsafe-inline'` scripts, required by static prerendering).
- The scan check uses ZXing (Android's decoder family); it has not been verified on real iPhone/Android cameras. **Test-print before mass-printing.**
