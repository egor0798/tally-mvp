# Formlet: a minimal Tally-style form builder

Formlet lets you build a form the way you write a doc. Type a title, press `/` to insert questions, publish, and share a short link. Respondents fill the form in without an account, and you see their answers in a table you can export to CSV.

> **Live demo:** https://tally-mvp-psi.vercel.app
> **Demo account:** `demo@example.com` / `demo-forms-2026` (comes with two sample forms and four responses). You can also sign up with any email, or click **Continue with Google**.
> **AI session logs:** [`ai-session-logs/`](ai-session-logs/)

---

## What it does

| Area | What's there |
| --- | --- |
| **Accounts** | Email + password sign-up and login, **Continue with Google** (OAuth 2.0 / OpenID Connect with PKCE), logout, 30-day sessions. A Google account is linked automatically to an existing account with the same verified email. **Forgot password**: emails a single-use reset link (valid 60 min) through Gmail SMTP. Resetting signs out all other sessions |
| **Dashboard** | All your forms with Draft/Published status, question count and response count; create, duplicate, delete |
| **Editor** | Doc-style canvas: inline title and description, a `/` command menu (search, arrow keys, Enter), a `+` button to insert below any question, change a question's type, required toggle, reorder, duplicate, delete, editable options and placeholders, autosave with a "Saved" indicator and an unsaved-changes guard |
| **Field types (12)** | Short answer, long answer, email, number, phone, link, date, multiple choice, checkboxes, dropdown, 5-star rating, 0–10 scale |
| **Publishing** | One-click Publish/Unpublish, short public URL (`/f/k3h9x2mq`), copy-link panel. Drafts are visible only to their owner, as a preview |
| **Public form** | Clean, mobile-friendly page, client-side validation (required, email/phone/URL/date/number formats), custom submit button text and thank-you screen |
| **One response per person** | Per-form setting: respondents must sign in (Google or email) and can submit once. After signing in they come straight back to the form; a second visit shows "You've already responded". Their email appears in the responses table and CSV. Enforced by the server and a unique `(form_id, user_id)` index |
| **Responses** | Table of all submissions, delete a single response, CSV export (UTF-8 with BOM for Excel, guarded against formula injection) |

## Sign-in: Google and password reset

### Continue with Google

**For users.** The login and sign-up pages have a **Continue with Google** button. Pick a Google account and you land on your dashboard. There is no password to create.
- First time: an account is created from your Google name and email.
- Already signed up with email and password? If the Google email matches, Google is linked to that same account, so your forms stay where they are. Both ways of logging in keep working.
- On a "One response per person" form, the sign-in gate offers the same button, and you come straight back to the form afterwards.

**How it works.** It's a hand-written OAuth 2.0 / OpenID Connect authorization-code flow with PKCE, with no auth library:
1. `GET /auth/google` creates a random `state` and a PKCE verifier and stores them in a 10-minute httpOnly cookie, along with where to return to. It then redirects to Google with `scope=openid email profile`.
2. Google redirects back to `GET /auth/google/callback?code=…&state=…`. The server checks that `state` matches the cookie and exchanges the code (plus the verifier and client secret) for an ID token.
3. It checks the token's issuer, that the audience is our client id, and that `email_verified` is true. Then it finds the user by Google id, or links by email, or creates a new one.
4. It creates the same session cookie as a password login and redirects to the saved page (same-site paths only).

If the user cancels, or anything fails, they're sent back to the login page with a clear message. If `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` aren't set, the button is hidden. Code: [`src/lib/google.ts`](src/lib/google.ts), [`src/app/auth/google/`](src/app/auth/google/).

**Setup.** In Google Cloud Console → APIs & Services:
1. Under **Credentials**, create an OAuth client ID of type **Web application**.
2. Add the authorized redirect URIs `https://<your-domain>/auth/google/callback` and `http://localhost:3000/auth/google/callback`.
3. Put the client ID and secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, in Vercel env vars or `.env.local`.
4. On the **OAuth consent screen**, click **Publish app**. While it is in "Testing" mode, only the test users you listed can sign in. With only email/profile scopes, publishing doesn't need Google's review.

### Forgot password

**For users.**
1. On the login page, click **Forgot password?** and enter your email.
2. You get an email titled "Reset your Formlet password" with a button that works for 60 minutes, once.
3. The link opens a page showing which account it's for. Enter the new password twice.
4. You're signed in, and every other device signed into that account is signed out.

An expired or used link shows "Link expired" with a button to request a new one. Accounts created with Google can use this to add a password.

