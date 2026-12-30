# Freight Ops Domain Decisions

This document records validated operational decisions for Freight Ops. It is the
source of truth for terminology and Slice 1 behaviour. The broader blueprint is
directional; when the two disagree, this document wins.

To keep the portfolio safe, examples use fictional names and data. Production
integration with an employer-owned system must use an approved interface and
must not copy proprietary code, credentials, or operational data.

## Scope and terminology

- A **consignment** is a customer order containing one or more physical pallets.
- A **handling unit** is one physical pallet. Each handling unit has its own
  unique barcode. The loader-facing UI calls it **freight** or **pallet**.
- The UI calculates consignment progress from its handling units, for example
  `7 of 10`.
- A **manifest** is an externally created, destination-based load. It starts
  empty and always represents one trailer load.
- A manifest normally serves one destination, but a small number serve multiple
  destinations, such as Newcastle and Gosford.
- Freight is not allocated to a manifest before loading. A loader builds the
  manifest by scanning pallets.
- A **depot** owns the operational context. The first validated example is
  MEL05. Demo data must use fictional depot and business names.

## Current operational flow

1. Office staff create manifests in the upstream depot system in advance.
2. Those manifests become available on loading tablets automatically.
3. A loader signs in with an individual account and opens `Load PUD`.
4. The loader filters by receiving state and today, sometimes including
   yesterday when manifests were prepared early.
5. The loader selects an open manifest, identified primarily by manifest number
   and a display label such as `SYD FreightOps 1`.
6. The loader scans a pallet. A valid scan immediately means loaded; there is no
   second physical-confirmation step.
7. A short confirmation appears and dismisses automatically after a few
   seconds. An OK button permits immediate dismissal.
8. Several loaders may scan onto the same manifest concurrently.
9. A scaler reconciles and closes the manifest. In the real depot this also
   dispatches it in the upstream system; see "Manifest close (v2)" below for
   how Freight Ops now models its own side of that decision.

## Slice 1 acceptance statement

> An authenticated loader selects a destination and an imported open manifest,
> scans a uniquely barcoded pallet, sees consignment progress, and either gets
> an immediate loaded confirmation or explicitly acknowledges a destination or
> split warning. Duplicate and concurrent requests never create duplicate
> current assignments.

### Manifest selection

- Filter manifests by depot, destination, and service date.
- Default to today and allow including yesterday.
- Display manifest number prominently.
- Trailer label and registration are optional display fields. Loading is not
  blocked when registration is absent.
- Closed or dispatched manifests are not normal loading targets.

### Successful scan

The confirmation shows at least:

- consignment number;
- pallet progress, such as `4 of 10`;
- manifest number and display label;
- loader;
- loaded time.

### Wrong destination

When the pallet destination is not served by the selected manifest, show the
pallet destination and manifest destination. The loader may cancel or load
anyway. Continuing records an audited warning acknowledgement without requiring
a reason.

### Same pallet already on the selected manifest

Show who previously scanned the pallet and when. Do not create a duplicate load
assignment or increment any count. This message helps a loader identify freight
that was scanned nearby but not yet physically placed on the trailer.

### Same pallet currently assigned to another manifest

Show the other manifest number, loader, and time. A confirmed override moves the
pallet's current assignment to the selected manifest while retaining immutable
history of both operations. This is a correction, not a consignment split.

### Consignment split

When other pallets from the same consignment are assigned to another manifest,
show:

- total pallets in the consignment;
- pallet counts grouped by existing manifest number;
- the count that will be on the selected manifest after this scan.

The loader may cancel or continue. Continuing records an audited acknowledgement
without asking for a split reason. A split is valid and should not be blocked.

**v2 update:** this only warns the first time a given manifest becomes one of
the consignment's destinations. Once a piece has already landed there, the
split is already visible on the Split filter and was already accepted, so
every remaining piece for that same manifest loads straight through with no
repeat prompt - a loader working through a known split taps through it once,
not once per pallet. Every affected scan still records an audited
acknowledgement regardless of whether it prompted.

## State and audit rules

- Every client operation carries a unique `client_event_id`.
- Every pallet has at most one current manifest assignment.
- Current assignment and immutable operational event are written in one database
  transaction.
- `occurred_at` records device time; `received_at` records server processing
  time.
- Warning acknowledgements record warning type, operator, pallet, selected
  manifest, relevant conflicting manifest, and timestamps.
- Counts are projections from current pallet assignments, not manually edited
  totals.
- Server-side uniqueness and idempotency protect concurrent loading by multiple
  operators.

## Manifest close (v2)

Slice 1 deferred manifest closing entirely to the upstream system: Freight Ops
only mirrored whatever status a sync reported. That boundary undersold the
app as a portfolio piece — "open and load, but never close" reads as an
unfinished core loop rather than a deliberate scope cut, and closing is the
one supervisor-facing decision in the real workflow most worth demonstrating.

Freight Ops v2 takes local ownership of this one decision:

- A scaler (or supervisor/admin) closes a manifest from within Freight Ops
  itself — `CloseManifest`, gated by `ManifestPolicy::close`. This sets
  `status`/`closed_at`/`closed_by` locally; it does not call any real
  upstream system, fictional or otherwise.
- Outstanding consignments or an unfinished loader sign-off warn but do not
  block closing — consistent with every other warning in this document, the
  override is recorded (`close_summary.closed_with_warnings`) rather than
  forced to resolve first.
- `SyncManifests` will not silently reopen a manifest that was closed
  locally just because an upstream sync still reports it open; a sync that
  itself reports `closed` still wins (it is the authoritative source once it
  catches up).
- Dangerous-goods paperwork and any real dispatch-system integration remain
  out of scope. This is a local reconciliation/close decision, not a claim
  that Freight Ops replaces or talks to a real depot system.

## DG verification (v2)

`dg_class`/`un_number`/`proper_shipping_name` were tracked from the start, but
nothing ever asked anyone to check them — DG sat on the trailer map purely as
display. A scaler (or supervisor/admin) can now record "I've checked this
pallet's dangerous-goods paperwork and placarding" per pallet, audited the
same way as every other sign-off in this document:

