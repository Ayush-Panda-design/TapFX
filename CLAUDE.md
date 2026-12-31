@AGENTS.md

# Project: TapFX (dynamic QR code SaaS)

Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind v4 + Drizzle/PostgreSQL. See README.md for architecture.

## Commands
- `npm run dev` · `npm test` · `npm run typecheck` · `npm run lint` · `npm run build`
- Local database: `npm run db:up` (Docker, port 5433) before `npm run dev`
- After editing `src/db/schema.ts`: `npm run db:generate` then `npm run db:migrate`
- Use **npm** (pnpm cannot create symlinks on this Windows setup).

## Rules
- **Read `node_modules/next/dist/docs/` before using a Next API** (this is Next 16: `params`/`searchParams` are Promises, `middleware` is `proxy`, `cookies()`/`headers()` are async).
- Anything reading cookies, headers or the database must render under `<Suspense>` or a `loading.tsx`; code using `Date.now()` after request data needs `await connection()` first. Do not use `export const dynamic`.
- Roles: admin, client, customer (`src/lib/roles.ts`). Every page **and** Server Action in `/admin`, `/client` or `/dashboard` starts with `requireRole(...)`; layouts alone are not enough. Admins come only from `ADMIN_EMAILS`.
- Login: emailed code or Google; both end in `signInVerifiedEmail` (`src/lib/sign-in.ts`), the only place that creates accounts and sessions after login. Google is matched by verified email only, never makes anyone a client or admin, and never skips the admin authenticator step. The Google callback must check state, nonce, PKCE, audience, issuer, expiry and `email_verified`.
- **Every query touching user data must be scoped by `user_id`.** Never trust client input: re-validate with Zod in Server Actions.
- Colours that reach SVG must pass `hexColor`; logos must be `data:` URIs. Never interpolate raw user strings into SVG.
- QR engine changes (`src/lib/qr/`) must keep `npm test` green: tests render each design and decode it with ZXing. Do not add a design that fails the decode tests (a heart-shaped finder pupil was removed for this reason).
- Branding and contact details live in `src/lib/brand.ts`; colours in `src/app/globals.css` tokens only.
- Products, prices and card features live in `src/lib/catalog.ts` until the admin panel exists. Product photos are in `public/products/`.
- Public pages are retail only: never link or mention the client area or bulk card tools on them (guide page 2).
- After changing products or prices, regenerate the booklet PDF: `npm run dev`, then `npm run booklet:pdf`.
- Payments: Razorpay Payment Links (`src/lib/payments.ts`). Only `markPaid` in `src/lib/orders/service.ts` may set an order paid; it must stay idempotent (one payment = one order). Never trust prices, amounts or status from the client or the return URL; re-check with Razorpay. The test gateway must never run in production.
- QR limits are in `src/lib/limits.ts`.
- Cards: a card's short link and serial never change once printed. Change cards only through `src/lib/cards/service.ts`, which writes the `card_events` history; scans go through `src/lib/cards/scan-route.ts` (302, `no-store`, scan recorded with `after()`). Card serial numbers come from the `card_number_seq` sequence, never from counting rows.
- Card printing: the preview and the print PDF both draw `cardLayout` (`src/lib/cards/layout.ts`); change the card design there, not in one renderer. After changing a template or its `qrBox`, keep `npm test` green: it decodes the printed card for every template and QR shape. QR colours must pass `qrColourOk`. Print only once `APP_URL` is the real domain: printed links never change.
- Vercel's servers have no fonts: never draw text in a picture made on the server (the scan check uses `cardCheckSvg`, which draws letters as blocks). The print PDF has the standard fonts only: printed names must pass `printable` (`src/lib/cards/print-text.ts`).
- PDFs are sent with `pdfDownload` (`src/lib/download.ts`): Vercel refuses an answer over 4.5 MB in one piece.
- Logos: forms use `LogoInput`, and a customer's logo goes through `normaliseLogo` before a preview, QR or print (the centre of a QR takes 150 KB at most).
- React empties a form after its action, also after an error. Forms with choices, lists or files need `onSubmit={keepFields(action)}` (`src/components/keep-fields.ts`), or the screen shows one choice and sends another.
- Card ownership: `transferCards` and `activateCard` in `src/lib/cards/service.ts` are the only ways a card changes hands; both run in a transaction and write `card_events`. A client may change a card only while it is `with_client`, theirs and unowned; a customer only their own cards. Activation codes are single use, compared in constant time, and never shown to anyone but the admin and the card's client.
- Multi-link pages: visitors only ever see `card_pages.published`, never the draft. Save and publish through `src/lib/pages/service.ts`, whose queries include `canEditCard` (admin any card; owner their cards; client only while `with_client`, theirs and unowned). Scanning never gives editing rights. Buttons may only open https, `tel:`, `mailto:` or `upi:` links built by `linkHref`; never put a raw owner value in an `href` or a style. Page colours must pass `hexColor`; pictures are re-encoded by sharp and must belong to the card. Keep brand icons unchanged and in black or white only (`src/components/link-page/icons.tsx`). `cards.opens` is "page" only when a published page exists.
- Free menus and business cards: made only by `createFreeCard` in `src/lib/cards/service.ts` (`origin` "free", owned and active at once, limit in `src/lib/limits.ts`); they use the same page rules as multi-link pages. Menu photos are page images of the card (`menu.pages`), at most 12. A printed copy of one is an order with `for_card_id`, which checkout sets only for the customer's own card of that type; every copy prints that card's QR.
- Smart menu dishes: their choices (allergens, spice, labels, themes, layouts) live in `src/lib/pages/menu.ts` and are optional fields of `MenuItem`/`MenuPart`, so old menus stay valid; a menu without `view` and `theme` must keep the plain list and its own colours. Allergens and ingredients come only from the owner, never from AI; never write "no allergens" (say "Ask staff about ingredients") and always show the allergy line. Dish photos are page images of kind `dish`; lists load the 320 px square (`pageThumbUrl`). Opened dishes are counted in `page_taps` as `DISH_TAP`, apart from the buttons.
- The first design of a card type in `src/lib/cards/templates.ts` is the one new prints use.
- Reports: count sales only through `src/lib/reports/` (paid orders on their paid date, refunds on the Refunded date, transfers with a sale amount on their date; expenses entered by the admin). Months are India time (`period.ts`). Every report page, CSV route and action starts with `requireRole("admin")`. CSV goes through `toCsv`, which blocks formulas.
- AI: calls only on the server, only through `runAi` in `src/lib/ai/service.ts` (plan, admin switch, daily limit, abuse check on the answer, usage log without the text). AI writes drafts only: never post, publish or save anything for anyone by itself. Keep the guide page 21 rules in the review prompts (no star rating, no gift or discount, no staff names, no set wording); text people type goes in quoted blocks. Guests reach AI only through a card's published page; owners only for their own cards. The one call outside `runAi` is `checkAi`, the admin's key check: no card and no one's text. Google Gemini (`GEMINI_API_KEY`, `src/lib/ai/gemini.ts`) comes before Claude (`ANTHROPIC_API_KEY`); keep `store: false` in its requests, or Google keeps the texts. Without a key the test AI answers, except in production. Do not make real AI calls in tests.
- Subscriptions: bought as orders whose `product` is a plan id from `PLANS` in `src/lib/catalog.ts`; only `grantFromOrder` (inside `markPaid`) gives a period, `endFromOrder` ends it on cancel or refund. Free AI months are per card from `activatedAt` (`FREE_AI_MONTHS`). When a plan ends AI locks and the card, its page and its photo menu keep working.
- After changing `src/db/schema.ts` and migrating, restart `next dev`: a running server keeps the old schema.
- If `next dev` reloads every page in a loop, its Turbopack cache is stale: stop the server and move `.next/dev` aside.
- Do not commit `.env.local` or `data/`.