**Security details.**
- Only the SHA-256 of the emailed token is stored (table `password_reset_tokens`), the same way session tokens are stored.
- A new request replaces the old link.
- Each account can get at most one email per minute.
- The page always says "Check your email", whether the address is registered or not, so it can't be used to find out who has an account.
- The link uses the configured production URL (`APP_URL`, or Vercel's production domain), not the request's `Host` header, so an attacker can't make the email point to their own site.

Code: [`src/app/actions/password.ts`](src/app/actions/password.ts), [`src/lib/password-reset.ts`](src/lib/password-reset.ts), [`src/lib/mailer.ts`](src/lib/mailer.ts).

**Setup.** Emails go out through Gmail SMTP using [nodemailer](https://nodemailer.com):
1. On the sending Google account, turn on 2-Step Verification.
2. Create an **App Password** (Google Account → Security → App passwords).
3. Set `SMTP_USER` to the Gmail address and `SMTP_PASS` to the 16-character app password.

Gmail allows about 500 emails a day. Without these variables (for example in local dev), the reset link is printed to the server console instead of emailed, so you can still test the whole flow.

## Why these features

The assignment asks for login and form creation. I treated the MVP as **the smallest product loop that is actually useful**: *create → publish → collect → read results*. A form builder that can't collect responses can't be tried for real, so I built the whole loop and kept every step simple.

- **Doc-style editor with `/` commands.** This is what makes Tally feel different from Google Forms, so it is the core of the "simplified Tally" brief. I used inline editing rather than a sidebar of settings.
- **12 field types.** These cover most real forms (contact, feedback, registration, NPS). Each type has server-side validation, so the stored data is clean.
- **Server-side validation is the source of truth.** The same `validateAnswers()` function runs in the browser for instant feedback and on the server before saving, so the rules can't drift apart.
- **Google sign-in and one response per person.** One-click sign-in removes the biggest friction in trying the product. It also makes "one response per person" (polls, votes, registrations) possible without asking respondents to create a password.
- **Password reset.** Without it, any user who forgets their password loses access to their forms and responses. It's the first support request a real product gets.
- **CSV export.** This is the cheapest way to make the collected data useful (Excel or Sheets) without building analytics.
- **Left out on purpose:** payments and plans (excluded by the brief), conditional logic, multi-page forms, file uploads, themes, integrations. Each is valuable, but none is needed to prove the core loop.

## How it works

```
Browser ──► Next.js 16 (App Router, Server Components, Server Actions) ──► Drizzle ORM ──► Postgres
                                                                                   ├─ Neon (production)
                                                                                   └─ PGlite (local dev, embedded)
```

- **Next.js 16** with Cache Components. Pages are Server Components that read the DB directly, and all mutations are Server Actions. There is no separate API layer.
- **Auth** is written by hand (and small), not pulled in from a library. Passwords are hashed with bcrypt. A random 256-bit session token goes in an `httpOnly`, `SameSite=Lax` cookie, and only its SHA-256 hash is stored in the `sessions` table, so a DB leak doesn't leak live sessions. Every Server Action and route handler re-checks the session and form ownership (`getOwnedForm(formId, userId)`). Post-login redirects (`?next=`) accept only same-site paths. Google sign-in and password reset are described in [Sign-in: Google and password reset](#sign-in-google-and-password-reset).
- **Data model** (5 tables): `users` (password hash and/or Google id), `sessions`, `password_reset_tokens`, `forms` (questions stored as a JSONB array, so the editor saves the whole document at once), `submissions` (answers as JSONB keyed by question id, plus the respondent's user id on one-response forms).
- **Database:** [Neon](https://neon.tech) serverless Postgres in production. Locally, the app uses [PGlite](https://pglite.dev), which is real Postgres compiled to WASM and stored in `.data/`, so `npm run dev` works without installing or configuring a database. Both go through the same Drizzle schema and migrations.
- **Hosting:** Vercel. `npm run build` applies migrations and seeds the demo account (idempotent) before `next build`.

### Project layout

```
src/
  app/
    page.tsx                      landing
    (auth)/login, signup          auth pages (useActionState + Server Actions)
    (auth)/forgot-password,
    (auth)/reset-password         password reset pages
    auth/google, auth/google/callback   Google OAuth route handlers
    (app)/dashboard               form list
    (app)/forms/[id]/edit         editor (client component, autosave)
    (app)/forms/[id]/responses    table + /export CSV route handler
    f/[slug]                      public form
    actions/auth.ts, forms.ts,
    actions/password.ts           all Server Actions (mutations)
  db/schema.ts, db/index.ts       Drizzle schema; Neon / PGlite driver switch
  lib/fields.ts                   field types + shared answer validation
  lib/session.ts                  session cookies, getCurrentUser / requireUser
  lib/google.ts                   Google OAuth helpers (auth URL, code exchange, ID token checks)
  lib/password-reset.ts, mailer.ts   reset tokens; Gmail SMTP sender
  lib/forms.ts                    owner-scoped data access
scripts/migrate.ts, seed.ts       run on build
drizzle/                          SQL migrations
tests/unit, tests/e2e             Vitest unit tests, Playwright end-to-end tests
ai-session-logs/                  the Claude Code session that built this
```

## Running locally

Requires Node 22 or later.

```bash
npm install
npm run db:seed      # optional: demo account + sample forms
npm run dev          # applies migrations, then starts http://localhost:3000
```

No `.env` is needed locally. Set `DATABASE_URL` to use a real Postgres/Neon database instead of PGlite. To enable Google sign-in, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local` (see `.env.example`). Without them the Google button is simply hidden. Without `SMTP_USER` / `SMTP_PASS`, password-reset links are printed in the terminal running `npm run dev`.

## Tests

```bash
npm test             # unit tests (Vitest): answer validation rules, safe redirects
npx playwright install chromium   # once
npm run test:e2e     # end-to-end tests (Playwright)
```

The end-to-end suite builds the app and runs it with `next start` on port 3100, against a fresh embedded database in `.data/e2e`. It never touches your dev data, and it can run while `npm run dev` is up. It covers:

- **Auth:** sign up, log out, log in, wrong password and unknown email (same message), case-insensitive email, duplicate sign-up, redirect to login from app pages, off-site `?next=` ignored. Forgot password: emailed link (captured from a test outbox), mismatch error, new password works and the old one doesn't, link is single-use, made-up token rejected.
- **Forms:** create with several question types and autosave (survives reload, shows on the dashboard), change type, reorder, duplicate, delete, publish/unpublish, owner-only draft preview. Other users get 404 on someone else's editor, responses and CSV export.
- **Validation:** required fields (errors on each, optional ones silent, errors clear as you type), email/link/phone formats, only valid submissions stored.
- **One response per person:** sign-in gate hides the questions, sign up or log in from the gate returns to the form, one response per account (including a stale second tab rejected by the server), several accounts each respond once, respondent email in the owner's table, turning the setting off reopens the form.

Google sign-in isn't covered, because it needs real Google accounts.

## Deploying (Vercel + Neon)

1. Push the repo to GitHub and import it in Vercel.
2. In the Vercel project, open **Storage → Create → Neon** and connect it. This sets `DATABASE_URL`.
3. Optional: set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (Google sign-in) and `SMTP_USER` / `SMTP_PASS` (reset emails) in Vercel → Settings → Environment Variables. See [Sign-in: Google and password reset](#sign-in-google-and-password-reset) for how to get them. Redeploy after changing environment variables.
4. Deploy. The build runs migrations and creates the demo account.

## What I'd add next

1. **Conditional logic and multi-page forms.** These are Tally's most-used power features.
2. **Response analytics:** per-question charts (choice distribution, average rating, NPS score) on top of the table.
3. **Notifications and integrations:** email on new response, webhooks, a Google Sheets sync.
4. **Abuse protection:** rate limiting on submit and login, a CAPTCHA/honeypot, email verification. A transactional email service (Resend/Postmark) with its own domain instead of Gmail SMTP. More sign-in providers (Microsoft, Apple, magic link).
5. **Drag-and-drop reordering, undo/redo,** and a "type to edit" keyboard flow between blocks.
6. **More fields:** file upload (S3/R2), signature, hidden fields from URL params, payment (Stripe).
7. **Customisation:** themes and brand colours, custom slugs/domains, embed code (iframe/popup).
8. **Teams:** workspaces, shared forms, roles.
9. **CI:** run the unit and end-to-end tests on every pull request (GitHub Actions), and add tests for CSV export and the remaining field types.

## How this was built

I built this with **Claude Code** (an AI coding agent). I set the scope, the stack and the hosting, and reviewed each step. The agent wrote the code, then ran the app in a browser to test sign-up, the editor, publishing, submission, responses and CSV export, and to check that one user can't open another user's forms. Bugs it caught and fixed during that pass include a Drizzle subquery that counted responses incorrectly, a Cache Components prerender error from reading the clock during render, and mobile toolbar overflow. After that I asked for Google sign-in, one response per person, password reset and an automated test suite. Writing the tests uncovered one more bug: duplicate input ids across pages that Next keeps mounted in the background.

The full session is in [`ai-session-logs/`](ai-session-logs/): [`session-log.md`](ai-session-logs/session-log.md) is a readable version, and `transcript.jsonl` is the raw Claude Code transcript.