- `VerifyHandlingUnitDg` records a `dg_verified` event; nothing is stored on
  the pallet itself — whether a pallet currently counts as verified is
  computed from its latest such event versus when it was placed on its
  *current* manifest stint (`manifest_items.loaded_at`), so a stale
  verification from an earlier trailer never silently carries over.
- `CloseManifest`'s readiness check now also covers DG: unverified DG pallets
  warn but do not block closing, consistent with every other warning here.
- This is still a local, in-app sign-off, not a claim that Freight Ops holds
  or validates real DG paperwork, placarding rules, or segregation tables —
  those remain out of scope exactly as under "Manifest close (v2)" above.

## Manifest synchronization boundary

The upstream integration mechanism is not yet known. Freight Ops must isolate it
behind a `ManifestSource` contract rather than coupling tablet pages directly to
the upstream system.

Possible implementations include an approved API, file export, or database
integration. Until the real interface is known, a fictional fixture source will
support local development and automated tests.

Imported records retain:

- source name;
- external manifest identifier;
- manifest number;
- depot and destination data;
- service date and upstream status;
- optional trailer display name and registration;
- upstream update time and local synchronization time.

Synchronization is idempotent by source plus external identifier. Freight Ops
reads from its own database so tablets remain fast and can later work offline.

## DepotApp simulator boundary

A small fictional **DepotApp simulator** may be built to exercise workflows that
sit outside Freight Ops. Its purpose is to provide a realistic upstream system
for development and demonstrations, not to reproduce an employer's application.

The minimum useful simulator can:

- create and update destination-based manifests;
- publish manifests through the same `ManifestSource` boundary;
- update an optional trailer label or registration;
- close and dispatch a manifest;
- provide fictional consignments and uniquely barcoded pallets.

It should be built only when needed to validate synchronization. Slice 1 can use
fixtures first, which prevents the simulator becoming a second product before
the loading workflow works.

## Demo deployment safety (v2)

The demo deployment publishes a real, working login so a visitor can use the
app, not a sandboxed copy — everyone shares the same database, and it only
resets itself hourly for freight/trailers (`RefreshDemoDataCommand`), never
for accounts. Fortify's "confirm your current password" protects nothing
here, since a visitor already has it from the login hint.

`BlockAccountChangesOnDemo` blocks the four account-mutating routes this app
defines its own routes for (`pin.update`, `profile.update`,
`profile.destroy`, `user-password.update`) whenever `FREIGHT_DEMO_DATA=true`,
so a visitor can't change or delete the published login out from under the
next one. Deliberately a narrow, verified blocklist rather than a global
mutation guard: every other mutating route in this app (loading, unload,
admin lookup, notifications) is demo-safe by design — it only touches
freight data, which the hourly refresh already treats as disposable.

**Known gap**: Fortify's own two-factor-authentication and passkey
enrollment endpoints are not separately guarded here, since their route
names live in the package rather than this app's own route files and
weren't confident enough to hardcode without a way to verify them in this
sandbox. In practice this only matters if a visitor deliberately enrolls a
second factor on a seeded account; the fix if it happens is clearing it
directly in the database.

## Operations overview (v2)

A single scaler-facing page (`/admin/operations`) consolidating three things
that were otherwise scattered across separate pages and notifications: open
manifests and how close each is to closing, holding lanes needing attention,
and unresolved exceptions. Like every other board in this app, nothing here
is stored - `OperationsOverview` recomputes all three panels from current
state on every request, and the page polls the same endpoint every 30s to
stay current without being reopened.

The manifest panel's per-manifest DG verification count
(`DgVerificationCount`) was extracted out of `CloseManifest`'s private method
once this page needed the identical computation for every open manifest at
once rather than one locked manifest at a time; `CloseManifest` now injects
and calls the shared class, with no behavior change.

"Unresolved exceptions" is simply every pallet currently sitting in
`Exception` status - there is no separate resolve action anywhere in the app
yet, so this list drains only when a pallet is scanned back into the normal
flow.

## Trailer photos (v2)

A loader or scaler can take trailer-closing photos (rego, each side, rear
doors, load secured) straight from their phone at `/loading/manifests/{id}`,
tapped one section at a time with no typing - replacing the previous
physical workflow of a shared digital camera, plugging it in, and sorting
the photos into a company cloud drive by hand.

Photos are saved to the `local` filesystem disk (private, not the public
disk) under `trailer-photos/{year}/{month name}/{day}/{destination
code}/{trailer name}-{registration}/`, where year/month/day come from the
manifest's own `service_date` - mirroring exactly the folder drill-down a
scaler used to build by hand, so nothing has to be searched for afterwards.
Each photo is served back through an authenticated route
(`TrailerPhoto::disk_path`), never a public URL.

Like DG verification and loader sign-off, "at least one trailer photo
taken" is a warn-don't-block readiness signal on `CloseManifest`, not a hard
requirement - the system can't verify a load is actually strapped correctly
from a photo count, only that something was documented.

**Known accepted gap**: nothing purges old trailer photos. `RefreshDemoData`
only adds today's manifests, so this doesn't matter for the demo deployment
in any realistic run; a long-lived non-demo deployment would eventually want
a retention/archival policy, deferred until it's a real problem.

## Label reprinting (v2)

A loader can key in a connote number at `/loading/labels`, pick which piece
needs a replacement sticker, and print it to a Zebra label printer in the
scaler hut via Zebra's free "Browser Print" local agent, which exposes a
local HTTP service on the tablet for a web page to talk to.

The reprinted label is deliberately minimal and not a recreation of the real
carrier consignment label a sample of which was supplied during
development: connote, piece X of Y, sender/receiver, destination, a loud DG
warning when applicable, and a barcode that exactly matches the pallet's
existing `handling_units.barcode` so a rescan still resolves to the same
piece. It does not reproduce weight/dimensions, special instructions, payor
details, or the DG legal declaration text real carrier labels carry - this
app doesn't model that data, and fabricating a declaration we're not
actually making would be misleading. See the scope/terminology note at the
top of this document on not copying proprietary operational data.

