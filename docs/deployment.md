# Deploy Panna on an AWS instance

Panna runs as a single Next.js server. Neon hosts its Postgres database, Auth service, and private Object Storage; Sarvam handles AI requests. The AWS instance only runs the app. Use a domain with HTTPS and a reverse proxy in front of port 3000.

## Instance and secrets

The current instance is reached at `3.6.175.125`; `panna.katareayush.com` has an A record pointing there. Install Docker and allow outbound HTTPS to Neon and Sarvam. Keep inbound port 3000 private to the instance or reverse proxy. Put the production values from `.env.example` in a root-only environment file on the instance, outside the repository, at `/etc/panna/panna.env` (mode `600`). Use the Neon production branch values and the same signing secrets used for existing reader cookies. Do not place that file in the image or commit it. Values in Docker's `--env-file` must be unquoted; Neon-generated `.env` files may need their quotes removed before transfer.

The required runtime values are `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `SARVAM_API_KEY`, `PANNA_JOB_SECRET`, `PANNA_READER_SECRET`, and `PANNA_PUBLIC_ORIGIN=https://panna.katareayush.com`. The public origin makes cross-origin checks use the browser's HTTPS address behind the reverse proxy. Generate fresh random values of at least 32 characters for the three secrets on a new installation. Keep `NEON_AUTH_JWKS_URL` from Neon if provided.

## Build and run

From a checkout of this repository on the instance:

```sh
docker build --target builder -t panna-migrate .
docker run --rm --env-file /etc/panna/panna.env panna-migrate node scripts/migrate.mjs
docker build -t panna-app .
docker run -d --name panna --restart unless-stopped \
  --env-file /etc/panna/panna.env \
  -p 127.0.0.1:3000:3000 panna-app
curl -fsS http://127.0.0.1:3000/api/health
```

The migration script is safe to rerun. The final image contains standalone Next.js output and static assets. Build-time Neon Auth placeholders allow Next.js to compile routes without access to production secrets; they are absent from the generated server output. Supply the real values at container start. `/api/health` returns 200 only when required runtime settings are present and Postgres responds.

Nginx uses [deploy/panna.nginx.conf](../deploy/panna.nginx.conf) to proxy requests to `127.0.0.1:3000`, forward the original host and protocol, and allow 25 MB request bodies. Install that config in `/etc/nginx/sites-available/panna`, enable it, and run `sudo nginx -t`. On the current instance, Certbot issued the certificate and enabled the HTTPS redirect with:

```sh
sudo certbot --nginx -d panna.katareayush.com \
  --non-interactive --agree-tos --register-unsafely-without-email --redirect
```

The `certbot.timer` renewal timer is enabled. Verify `https://panna.katareayush.com/api/health` and the reader after deployment. The live reader, Sarvam discussion, and persistence across a reload were checked on this origin.

## Neon Auth launch settings

The HTTPS origin `https://panna.katareayush.com` is in Neon Auth's trusted domains. The exact development origin `http://localhost:3000` is also trusted; the broad **Allow Localhost** setting remains disabled. Neon Auth uses Resend custom SMTP and the sender `auth@panna.katareayush.com`. **Verify at Sign-up** is enabled with **Verification code**. Password reset revokes existing sessions. Resend delivered the SMTP test and a live signup verification email. Signup, email verification, password recovery, sign-in, and session creation succeeded on the deployed origin; the temporary test account was deleted afterward.

Resend has a verified sending domain for `panna.katareayush.com` in its Tokyo region. The required DKIM TXT record (`resend._domainkey.panna`) and sending CNAME records (`rsend.panna`, `send.panna`) are in Vercel DNS. The restricted sending-only key named `Panna Neon Auth SMTP` is configured in Neon Auth with host `smtp.resend.com`, port `465`, username `resend`, sender `auth@panna.katareayush.com`, and sender name `Panna`. Keep the key out of this repository.

## Deploy updates

