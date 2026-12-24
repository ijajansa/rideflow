# RideFlow Rentals — Deployment & Go-Live Guide

Stack: Laravel 12 · Inertia/React/TypeScript · Tailwind 4 · MySQL/MariaDB · INR.
Requirements: PHP 8.2+ (extensions: mbstring, xml, curl, zip, gd, intl, bcmath,
pdo_mysql), MySQL 8 / MariaDB 10.6+, Composer 2, Node 20+ (build-time only),
HTTPS certificate (required for web push + secure cookies).

## Option A — VPS (recommended)

```bash
# 1. Code
git clone <your-repo> rideflow && cd rideflow        # or unzip rideflow-final.zip
composer install --no-dev --optimize-autoloader
npm ci && npm run build                              # or build locally, upload public/build

# 2. Environment
cp .env.production.example .env                      # fill APP_URL, DB, SMTP, keys
php artisan key:generate                             # first install only
php artisan migrate --force
php artisan storage:link
php artisan db:seed --force                          # OPTIONAL demo data (remove before launch, below)

# 3. Optimise
php artisan config:cache && php artisan route:cache && php artisan view:cache

# 4. Permissions (web-server user, e.g. www-data)
chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache
```

Point the web root at `public/` (nginx `root /var/www/rideflow/public;` with
`try_files $uri $uri/ /index.php?$query_string;`, or Apache with the bundled
`public/.htaccess`). Force HTTPS at the server and set `APP_URL=https://…`.

### Cron (scheduler — reminders, overdue + GPS alerts, daily backup)

```cron
* * * * * cd /var/www/rideflow && php artisan schedule:run >> /dev/null 2>&1
```

### Queue worker (notifications)

`QUEUE_CONNECTION=database` ships in the template. Run a worker under
supervisor/systemd: `php artisan queue:work --tries=3 --timeout=90`, restart it
on every deploy (`php artisan queue:restart`). Without a worker, mail/push
notifications queue up instead of sending.

## Option B — Shared hosting (cPanel-style)

1. Build locally (`npm run build`) — most shared hosts have no Node.
2. Upload the project **outside** `public_html`, then point the domain's
   document root at the project's `public/` folder (or symlink
   `public_html` → `public`). Never expose the project root itself.
3. Create the MySQL database + user in cPanel; put them in `.env`
   (from `.env.production.example`).
4. Via SSH/Terminal (or cPanel cron one-off): `composer install --no-dev`,
   `php artisan key:generate`, `php artisan migrate --force`,
   `php artisan storage:link`, cache commands above.
   No SSH? Run migrations locally against the remote DB only if your host
   allows remote MySQL — otherwise ask the host to enable terminal access;
   RideFlow needs Artisan for launch tasks.
5. Cron job (every minute): `cd ~/rideflow && php artisan schedule:run`.
   Shared hosts rarely allow long-running queue workers — use
   `QUEUE_CONNECTION=sync` there (notifications send inline; slightly slower
   booking requests) or a per-minute cron:
   `php artisan queue:work --stop-when-empty`.
6. Enable the free AutoSSL/Let's Encrypt certificate — HTTPS is mandatory
   for web push and strongly recommended for logins/payments.

## Integrations

### SMTP (email notifications)
Set `MAIL_MAILER=smtp` + host/port/username/password in `.env`, and a real
`MAIL_FROM_ADDRESS` on your domain (SPF/DKIM records at your DNS provider or
mail lands in spam). Test: book a bike as a customer and confirm the
"Booking received" + staff "New booking" emails arrive.

### Razorpay (online payments)
1. dashboard.razorpay.com → Settings → API Keys: copy Key Id + Secret into
   `RAZORPAY_KEY` / `RAZORPAY_SECRET`.
2. Settings → Webhooks: add `https://YOUR-DOMAIN/webhooks/razorpay`, event
   **payment.captured**, set a webhook secret → `RAZORPAY_WEBHOOK_SECRET`.
   Signatures are verified server-side; a paid booking still stays *pending*
   until documents are verified and the store confirms.
