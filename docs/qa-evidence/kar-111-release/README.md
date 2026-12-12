# Combined KarmaanEO 0.4.0 candidate verification

Linear: KAR-111, KAR-110, KAR-109. Candidate source: PR #20.

- Node 22.20.0 Apple Silicon export and experimental ad-hoc bundle completed. Signature integrity passed; executable reported Electron 44.2.0.
- [Packaged onboarding](packaged-onboarding.png): actual packaged renderer with a temporary home/profile and random local daemon port. Preload loaded and bundled daemon reported running, version 0.4.0, owned by the test desktop. The isolated app and daemon were stopped afterward; no installed app was replaced.
- [Real Codex audit and sidebar](audit-mini-chat.png): Electron-targeted renderer in Chrome with desktop bridge fixture, using an isolated daemon. Passed request/follow-up, main-draft preservation, blocked premature submission, partial-result consent, large result handoff and no extra tab. Parent mode was Auto-review. This is not evidence of real Codex inside the packaged Electron window.
- Combined focused checks: 55 logo/localization/update tests, 60 installer/CI contracts, 99 runtime tests, 27 desktop packaging/updater tests, and 10 website sponsor/README tests passed. Normal commit hooks check all workspace types, formatting and lint.
- Initial probe failures were harness issues: Electron launcher added unsupported CLI inspect flags; the next probe used an invalid legacy speech config. The successful probe used the repository smoke harness's configuration and CDP environment flags.
- Full CI exposed inherited README sponsorship expectations, outdated packaging identity fixtures, and a missing upstream Plugin Helper signing hook/CLI route. The candidate restores per-helper entitlements and Plugin Helper CLI routing, keeps upstream update behavior testable through dependency injection, and adds an explicit assertion that the fork never checks or installs upstream updates. Nix hash updated from CI's computed lockfile hash.
- The real installer's read-only preflight rejected this experimental bundle as not a stable Developer ID/hardened-runtime build, as intended. No valid local signing identity or repository signing secrets were available. Production signing/notarization and two-release TCC continuity remain required; the experimental artifact must not be distributed or installed over KarmaanEO.

The source/docs track final CI outcomes separately. These screenshots do not establish mobile, Windows UI, live-state migration or permission continuity coverage.