**Known gap - unverified against real hardware.** `resources/js/lib/zebra-browser-print.ts`
talks to Browser Print's local REST service directly (`GET /available`,
`GET /default`, `POST /write` on `localhost:9100` over http or `localhost:9101`
over https) rather than Zebra's own `BrowserPrint-3.x.min.js`, because that
SDK is a proprietary file with nothing to install or test against in this
sandbox (no real Browser Print agent, no real printer, no network access to
Zebra's site). The endpoint paths, ports, and request/response shapes come
from reading a third-party open-source wrapper's source, not Zebra's own
docs, so treat the integration as a first pass: the backend ZPL generation
is fully tested, but the "send to printer" step needs testing on an actual
tablet with Browser Print installed and a Zebra printer, and the fix for
whatever breaks is almost certainly in that one file.

## Simple mode (v2)

The loading screen's action rail had grown to ten buttons - Consignments,
Next up, Scan off, Report damage, Trailer, DG map, Equipment, Photos,
Finish, Close - more than a forklift driver whose job is mostly "scan and
go" needs in front of them at once. Four of the least time-critical ones
(Consignments, Next up, Trailer, Equipment - all occasional lookups or rare
overrides, never something blocking the next scan) now tuck behind a
"More" button by default for the `operator` role, while scaler/supervisor/
admin accounts - who already live in the admin tooling - keep everything
on the rail by default. Either role can flip it from the "More" sheet
itself; the choice is a `localStorage` preference per device per role
(`freight.simpleMode.{role}`), the same mechanism as the DG-map auto-open
and tour-seen preferences, not a server-side setting - the same tablet
handed to a different loader starts from the role's default again.

Deliberately not hidden regardless of mode: anything safety- or
compliance-relevant (Report damage, DG map, Scan off) or genuinely
time-critical in the moment (Photos, Finish, Close) - "simple" trims
reference screens and rare overrides, never something a loader might
actually need to finish the job correctly.

## Trailer fault/damage reports (v2)

A loader can flag a trailer problem from the manifest screen - gate, reflector
lights, curtain, mezzanine (or its pins), toolbox, tyres, structural
damage, or other - in one tap, with an optional photo and note, instead of
it staying a verbal mention at the end of a shift. It is deliberately
separate from the existing "Report damage" flow: that one is about a
pallet of freight; this one is about the trailer itself, and goes down as
`trailer_faults`, not an `OperationalEvent` against a handling unit.

A fault is tied to the manifest it was noticed on (`manifest_id`, required)
rather than to a `trailers` row, because a contractor trailer very often has
no `Trailer` record at all - only a rego typed onto the manifest
(`trailer_registration`). `trailer_label` is a snapshot of
`TrailerPhotoPath::labelFor()` taken at report time, the same display label
already used for the trailer-photos folder convention, so there's one
source of truth for "what do we call this trailer" rather than two. The
accepted gap: faults aren't linked across trips for the same physical
trailer, so spotting a trailer with repeat faults is a manual read of the
list, not a query - deferred until trailers become a stable, always-present
concept (see "Open discoveries").

A scaler/supervisor/admin is notified (`TrailerFaultReported`, mirroring
`HandlingUnitExceptionReported`) and sees every unresolved fault on the
Operations overview, where marking one "Resolved" just records who and
when - there's no workflow beyond that; what happens with management is
outside this app.

## Trailer type menu (v2)

The trailer type picker used to offer every layout the app models
(Rigid, Semi, B-Double, B-Triple, A-Double, Container) even though only a
handful turn up in a day's loading. It's now trimmed to what the fleet
actually runs - Single/Rigid, B-Double, B-Triple, B-Triple Road Train - plus
a catch-all "Other" for a one-off hire or configuration, rather than growing
the list for something that might show up once. The trimmed types
(`a_double`, `container`, plain `semi`) stay valid enum cases - a manifest
already carrying one still casts and labels correctly - they're just no
longer offered to pick going forward.

## Load restraint checklist (v2)

The paper "Loading, Restraint and Dimension Checklist" a loader fills in by
hand after every load is now a one-screen digital version at
`loading/manifests/{manifest}/checklist`, cut down to Part C (load
restraint and dimensions) only: Part A (equipment/fleet identification) is
already on the manifest and the trailer record, and Part B (equipment
condition - tyres, lights, gates, mezzanine pins) is already covered by
"Report trailer fault" from the same session. Repeating either here would
be the same fact typed twice.

Every item defaults to OK - `LoadingChecklistItems` is the one place the
item list and labels live, shared by validation and the frontend - so a
clean load costs the loader one tap per item they flag, a sign-off (driver
present/not, an optional strapper name, a drawn signature saved as a PNG
data URL) and nothing else. Submitting again (the loader fixed something
and re-signs) replaces the record, matching the one-checklist-per-manifest
shape of the paper form it replaces. A flagged item notifies scalers,
supervisors and admins (`LoadingChecklistFlagged`); a clean pass notifies
no one - there's nothing for anyone to act on. Closing a manifest now also
warns (never blocks) when no checklist has been submitted, the same
warn-don't-block-record-the-override treatment as trailer photos and DG
verification.

**Known gap.** The signature is a drawn PNG stored inline as a data URL on
the row, not a cryptographic signature - it establishes "someone drew this
at submission time," not a legally binding signature. That's adequate for
an internal compliance record; it would not be adequate evidence in a
dispute.

## Movement summary (v2)

The paper "Linehaul Movement Summary" - equipment, rego, dates, pallet
count, and the times loading finished and the trailer actually dispatched -
is almost entirely a copy of data the app already has once a manifest is
loaded and dispatched. `MovementSummary` assembles it fresh on every view
(the same "compute, don't store" shape as `OperationsOverview`) from the
manifest, its equipment counts, its trailer, and its loading/close
timestamps, and a loader or scaler can open and print it at
`loading/manifests/{manifest}/movement-summary` - no new data entry at all.
It also doubles as the dangerous-goods position manifest a driver carries
alongside the DG paperwork envelope: every DG item on board with its class,
UN number, shipping name, connote and exact trailer position, read back
from the same place the trailer map gets it from.

**Deferred**: emailing the summary (and the DG paperwork) to the
destination depot automatically on dispatch, or pushing it into whatever
system that depot runs - both need a depot contact/integration point this
app doesn't model yet, and are listed under "Open discoveries" below.

## Performance pass (v2)

A first pass aimed at the parts of the app that run continuously rather than
once per action, since those are what a slow tablet actually feels like
day to day:

- **Missing indexes.** `manifests.status`, `handling_units.current_status`
  and `trailer_faults.resolved_at` were filtered bare (no other indexed
  column narrows the scan first) by the Operations overview, which polls
  every 30 seconds for every scaler who has it open. Fine on today's small
  fixture dataset; would have been a full table scan three times a minute
  once there was real volume.
- **N+1 on the Operations overview.** `OperationsOverview::manifests()` ran
  a consignment-progress query and a DG-verification lookup (itself two
  queries) *per open manifest* on every poll. `DgVerificationCount::forMany()`
  and a single grouped consignment query now answer the whole board in a
  constant number of queries regardless of how many manifests are open.
- **Polling pauses when the tab isn't visible.** `usePolling()` (used by the
  Operations overview, holding lanes, release runs and the notification
  bell) stops its interval while `document.hidden` and refreshes once
  immediately when the tab comes back - a tablet left face-down or
  backgrounded on a bench was quietly polling the server for a screen
  nobody was looking at.

