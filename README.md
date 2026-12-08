# YT_A_TECH Website

Arabic-first public download site for the existing YT_A_TECH desktop and Android app. It links to published builds and does not create, rebuild, or republish application installers.

## What it does

- Arabic RTL by default, with an English switch and persistent dark/light theme.
- Links to the existing Windows, macOS, Linux, and Android release assets.
- Reads real release names and GitHub asset download counts from the configured releases repository.
- Google AI Studio assistant for questions about installing and using the app.
- No login, user accounts, or identity-linked usage profiles.
- Download and AI rate limits use a keyed IP hash rather than a login identity or raw IP address.

## Configure Neon and Vercel

1. Create a Neon Postgres database and run [`database/schema.sql`](database/schema.sql) in the Neon SQL Editor.
2. Deploy this repository to the existing Vercel project.
3. Add the environment variables from `.env.example` in Vercel:
   - `DATABASE_URL`: Neon connection string.
   - `IP_HASH_SECRET`: a random 32-byte HMAC key for privacy-preserving rate-limit hashes; generate it with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `GITHUB_RELEASES_REPO`: repository that hosts the existing app releases; defaults to `ABDOFLAW01/YT_A_TECH`.
   - `GITHUB_TOKEN`: required read-only token with access to the private `ABDOFLAW01/YT_A_TECH` releases. The server uses it to read real counts and issue short-lived download redirects; it is never sent to the browser.
   - `GEMINI_API_KEY`: Google AI Studio key. `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`.

Secrets belong in Vercel's encrypted environment settings or an ignored local `.env`, never in browser JavaScript or committed files. The API reports when configuration is missing and does not fabricate metrics. Download and AI rate limits store a keyed hash, not a raw IP address.

## Run and check locally

Install dependencies with `npm install`. Use `npx vercel dev` to run both the static site and Vercel API functions locally. A plain static server can preview the pages and direct release links, but Neon-backed rate limits, GitHub metrics, downloads, and Gemini require their server environment variables.

Run `npm test` and `npm run check` for focused checks.
