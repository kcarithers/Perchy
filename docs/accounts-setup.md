# Accounts and chirpifi Plus: what's built, and what's left to switch on

**Plan (Kyle, 2026-12-13): "the same as Ariosifi."** Full use for 7 days, then nothing without chirpifi Plus,
**$9.99 / year**. The 7 days start the first time someone opens a version with the paywall switched on
(no card, no account). Existing users get their own fresh 7 days from that moment.

The code is a copy of Ariosifi's (`ariosifi/web/src/account/*`, `ui/account.ts`), as plain JavaScript in
`src/account.js`. chirpifi is web only for now, so there is no Google Play part.

## Everything is off until keys are set

The keys sit at the top of `src/account.js` (`ACCOUNT_KEYS`). All of them are public keys, safe in the page.
With none set, the app is exactly as before: no Account button, no trial clock, no paywall.

| Stage | Keys set | What people see |
|---|---|---|
| Today | none | Nothing changes |
| Accounts only | `supabaseUrl`, `supabaseAnonKey` | Account button, sign-in, delete account. No paywall. |
| Live | + `revenueCatWebKey` | 7-day trial, then the paywall |

The paywall only applies once billing works too, so nobody can be locked out with no way to pay.

Try it on any preview: add `?account=demo` (trial running) or `?account=expired` (7 days used up).
Sign-in and buying are simulated on the device (any email, any 8-character password). `?account=off` leaves demo mode.

## What "nothing" means in chirpifi

When the 7 days are over and there is no Plus: all sound goes to zero (bird, music, rain), playing music pauses,
and a lock card covers the bird with a "See chirpifi Plus" button. The Account chip in the header reads
"Trial ended". Subscribing removes the lock right away.

## Steps that need Kyle (in order)

1. **Supabase**: use the existing **chirpifi** project (`ikmtjvcvkrwavnggdbhr`, on Kyle's Pro plan), which already
   holds Request a bird (`bird_requests`, with a `user_id` column waiting for sign-in). Do not make a second one.
   SQL editor: run `supabase/migrations/0001_accounts.sql`, then `0002_delete_my_account.sql` (not applied yet).
   Auth → Providers: Email on. Auth → Email templates → "Magic link": include `{{ .Token }}` so the email shows
   the 6-digit code. Auth → URL configuration: Site URL `https://chirpifi.app`, redirect URLs
   `https://chirpifi.app/**` and `https://kcarithers.github.io/Perchy/**`.
   Custom email sender (Resend or similar, from `no-reply@chirpifi.app`) before launch; Supabase's built-in email is rate-limited.
   Optional: Google provider (Google Cloud sign-in client), then set `google: true`.
   Keys: `supabaseUrl` = `https://ikmtjvcvkrwavnggdbhr.supabase.co`, `supabaseAnonKey` = the publishable key
   (the same one Request a bird uses, `REQ_PUB` in `src/app.js`).
   Later: once someone signs in, fill `bird_requests.user_id` from the per-phone id so requests join the account.
2. **RevenueCat** (free under $2.5k a month): a project "chirpifi" with a **Web Billing** app connected to
   Stripe (the same Stripe account as Ariosifi works). A $9.99 yearly product with **no free trial**
   (the app already gives 7 days, or people would get 14). Entitlement **`plus`**, offering **`default`**
   with that product as the Annual package. Copy the public Web Billing key (`rcb_...`).
3. **Fill in the keys** at the top of `src/account.js`, run `python3 build.py`, publish.
4. **Support email** `support@chirpifi.app`, named on the privacy, terms and delete-account pages.
5. Read `support.html`, `privacy.html`, `terms.html` and `delete-data.html` (made by `tools/legal_pages.py`). They follow
   Ariosifi's, with chirpifi's microphone use added.

## Known limits (same as Ariosifi)

- The device trial is stored in the browser, so clearing site data restarts it for someone who never signs in.
  Signed-in accounts keep the earliest start on the server.
- Songs still play from the public song bucket link, as Ariosifi's do. The paywall stops the app from playing
  them, but someone who copies a song's address could still open it.
- Ariosifi also has a webhook that copies subscriptions into its database. It is optional there (the app
  asks RevenueCat directly) and is left out here, because GitHub Pages cannot run server code.