**Deliberately not changed in this pass**, pending an infrastructure
decision rather than a code one:

- **Notifications are sent synchronously**, not queued (`ShouldQueue`).
  Queuing them would need a running queue worker process; flipping this
  without confirming one exists would mean notifications silently stop
  being delivered rather than just being slower.
- **Session and cache both use the `database` driver.** A faster driver
  (Redis, file) would help, but only if that service is actually available
  wherever this is deployed - not something to assume from inside the app.
- **The loading-manifest page's dialogs are all bundled eagerly**
  (equipment, consignments, checklist, photos, trailer map, and so on),
  even though most are opened rarely. Code-splitting them would shrink the
  initial bundle for the screen loaders use constantly, but changing how
  and when ten-plus dialogs mount on the app's busiest, least-covered-by-
  tests page isn't something to ship without a way to verify it first -
  deferred until there's either device access to check it on, or component-
  level tests written first so a regression is caught mechanically instead
  of discovered on the floor.

## Faster PIN login (v2)

Two small changes, aimed at the same tablet being signed into over and over
by the same person every shift:

- **The device remembers the last username that signed in**
  (`localStorage`, never sent to the server) and the login screen prefills
  it, so a loader only has to tap in their PIN - the username field stays
  editable for anyone else picking up that tablet. This is a habit of the
  device, the same pattern already used for simple mode and the tour, not
  an account setting.
- **Session lifetime dropped from 120 to 30 minutes** (`SESSION_LIFETIME`).
  Laravel's session lifetime is already idle-based, not fixed-from-login, so
  this alone gives the "auto-logout after 30 minutes idle" behaviour asked
  for - no separate idle-timer code needed. A deployed `.env` that sets
  `SESSION_LIFETIME` explicitly overrides this default and would need
  updating separately.

Re-signing in after that timeout was already fast before this change: a
`SessionExpiredDialog` already existed, shows the signed-out user's name,
and asks only for their PIN - mid-session work (queued scans) is kept on
the device and sent once signed back in. Its "sign in as someone else"
escape hatch now also clears the remembered username, so a deliberate
handoff doesn't prefill the next person's screen with the previous user's
name.

## Who can hold freight back

Any signed-in user can hold a consignment back or release it, loaders
included. Word often arrives by mouth on the floor, from a supervisor,
scaler, manager or another loader ("those pallets have to sit because..."),
and whoever hears it needs to be able to record it straight away. Each
change is logged with who made it in `consignment_hold_back_events`.

## Held-back scan reminder (v2)

The hold-back override on a consignment (`SetConsignmentHoldBack`) already
kept that freight out of the loader's "next up" suggestions and off the
NextUp list entirely. It did not stop a loader scanning that freight onto a
trailer anyway (nothing should), and until now it told them nothing when
they did.

The scan response now carries `held_back` / `held_back_reason`, and the
scan-feedback card shows a small amber "Held back" badge with the reason
when present. It is a reminder only - the scan still succeeds immediately,
with no extra tap or confirmation - so a loader who deliberately needs to
load replenishment stock (floor's empty, trailer's otherwise ready) is never
slowed down, but is told what they just loaded.

**Note for the manager PDF - selling point:** the brief was non-express/
replenishment freight (e.g. routine retail stock) quietly getting loaded
with or ahead of priority customers, because there was no system signal for
"this one can wait." We first considered a physical approach - a dedicated
holding lane or a segregated bay (e.g. "Sydney A for stock-only") - the same
idea already used for overdue/unload-side holding freight. We dropped that:
with real space constraints, a dedicated bay is either idle most of the time
or forces a second move to get freight in and out of it - exactly the
double-handling the floor is trying to avoid - and it only works where there
is spare space to dedicate in the first place. The flag does the same job
with zero physical footprint: it's a software signal, not a place, so it
costs no bay space and no extra handling, and it works identically at every
depot regardless of layout. It subtly shows which freight can take
precedence (excluded from "next up," badged if scanned anyway) without ever
slowing a loader down or committing floor space that may not exist.

## Standing alerts for scalers (v2)

Two things previously reached only the person standing in front of the
screen when they happened, and nobody else:

- **Trailer close to departure, loading not finished.** `manifests:alert-at-risk`
  runs every five minutes and tells scalers, supervisors and admins about any
  open manifest within 30 minutes of `departs_at` with `loading_finished_at`
  still null - the same red threshold the departure badge already uses.
  Alerted once per departure time, so re-running the check doesn't repeat the
  same alert every five minutes; if the departure gets pushed back, that is a
  fresh deadline and alerts again.
- **Food loaded with a DG class that must travel apart from it.** The loader
  scanning a pallet that introduces a food/DG segregation clash already had
  to acknowledge a warning to keep going (`SegregationClash`); scalers never
  saw it. `AlertFoodNearDangerousGoods` now also notifies them, once per
  manifest, the moment a scan puts both food and DG class 6.1, 6.2 or 8 on
  the same trailer - mirroring the two seeded segregation rules.

Both follow the existing "state, not an event" alerting pattern (compute
fresh from current data, dedupe against already-sent `DatabaseNotification`
rows) rather than storing a flag anywhere.

## Relocating a mismatched pallet (v2)

A `DestinationMismatch` warning already stopped a loader scanning the wrong
pallet onto a trailer, but declining it did nothing: the pallet stayed
recorded wherever it already was, even when that was wrong (a pallet for
ADL mistakenly sitting - and scanned from - the SYD bay). Freight at risk of
going missing is exactly the kind of silent gap this project exists to
close.

