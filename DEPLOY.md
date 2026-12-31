# Deploying the site

The site is a long-running Node 24 server with a writable disk (SQLite database at
`DATA_DIR/site.db` plus uploads in `DATA_DIR/uploads`). It needs a persistent volume and a
TLS-terminating proxy in front of it.

The repo now ships everything needed for a one-command deploy with **Docker Compose + Caddy**:

- `Dockerfile` — multi-stage build (Node 24 slim, runs as the unprivileged `node` user, listens on `4321`, data in `/app/data`). Works on `linux/amd64` and `linux/arm64` (Oracle Ampere).
- `docker-compose.yml` — `app` + `caddy` (automatic Let's Encrypt HTTPS, HTTP→HTTPS redirect, `www` → bare domain redirect, real client IP/scheme forwarding) and a named volume `site_data` for the database and uploads.
- `deploy/Caddyfile` — the Caddy config (reads `DOMAIN` from `.env`).
- `GET /api/health` — liveness endpoint used by the Docker healthcheck and uptime monitors.

**When you buy a domain, the only thing that changes is `DOMAIN` in `.env` plus two DNS records.**
No code changes, no rebuild settings to edit, no manual certificate setup.

---

## 1. Recommended free host: Oracle Cloud Always Free

Oracle's Always Free tier is the best fit because the site needs a full Linux VM with a
persistent disk and a long-running Node process. As of December 2026 it includes (in your home
region, for the life of the account):

- Ampere A1 (ARM) compute: up to **2 OCPU / 12 GB RAM** total, or
- 2× AMD micro VMs (`VM.Standard.E2.1.Micro`, 1/8 OCPU, 1 GB RAM each),
- **200 GB** block storage total, **10 TB/month** outbound data transfer.

The guide below uses one small Ampere A1 VM (1 OCPU / 6 GB is plenty). Oracle asks for a card
for identity verification; Always Free resources are not charged. Create the account at
<https://www.oracle.com/cloud/free/>.

### 1.1 Buy the domain and note your VM IP

Buy the domain from any registrar (Cloudflare Registrar, Porkbun, Namecheap, etc.; typically
US$10–15/year). Do not buy hosting add-ons — you only need the domain.

### 1.2 Create the VM

1. Oracle Cloud console → **Compute → Instances → Create instance**.
2. **Image:** Canonical Ubuntu 24.04 (aarch64 for Ampere).
3. **Shape:** Ampere → `VM.Standard.A1.Flex` → **1 OCPU, 6 GB memory** (you can later use up to
   2 OCPU / 12 GB total free). If you see "out of host capacity", try another availability
   domain, or use a `VM.Standard.E2.1.Micro` AMD instance (1 GB RAM — add 1 GB of swap).
4. **Networking:** keep the default VCN subnet with a public IPv4 address; download the SSH key.
5. Create the instance and copy its **public IP address**.

### 1.3 Open ports 80 and 443 (two places)

Caddy needs port 80 (HTTP redirect + certificate issuance) and 443 (HTTPS).

1. **Cloud firewall (VCN Security List):** Networking → Virtual Cloud Networks → your VCN →
   Security Lists → Default Security List → **Add Ingress Rules** twice:
   - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port Range `80`
   - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port Range `443`
2. **Inside the VM (Oracle's Ubuntu images ship with an iptables firewall):**

   ```bash
   ssh ubuntu@YOUR_SERVER_IP
   sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
   sudo sh -c 'iptables-save > /etc/iptables/rules.v4'
   ```

### 1.4 Install Docker

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
# Log out and back in so the group change applies, then:
docker --version && docker compose version
```

### 1.5 Get the site and fill in `.env`

```bash
git clone https://github.com/uzoukwumichael/personal-site.git
cd personal-site
cp .env.example .env
openssl rand -hex 32        # copy the output into SESSION_SECRET
nano .env
```

Set at least these values in `.env`:

```ini
DOMAIN=yourdomain.com            # bare domain: no https://, no www.
ADMIN_PASSWORD=...               # 8+ characters for /admin/login
SESSION_SECRET=...               # the 32-byte hex string from openssl
GROQ_API_KEY=...                 # optional: live AI assistant + admin AI drafts
```

Leave `SITE_URL=` blank: Docker Compose fills it in as `https://DOMAIN` automatically.

### 1.6 Point the domain at the VM

At your registrar's DNS settings, add:

| Type | Name | Value | Notes |
| --- | --- | --- | --- |
| A | `@` (or blank) | `YOUR_SERVER_IP` | the bare domain |
| A | `www` | `YOUR_SERVER_IP` | optional; `www` will 301-redirect to the bare domain |

(CNAME `www` → your bare domain also works.) Keep the records **DNS-only** (not proxied) for
the first certificate issue. Wait a few minutes and check from your computer:

```bash
nslookup yourdomain.com
```

### 1.7 Start the stack

```bash
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 app
docker compose logs --tail=50 caddy
```

The first start builds the image, applies the database schema, and Caddy requests the
certificate. Then check:

```bash
curl -I https://yourdomain.com
curl -I https://www.yourdomain.com                 # expect 301 to https://yourdomain.com
curl -s https://yourdomain.com/ | grep -o '<link rel="canonical"[^>]*>'
curl -s https://yourdomain.com/robots.txt | head
curl -s https://yourdomain.com/sitemap.xml | head
```

The canonical must be `https://yourdomain.com/...`. Sign in at
`https://yourdomain.com/admin/login`, then submit `https://yourdomain.com/sitemap.xml` in Google
Search Console and Bing Webmaster Tools.

### 1.8 Updating and backups

```bash
# update to the latest commit (data stays in the site_data volume)
git pull
docker compose up -d --build

# safe backup (briefly stops the app so SQLite is copied consistently)
docker compose stop app
docker run --rm -v personal-site_site_data:/data -v "$PWD:/backup" alpine \
  tar czf /backup/site-data-$(date +%F).tgz -C /data .
docker compose start app
```

To restore, put the `.tgz` in `./backup/`, stop `app`, extract it into the volume
(`rm -rf /data/* && tar xzf /backup/<file>.tgz -C /data`), and start `app` again.

### 1.9 Changing domain later

Edit `DOMAIN` in `.env`, update the DNS records, then run `docker compose up -d`. Compose
recreates both containers with the new `SITE_URL` and Caddy obtains a certificate for the new
domain. Nothing else to change.

### Oracle notes

- Always Free Ampere instances can be reclaimed if they stay idle for 7 days (95th-percentile
  CPU, network and memory all under 20%). A small uptime monitor or occasional SSH/activity is
  usually enough; paid upgrade removes the risk.
- The boot volume is part of the 200 GB free block storage; 50 GB is plenty.
- Prefer a paid host later? Any Docker host works identically.

---

## 2. Other ways to host the same repo

### Any VPS with Docker

Run steps **1.4 → 1.7** on any Ubuntu/Debian VPS (Hetzner, DigitalOcean, IONOS, etc.). Open
ports 80 and 443 in that provider's firewall too.

### Northflank Sandbox (free container + persistent volume)

Northflank's free Sandbox gives up to $20/month of resources (always on, no sleeping, persistent
volumes available; card required for verification; positioned as a sandbox, not production).

1. Create a service from this GitHub repo and choose **Dockerfile** as the build type.
2. Port: `4321`, HTTP. Health check path: `/api/health`.
3. Add a persistent volume mounted at `/app/data`.
4. Environment variables: `SITE_URL=https://yourdomain.com`, `DATA_DIR=/app/data`,
   `ADMIN_PASSWORD`, `SESSION_SECRET`, optionally `GROQ_API_KEY`, `GEMINI_API_KEY`,
   `FORCE_HTTPS=1`.
5. Add your custom domain in Northflank and create the DNS record they show you.
   Do **not** set `DOMAIN` or deploy Caddy there — Northflank terminates TLS for you.

### Render / Railway / Fly.io

Not recommended for the primary deployment: free Render services sleep and have no persistent
disk (SQLite and uploads are lost), and Fly/Railway free tiers are trial-like or pay-as-you-go.
See `README.md` for the full comparison.

### Plain VPS without Docker

Install Node 24, run `npm ci && npm run build`, run `node dist/server/entry.mjs` under systemd
with `HOST=127.0.0.1`, `PORT=4321`, `DATA_DIR`, `SITE_URL=https://yourdomain.com`,
`ADMIN_PASSWORD`, `SESSION_SECRET`, and put Caddy or nginx in front for TLS (forwarding
`X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host` and overwriting client-supplied values).

---

## 3. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| `Set DOMAIN in .env` on `docker compose up` | `DOMAIN` is empty. Put the bare domain in `.env` (no `https://`, no `www.`). |
| Caddy logs `no such host` / ACME errors | DNS records have not propagated yet or point at the wrong IP. Check `nslookup yourdomain.com`, then `docker compose restart caddy`. |
| Caddy times out on port 80 | Port 80 is blocked in the VCN Security List or by the VM iptables rules — redo step 1.3. |
| Browser shows 502 | The app is not healthy. `docker compose logs app`; the app waits for `DATA_DIR` to be writable. |
| `permission denied` for docker | Log out and back in after `usermod -aG docker`. |
| Ports already in use | Stop any existing web server (`sudo systemctl stop apache2 nginx`) before starting Compose. |
| Let's Encrypt rate limit | Wait an hour; avoid repeated restarts while DNS is wrong. |

## 4. After deploy checklist

- `https://yourdomain.com` loads and redirects from `http://` and `www.`
- `<link rel="canonical">` and `og:url` use `https://yourdomain.com`
- `/robots.txt` points its `Sitemap:` line at your domain and allows AI crawlers
- `/sitemap.xml`, `/rss.xml`, `/llms.txt` are reachable
- `/admin/login` works; change `ADMIN_PASSWORD` if it was ever shared
- Contact form lands in `/admin/inbox`
- `https://yourdomain.com/api/health` returns `{"ok":true,...}`
- Uptime monitor (e.g. UptimeRobot free) pointed at `/api/health` — also keeps Oracle from seeing the VM as idle
