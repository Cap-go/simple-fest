# Simple Fest

Local-first festival scanner for entrance, day pass, food, drink, and custom scan modes.

Free and open source under the [MIT license](LICENSE). Source code: [Cap-go/simple-fest](https://github.com/Cap-go/simple-fest).

The app imports a festival database from CSV, XLSX, or a public Google Sheet CSV export, infers the scanner schema, and stores scan state locally on each device. Optional device sync lets another device join by scanning an invite QR when network is available.

## Workspace

- Mobile app: Vue 3, Ionic, Capacitor, Capgo.
- Website: Astro, deployed with Cloudflare Pages.
- Sync backend: Cloudflare Worker plus Durable Object rooms.

## What It Does

- Imports CSV, XLS, XLSX, or a public Google Sheet URL.
- Uses optional OpenAI-assisted parsing to detect ticket code, identity, payment, entrance, day, food, drink, quota, and consumed columns.
- Falls back to deterministic French and English column-name heuristics when no API key is configured.
- Builds the home screen dynamically from detected scan modes.
- Keeps scan events local-first and exports an enriched CSV that writes local scans back into mapped consumed columns.
- Hosts a temporary device sync session. The invite QR lets another device join and receive the current DB plus live scan events.

## Commands

Use Bun in this repository.

```bash
bun install
bun run dev
bun run test
bun run lint
bun run build
bun run website:build
```

Native sync after web or plugin changes:

```bash
bunx cap sync
```

## Recommended Sheet Columns

| Column | Purpose |
| --- | --- |
| `Ticket ID` | Stable row id. |
| `QR Code` | Exact text encoded in the attendee QR code. |
| `Name` | Display name after a scan. |
| `Email` | Optional identity/contact column. |
| `Paid` | Payment marker. `yes`, dates, amounts, or payment ids count as paid. |
| `Entrance scanned at` | Existing entrance consumption timestamp, optional. |
| `Friday day pass` | Day entitlement. |
| `Friday day scanned at` | Existing day consumption timestamp, optional. |
| `Friday dinner` | Food entitlement. |
| `Friday dinner scanned at` | Existing food consumption timestamp, optional. |
| `Drink tokens` | Numeric drink quota. |
| `Drink scanned at` | Existing drink consumption timestamp, optional. |

The app also recognizes labels such as `Entree`, `Arrive`, `Date paiement`, `Dejeuner`, `Diner`, `Petit-dej`, `Boisson`, `Samedi`, and `Dimanche`.

## Sync Backend

Sync is intentionally almost backend-free. The Cloudflare Worker only coordinates live WebSocket rooms; it does not persist the festival DB.

Backend files:

- `worker/src/index.ts` contains the Worker and `SyncRoom` Durable Object.
- `wrangler.jsonc` contains the Worker name, Durable Object binding, migration, and observability config.

Local Worker dev:

```bash
bun run worker:dev
```

Deploy Worker:

```bash
bun run worker:deploy
```

The default production sync backend is `https://simple-festival-sync.digitalshift-ee.workers.dev`. Set `VITE_SYNC_BACKEND_URL` to override it for another Worker origin. Local web dev defaults to `http://127.0.0.1:8787`.

## Capgo CI

The `Capgo` workflow verifies the project, asks Capgo whether the change is OTA-safe or native with `bundle releaseType`, uploads mobile web bundles for OTA-safe changes, and requests native cloud builds when dependencies or native files require them.

**Live updates are for fixes only.** The app tells users and App Review (Event tab > Live updates, and the App Review notes) that new features and permissions always come through a store update. `bundle releaseType` only detects native changes, so it would route a web-only feature to a live update. Ship any change that adds a feature, changes what the app does, or needs a new permission as a native release by raising `version` in `package.json` above the release tag's native version in the same pull request. The workflow treats a `package.json` version above the tag as a pending native release: an automatic run builds and submits both platforms instead of publishing a live update, and no later run publishes a live update until a native release moves the tag (so a retry or another push cannot ship the feature as a live update), and a forced `release_target=ota` run stops. Live updates carry bug fixes and small improvements to existing features only.

**App Review notes.** The iOS release job submits with `--submit-to-store-review`, which does not write App Review notes. Each new version starts from the notes App Store Connect carries over from the previous version, and `scripts/asc/prepare-submission.ts` overwrites them with its `reviewNotes` when it is run. Before every iOS submission, check that App Store Connect > App Review Information > Notes still contains the live updates disclosure block from `store/listing.md` (Review Notes).

Required GitHub Actions secrets:

- `CAPGO_TOKEN` for OTA bundle upload and native build requests.
- Android native build: `ANDROID_KEYSTORE_FILE`, `KEYSTORE_KEY_ALIAS`, `KEYSTORE_KEY_PASSWORD`, `KEYSTORE_STORE_PASSWORD`.
- iOS native build: `BUILD_CERTIFICATE_BASE64`, `CAPGO_IOS_PROVISIONING_MAP`, `P12_PASSWORD`, `APP_STORE_CONNECT_TEAM_ID`.
- Release Android build: `PLAY_CONFIG_JSON` (Google Play upload, production track).
- Release iOS build: `APPLE_KEY_ID`, `APPLE_ISSUER_ID`, `APPLE_KEY_CONTENT` (App Store Connect upload and App Store review submission).

A release native build (the default `build_mode=release`) always builds **both** platforms and is followed by the native baseline, which raises the live update floor and moves the release tag, so it must reach both stores. The native baseline is uploaded and linked to the channel first, carrying the new version as its own `min_update_version`; the release tag moves after it. Live updates take their floor from the release tag's native version, so the live update floor advances only when the tag move succeeds; store submission alone moves neither. The workflow does not wait for App Store approval, so once the release finishes older iOS binaries get no new live updates until users install the approved version (a gap accepted for the review window). If both stores accepted the binaries but `upload-native-baseline` failed: when it failed before the baseline was linked, the channel keeps its previous bundle and floor, and later live updates use the old floor (subject to the usual checks, such as native package metadata on that bundle); when the baseline was linked but the tag move failed, the channel already holds the new baseline (with its new `min_update_version`) while the release tag, and so the live update floor, still records the old release, and live updates are refused ("a native release did not finish moving the tag") until the two agree. To recover, re-run the failed `upload-native-baseline` job only if the failure was transient, no newer run has published to the channel since, and the release commit is still on the default branch (the job re-runs every release guard and stops if one no longer passes). Otherwise a re-run cannot finish that release: if a newer run published to the channel, release in a new native run from a commit that contains that bundle's source; if the release commit is no longer on the default branch (it was rewritten), release in a new native run from the current default branch. In both cases use a `package.json` version above the one that reached the stores, and dispatch with `allow_rollback=true` only after checking, when the commit of the channel's linked baseline is not an ancestor of the new release commit. A release-mode run with `native_platform=android` or `ios` fails at detection: a single-platform build is a test build only (`build_mode=debug`, manual dispatch). In release mode the workflow fails before building if `PLAY_CONFIG_JSON` or the App Store Connect API key is missing. Only `build_mode=debug` (manual dispatch) works without them: debug builds are never uploaded to App Store Connect/TestFlight or Google Play (the workflow passes no App Store Connect key and `--no-playstore-upload`), never publish a baseline or move the release tag, and are only available as a download link (kept 7 days). They also work before the release tag exists: run **Capgo Release** manually with `release_target=native` and `build_mode=debug` to get a build you can open in the Capgo simulator (Capgo console → the app → Builds) without bootstrapping the store release.

**Native version reservation.** Before either platform of a release build starts, the `reserve-native-version` job pushes the tag `capgo-native-version-<version>` (for example `capgo-native-version-1.1.24`) onto the release commit. The workflow never moves or deletes it, so it survives a release that fails after one store already accepted its binary. A retry or a new run from the same commit reuses it; a run from any other commit with that `package.json` version fails before building and asks for a version bump, so each native version reaches the stores from a single commit. Delete a reservation tag by hand only if you are sure no store received that version and no run for it is queued or running.

**Bootstrap (once, before the first release).** Every release run (a push to `main` that matches the path filters, or a manual run) starts by reading the release marker tag `capgo-native-production` (`capgo-native-<channel>` for other channels). Until it exists, every automatic run fails, so no live update can reach the installed binaries before a native baseline is recorded. There are two ways to create it:

**(a) You know the exact commit the store binaries were built from.** Tag that commit with their native version, then re-run the workflow:

```sh
git tag -a capgo-native-production -m 'native-version=<version of the shipped binaries>' <sha-of-that-exact-commit>
git push origin refs/tags/capgo-native-production
```

The next native release then needs a `package.json` version above that native version.

**(b) The shipped commit is not known exactly.** Do not guess and do not tag an older commit: native changes made before the tag would go undetected, and a later web bundle could reach binaries whose native code does not match it. Instead, set `version` in `package.json` above the version in both stores and merge that commit into `main` (its push fails at detection, which is expected), then run **Capgo Release** manually **from `main`** (the "Use workflow from" branch in the Actions tab) with `release_target=native`, `build_mode=release` and `native_platform=both`. The workflow refuses a bootstrap dispatched from any other ref: the tag is created on the dispatched commit, and a feature-branch commit is not an ancestor of `main` after a squash merge, so every later native release would fail its ancestry check. That run builds and submits both platforms, uploads the native baseline, and creates the tag on its own commit with `native-version=<package.json version>`. If the tag appears while that run is in progress, it stops instead of overwriting it.

**Channel prerequisite.** The `production` channel (or the channel you release to) must exist before any release run: every publishing job reads its current bundle and fails if the channel is missing or cannot be read. Check it with `bunx @capgo/cli@latest channel currentBundle production ee.forgr.festivalscan`; if Capgo reports that the channel does not exist, create it once with `bunx @capgo/cli@latest channel add production ee.forgr.festivalscan --default`. A channel that exists but has no bundle linked yet needs no hand upload, but only a native release can seed it: the native build and baseline jobs accept that one answer ("does not have a bundle linked") as an empty channel, and the baseline becomes its first bundle with the native version as its `min_update_version` floor. Path (b) above does this. Until the channel has a bundle linked, a web-only push (no native source or Capacitor runtime change since the tag) is routed to a native release, not to a live update: `bundle releaseType` compares the app's native plugins with the empty channel, counts each one as a new plugin and prints `Recommendation: native`. That run fails at the version check unless `package.json` has a version above the tag's; with a higher version it builds and submits both platforms and its baseline seeds the channel. A forced `release_target=ota` run fails before uploading (a live update cannot be checked for native compatibility against an empty channel). So after path (a) on an empty channel, run a native release (`release_target=native`, `build_mode=release`, `native_platform=both`, with a `package.json` version above the tag's) first. Any other read failure still stops the run.

Manual uploads to the CI-managed channel (`bundle upload` to `production` from a laptop or any other script) are not supported: they bypass the workflow's release tag, live update floor, source-order and native metadata guards. To ship a live update outside the automatic trigger, run **Capgo Release** manually (`workflow_dispatch`) with `release_target=auto`, which keeps the native-change detection; force `release_target=ota` only after checking that nothing native changed since the release tag (native paths and the Capacitor runtime resolved in `bun.lock`), because a forced target skips that detection. Set `allow_rollback=true` only after checking that the run's commit should replace the channel's current web content (an intentional rollback).

**Native package metadata.** A live update is only published when the channel's linked bundle records its native packages (read from the Capgo API before the upload). A legacy bundle uploaded without that metadata would make `--fail-on-incompatible` skip its comparison, so the live update is refused until a native release (`release_target=native`, `build_mode=release`, `native_platform=both`) links a baseline that records them.

**Source order and debug runs.** Live update bundles are named `<version>+build.<run>.<attempt>.<sha7>` and native baselines `<version>+native.<run>.<attempt>.<sha7>`. Before any upload or store build, the workflow requires the commit recorded in the channel's current bundle name to be contained in the run's commit, so an older ref can never replace newer web content. A manual dispatch with `allow_rollback=true` skips only that check, for an intentional rollback. A live update refuses a channel bundle whose name records no commit (older `+build.N.A` / `-build.N` names, bundles uploaded by hand, or anything else unparseable): run a native release first (its baseline records its commit), or verify that the run's commit contains the channel's web content and dispatch with `allow_rollback=true`. A native release (including the bootstrap) still proceeds over such a bundle with a warning, since it is gated by the native version and the release tag's ancestry and its baseline replaces the bundle with one that records a commit. After that first native release the channel always holds a `+native.*.<sha7>` or `+build.*.<sha7>` bundle. An empty channel is handled separately (only a native release can seed it). `build_mode=debug` never publishes a live update: with `release_target=auto` it runs a native test build, and `release_target=ota` is refused. Each release-mode build job also re-checks that the `capgo-native-version-<version>` reservation still points at the run's commit before it requests a store build. Release-mode build jobs, the baseline job and the tag move also re-check that the run's commit is still on the live default branch, and a release-mode native build must be above every `capgo-native-version-*` reservation that belongs to another commit (a higher version may already be in a store), checked at detection and again before each build. Right before each live update or baseline upload, the job re-reads the channel's current bundle and stops if it changed since its source-order and metadata checks. Debug native builds do not need to descend from the release tag, so they can be built from other branches, but when the channel has a release tag their `package.json` version must be at least the tag's native version (equal is allowed for a debug build; a release build needs a higher one). Release runs of every channel share one queue (`capgo-release`), so a lower native version on one channel can never be submitted while a higher one reserved on another channel is in flight. Each guard reads the current default branch from origin (`git ls-remote --symref origin HEAD`) rather than from the triggering event, and fails closed if it cannot.

For this app use path (b) with `package.json` at `1.0.3`. No single commit is known to have produced the 1.0.2 binaries in both stores: the live App Store 1.0.2 build (202610111638) was built on October 11, 2026, before this workflow, from a tree whose committed versions do not say 1.0.2 (`package.json` 1.0.0 and iOS `MARKETING_VERSION` 1.0 up to `4cbdb6a`), while the Play production 1.0.2 build (versionCode 9) was built from `f885952` on December 5, 2026.