Declining the warning now opens a second, narrower prompt: send the pallet
back to the depot's dock, or on to the bay for its real destination. Either
choice is resolved server-side from the pallet's actual consignment and the
manifest's loading depot - the client only sends which of the two it picked,
never a location id - and recorded as an ordinary movement event
(`RelocateMismatchedHandlingUnit`), the same idempotent-by-client-event-id
pattern as every other scan action. No new location concept: "dock" is the
existing `LocationType::Dock` (already used as the generic received-but-not-
yet-sorted area), and "bay" reuses the same destination-depot lookup the
loading board already uses to find a manifest's bay.

**Note for the manager PDF:** lower risk of freight actually going missing,
specifically from this exact word-of-mouth failure mode - loader scans
wrong-destination freight, is warned, but there's no way to tell the system
"take it here instead," so recorded and physical location quietly drift
apart.

## Admin manifest page and loader broadcasts (v2)

Scalers, supervisors and admins get a manifest page of their own at
`/admin/manifests/{id}`, reached from the Operations board. It shows the
trailer (own fleet or contractor), the driver, equipment counts, progress,
and every connote on the manifest with sender and receiver, pieces on
trailer out of total (e.g. 1/8), dangerous goods and food flags, split and
held status. The loader-only tiles (Load PUD, Unload, Reprint label) are no
longer offered on the Home page to these roles; they can still reach those
screens directly.

The driver's name, phone and dangerous goods licence status are recorded per
manifest. The DG licence flag is shown on the loader's trailer screen as a
header badge, so loaders can see whether bulk dangerous goods can go on that
trailer. It is an operational prompt, not a compliance check: the app does
not validate licences.

A scaler or admin can send a short message (up to 200 characters) to every
loader currently on the trailer. Recipients are those whose heartbeat on
that manifest is recent, so people who have left the page don't receive it.
It arrives as a callout that stays until dismissed, and it is also kept in
the notification bell for anyone who wasn't on the page at the time.

The message box shows who is on the trailer right now (the same recent-
heartbeat rule that decides who receives the message, refreshed every 15
seconds), so a scaler sees the recipients before sending. Four one-tap
presets - stop loading, driver is here, ETD is close, check DG and food
placement - fill the box and can be edited first. A "stop loading" message is
just a message: it asks, it doesn't lock anything.

## IBC alert for EIP stickers (v2)

The app does not know which pallets are bulk IBCs; nothing in the data says
so, and asking a loader to classify every scan would slow the one thing the
screen is built for. Instead a loader taps "IBC" on the scan result only when
it is one. That records who flagged it and when on the pallet, and tells
scalers, supervisors and admins that a large EIP sticker needs writing up,
with the connote, sender and manifest. Flagging twice changes nothing and
notifies nobody twice, and a pallet can only be flagged from the trailer it is
loaded on. There is no un-flag yet: a mistaken tap costs a scaler a glance.

## Sender/receiver on the scan result (v2)

A loader recognises freight by company faster than by connote number -
"that's Ixom" (expect DG) or "that's Mission Foods" (food, keep clear of
DG) is a quicker read than any label text. `sender_name` and
`receiver_name` were already on the consignment (the receiver already
carries its suburb, e.g. "Acme Hardware - Villawood") but never reached the scan
screen. The scan result now shows them as a compact "sender → receiver"
line under the connote, using data the app already had - no new fields.

## Note for the manager PDF: staying on one screen

A selling point to call out explicitly, not a new feature: the old way of
doing this on paper/legacy systems means a scan kicks you to a new page or
screen, and someone taps "OK" just to get it out of the way before they can
scan the next one. Every scan screen in this app (loading, unloading,
checklist, trailer faults, exceptions) stays on the same page the whole
shift - a scan's result is a quick inline callout or a small popup dialog
that clears itself (or dismisses with a single tap when it needs a
decision), never a page navigation. Minutes saved per scan add up fast
across a whole trailer, let alone a whole shift.

## Note for the manager PDF: notifications and communication

A selling point to give its own section: who finds out what, and how fast,
used to depend on someone walking over or shouting. Now the right person
hears the moment it matters, on the screen they are already looking at.

**What a scaler, supervisor or admin is told, automatically** (a bell with an
unread count, plus a popup the moment a new one arrives; the bell checks every
20 seconds and pauses while the screen is off):

- a trailer has finished loading;
- a trailer is within 30 minutes of departure and not finished;
- freight was reported damaged, missing, mis-sorted or unreadable;
- a trailer fault was reported, such as a gate, lights, tyres or structure;
- the load restraint checklist had something flagged;
- food has been loaded with a dangerous goods class that must travel apart
  from it;
- a loader marked a bulk IBC that needs a large EIP sticker written up;
- a holding lane is full or has a pallet past its limit, or released freight
  was not run by its deadline.

**What a loader sees, without leaving the scan screen:**

- a message from the scaler or admin, sent to everyone on that trailer, shown
  as a callout until dismissed (and kept in their notifications);
- whether the driver holds a dangerous goods licence, in the trailer header,
  so they know whether bulk DG can go on that trailer;
- who else is on the same trailer right now and how much each has loaded;
- a heads-up when dangerous goods or food land on a part of the trailer;
- a quiet "held back" reminder when they scan freight flagged as lower
  priority, and an immediate warning for a wrong destination, a food and DG
  clash or a split consignment.

**What a scaler can send:** a short message to the loaders on one trailer,
with four one-tap presets (stop loading, driver is here, ETD is close, check
DG and food placement). They see who is on the trailer before sending.

The point to land with a manager: nothing here needs a phone call, a radio, or
a walk across the floor, and nothing depends on remembering to pass it on.

## Dangerous goods over the placard threshold (v2)

A manifest carrying more than 1 tonne of dangerous goods needs its placards
displayed, which means someone adds or flips signs on the trailer. Scalers see
a red "Over 1 t of dangerous goods" banner on the admin manifest page, a
"DG 1.1 t - placards" chip on that manifest's row in the Operations list, and
the same banner on the loader's trailer screen, since loaders are the ones
flipping the signs. The figure is computed fresh each time (`DgWeight`), so it
rises and falls as pallets are loaded and scanned off. The threshold is
`FREIGHT_DG_PLACARD_THRESHOLD_KG`, default 1000.

