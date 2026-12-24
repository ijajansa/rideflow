# RideFlow Realtime Chat — Laravel Reverb (Phase 10)

Marketplace chat is realtime over **Laravel Reverb** (official Laravel
websocket server). Private channel `conversation.{id}` carries
`message.sent`, `messages.read`, `offer.updated`, `deal.updated` and
typing whispers; `presence-conversation.{id}` powers online status;
`user.{id}` carries unread-message events for header badges.
Only the buyer and seller of a conversation can join its channels
(`routes/channels.php`).

**Fallback:** if the socket cannot connect (shared hosting, Reverb
down), the chat UI shows “Reconnecting” and automatically polls
`GET /my/chats/{id}/messages?after_id=…` every 5 seconds. No message
is ever lost — every message is stored in MySQL first, broadcast second.

## 1. Environment

```dotenv
BROADCAST_CONNECTION=reverb
QUEUE_CONNECTION=database          # broadcasts are queued jobs

REVERB_APP_ID=123456               # any number
REVERB_APP_KEY=<random-string>     # public: sent to the browser
REVERB_APP_SECRET=<random-string>  # private: server only
REVERB_HOST=rideflow.example.com   # public host the browser connects to
REVERB_PORT=443                    # public port (443 behind nginx TLS)
REVERB_SCHEME=https
REVERB_SERVER_HOST=0.0.0.0         # where the Reverb process listens
REVERB_SERVER_PORT=8080

VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST="${REVERB_HOST}"
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

Local development: `REVERB_HOST=127.0.0.1`, `REVERB_PORT=8080`,
`REVERB_SCHEME=http`, then `npm run build` (Vite bakes `VITE_*` in).

## 2. Run the servers

Three long-running processes in production:

```bash
php artisan reverb:start            # websocket server (port 8080)
php artisan queue:work --tries=3    # broadcast + notification jobs
php artisan schedule:run            # via cron every minute (existing)
```

### systemd example (`/etc/systemd/system/rideflow-reverb.service`)

```ini
[Unit]
Description=RideFlow Reverb websocket server
After=network.target

[Service]
User=www-data
WorkingDirectory=/var/www/rideflow
ExecStart=/usr/bin/php artisan reverb:start --host=0.0.0.0 --port=8080
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

`systemctl enable --now rideflow-reverb`. Run the queue worker the
same way (or under Supervisor with `autorestart=true`).

After every deploy: `php artisan queue:restart` and restart Reverb
(`systemctl restart rideflow-reverb`) so new code/config is loaded.
Reverb holds connections in memory — a restart briefly disconnects
clients; Echo reconnects automatically and polling covers the gap.

## 3. nginx websocket proxy (TLS termination)

Browsers connect to `wss://rideflow.example.com/app/...`; nginx
proxies to the local Reverb process:

```nginx
location /app {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "Upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 120s;
}
```

With this, `REVERB_HOST=rideflow.example.com`, `REVERB_PORT=443`,
`REVERB_SCHEME=https`. Do **not** expose port 8080 publicly.

## 4. Shared hosting limitation

Most shared hosts cannot run a permanent websocket process. RideFlow
still works: leave the `REVERB_*` values blank (or keep them set —
connection simply fails) and chat uses the 5-second polling fallback
with the “Reconnecting” indicator. Typing/online indicators need the
socket; messages, offers, deals, read receipts and notifications all
work without it. For true realtime, use a VPS (Option A in
`docs/DEPLOYMENT.md`) or a managed Pusher-compatible service.

## 5. Scaling notes

- One Reverb process handles thousands of concurrent chat connections
  for a single-city marketplace comfortably.
- Horizontal scaling: run multiple Reverb nodes with
  `REVERB_SCALING_ENABLED=true` and a shared Redis
  (`REDIS_HOST`/`REDIS_PORT`/`REDIS_PASSWORD`) so broadcasts reach
  clients on every node; put the nodes behind the nginx upstream.
- Broadcasts ride the normal queue — keep `queue:work` running, or
  messages appear only via polling. Monitor the `jobs` table depth.
- Attachments are stored on the `public` disk
  (`storage/app/public/chat-attachments/…`, max 5 MB,
  jpg/png/webp/gif/pdf) — ensure `php artisan storage:link` has run
  and the disk is backed up with the rest of `storage/`.
