# Staging email test

Use feature/staging-notifications based on 9fda922. This supersedes the no-email
instructions in STAGING-BOOKING.md only during an active test window.
No database migrations or production changes are required.

## Check before deploying

Run in PowerShell from Gestaltholic1. Stop on errors or unexpected bindings.

~~~powershell
git status --short --branch
npm run build
npx wrangler deploy --dry-run --config wrangler.staging.jsonc
npx wrangler secret list --config wrangler.staging.jsonc
npx wrangler deployments list --config wrangler.staging.jsonc
~~~

Expect gestaltholic-staging-db and gestaltholic-staging-media. Save the current staging
version ID. Check for the four existing staging authentication secrets and
STAGING_RESEND_API_KEY. If the latter is missing, enter a dedicated sending-only
Resend key scoped to gestaltholic.com using the interactive command below.
Keep all values private. Do not use npm run deploy.

~~~powershell
npx wrangler secret put STAGING_RESEND_API_KEY --config wrangler.staging.jsonc
~~~

Review STAGING_TEST_EMAILS privately. Only include controlled, authorized test
accounts whose owners agreed to receive test mail. Include gestaltholic@gmail.com
for admin alerts and the adult tester's own authorized Google account. Enter the
complete comma-separated list again with wrangler secret put if changes are needed.
Secret changes may deploy a new version. Keep STAGING_MAIL_START absent until ready.

## Staging rollout and optional admin opt-in

After review, deploy only this Worker. Check /status, sign-in and the no-email banner.

~~~powershell
npx wrangler deploy --config wrangler.staging.jsonc
~~~

With permission from the admin inbox owner, register the existing staging administrator
for alerts before creating test appointments. Use ka, en or ru for the language.
This writes one staging setting. No production database is involved.

~~~powershell
npx wrangler d1 execute gestaltholic-staging-db --remote --config wrangler.staging.jsonc --command "INSERT INTO notification_admin_recipients(email,language,enabled,created_at,updated_at) SELECT email,'en',1,unixepoch(),unixepoch() FROM auth_users WHERE email='gestaltholic@gmail.com' AND role='admin' AND disabled=0 ON CONFLICT(email) DO UPDATE SET enabled=1,language=excluded.language,updated_at=excluded.updated_at;"
~~~

## Activate for seven days

When ready for real test emails, use the current Unix time in seconds. The next
command changes the staging Worker. The scheduler runs every five minutes.
Only messages queued at or after the activation time are eligible. A new activation
resets the cutoff. No messages are sent after the seven-day window expires.

~~~powershell
[DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString() | npx wrangler secret put STAGING_MAIL_START --config wrangler.staging.jsonc
~~~

Reload /booking and look for Test email enabled. If missing, verify the clock,
staging secrets and recipient list. Customer emails require opt-in. Admin alerts
are independent and require both the Access and test email lists plus the D1 setting.

## Live checks

1. Create two matching fictional slots several days ahead. Have an authorized adult
   tester save email consent, reminders and language before creating a test booking.
2. Check the customer and admin inboxes for [STAGING] mail. Wait for each event
   before moving or cancelling. A later change suppresses obsolete messages.
3. Move the test booking, check both inboxes, then cancel and check both again.
4. For reminders, leave a separate test booking active through the 24-hour and
   one-hour windows. Only future reminder windows are queued. Do not pay or use real client data.
5. Withdraw email consent and verify no further customer mail is sent.

Inspect aggregate queue counts without revealing addresses.

~~~powershell
npx wrangler d1 execute gestaltholic-staging-db --remote --config wrangler.staging.jsonc --command "SELECT audience,kind,status,last_error_code,count(*) AS total FROM notification_outbox GROUP BY audience,kind,status,last_error_code;"
~~~

Sent means Resend accepted the request. Verify inbox receipt separately.
The staging webhook stays closed behind Access. Automatic webhook delivery tracking,
bounce and complaint updates are not active. Monitor Resend and pause on problems.

## Pause

~~~powershell
npx wrangler secret put STAGING_MAIL_START --config wrangler.staging.jsonc
~~~

Enter 0 to stop future dispatches and keep preference withdrawal available.
Already submitted mail cannot be recalled. To disable admin alerts as well, run

~~~powershell
npx wrangler d1 execute gestaltholic-staging-db --remote --config wrangler.staging.jsonc --command "UPDATE notification_admin_recipients SET enabled=0,updated_at=unixepoch() WHERE email='gestaltholic@gmail.com';"
~~~

For rollback, restore the recorded staging version and check the staging cron
settings separately. Worker rollback does not revert database changes.
