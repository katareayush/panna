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

Build the new images, run migrations first, then replace the app container. Keep the previous image available until `/api/health` and the reader flow pass. Reader state and original files remain in Neon during instance replacement.
