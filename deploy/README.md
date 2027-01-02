# Casamia deploy

The whole store from one compose file and one settings file (FR-044, research R15):

| Service         | What it is                                                                 |
| --------------- | -------------------------------------------------------------------------- |
| `caddy`         | HTTPS for the shop and the backend; certificates obtained and renewed      |
| `storefront`    | the shop (Next.js), image `casamia-storefront`                             |
| `medusa-server` | the API and the admin at `/app`; applies database migrations at start      |
| `medusa-worker` | background jobs and events; no admin (FR-046)                              |
| `postgres`      | the database (named volume `postgres-data`)                                |
| `redis`         | events, jobs, locks and cache (named volume `redis-data`)                  |
| `backup`        | the nightly database backup to an R2 bucket, kept 30 days, and the restore |

Files: `docker-compose.yml`, `Caddyfile`, `.env.example` (every setting), `backup/` (the backup
image and its scripts) and `tests/` (the deploy tests). The storefront and backend images are
built from `apps/storefront/Dockerfile` and `apps/backend/Dockerfile`; they run as the `node`
user, and the backup as `postgres`.

## Try it on a laptop

Docker with Compose 2.24 or newer. The deploy tests' settings (`tests/compose.test.yml`,
`tests/stack.env`) build the images from this checkout, use a local S3 server in place of
Cloudflare R2, and serve HTTPS on port 8443 only, for `shop.localhost` and `api.localhost`. From
the repository root:

```bash
C="docker compose -f deploy/docker-compose.yml -f deploy/tests/compose.test.yml \
  --env-file deploy/tests/stack.env -p casamia-deploy-test"
$C build
$C up -d --wait medusa-server
$C exec -T -e ADMIN_EMAIL=owner@casamia.test -e ADMIN_PASSWORD=<a password> \
  medusa-server medusa exec ./src/scripts/seed.js        # prints MEDUSA_PUBLISHABLE_KEY=pk_…
MEDUSA_PUBLISHABLE_KEY=pk_… $C up -d --wait
```

Then open `https://shop.localhost:8443/en` and `https://api.localhost:8443/app` (sign in with the
owner above). The browser warns about the certificate: it comes from Caddy's own local authority.
A photo uploaded in the admin is saved in the local S3 server but does not show: the test stack's
photo address (`S3_FILE_URL`) is a placeholder.

```bash
$C run --rm backup backup.sh                    # a backup now
$C run --rm backup rclone lsf backup:backups    # the backups in the bucket
$C down --volumes                               # stop and delete everything
```

`pnpm test:deploy` does all of this by itself and checks the result: every service healthy, the
shop, admin and Store API through Caddy, the worker without the admin, a photo upload in the
admin, a server start after an upgrade that removed a link, the settings checks, the backups and
the restore, and the images. CI runs it on an amd64 and an arm64 machine.

## Staging on the free Oracle server

The steps for the first deploy, in order (FR-052). The parts marked **Adel** need his accounts;
everything else can be done by whoever has the server.

### 1. Photo and backup storage (Adel, T188)

In the Cloudflare dashboard, **Storage & databases** → **R2** → **Overview**:

1. The first time, complete the checkout that adds R2 to the account. The free monthly usage
   (10 GB stored, 1 million writes, 10 million reads, downloads free) is far above what staging
   uses; only usage above it is charged.
2. **Create bucket** twice: `store-media` (the photos) and `store-backups` (the nightly
   database backups). Location: automatic (no jurisdiction, so the endpoint below stays the
   usual one); storage class: Standard (the free usage covers only Standard).
3. Open `store-media` → **Settings** → **Public Development URL** → **Enable**, type `allow`,
   **Allow**; **Public URL Access** then shows **Allowed**. Copy its address
   (`https://pub-<id>.r2.dev`): this is the photo address for staging. Cloudflare limits r2.dev
   traffic and means it for testing, so the photos move to an address on the domain before
   launch (T214). The backups bucket stays private.