Pushes to `main` now run [the deploy workflow](../.github/workflows/deploy.yml). It installs dependencies, runs tests and a production build, transfers the exact commit to the instance, runs migrations, builds the Docker image, and replaces the container. The workflow checks both `/api/health` and `/read` on the public origin. If the new container fails its local health check, [the server script](../deploy/deploy-remote.sh) restores the previous container. The previous container and image remain available for a manual rollback after deployment.

The workflow uses the `PANNA_DEPLOY_KEY` GitHub Actions secret. Its public key is installed for `ubuntu` on the instance with SSH forwarding and PTY access disabled. The host's ED25519 key is pinned in the workflow. Runtime credentials stay in `/etc/panna/panna.env` on the instance. Use **Run workflow** in GitHub Actions to redeploy the current `main` commit manually.

Reader state and original files remain in Neon during instance replacement.

## Request limits

The app uses atomic, shared counters in Neon for costly and stateful API requests. Nginx supplies the client address; the database stores only its HMAC hash. Limits reset each minute and UTC day. A request above a limit receives HTTP 429 and a `Retry-After` header. The limits apply across app restarts and are set in `lib/api-rate-limit.ts`:

| Request group | Per minute | Per UTC day |
| --- | ---: | ---: |
| AI text and translation | 12 requests | 120 requests |
| Speech playback | 24 requests | 240 requests |
| Scanned imports, voice input, and EPUB parsing | 4 requests | 40 requests |
| Embeddings | 192 texts | 2,400 texts |
| Original files | 12 requests | 200 requests |
| Shelf and feedback | 120 requests | 2,000 requests |
| Import status checks | 60 requests | 1,000 requests |

There is also a 300-request-per-minute and 5,000-request-per-day ceiling across these groups for one client address. If a shared network has many readers, adjust the quotas before a larger launch. Rate limiting depends on Neon, so a database outage makes these routes return 503; the health check also reports 503 in that case.

## Reading habit metric

Run `npm run metrics:reading` from a checkout with a valid Neon database URL. The command outputs aggregate **Weekly Active Reading Days per User**: qualifying reading days in the trailing seven days divided by readers with at least one qualifying reading day in the trailing 28 days. It also outputs the weekly reader count and days per weekly reader. Dates use UTC. The command reads only day and session fields and does not print reader identifiers or reading content. On the production instance, use the builder image with the production environment file: `sudo docker run --rm --env-file /etc/panna/panna.env panna-migrate:<deployed-sha> node scripts/reading-metrics.mjs`.

For a pilot summary, run `npm run pilot:report`. Add `-- --feedback` to include readers' written reports; keep that output private. The production builder image can run the same `scripts/pilot-report.mjs` command. See [the pilot guide](pilot.md).

## Reading reminders

Email reminders are opt-in for signed-in readers. Set `RESEND_API_KEY` to a sending-only Resend key and `PANNA_REMINDER_FROM` to a sender on the verified domain, such as `Panna <reading@panna.katareayush.com>`. These are separate from Neon Auth's SMTP credentials. The reminder job checks the reader's chosen or learned local hour, skips days already read, and uses a per-reader, per-day idempotency key.

The deployment workflow can install the reminder key without displaying it. Create a sending-only Resend key for `panna.katareayush.com` and save it as the GitHub Actions secret `PANNA_REMINDER_RESEND_KEY`. On the next deployment, the workflow writes it into the root-owned production environment file before restarting Panna and enables the timer. Neon Auth masks its existing SMTP password, so that configured key cannot be read back for this purpose.

When both delivery settings are present, the deploy script installs [panna-reminders.service](../deploy/panna-reminders.service) and [panna-reminders.timer](../deploy/panna-reminders.timer) and enables the timer. Without them, the reader shows that email reminders are pending setup and the timer stays disabled. After adding the settings, run the deploy workflow manually to enable it. The timer calls a script inside the running container every hour. Check it with `systemctl status panna-reminders.timer` and `journalctl -u panna-reminders.service`.
