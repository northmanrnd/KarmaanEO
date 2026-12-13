# KarmaanEO 0.4.0

A combined KarmaanEO release with Paseo 0.21.1, Tabby branding, inline audit chats, and safeguards for macOS upgrades.

## Changes

- Integrate upstream Paseo through v0.21.1, including host-owned history and persistent message queues, provider switching within a chat, security and authentication fixes, waiting/heartbeat status, math rendering, and performance improvements.
- Include Brian’s inline audit mini chats: start with `/audit`, ask and follow up without leaving the main draft, and explicitly include references or full context in the parent prompt. Incomplete results require consent; oversized results use file handoff.
- Apply KarmaanEO product copy and the theme-aware Tabby logo across the desktop renderer, onboarding, icons, CLI and daemon messages. Preserve protocol/storage identifiers and accurately attribute upstream-operated services.
- Retain message pins, linked continuation drafts, workspace moves and order, originating-workspace links, Finder file references, editable rewind attachments, browser previews, and PDF/spreadsheet previews.
- Retain configurable Ctrl+Tab / Ctrl+Shift+Tab tab cycling and Cmd/Ctrl+Shift+T closed-tab recovery. Use Alt+backquote / Alt+Shift+backquote for the upstream workspace switcher. New terminal can be assigned a shortcut in settings.
- Require stable Developer ID identities, hardened runtime and notarization for installable macOS builds. The installer checks app/helper identity, rejects unsafe replacements and running processes, stages verified bytes, and retains the prior bundle for rollback. Ad-hoc migration requires an explicitly verified publisher team and may require one-time permission approval.

## Compatibility and upgrade

The supported distribution is macOS Apple Silicon, macOS 13 or newer. Product version 0.4.0 is independent of the integrated Paseo plugin API baseline 0.21.1. All workspaces remain private. Upstream automatic app updates remain disabled. CLI and daemon development require Node 22.20.0; Claude MCP sessions require Claude Code 2.1.326 or newer.

Existing profile, CLI aliases, URL scheme and ~/.paseo paths are retained. Host history and queue formats have changed since the original fork. Quit the app and managed daemon and back up matching state before replacing an installed bundle; roll back matching app and state together. Do not install experimental ad-hoc artifacts into /Applications. See docs/macos-upgrades.md for the signed installation procedure.

Upstream relay, plugin registry and hosted Hub services retain their operators and compatibility identifiers. Mobile, website and other inherited build targets are not KarmaanEO’s supported distribution.

## Validation

Full CI, production Developer ID signing, Apple notarization, Gatekeeper acceptance, installer migration preflight and isolated packaged runtime checks passed. The live installation was upgraded through two separately signed builds; real-agent Desktop reads and all 483 prior agent records survived both restarts. A completely prompt-free upgrade and Full Disk Access continuity are not claimed. One-time migration from an ad-hoc installation may require fresh macOS approval. See docs/qa-evidence/kar-111-release/README.md and PR #20 for the validation record.
