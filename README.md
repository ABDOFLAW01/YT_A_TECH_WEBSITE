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
   - `GITHUB_RELEASES_REPO`: repository that hosts the existing app releases; defaults to `ABDOFLAW01/YT_A_TECH`. Keep this exact value unless releases move.
   - `GITHUB_TOKEN`: optional while `ABDOFLAW01/YT_A_TECH` is public. If the repository is made private, set a fine-grained token scoped only to that repository with **Contents: Read-only** permission. It is never sent to the browser.
   - `GEMINI_API_KEY`: Google AI Studio key. `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`.

Secrets belong in Vercel's encrypted environment settings or an ignored local `.env`, never in browser JavaScript or committed files. The page links directly to the verified GitHub release assets, so public downloads do not require a token or Neon. The `/api/download` compatibility endpoint also redirects public assets without a token; private releases require `GITHUB_TOKEN`. The release API returns a specific configuration/access error instead of fabricated counts.

## Run and check locally

Install dependencies with `npm install`. Use `npx vercel dev` to run both the static site and Vercel API functions locally. A plain static server can preview the pages and direct release links, but Neon-backed rate limits, GitHub metrics, downloads, and Gemini require their server environment variables.

Run `npm test` and `npm run check` for focused checks.

## Verify release access after deployment

- Open `/api/health`; confirm `releaseRepository` is `ABDOFLAW01/YT_A_TECH` and `releaseRepositoryConfigured` is `true`. `releaseToken` may be `false` while the repository is public.
- Open `/api/releases`; expect HTTP 200, the current release tag, and all published asset names with their GitHub download counts.
- Open `/api/download?platform=windows`; expect a redirect to `release-assets.githubusercontent.com`. The other supported platform values are `android`, `macos-arm64`, `macos-x64`, `linux-deb`, and `linux-rpm`.
- If access is not configured, `/api/releases` and the download buttons identify whether the repository name or GitHub token access needs attention. A token is only required if the release repository is private.