4. Back on **Overview** → **Account Details** → **API Tokens** → **Manage** → **Create Account
   API token**: name `casamia-server`, permission **Object Read & Write**, applied to the two
   buckets only. Keep the page open: it shows the **Access Key ID** and the **Secret Access Key**
   only once (if they are lost, delete the token and make a new one), and the **S3 endpoint**
   (`https://<account-id>.r2.cloudflarestorage.com`, the **Default** one). The **Token value**
   and the bucket's `r2.dev` address are neither. These go only in the server's `deploy/.env`
   (step 5), never in the repository or a chat.

### 2. The photo address for the images (Adel)

GitHub → the repository → **Settings** → **Secrets and variables** → **Actions** → **Variables**
→ **New repository variable**: `PHOTO_URL` = the `store-media` address from step 1, without a
trailing slash. The images workflow (`.github/workflows/images.yml`) builds the storefront with
it and stops, naming it, while it is missing.

### 3. The images

Each merge to `main` publishes `ghcr.io/adelelsayedahmed/casamia-storefront` and
`casamia-backend`, for amd64 and arm64, tagged `sha-<short id>` and `main`. They take the
repository's visibility, so while it is public they are too, with nothing to click (checked on 15
Dec 2026: both pulled with no login). The images hold no secret (`tests/images.test.ts`). If the
repository is ever made private, sign the server in once with
`docker login ghcr.io -u <github user>` and a token that may only read packages.

### 4. The server (Adel, T198)

The account stays on the Free Tier, never Pay As You Go, so nothing can be charged (Adel, 15 Dec
2026). Free servers run only in the home region picked at sign-up (staging: Saudi Arabia West,
Jeddah). In the Oracle Cloud console:

1. **Networking** → **Virtual cloud networks** → **Actions** → **Start VCN Wizard** → **Create
   VCN with Internet Connectivity**, name `casamia`. (A network made inside the instance form
   leaves "Assign a public IPv4 address" switched off.)