It counts the quantity of dangerous goods the paperwork declares for each
pallet (`handling_units.dg_quantity_kg`), **not the pallet's weight**: a pallet
can weigh 900 kg and carry 20 kg of dangerous goods. The manifest import
carries no DG data today, so nothing fills this in automatically. Until a
feed does, a scaler enters it from the DG paperwork on the admin manifest page,
one field per DG pallet. A DG pallet with no quantity entered counts as
undeclared, not as zero, and the page says so, because a low total that hides
missing figures is worse than no total.

This is a prompt to check the signs, not a compliance ruling. Real placarding
rules depend on the class and packing group as well as the quantity, and this
applies one figure to everything.

## Deferred capabilities

- Real upstream DepotApp connector, pending an approved integration mechanism
- Dispatch-system integration and dangerous-goods paperwork (manifest closing
  itself is no longer deferred — see "Manifest close (v2)")
- Registration automation or trailer barcodes
- Weight, cube, and trailer-capacity calculations
- Split-avoidance recommendations and reporting
- Receiving, check-weight/cubing, bay direction, and freight-runner workflows
- Full offline outbox and conflict UI beyond server idempotency

## Open discoveries

- Determine the approved upstream manifest interface: API, export, or another
  supported mechanism.
- Confirm the exact upstream manifest status values and whether closed manifests
  can reopen.
- Confirm how multi-destination manifests encode their destinations.
- Confirm whether moving the same pallet between manifests in the existing
  workflow changes the old manifest automatically; the current product decision
  is that it does.
- Find where declared dangerous goods quantities can come from automatically
  (the DG paperwork, or a declaration on the upstream consignment) so scalers
  stop typing them in, and whether the paperwork gives kilograms or litres.
- Confirm whether trailer registration and equipment identifiers become stable
  concepts worth modelling separately.
- Confirm a destination depot's contact/integration point (an email address,
  an upstream system endpoint) so the movement summary and DG paperwork can
  be sent automatically on dispatch rather than only viewed/printed on demand.

## DG threshold alert and taking back an IBC flag

- **Crossing the placard threshold tells scalers straight away.**
  `AlertManifestOverDgThreshold` runs after a scaler enters a DG quantity and
  after a DG pallet is scanned on. It re-reads the current total, sends one
  bell notification (scaler, supervisor, admin, not the person who tipped it)
  and dedupes per manifest over seven days. Anyone looking at the trailer at
  that moment also gets a callout toast once, at the crossing only.
- **An IBC flag can be taken back.** A mistaken tap used to leave a scaler
  writing up an EIP sticker for nothing. The button now toggles, and the
  confirmation toast has an Undo. Clearing the flag deletes the scalers'
  still-unread alert for that pallet; an alert someone already opened stays,
  because it was true when sent.

## Sending the paperwork to the office

- **The walk to the office is the problem being solved.** After a manifest is
  closed, the admin manifest page lists what the office will get (movement
  summary, load restraint checklist, DG schedule with declared quantities,
  trailer photos), shows which pieces are in order, and offers one
  "Send to office" button. It only works on a closed manifest (409
  otherwise) and never blocks on a missing piece: a scaler can send an
  incomplete pack, and the office is told it was incomplete.
- **What "sent" means today.** The manifest is stamped (`paperwork_sent_at`,
  `paperwork_sent_by`) and supervisors and admins get a bell notification
  that opens a printable one-page packet (`/admin/manifests/{id}/paperwork`).
  There is no office role yet, so supervisors and admins stand in for it.
  Sending again re-sends and re-notifies.
- **Not built (needs the site's setup).** Pushing the packet straight to a
  named office printer, or emailing it, needs a printer/mail endpoint from
  the business. The packet is a normal print page, so a networked print
  service or an emailed PDF can sit behind the same button later.

## Public overview page

- **A link instead of a PDF.** `/overview` is a public, scroll-down page (no
  sign-in, no data) that shows what the app does with short looping clips. It
  replaces sending a PDF.
- **All the words and clips live in `resources/js/lib/landing-content.ts`.**
  Clips are `public/landing/*.mp4` (see `scripts/landing-clips/README.md`).
  Visitors who ask their device for less motion get a clip with controls
  instead of one that plays on its own.
- **No invented numbers (decision).** The first version had made-up
  before/after timings and a "13 minutes saved" figure. They were removed:
  every figure now is a count of steps, taps or walks that can be checked
  against the app, and a test fails if a minutes-or-seconds figure creeps back
  in. Real timings can be added once someone has measured them.
- **Shape.** An outcome-led headline (paperless, precise, nobody walking to the
  office), three countable facts, "Before and now" for photos, paperwork and
  priority freight (the steps a person did, beside the steps they do now), the
  paper that is now done on the tablet, one legend of every flag drawn as it
  looks in the app, the feature clips, a "built for the floor" strip, and a
  plain "what is next" list (cloud drive filing, automatic must-travel lists,
  DG quantities read from paperwork, camera upload) so nothing unbuilt is
  claimed.
- **Link previews.** A message or chat reads the server's HTML, not the React
  page, so the title, summary and picture (`public/landing/preview.jpg`) are
  set as Open Graph tags in `app.blade.php` by the overview route only.
- **Things to confirm after a deploy.** That the demo sign-in box shows on
  `/login` for the public domain (the "Try the live demo" buttons go there),
  and that the "before" steps still match how the floor actually works.

## Importing DG quantities from the paperwork

- **Why:** the DG paperwork is the source of how much dangerous goods a pallet
  carries, and the over-a-tonne placard flag counts only what has been
  entered. Typing it pallet by pallet is slow, so the DG card on the admin
  manifest page now takes pasted lines or a CSV/text file.
- **Format:** one line per pallet, the pallet barcode (or a connote that has a
  single DG pallet on that trailer) then the quantity in kg, separated by a
  comma, semicolon or tab. A header row is ignored, `250` and `250 kg` both
  work, and a fraction is rounded up (the safe way for a compliance total).
- **Nothing is guessed.** A connote with more than one DG pallet is reported
  as ambiguous (name the barcodes instead), a line that matches no DG pallet
  on this trailer is reported, and a line with no readable quantity is
  reported. Only matched pallets change, and only on this manifest. If the
  import takes the trailer over the threshold, scalers are alerted as usual.
- **This is not yet automatic.** It still needs the paperwork data as text.
  Pulling it straight from the source system (the open discovery above) needs
  to know what that system exports; this importer is the landing point for it.

## Runner map

- **Aim:** a new starter, or anyone unsure, picks where freight is going and
  the map shows exactly where to drop it, so nobody guesses or asks. The Map
  button on the unload screen (previously a "coming soon" placeholder) opens
  `/unload/map`.
- **It is a layer over what already decides bays.** A bay already collects one
  destination depot (`destination_depot_id`), and that is what directs a
  scanned pallet. The map adds a grid position (`map_row`, `map_col`) and a
  hint (`map_note`) per area, so the picture and the direction can never
  disagree.
- **Admins and scalers keep it current** at `/admin/yard-map`: rename an area,
  move it, re-point a bay at another destination, take it out of use, or add a
  bay. Changes show for runners immediately (nothing is cached).
- **Guard rails.** Two active bays cannot claim the same destination (runners
  would be sent two places) or the same map cell, and a position needs both
  row and column. Each is refused with a plain reason rather than overwritten.
- **Not drawn to scale.** It is a labelled grid, not a surveyed floor plan.
  Walls, aisles and walking routes would need the real plan first.

## Trailer photos: bulk import and phone links

- **The problem.** Today the trailer photos (rego, rear, each side, load
  secured; about a dozen per trailer) come off a Kodak camera onto a PC, then
  get dragged by hand into a date, destination and trailer folder on the
  shared drive. The app already stored loader photos in that same folder
  layout, but nothing helped with the camera card.
- **Bulk import (`/admin/photos`).** A scaler drops a whole card of photos.
  They are sorted by when they were taken (the camera's own time, else the
  file date, which is flagged), split into trailers wherever there was a
  pause (default 10 minutes, adjustable; a person can split or join), and
  matched to the day's trailers. "Find trailers by plate" reads the text in
  the first few photos of each group and matches it against the regos of
  that day's manifests only, tolerating misreads (O/0, S/5, one wrong
  character) and refusing to choose between near-identical plates. A person
  checks the groups and presses Save. Re-dropping a card is harmless: a
  photo with the same contents already on that trailer is skipped.
