# macOS upgrades that preserve permissions

Linear: KAR-109

macOS permissions identify signed code, not just the app name. An ad-hoc signature uses a build hash; replacing that build can leave Desktop or Full Disk Access approval pointing at the old identity. Keep `com.karmaan.karmaaneo` and the Developer ID signing team stable, including the Electron helpers that run the daemon. Never re-sign a downloaded release locally.

## Build an installable release

Use the organization's existing Developer ID Application identity, with its private key available to electron-builder through the approved signing setup. Follow the K1 secrets runbook for credential access; never put passwords or certificate contents in shell arguments or logs. A different developer team is a migration, not a routine upgrade.

The default builder configuration enables hardened runtime and notarization. The after-sign hook rejects ad-hoc signatures, missing helpers, missing hardened runtime and inconsistent helper teams. Set `APPLE_TEAM_ID` to the expected team as an additional check. Missing signing or notarization credentials must fail the release; do not disable validation to make it pass.

```sh
npm run build:desktop -- --mac --arm64 --publish never -c.forceCodeSigning=true
```

The inherited upstream release workflow is disabled for the fork. This change does not publish a release or enable that workflow. For local experiments only, use the explicitly opted-in ad-hoc build in [karmaaneo.md](karmaaneo.md). Those artifacts must stay out of `/Applications`; use the existing development mode with separate state for day-to-day development.

## Preflight and replace

```sh
node scripts/install-macos-upgrade.mjs /path/to/KarmaanEO.app --check
```

This verifies the entire candidate signature, the bundle ID, Developer ID team, hardened runtime, Gatekeeper assessment and stapled notarization ticket. It also evaluates the installed app's and helpers' designated requirements against the candidate on every architecture. It never modifies permissions or relaxes signing requirements.

For the one-time transition from an existing ad-hoc installation, set `APPLE_TEAM_ID` in the environment to the publisher team verified through the approved signing setup (the old ad-hoc app cannot establish that trust), then add `--migrate-from-adhoc` to both the check and install commands. This allows only that old identity to be replaced; the new app must still pass all distribution checks. It cannot override a Developer ID team change. Expect to grant macOS permissions once for the new identity.

1. Let active agents finish and record any work that needs resuming. Use Settings to stop the desktop-managed daemon; disable keeping it running after quit for this upgrade. Quit KarmaanEO.
2. Run the command again without `--check`. It refuses replacement while the app or helpers from either bundle are running, checking both process names and mapped executable files so renamed daemon/supervisor processes are detected. It copies into a private staging directory on the Applications volume, re-verifies those bytes and checks processes again before renaming. Do not launch the app concurrently with installation.
3. Open `/Applications/KarmaanEO.app`. The installer intentionally does not auto-launch or resume work. Verify the daemon and a real agent can read an existing workspace before resuming tasks.

The prior bundle is retained at the printed hidden staging path for recovery; do not open it alongside the installed app. If the final rename fails, the installer attempts to restore the old bundle. If restoring also fails, the old bundle is retained and the command fails. No chat, profile, daemon registry or credential data is deleted. Archive/remove the retained bundle after verifying the upgrade. Do not copy other runnable backups into Applications.

## Recover a stale permission once

If a real agent still receives `Operation not permitted`, inspect macOS TCC diagnostics for `Failed to match existing code requirement`. For that mismatch, remove the stale **KarmaanEO** entry in System Settings → Privacy & Security → Full Disk Access, then add the current `/Applications/KarmaanEO.app` and approve it. Check Files and Folders → Desktop Folder when that is the access needed. Stop the managed daemon and quit/reopen the app so the process chain is fresh. Re-test access from an agent, not only Terminal. Use the narrow access needed; Full Disk Access is not a prerequisite for every workspace.

Do not reset all TCC permissions, edit its database, disable system protection or repeatedly add helpers without evidence. The installer cannot grant macOS privacy permissions on the user's behalf.

## Verify across two releases

On a test Mac, install signed/notarized build A, grant the required Desktop access, and create an agent workspace there. Upgrade to a separately built B with the same team using the installer. Confirm no new permission prompt, successful reads from a real agent, restored sessions and no old app/helper processes. Repeat with keep-running-after-quit enabled: installation must refuse until the daemon is stopped. Exercise a candidate with a changed team, ad-hoc signature and damaged nested helper: all must fail before replacement. Test the one-time ad-hoc migration separately; it may prompt again.

Unit tests cover signature/identity rejection and process guards. They do not prove TCC continuity; that requires the two-release test above with actual signing credentials and interactive macOS approval.
