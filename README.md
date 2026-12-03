# Formlet: a minimal Tally-style form builder

Formlet lets you build a form the way you write a doc. Type a title, press `/` to insert questions, publish, and share a short link. Respondents fill the form in without an account, and you see their answers in a table you can export to CSV.

> **Live demo:** https://tally-mvp-psi.vercel.app
> **Demo account:** `demo@example.com` / `demo-forms-2026` (comes with two sample forms and four responses). You can also sign up with any email.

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

## Why these features

The assignment asks for login and form creation. I treated the MVP as **the smallest product loop that is actually useful**: *create → publish → collect → read results*. A form builder that can't collect responses can't be tried for real, so I built the whole loop and kept every step simple.

- **Doc-style editor with `/` commands.** This is what makes Tally feel different from Google Forms, so it is the core of the "simplified Tally" brief. I used inline editing rather than a sidebar of settings.
- **12 field types.** These cover most real forms (contact, feedback, registration, NPS). Each type has server-side validation, so the stored data is clean.
- **Server-side validation is the source of truth.** The same `validateAnswers()` function runs in the browser for instant feedback and on the server before saving, so the rules can't drift apart.
- **Google sign-in and one response per person.** One-click sign-in removes the biggest friction in trying the product. It also makes "one response per person" (polls, votes, registrations) possible without asking respondents to create a password.
- **CSV export.** This is the cheapest way to make the collected data useful (Excel or Sheets) without building analytics.
- **Left out on purpose:** payments and plans (excluded by the brief), conditional logic, multi-page forms, file uploads, themes, integrations. Each is valuable, but none is needed to prove the core loop.

## How it works

```
Browser ──► Next.js 16 (App Router, Server Components, Server Actions) ──► Drizzle ORM ──► Postgres
                                                                                   ├─ Neon (production)
                                                                                   └─ PGlite (local dev, embedded)
```

- **Next.js 16** with Cache Components. Pages are Server Components that read the DB directly, and all mutations are Server Actions. There is no separate API layer.
- **Auth** is written by hand (and small), not pulled in from a library. Passwords are hashed with bcrypt. A random 256-bit session token goes in an `httpOnly`, `SameSite=Lax` cookie, and only its SHA-256 hash is stored in the `sessions` table, so a DB leak doesn't leak live sessions. Every Server Action and route handler re-checks the session and form ownership (`getOwnedForm(formId, userId)`). Google sign-in is a small hand-written authorization-code flow with PKCE (`/auth/google` → Google → `/auth/google/callback`). State and the verifier live in a short-lived httpOnly cookie, the ID token's issuer, audience and `email_verified` claims are checked, and it then creates the same kind of session. Post-login redirects (`?next=`) accept only same-site paths. Password reset stores only the SHA-256 of the emailed token (like sessions). The token is single-use, expires after 60 minutes, and only the newest one works. Requests are limited to one email per minute per account, and the response is the same whether or not the email is registered. Links are built from the configured production URL, not the request's Host header.
- **Data model** (5 tables): `users` (password hash and/or Google id), `sessions`, `password_reset_tokens`, `forms` (questions stored as a JSONB array, so the editor saves the whole document at once), `submissions` (answers as JSONB keyed by question id, plus the respondent's user id on one-response forms).
- **Database:** [Neon](https://neon.tech) serverless Postgres in production. Locally, the app uses [PGlite](https://pglite.dev), which is real Postgres compiled to WASM and stored in `.data/`, so `npm run dev` works without installing or configuring a database. Both go through the same Drizzle schema and migrations.
- **Hosting:** Vercel. `npm run build` applies migrations and seeds the demo account (idempotent) before `next build`.

### Project layout

```
src/
  app/
    page.tsx                      landing
    (auth)/login, (auth)/signup   auth pages (useActionState + Server Actions)
    (app)/dashboard               form list
    (app)/forms/[id]/edit         editor (client component, autosave)
    (app)/forms/[id]/responses    table + /export CSV route handler
    f/[slug]                      public form
    actions/auth.ts, forms.ts     all Server Actions (mutations)
  db/schema.ts, db/index.ts       Drizzle schema; Neon / PGlite driver switch
  lib/fields.ts                   field types + shared answer validation
  lib/session.ts                  session cookies, getCurrentUser / requireUser
  lib/forms.ts                    owner-scoped data access
scripts/migrate.ts, seed.ts       run on build
drizzle/                          SQL migrations
```

## Running locally

Requires Node 22 or later.

```bash
npm install
npm run db:seed      # optional: demo account + sample forms
npm run dev          # applies migrations, then starts http://localhost:3000
```

No `.env` is needed locally. Set `DATABASE_URL` to use a real Postgres/Neon database instead of PGlite. To enable Google sign-in, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local` (see `.env.example`). Without them the Google button is simply hidden.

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
3. For Google sign-in: in Google Cloud Console → APIs & Services → Credentials, create an **OAuth client ID (Web application)**. Add `https://<your-domain>/auth/google/callback` (and `http://localhost:3000/auth/google/callback` for local dev) as authorized redirect URIs. Then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel → Settings → Environment Variables.
4. For password-reset emails: turn on 2-Step Verification on a Google account, create an **App Password** (Google Account → Security → App passwords), and set `SMTP_USER` (the Gmail address) and `SMTP_PASS` (the app password) in Vercel. Without them, reset links are only written to the server log.
5. Deploy. The build runs migrations and creates the demo account.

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

I built this with **Claude Code** (an AI coding agent). I set the scope, the stack and the hosting, and reviewed each step. The agent wrote the code, then ran the app in a browser to test sign-up, the editor, publishing, submission, responses and CSV export, and to check that one user can't open another user's forms. Bugs it caught and fixed during that pass include a Drizzle subquery that counted responses incorrectly, a Cache Components prerender error from reading the clock during render, and mobile toolbar overflow. The session logs are included with the submission.