- **Photos are never required.** Sending paperwork does not wait for photos.
  The paperwork pack shows a green tick and "N photos added to the pack" once
  there are some, a quiet "None added yet" otherwise, and the packet page
  shows the photos.
- **Number reading is a suggestion.** It runs in the browser, so photos do
  not leave the device for that step. A trailer is identified by its painted
  fleet number (for example `LH43062`) or, for others, a standard plate, and
  every number held for a trailer (manifest rego, trailer rego, trailer name)
  is a candidate.
- **What was learned from real photos.** Reading a whole 4096 pixel photo at
  once finds the big signs ("DANGEROUS GOODS") and misses the fleet number
  entirely. Reading it in nine overlapping full-size tiles, centre first and
  stopping at the first match, found `LH43062` on the first tile in under a
  second, picked it over a near-identical `LH43063`, and found nothing (no
  false match) in four side photos. A photo with no number costs about 9 to 14
  seconds to scan, so the rego photo should be shot first for each trailer.
  Tested on one real rego photo and four side photos only, with the reader
  run in Node; the plate on that photo was not read (only the fleet number),
  and more photos (dirty, wet, bad light) are still needed.
- **Recogniser download.** The first time number reading is used, the browser
  downloads the recogniser's English language data from a public CDN
  (jsdelivr). If the site is used where that is blocked, reading fails
  gracefully and trailers are picked by hand; the data can be hosted on the
  app's own server instead.
- **Phone links (QR).** On the trailer photos screen and after reporting
  damage, "Take photos on your phone" shows a QR code. It opens a bare page
  on the phone that signs in with the usual username and PIN (so every photo
  is somebody's), then offers one big camera button. A link works for 15
  minutes, for one trailer or one pallet only, for a fixed number of photos
  (12 per trailer, 6 per pallet), and can only add photos: it cannot view
  anything. A link made for one section can only add that section. Only a
  hash of the token is stored. The screen showing the code updates as photos
  arrive.
- **Evidence trail.** Each photo records who added it, when it was taken,
  where it came from (loader, bulk import or phone link) and a fingerprint
  of the file. Damage photos hang off the pallet and show as thumbnails on
  the connote lookup.
- **Open.** (1) Photos are stored on the app's own server, not in the
  company's shared drive; copying them across needs to know which drive.
  (2) Whether the Kodak can push photos over Wi-Fi to the app is unknown
  until the model is checked. (3) A B-double has two trailer units; photo
  sections are per trailer today, and per-unit sections are a possible
  change. (4) Photos can still be deleted after a trailer is closed; locking
  them once the pack is sent is a decision to make.
- **Folder, not labels (decision).** A B-double is photographed side by side,
  unit by unit (roughly two photos a side on the A trailer, three a side on
  the B trailer, plus the number photo). Labelling each photo to a section
  was considered and dropped for the bulk import: the photos just go into
  the trailer's folder and pack. The only automatic tag is the number photo
  (the one the reader identified), shown as "Number photo". Telling driver
  side from passenger side automatically is not something the reader can do.
  The phone link's section chooser stays, and its limit is now 20 photos a
  trailer to fit a B-double.

## IBCs and dangerous goods

- An IBC is normally dangerous goods (class 8, 6 or 9, sometimes 3 or 2.1),
  so the scan screen asks "Is this an IBC?" prominently on a DG pallet and
  keeps a quiet "This is an IBC" link on others. The scaler's EIP sticker
  alert now carries the class, UN number and proper shipping name, or says
  there is no dangerous goods on record for the pallet so it gets checked.

## Photo organiser: number photos as dividers

- The photographer shoots a trailer's number first (or last), then walks round. Time pauses between trailers proved unreliable on real photos (gaps of 4 to 64 seconds inside one trailer, one of 336), so a photo with a readable number starts a new trailer (or ends one, by the "number photo is taken" setting). Runs read as the same trailer are merged.
- Company trailers carry a linehaul number, sometimes written as just the digits (`43062`), with A and B trailers consecutive. Manifest identifiers are split on `/ , & +` and a bare 5-6 digit number matches on its own as a whole word.
- Reading starts when photos are dropped, runs several photos in parallel in the browser, and by default looks only at the ends of each run. Photos never leave the device for reading.
- Honest limit: the browser reader finds painted fleet numbers but not reliably standard registration plates. The trailer box is a type-to-pick list (any part of the number, destination or manifest), and the summary lists trailers that still have no photos.
- Not built: filing photos into the company cloud drive.

## Movement sheet follows the paper form and seals

- The sheet now has every part of the paper Linehaul Movement Summary: Part A
  details, Part B loads and outbound/inbound pallet and ancillary equipment
  counts, Part C compliance checks, night log times and who completed Parts B
  and C. Part D (the office's administration checklist) is left off: the office does it. It is the page at `loading/manifests/{manifest}/movement-summary`.
- The app's own figures fill it in fresh each time (origin, destination, contractor name,
  driver, trailer rego, config, manifest number, date, ETD, equipment counts,
  seals, loading finished and dispatched times). Dangerous goods rows answer Y
  when DG is on board and N/A when it is not. A scaler, supervisor or admin can edit
  any box; only what they change is stored (`manifest_movement_sheets`), so the
  app's figure keeps flowing through any box nobody touched, and clearing a box
  back to the app's value puts it back.
- Equipment now lists the form's items (angle, ausbinder, binders, cage, chain, coil
  rack, timber, cross bar, gate, hand ratchet, mezzanine floor and headboard, pipe rack,
  ply/corflute/masonite, pogo pole, strap, tarp, other). Red and blue pallets feed
  "dunnage pallets used": **blue = CHEP, red = Loscam** (confirmed). The loader screen
  counts CHEP, Loscam, angles, straps and ratchets first, with everything else under
  "More equipment". The form's "Other" row is typed on the sheet, not counted by the loader.