2. **Compute** → **Instances** → **Create instance**: image **Ubuntu 24.04**; shape
   **VM.Standard.A1.Flex** (Ampere, ARM) with **2 OCPUs and 12 GB**, the whole Always Free
   allowance; capacity on demand; the `casamia` network and its **public** subnet, with **Assign
   a public IPv4 address** on; your SSH public key; boot volume 100 GB. Create. ("Out of host
   capacity": try again later or another availability domain.)
3. **Networking** → the `casamia` network → **Security** → its **Default Security List** →
   **Add ingress rules**: source `0.0.0.0/0`, TCP, destination ports `80,443`.

Oracle may stop a free server that is quiet for 7 days: processor, network and memory all under
20% (staging uses about 1.2 GB of the 12 GB). Adel accepts this for staging (15 Dec 2026). If it
happens, nothing is lost: **Compute** → **Instances** → the server → **Start**. Docker, the
firewall and every service start again by themselves, and the address stays the same.

Then over SSH (`ssh ubuntu@<ip>`):

```bash
# Oracle's Ubuntu image lets in only SSH and refuses the rest at a REJECT line: let the web in
# just above it.
n=$(sudo iptables -L INPUT --line-numbers -n | awk '$2 == "REJECT" {print $1; exit}')
sudo iptables -I INPUT "$n" -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo iptables -I INPUT "$n" -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo netfilter-persistent save
# Docker with Compose.
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu && exit          # sign in again for the group to apply
# The deploy folder, from the public repository.
git clone https://github.com/Adelelsayedahmed/casamia.git && cd casamia/deploy
cp .env.example .env && chmod 600 .env
```

### 5. The settings

Fill in `deploy/.env` (every setting is described there). For staging:

- `SITE_HOST=<ip with dashes>.sslip.io` and `BACKEND_HOST=api.<ip with dashes>.sslip.io`, for
  example `203-0-113-7.sslip.io`: names that point at the server's address, until the domain
  exists. Caddy gets their certificates.
- `POSTGRES_PASSWORD`, `JWT_SECRET`, `COOKIE_SECRET`: each `openssl rand -hex 32`.
- `S3_*`: the S3 endpoint, `store-media`, region `auto`, the key pair, and `S3_FILE_URL` = the
  same photo address as `PHOTO_URL`.
- `BACKUP_S3_*`: the same endpoint and key pair, bucket `store-backups`.
- `SMTP_*`, `EMAIL_FROM`: Resend's SMTP and the sender (feature 003): `SMTP_HOST=smtp.resend.com`,
  `SMTP_PORT=587`, `SMTP_USER=resend`, `SMTP_PASS=` the Resend API key. Until the domain is
  bought and verified in Resend, `EMAIL_FROM=Casamia <onboarding@resend.dev>`, and Resend delivers
  only to the Resend account's own address; afterwards `EMAIL_FROM=Casamia <orders@<domain>>`.
  Empty: the emails go to the backend's log. With `SMTP_HOST` and no `EMAIL_FROM`, the backend
  stops at once, naming it. An email Resend refuses is tried again every 10 minutes for 24 hours.
- `PAYMOB_*`: paying online (feature 004). Leave them empty for now; see "Paying online" below.
- `SITE_INDEXABLE=false`: staging stays out of search engines (FR-054).
- `IMAGE_TAG`: empty (`main`), or a `sha-<short id>` to pin one change.

### 6. First start (T211)

From `casamia/deploy` on the server:

```bash
docker compose build backup                        # the backup image is built on the server
docker compose up -d --wait medusa-server          # creates the database's tables
read -rp "Owner email: " ADMIN_EMAIL; read -rsp "Password: " ADMIN_PASSWORD; echo
export ADMIN_EMAIL ADMIN_PASSWORD                  # typed, so the password is in no history
docker compose exec -e ADMIN_EMAIL -e ADMIN_PASSWORD \
  medusa-server medusa exec ./src/scripts/seed.js  # prints MEDUSA_PUBLISHABLE_KEY=pk_…
unset ADMIN_PASSWORD
```

Put the printed key in `.env` as `MEDUSA_PUBLISHABLE_KEY`, then start everything:

```bash
docker compose up -d --wait
```

The seed sets up the store for Egypt, the 27 governorates, the starting categories and the
owner's admin login, once (running it again changes nothing the owner edited).

**The first account is the Owner** (feature 005): whoever signs in first at `https://api.<…>/app` while the
team's list is empty, so sign in once right after the seed. On a shop that was running before feature 005
it is the same: the account that is there becomes the Owner at its next sign-in. Everyone else is added on
the **Team** page, with a role, and gets an invitation by email that works for 7 days. No account is ever
made on the server again, and nobody shares one.

Staging also has the example catalogue (Adel, 18 Dec 2026, `docs/decisions.md`): products,
photos, collections, the sale and looks, for trying the shop. Its photos are not in the backend
image (T210), so this one run borrows them from the repository on the server. Run it after the
seed:

```bash
docker compose run --rm --no-deps -T \
  -v "$HOME/casamia/apps/backend/src/scripts/seed-data/photos:/app/src/scripts/seed-data/photos:ro" \
  medusa-server medusa exec ./src/scripts/placeholder-catalogue.js
```

It adds only what is missing, so running it again keeps everything the owner changed. The shop
shows new products within `CATALOG_CACHE_SECONDS` (5 minutes).

### 7. Check it (T199)

From a laptop with this repository:

```bash
STAGING_URL=https://<ip with dashes>.sslip.io pnpm test:post-deploy
```

It checks the HTTPS certificates, `/en` and `/ar`, `/en/shop`, `/en/sale` and the page of the first
piece the shop lists, `/en/bag` (empty for a new visitor) and `/en/checkout` (back to the bag
without one), the admin's sign-in page at `https://api.<…>/app`, the security headers, the
"do not index" signals (header, meta tag, `robots.txt`), that a notice of a payment Paymob did not
sign is refused, that no password is asked (FR-053, FR-054), and that the images on GHCR hold both
CPU types (`IMAGE_TAG`, `main` unless set).
`STAGING_BACKEND_URL` overrides the backend's address.

### Updating

Update the backend and the storefront together, and go back with both: an older storefront can't read an
order's page that has a delivery day (feature 005).

After a merge, once `images.yml` has finished:

```bash
git pull && docker compose pull && docker compose up -d --wait
```

The backend applies new database migrations as it starts. When a change adds starting data
(feature 002 added VAT, the shared Fabric option and the Sofa and Mattress size rules), run the
seed again, as in step 6; it adds only what is missing.

Feature 003 (the bag, checkout and orders) adds its tables the same way: the bag's codes, cancel
requests, the wishlist, the newsletter and the sign-in links. After that first update, in the
admin:

- **Delivery fees**: a fee for each governorate the shop delivers to (0 for free). A governorate
  without one offers WhatsApp at checkout instead of an order.
- **Casamia settings**: the team's email, where "New order" and "Cancellation request" go.
- The email settings in `.env` (step 5), then `docker compose up -d` to restart with them.

Feature 004 (payments) adds its tables the same way: payments being made online, payments the team
records, payment requests and refunds. Run the seed again after that update: it adds paying online
to the store. Until the keys below are typed, checkout offers cash on delivery only.

## Opening the shop (feature 006)

In this order, on the same server. The steps marked **Adel** need Adel's accounts or word; the others can be
done by whoever has the server. All commands are typed in `casamia/deploy`. At any moment, this says what is left,
and where to put it right. It changes nothing:

```bash
bash launch-check.sh      # ✓ done   ✗ stops the opening   ! advised   ? could not be checked
```

1. **Update** the server (above), then **a backup**: `docker compose run --rm backup backup.sh`.
2. **The domain (Adel).** Buy it and add it to Cloudflare, which the photo address needs too. Under **DNS**, add three
   **A** records with the server's IP: the domain itself, `api` and `www`. All **DNS only** (the grey cloud), or Caddy
   can't get their certificates. Then in `.env`, and `docker compose up -d --wait`:

   ```bash
   SITE_HOST=<domain>
   BACKEND_HOST=api.<domain>
   OLD_SITE_HOST="<the SITE_HOST before>, www.<domain>"  # their pages lead to the same ones at the domain
   OLD_BACKEND_HOST=<the BACKEND_HOST before>            # still answers Paymob; its admin leads to the new one
   ```

   An old name must never be one of the two new ones, or the web front does not start and the shop is closed.
   Everyone signs in again at the new address. Keep the old names for as long as the server keeps its IP.

3. **The photo address (Adel)**: "The photo address" below, `media.<domain>`. Before the real photos are uploaded.
4. **The emails (Adel).** In Resend, add the domain and the DNS records it shows, wait for "Verified", then set
   `EMAIL_FROM=Casamia <orders@<domain>>` in `.env` and `docker compose up -d --wait`.
5. **What the shop says (Adel)**, in the back office: Seller's details and the nine pages (**Pages**), the showroom,
   WhatsApp, the photos and the sale (**Homepage content**), the **Delivery fees**, the team, and the real pieces with
   photos, both languages and prices. To keep an example piece as your own, give it your photos and remove the
   example's: it is then no example any more. Look through **Codes and offers** too: the ones made for trying stay,
   and would still work. This step takes the longest, and the shop can be tried all along.
6. **Clear the trial.** Before the live keys: it refuses once the shop takes real payments.

   ```bash
   bash clear-trial.sh
   ```

   It shows what goes (orders, customers, bags, bookings, sign-ups, reviews, the example pieces with their looks and
   collections) and what stays, with counts, and asks for the words `clear the trial`. Read the names: a look whose
   pieces all go, goes too, in your own photo as well. It makes a backup, closes the shop for about a minute, clears
   all of it or nothing, and opens the shop again. Keep the backup's name it prints. The pieces that were in trial
   orders are named: count their stock again. Your own photo files stay in the storage, and the orders' numbers go on
   from the trial's.

7. **Paying online (Adel)**: "Paying online" below, with the **live** keys and the live integrations' ids, each with
   the Webhook URL `https://api.<domain>/hooks/paymob`. Then order one cheap piece with a real card, see it paid in
   the back office, and refund it there.
8. **Measuring (Adel)**: "Measuring" below. Optional.
9. **The alerts (Adel)**: "Outside checks" below, with the domain's addresses. Try each once: stop the shop for ten
   minutes (`docker compose stop storefront`, then `docker compose start storefront`) and see the email arrive.
   On an open shop they matter more: Oracle may stop a free server after 7 quiet days (step 4 of staging), and the
   uptime alert is then how you hear of it.
10. **Look**: `bash launch-check.sh` shows no ✗ and no ?, and what it lists at its end is confirmed: the lawyer, the
    alerts, the real payment, the words, the photos and the logo. A backup once more.
11. **Open (Adel's word)**: `SITE_INDEXABLE=true` in `.env`, `docker compose up -d --wait`, then "Google Search"
    below. From now on `clear-trial.sh` refuses.

**The way back**, if something fails:

- **The domain, the emails, the keys, search engines** (steps 2, 4, 7, 11): put the lines of `.env` back as they were
  and `docker compose up -d --wait`. For step 2, `SITE_HOST` and `BACKEND_HOST` get the old names and the two `OLD_`
  lines are emptied. A browser that opened the old address in the last hour may still go to the domain: wait, or
  try another. Search engines drop the pages again as they next come by.
- **The photos** (step 3): the same command with the two addresses the other way round, and the old address in
  `S3_FILE_URL` and `PHOTO_URL`, with the storefront's image built again and pulled, as there. Leave the old address
  switched on.
- **The clearing** (step 6): the backup it made brings everything back, apart from the example pieces' photo files.
  What was ordered or changed after it is lost:

  ```bash
  docker compose stop storefront medusa-worker medusa-server
  docker compose exec postgres sh -c \
    'dropdb -U "$POSTGRES_USER" --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
  docker compose run --rm backup restore.sh casamia-<…>.sql.gz
  docker compose exec redis redis-cli FLUSHALL
  docker compose up -d --wait
  ```

## Paying online (Adel)

The backend talks to Paymob with five settings: test keys on staging, live keys only on the live
shop. Only Adel types them, on the server; they are never sent in a chat, printed or committed.
**The API key is the same in test and live** (Paymob's
[guide](https://developers.paymob.com/paymob-docs/need-help/setup-guides/getting-integration-credentials)):
treat the one on staging as a live key.

1. In [Paymob's dashboard](https://accept.paymob.com/portal2/en/login), in **test mode** for
   staging: **Settings** → **API Keys** (under Developers) has the secret key, the public key and
   the API key; **Settings** → **Account Info** has the HMAC secret. **Settings** → **Payment
   Integrations** lists the ways to pay, each with its id, another in test than in live.
2. There, open each integration used and set its **Webhook URL** (its "transaction processed
   callback") to `https://<BACKEND_HOST>/hooks/paymob`. The shop names this address with every
   payment too; the dashboard's covers refunds made in the dashboard itself.
3. On the server, in `casamia/deploy`:

   ```bash
   bash set-paymob-keys.sh             # asks for the five, shows nothing of what is typed
   docker compose up -d --wait
   ```

   The ids go in as `card:<id>,apple_pay:<id>,wallet:<id>,valu:<id>,souhoola:<id>,seven:<id>`; only
   the ways listed are offered. After each it says "set" or "kept as it is"; check there are five
   "set" the first time. To change one setting later, run it again and press Enter at the others.

4. Check it: `/en/checkout` offers "Pay online" with those ways, and an order paid with Paymob's
   test card is placed, emailed and shown as paid (`specs/004-paymob-payments/quickstart.md`,
   Phase 1 step 8).

A key that was seen by anyone else is made anew in the dashboard and typed again the same way. To
switch paying online off, empty `PAYMOB_SECRET_KEY` in `.env` and start again. Orders already paid
stay as they are. A refund through Paymob made meanwhile shows as failed, with "Try again" for when
the key is back; one already on its way is asked about again then. A customer who was on Paymob's page
at that moment can still pay, and the shop does not hear of it: afterwards look in Paymob's
dashboard for payments made around then that have no order, and refund them there.

## Measuring (Adel)

How many people come, what they look at and buy (Google Analytics), and showing adverts to people who
have been on the site (Meta). Each only for visitors who say yes on the cookie notice, which shows once
one of the two numbers is set. Use accounts of their own for a trial server, or none.

1. **Google Analytics** ([analytics.google.com](https://analytics.google.com)): make an account and a
   property (Egypt, EGP), then a **web data stream** with the site's address. In the stream, turn
   **Enhanced measurement** off: the site itself says what happened, and Google would count pages twice and
   read addresses by itself. Never turn on **User-provided data collection**: it looks for emails and mobiles on
   the pages. The **Measurement ID** (`G-…`) is the number.
2. **Meta** ([Events Manager](https://business.facebook.com/events_manager)): connect a **web** data source
   and give it a name; its number is the **Pixel ID** (Meta also calls it a dataset). Close the steps about adding code to the site: nothing
   else is needed, and the site never loads Meta's script.
3. On the server, in `casamia/deploy`, put them in `.env` as `GA_MEASUREMENT_ID` and `META_PIXEL_ID`, then
   `docker compose up -d --wait`. A number typed wrong stops the storefront and is named.
4. **Try it before the opening**: open the site in a private window, press **Accept**, open two pieces, put one in the
   bag and place an order. Google's **Realtime** shows each within minutes. In Meta's Events Manager, each should
   arrive with its name, and the purchase with its amount. Nobody has seen Meta take them yet: if they don't
   arrive, tell the developer.

What is counted: public pages, a piece seen, added to the bag, checkout opened, an order placed (its number,
pieces and total), a consultation asked for, a newsletter sign-up, a search. Never a name, an email, a mobile,
an address, or the page of an order. An order paid online is counted when the customer comes back to the
site: one whose browser was closed on Paymob's page is in the back office and not in these figures, so the
back office's **Reports** are the ones to trust for money.

To stop measuring, empty the number and start again.

## Google Search (Adel)

At the opening, once `SITE_INDEXABLE=true` and the shop is at its own address:

1. In [Google Search Console](https://search.google.com/search-console), add a **Domain** property for the
   address. It gives a TXT record: add it where the domain's DNS is, and press **Verify**.
2. Under **Sitemaps**, add `https://<SITE_HOST>/sitemap.xml`. It lists every public page in both languages and is
   always up to date.
3. Paste a piece's address in the [Rich Results Test](https://search.google.com/test/rich-results): it should find a
   product and a breadcrumb with no error. For a piece ready to ship it may note that the delivery time is missing:
   the shop promises none. Then **URL inspection** → **Request indexing** for the homepage in each
   language; the rest follows by itself over some days.
4. Paste the homepage and a few pieces in Facebook's [Sharing Debugger](https://developers.facebook.com/tools/debug/):
   it reads their photos, so the first person who shares them sees one.
5. Send a piece's link to yourself on WhatsApp: its photo, name and a line show. A link shared before the opening may
   keep its old preview for a while.

Until then nothing is needed: with `SITE_INDEXABLE` empty or `false`, search engines are asked to stay out.

## Moving to another server (SC-010)

Everything lives in the database backup, the R2 buckets and `.env`, so a move takes under an hour:

1. On the old server: `docker compose run --rm backup backup.sh` (a backup now), then copy
   `deploy/.env` somewhere safe (it holds every secret).
2. Prepare the new server as in steps 4 and 5 (any Linux machine with Docker, ARM or x86; open
   ports 80 and 443), with the same `.env`.
3. Restore the backup into the new, empty database, then start:

   ```bash
   docker compose build backup
   docker compose up -d --wait postgres
   docker compose run --rm backup restore.sh latest
   docker compose up -d --wait
   ```

4. Point the addresses at the new server: with sslip.io names, change `SITE_HOST` and
   `BACKEND_HOST` to the new IP (and run the step 7 check); with the domain, change its DNS
   records.
5. Stop the old server: `docker compose down` (keep it until the new one has run a night's
   backup).

Rehearsed on staging on 15 Dec 2026 (T200): from step 1's backup to a passing step 7 check took
1 minute 15 seconds (backup 3 s, clone and `.env` 4 s, empty database 6 s, restore from R2 5 s,
start 45 s, check 10 s). The data came back whole: the owner's login, the 10 categories, the
region and the 27 delivery zones. The "new server" was a fresh clone on the same machine, run as
a second project (`docker compose -p casamia-rehearsal …`, with only the old server's Caddy
stopped to free ports 80 and 443). So installing Docker and the firewall (step 4's SSH commands,
a few minutes) and changing the IP were not part of the timing.

## The photo address (T214)

Photos are saved with their full address (`S3_FILE_URL` + the file's name). Before the first real photo is
uploaded, move from the bucket's `r2.dev` address, which is meant for trying, to one at the domain:

1. In R2, `store-media` → **Settings** → **Custom domains** → **Add**: `media.<domain>`. Wait for "Active".
2. On GitHub, change the variable `PHOTO_URL` to `https://media.<domain>` (step 2 of staging) and build the images
   again (**Actions** → **images** → the last run → **Re-run all jobs**): the shop shows photos only from the
   address its image was built with.
3. When it has finished, `S3_FILE_URL=https://media.<domain>` in `.env`, then:

   ```bash
   docker compose pull && docker compose up -d --wait
   bash move-photos.sh https://pub-<id>.r2.dev https://media.<domain>
   ```

It makes a backup, asks the new address for one of the shop's photos, and changes the address wherever one is saved:
pieces, fabrics, looks, categories, the homepage, and the photos kept with orders. All of them or none; the files
stay where they are. The shop shows the photos again within 5 minutes. Leave the `r2.dev` address switched on
for some months: emails already sent show their photos from it.

## Backups

Every night at `BACKUP_SCHEDULE` (cron, UTC; 03:00 unless set) the database is dumped, compressed
and saved in the backup bucket as `casamia-<date and time>.sql.gz`; backups older than
`BACKUP_KEEP_DAYS` (30, at least 1) are deleted.

```bash
docker compose run --rm backup backup.sh                                   # one now
docker compose run --rm backup sh -c 'rclone lsf "backup:$BACKUP_S3_BUCKET"' # the list
```

A restore goes into an empty database only, so it never mixes with live data. It downloads the
backup and checks it is whole before it writes anything, and writes it all or nothing. On a new
server, before the backend's first start:

```bash
docker compose up -d --wait postgres
docker compose run --rm backup restore.sh latest     # or restore.sh casamia-<…>.sql.gz
docker compose up -d
```

## Outside checks (T215)

Not set up yet: Adel creates both with his email, both free, once the domain is bought (Adel, 15
Dec 2026), so they watch the final addresses.

- **Backup check**: a Healthchecks.io check that expects one ping a day (grace 2 hours). Its ping
  address goes in `BACKUP_PING_URL`. The backup calls it after each good run only, so a night
  without a good backup sends Adel an email.
- **Uptime check**: a free uptime monitor (for example UptimeRobot, every 5 minutes) on
  `https://<SITE_HOST>/en` and `https://<BACKEND_HOST>/health`, emailing Adel when either stops
  answering.

## Memory (T186)

Measured on a laptop on 15 Dec 2026, with the test stack started as above, a few pages visited, an
admin sign-in and a backup (`docker stats`):

| Service         | Memory        |
| --------------- | ------------- |
| `medusa-server` | 193 MB        |
| `medusa-worker` | 166 MB        |
| `storefront`    | 82 MB         |
| `postgres`      | 67 MB         |
| `caddy`         | 16 MB         |
| `backup`        | 8 MB          |
| `redis`         | 5 MB          |
| **All 7**       | **≈ 0.55 GB** |

The free Oracle server has 12 GB: even at four times this under real use, about 10 GB stay free.
The backup's `pg_dump` adds a little for the minute it runs each night.

## Logs

`docker compose logs --since 1h medusa-server` shows the last hour of a service. Each keeps its last 100 MB, so that no
log fills the disk. The first update with this limit (feature 006) makes every container anew: the shop is away for a
minute or two, and the logs from before are gone.

## Security

- Settings and secrets live only in the server's `deploy/.env`, never in an image or the
  repository. The images hold no `.env` file (checked by `tests/images.test.ts`).
- The storefront, backend and backup images run as users other than root; every service runs with
  `no-new-privileges`, and Caddy keeps only the right to listen on ports 80 and 443.
- Postgres and Redis are reachable only inside the stack's network; only Caddy publishes ports.
