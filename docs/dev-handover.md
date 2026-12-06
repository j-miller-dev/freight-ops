# freightOps: developer handover

A living document for the team who will take freightOps further. Keep it
honest: say what is built, what is measured, and what is a guess. The
validated business rules are in [domain-decisions.md](domain-decisions.md);
what loading does today is in [manifest-loading-status.md](manifest-loading-status.md).

Sections marked **Draft** are first thoughts to be checked, not findings.

## 1. What it is

A warehouse and freight-operations app, used on tablets on the dock and in a
browser at the office. Loaders scan pallets onto trailers; scalers close and
dispatch trailers, manage must-travel freight and trailer photos; supervisors
and admins oversee. It is installable as a PWA and keeps working through short
connection drops.

## 2. Stack and where things live

| Part | Choice |
| --- | --- |
| Backend | Laravel 13, PHP, Fortify (PIN sign-in) |
| Frontend | Inertia, React 19, TypeScript, Tailwind v4 |
| Database | MySQL |
| Queue, cache, sessions | Database drivers today (see section 5) |
| Files | Local disk today (see section 6) |
| Tests | Pest (PHP), Vitest (JS), e2e in CI; PHPStan and Pint |
| Scheduler | Alerts for manifests at risk every 5 minutes; demo data refresh hourly (demo deployments only) |

Conventions worth knowing:

- Models are guarded. Set attributes one by one; never `fill()` them.
- "Compute, don't store": views such as status and counts are worked out from
  the records, so there is one source of truth.
- Business-rule decisions get a short entry in `domain-decisions.md` when made.

## 3. Roles

Operator (loader on a tablet), scaler, supervisor, admin. Scalers, supervisors
and admins get "trailer finished" and must-travel alerts.

## 4. Demo mode

A deployment with `FREIGHT_DEMO_DATA=true` refreshes realistic trailers and
freight every hour and shows two sign-ins on the login page:

- **Operator** (`demo-operator`): the loader view. On a desktop browser it is
  shown inside a landscape tablet frame (1024 x 768) so the layout matches the
  real device. On a real tablet or phone it is shown plain.
- **Admin / scaler** (`demo`): everything else.

PINs are reset on every refresh so the hint on the login page stays true.
Never enable demo mode on a live site; `demo:refresh` refuses to run in
production without `--force`.

## 5. Scaling to a company-wide, national rollout (Draft)

Nothing below has been measured at national volumes. Treat it as a checklist
of where to look first, and measure before changing anything.

### 5.1 Database

- Index what every depot filters on: depot, service date, manifest status,
  handling-unit status, current location. Check with `EXPLAIN` against
  realistic row counts.
- The busiest tables will be handling units, operational events and photos.
  Operational events are append-only and grow without limit: decide a
  retention and archive policy early (for example partition by month, archive
  after N months).
- Look for queries run once per row on list screens (eager load instead).
  Laravel's `Model::preventLazyLoading()` in non-production catches these.
- Keep every list paginated; prefer cursor pagination on large tables.
- Send reports and dashboards to a read replica so they never compete with
  loaders scanning pallets.
- Scan recording must stay fast and idempotent. Protect that path above all.

### 5.2 Queues, cache, sessions

- Database-backed queue, cache and sessions are fine for one depot. For many
  depots move all three to Redis.
- Queue anything slow: PDF paperwork packs, notifications, imports, photo
  filing. Run several workers and watch queue depth.
- Cache short-lived read-only lists (depot list, today's manifests) for a few
  seconds to a minute. Never cache scan results.

### 5.3 App servers

- Run several stateless app servers behind a load balancer; this needs Redis
  sessions and shared file storage first.
- Laravel Octane (FrankenPHP or RoadRunner) keeps the app booted between
  requests and raises throughput. It only helps once PHP boot time is a real
  share of request time, which at one depot it is not. It also brings state
  leaking between requests as a new class of bug, so it needs a full retest.
  Do this after indexes, caching and queues, not before.

### 5.4 Photos and files

- Trailer and pallet photos are on local disk. Move to object storage (S3 or
  equivalent) behind a CDN before running more than one app server.
- Keep thumbnails apart from originals, and set a retention rule for originals.
- Photo reading (finding the trailer number) runs in the browser, so it adds no
  server load. Uploads are de-duplicated by checksum.

### 5.5 Many depots, many people

- Scope data and permissions by depot and region; today most views are
  home-depot centred.
- Time zones: depots store their own; service dates must always be read in the
  depot's zone (a bug here has already happened once).
- Monitoring: slow-query log, queue depth, error rate, failed jobs, with alerts
  that reach a person.
- Load-test with realistic national volumes (pallets per hour per depot, peak
  concurrent scanners) before rollout, and set a target for scan response time.

### 5.6 Questions for the team

- Real volumes: pallets per day nationally, peak scans per second, depots live.
- Where must photos end up (company cloud drive: which service)?
- Retention requirements for scans and photos.
- Offline expectations: how long must a tablet work with no signal?

## 6. Trailer photos

See the photo sections of `domain-decisions.md`. In short: photos are filed per
trailer manifest by date; a scaler can drop a camera card into the organiser,
which splits it into trailers using the number photo, then lets a person check
and save. Known limit: the in-browser reader finds painted fleet numbers but
not reliably standard registration plates; a stronger reader (cloud OCR, which
sends photos off the device, or a heavier in-browser model) is an open
decision. Filing to the company cloud drive is not built.

## 6a. Photo helper and depot inbox

Camera to freightOps without a person re-uploading. The Kodak WPZ2's Wi-Fi only
pairs with a phone app, so it cannot send to a server itself. Instead:

- `tools/photo-drop/` is a PowerShell helper for a depot Windows PC. Photos
  copied into its `Drop` folder are sent to `POST /api/photo-drop` and moved to
  `Sent`. Each PC has its own key (`php artisan photo-drop:key "<name>"`,
  `--revoke` to stop one). Only the key's hash is stored.
- The server keeps those photos in an **inbox** (`photo_inbox_items`, files under
  `photo-inbox/`). A photo whose contents are already in the inbox or on a trailer
  is not stored again.
- The Trailer photos page shows "Load N from the depot folder". Those photos go
  through the same organiser as dropped ones (number photos split trailers, the
  scaler checks), and are cleared from the inbox once filed or removed.
- The page also has "Choose the card or folder", which reads an SD card or folder
  straight in the browser.
- Not built yet: inbox clean-up of old unfiled photos, an admin screen for keys,
  and a check that the helper script runs on a real Windows PC.

## 6b. Movement sheet and seals

The Linehaul Movement Summary mirrors the paper form (TGE0153): see "Movement sheet
follows the paper form" in `domain-decisions.md`. `MovementSheet` computes what the
app knows; `manifest_movement_sheets.data` holds only what a person changed. Seals live
in `manifest_seals`, handed out by `SealBatches` from `admin/seals`.

## 7. Open items

- Photos filed to the company cloud drive.
- Stronger plate reading.
- Clean-up of old unfiled inbox photos; admin screen for photo helper keys.
- Confirm the CHEP/Loscam colour mapping, the second trailer rego source, and which night-log times the app should fill.
- Test the Windows photo helper on a real depot PC.
- Lock photos once a pack is sent.
- A "hold this trailer" lock and a trailer-ready checklist.
- Automatic dangerous-goods quantity source.
- Replace illustrative numbers on the overview page with measured ones.

## 8. Changing this document

Add to it as decisions are made. Prefer short, dated entries over rewriting
history, and mark guesses as guesses.