- The second trailer's rego is stored on the manifest (`trailer_registration_b`), entered on the
  sheet, and also used by the photo organiser to match photos.
- Not filled by the app (typed on the sheet): prime mover, weighbridge, LSD cost,
  inbound counts, the Y/N answers other than DG, ETAs.
- **Seals.** `admin/seals`: type the first number from the box and every open
  trailer on the day without seals gets its run, in departure order: per trailer unit
  (A, B; C on a triple), the same number on the passenger then the driver side (default 3).
  A B-double takes 12, a B-triple 18. Width and leading zeros carry on. Any seal can
  be corrected, and a trailer's seals can be taken back to be handed out again. The run
  prints on the sheet in Part A and as a seal record.

## Checklist defaults, unscannable freight, seal ranges

- The load restraint checklist fills nearly the whole tablet screen. Items that do not apply to an ordinary
  trailer start as N/A: freezer/chiller, container, twist locks/chains, and heavy or awkward freight (chains).
  A loader taps one to turn it on, only on the occasions it applies. "Driver not present" is pre-selected.
- "I can't scan this item" in Report damaged freight: the scalers, supervisors and admins are notified (bell)
  and the loader is told to place it at the nearest hut and tell their supervisor.
- Seals read "first to last" (not every number) on the sheet. The seals page has a paste box, one trailer a
  line as "first to last", for the live spreadsheet until it is replaced.

## DG map in the pack, operations overview filters

- **DG map.** `loading/manifests/{manifest}/dg-map` draws the trailer unit by unit, passenger side above driver
  side, front to rear: dangerous goods pallets show their class diamond, UN number, "top" when stacked, a FOOD
  flag, other freight a quiet grey block. A table lists class, UN, connote, quantity and position, and any DG
  pallet with no position is called out. It is a document in the manifest pack, **ready once the scaler closes
  the manifest** (the pack cannot go out before that anyway), so what is printed is what left.
- **Operations overview.** Filters: the depot a trailer leaves (default the home depot, "All depots" available),
  where it goes, and a day range that starts at yesterday and today and can be changed. Manifests are added the day
  before or the day of. Open manifests come first; closed ones stay on the list, greyed and marked CLOSED.
  Every row has a Close or Reopen button: closing from here records what was outstanding (same record as a close
  with warnings); reopening puts the manifest back to open and notes who reopened it in `close_summary`.

## Customer flags, damage photos, app icon

- **Customer flags** (`admin/flags`, scalers, supervisors and admins): a customer (the sender on the label) is
  Priority, Standard (no flag), or Can wait (stock freight that can sit for a few days). A new customer can be
  handed a priority flag in a few taps. Priority adds points in the loader's next-up score and a gold badge;
  can-wait takes points off and shows a quiet grey badge, so it is subtly last, never hidden. Freight turns
  **overdue (red)** when it has waited past the customer's allowance (defaults priority 6h, standard 24h, stock
  48h, or the days set; an override per customer). Must travel still goes first of all, then express service,
  priority customers, standard, and stock. This sits beside the per-consignment "hold back" and the must-travel list.
- **Damage photos.** Photos of damaged freight and trailer faults appear as thumbnails on the operations overview
  and in the manifest pack ("Damage and fault photos"). The phone photo link can also choose photos from the
  gallery, for a broken camera.
- **App icon.** The installed app and its start-up screen use the freightOps chevrons on the app's teal, not the
  framework's default logo.

## Load PUD picker and signing back in

- The place picker lists only places with an open trailer today, each tile showing how many trailers and when the
  next leaves. Soonest first (or A to Z), this device's last few places pinned on top, and once there are more than
  eight, a row of big letters to jump to a place: a tap or two, no pages. The manifest list for a place is one
  scrolling list (open trailers first, closed greyed), with no paging arrows.
- Signing back in after a break takes an operator straight to the trailer they were on. If it has closed, they land
  on the list for the same place (the next trailer is right there). The device remembers the last loading page for 16
  hours, for the same username; everything else starts at the home screen. Resolved by `loading/resume`.

## Demo freight stays stocked

- The hourly demo refresh keeps waiting pallets for each place at the greater of its usual amount and 15 for every
  open trailer going there, so a busy day's trailers all have freight to load.
- On a demo site, "Simulate seeded scan" makes a few more pallets for the trailer's place when it has run out, so
  the button never comes up empty in front of someone. Elsewhere it says plainly that the test freight is used up.
