# freightOps

A warehouse/freight-operations PWA for a linehaul depot: loaders scan freight
onto trailers, runners direct it into bays and holding lanes on unload,
scalers reconcile and close manifests, and everyone gets told the moment
something needs their attention. Built as a portfolio piece, not a product —
all depot, sender and business names in the demo data are fictional.

**Live demo:** ask for the current URL and demo login — the deployment
refreshes its own data hourly so there's always freight to work with.

## Why this exists

A real depot runs this workflow on a mix of paper, a legacy terminal app and
tribal knowledge. freightOps is my attempt at modelling the parts of that
workflow that are genuinely hard to get right — concurrent scanning,
manifest reconciliation, dangerous-goods segregation, holding-lane
management — as a real, tested, deployed application, not a mockup.

`docs/domain-decisions.md` is the source of truth for the business rules
this app is built against (terminology, scope, what's deliberately out of
scope and why). `docs/manifest-loading-status.md` tracks what's actually
implemented against that scope.

## Features

- **Loading** — a loader scans barcoded pallets onto an open manifest with
  immediate confirmation, destination/split warnings that can be
  acknowledged, DG segregation clashes, and a trailer map showing what's on
  each unit as it fills. A scaler reconciles and closes the manifest from
  within the app.
- **Next up** — a ranked list of what to load next and why (priority tiers
  computed from service level, departure time and DG rules — nothing stored,
  always recomputed).
- **Unload / receiving** — runners scan freight off trailers, get directed to
  the right bay or holding lane, and can release held freight onto a run.
- **Lane Watch** — holding lanes show their own readiness (settled /
  opportunity / overdue), and a scheduled job alerts scalers the moment a
  pallet has sat past its hold limit.
- **Loader exceptions** — a damaged or unreadable label, or freight found or
  caused to be damaged, can be flagged straight from the scan screen and
  routed to the scaler, without stopping the loader's flow.
- **Notifications** — a single bell for scalers/supervisors/admins covering
  all of the above, polled rather than pushed (no WebSocket layer — deliberately
  zero extra infrastructure for what the app actually needs).
- **PWA** — installable, works offline for scanning (queued and synced once
  back online), touch-first kiosk layout for a tablet on the floor.
- **Auth** — PIN login for shared tablets, password + optional two-factor and
  passkeys for desktop/admin use; public registration is off by default.

## Tech stack

Laravel 13 (PHP 8.4) · Inertia.js · React 19 · TypeScript · Tailwind v4 ·
shadcn/ui · Pest · Larastan/PHPStan · Pint · Playwright (e2e) · MySQL

## Running it locally

Requires PHP 8.4+, Composer, Node 20+, and a MySQL (or SQLite, for a quick
look) database.

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate

# point .env at your database, then:
php artisan migrate --seed

composer dev   # serves Laravel + Vite together
```

The seeder creates three depots, trailers, consignments and two accounts —
loader `jason.miller` and scaler `sam.scaler`, both PIN `1234` (or sign in
with `test@example.com` / `password`). Set `SEED_LOADER_USERNAME` in `.env`
first if you'd rather it use an existing user instead of creating that one.

## Testing

```bash
composer test        # Pint + PHPStan + the full Pest suite
npm run types:check   # tsc, including the e2e project
npm run lint:check    # ESLint
npm run format:check  # Prettier
npm run e2e           # Playwright, against a real browser
```

CI runs all of the above on every pull request.

## Deployment

Deployed via [Coolify](https://coolify.io) (see `nixpacks.toml`) on a single
VPS: Nixpacks build, a scheduled artisan runner for the holding-lane alerts
and (on the demo deployment only) hourly demo-data refresh, gated by
`FREIGHT_DEMO_DATA`. No queue worker or WebSocket server is needed — every
background job is a scheduled artisan command, and live-ish UI updates are
done by polling rather than broadcasting.