3. Do one live ₹1 test booking end-to-end, then refund it from Razorpay.

### GPS provider (live location + bike on/off)
Superadmin → Platform Settings → GPS: provider name, API base URL, API key,
webhook secret (stored encrypted), then turn **Simulator mode off**. Map each
tracker's device id on the bike edit page. Webhook: `POST /webhooks/gps`
(HMAC-SHA256 signature header). Full payload/commands guide is in README.md
("GPS provider integration guide"). Until connected, simulator mode shows
clearly-labelled demo movement — **turn it off or connect a provider before
launch** so customers never see fake locations.

### Web push (new-booking alerts)
1. `php artisan rideflow:vapid-keys` → paste the three lines into `.env`.
2. Serve over HTTPS (browsers refuse push subscriptions on HTTP).
3. Superadmin/vendor opens the dashboard → **Enable booking push** in the
   sidebar → allow notifications. New bookings then push even when the tab
   is closed; the in-dashboard popup + sound works regardless of push setup.
Rotating VAPID keys invalidates existing subscriptions (users re-enable).

## Launch commands

```bash
php artisan rideflow:health        # DB/cache/storage/config + launch warnings
php artisan rideflow:backup        # timestamped DB dump → storage/app/backups
php artisan rideflow:remove-demo   # DRY-RUN: shows demo data that would be deleted
php artisan rideflow:remove-demo --force   # deletes demo data (needs a real superadmin first)
php artisan rideflow:vapid-keys    # generate web-push keys
```

Backups also run daily at 02:30 via the scheduler — **copy
`storage/app/backups` off-server** (S3/rclone/another host) and test a restore.

## Go-live checklist

- [ ] `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://…`, HTTPS forced
- [ ] Real superadmin account created (strong password); demo superadmin not used
- [ ] `php artisan rideflow:remove-demo` dry-run reviewed, then `--force` run
- [ ] Platform Settings: site name, support email/phone, cancellation policy,
      commission %, booking buffer, extra-hour grace
- [ ] Real vendors/stores/categories pricing/bikes entered; PUC/insurance/RC
      expiry dates filled; bike photos uploaded
- [ ] SMTP tested (booking + new-booking staff email received, not in spam)
- [ ] Razorpay live keys + webhook + ₹1 test payment/refund done
      (or consciously launching pay-at-store only)
- [ ] GPS: real provider connected + simulator OFF (or GPS hidden until ready)
- [ ] VAPID keys set; superadmin + each vendor enabled booking push on their device
- [ ] Cron `schedule:run` every minute; queue worker running (or sync on shared hosting)
- [ ] `php artisan rideflow:health` clean; `rideflow:backup` tested + off-server copy
- [ ] `config:cache` / `route:cache` / `view:cache` after final `.env`
- [ ] Test the full journey on a phone: browse → book → success popup →
      staff popup/push → verify docs → confirm → trip start/end photos → settlement
- [ ] `/sitemap.xml` and `/robots.txt` reachable; submit sitemap in Google Search Console
- [ ] File permissions: `storage/` + `bootstrap/cache/` writable by web user only

## Updating later

```bash
php artisan down
git pull            # or unzip the new release over the old code (keep .env + storage/)
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan migrate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache
php artisan queue:restart
php artisan up
php artisan rideflow:health
```


## Realtime chat (Phase 10 — Laravel Reverb)

Marketplace chat runs over a Reverb websocket server on VPS installs:
set the `REVERB_*` / `VITE_REVERB_*` env values, run
`php artisan reverb:start` under systemd/Supervisor next to the queue
worker, and proxy `/app` through nginx. Full guide:
[`docs/REALTIME-CHAT.md`](REALTIME-CHAT.md). On shared hosting the
chat automatically falls back to 5-second polling — no setup needed.
