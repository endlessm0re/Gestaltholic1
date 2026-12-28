# Gestaltholic staging booking

Based on update/staging-integration at 00be4e3. Work on feature/staging-booking.
The staging Worker uses the existing protected custom domain and staging database and bucket.
No migration is included. Keep the existing Cloudflare Access application protecting all paths.
The Access identity authorizes access to the site. The Google identity controls the app session.

## Local verification

Use Node 24 and the locked dependencies. Run from the project root.

~~~powershell
npm ci
npm run build
npx wrangler deploy --dry-run --config wrangler.staging.jsonc
~~~

Check the summary for gestaltholic-staging-db and gestaltholic-staging-media.
Do not run npm run deploy. That command targets production.

## Before staging rollout

Create a separate Google OAuth Web client for staging. Use the exact redirect URI
https://staging.gestaltholic.com/api/auth/google/callback
and origin https://staging.gestaltholic.com. Limit Google testing to controlled test accounts.
Use an isolated test Google account for the customer. Use a different, controlled account
for admin. A new Google login creates a customer. An admin needs an existing linked staging
admin role and a matching Access email. Do not copy production data or credentials.

Set these four secrets only on the gestaltholic-staging Worker. Each secret update may
create a Worker version. Use interactive input when ready and keep values out of chat.

~~~powershell
npx wrangler secret put STAGING_GOOGLE_CLIENT_ID --config wrangler.staging.jsonc
npx wrangler secret put STAGING_GOOGLE_CLIENT_SECRET --config wrangler.staging.jsonc
npx wrangler secret put STAGING_RATE_LIMIT_SECRET --config wrangler.staging.jsonc
npx wrangler secret put STAGING_TEST_EMAILS --config wrangler.staging.jsonc
~~~

Use a fresh random rate-limit secret (32 random bytes encoded as hex). The final value
is a comma-separated list of allowed Google test addresses including the admin if used.
The site-wide Access allowlist is separate and unchanged. The same authorized tester can
keep their Access session while choosing the customer Google identity inside the app.

## Staging only, after review

Record the previous staging deployment ID for rollback. Verify the configuration and dry run
above, then deploy only with the explicit staging config.

~~~powershell
npx wrangler deploy --config wrangler.staging.jsonc
~~~

Check that anonymous visits to /booking and /booking-client.js require Access. After Access,
check /status for schema 13, newsTable and r2Head. Sign in through /account/. Verify the
STAGING banner. As staging admin create two fictional future slots with matching settings.
As test customer use /booking to book, move and cancel. Check the admin schedule after each
operation. Verify no email or reminders. If checks fail, roll back only the staging Worker
to its previous version. Worker rollback does not undo database writes.

## Implementation notes

The staging build generates ignored .staging-app modules from the reviewed source.
It restricts the copied origin list, callback and Google/session identities. The staging
entry verifies Access before dispatch, then calls the shared booking route in the generated
copy with its secure production-style cookie and consent checks. The staging-only draft
exception does not approve any public release. Production source, configuration, review
hashes and legal documents remain unchanged. Email, scheduled jobs and news publishing
are off. Never import the generated modules into production. If source changes break the
build assertions, review the staging adaptations before updating them.
