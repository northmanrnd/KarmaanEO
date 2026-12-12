# Paseo 0.21.1 integration

Tracking: [KAR-111](https://linear.app/karmaan/issue/KAR-111). Review: [PR #20](https://github.com/northmanrnd/KarmaanEO/pull/20). Target: upstream `v0.21.1`, commit `f875f2c70fde210cd9ebd0e89cd81665f5983523`. The fork started at Paseo v0.15.1; KarmaanEO product versions remain independent.

## Integration decisions

The candidate combines the full tagged upstream release with the fork's existing behavior, including Brian's inline audit chats from PR #18 / OPS-5393. Related implementation work is tracked in [KAR-112](https://linear.app/karmaan/issue/KAR-112), [KAR-113](https://linear.app/karmaan/issue/KAR-113) and [KAR-114](https://linear.app/karmaan/issue/KAR-114).

| Area                  | Candidate behavior                                                                                                                                                                                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| History and providers | Upstream canonical host history and provider switching; retain linked continuation drafts and stored-history handoffs without waking the source provider.                                                                                                                                                              |
| Queued messages       | Upstream persistent host queue owns delivery; retain fork compaction gating, draft revision guards and attachment restoration.                                                                                                                                                                                         |
| Navigation            | Register fork tab actions in upstream's action registry. Ctrl+Tab / Ctrl+Shift+Tab retain configurable tab order and focus history; Cmd/Ctrl+Shift+T reopens closed tabs. Workspace switching uses Alt+backquote / Alt+Shift+backquote. New terminal remains available through actions and can be assigned a shortcut. |
| Sidebar               | Upstream sections, archive drawer, status and subagent metadata, with fork workspace history controls, cross-project moves and persistent ordering. Presentation still needs a retained visual review artifact.                                                                                                        |
| Composer and timeline | Port audit mini chats, consent and handoff onto the new composer; preserve pins, editable rewind attachments, Finder references and local file actions.                                                                                                                                                                |
| Browser and documents | Preserve browser previews and pause/resume, link preferences, PDF and spreadsheet panels, CSV source editing, citations and visualizations. Upstream remote proxy routing takes precedence where needed.                                                                                                               |
| Identity and releases | Keep KarmaanEO identity, independent 0.3.0 product metadata, private workspaces, existing profile/state paths and fork release destinations. Plugin API baseline advances to 0.21.1 with the integrated API.                                                                                                           |

## What changed upstream

The repository's [changelog](../CHANGELOG.md) contains the release-by-release detail. The major architectural changes affecting this fork are:

- **0.16–0.18:** substantial chat, transcript, connection, provider, plugin and workspace improvements. These touch the same surfaces as fork pins, previews and composer changes, so preserving old files wholesale would discard upstream fixes.
- **0.19:** switch providers within a chat; host-owned conversation history and queues that persist across reloads and restarts; plugin approvals, connected-device controls and browser profiles. CLI and daemon now require the newer upstream Node baseline from `.tool-versions`.
- **0.20:** math rendering, workspace switching, live daemon passwords, action/plugin shortcuts, compressed connections and startup improvements. Security changes cover tool lineage, permission ceilings, browser/workspace boundaries, links and verified model downloads. Claude MCP sessions require Claude Code 2.1.326 or later.
- **0.21:** revised sidebar, waiting/heartbeat status, archive behavior and performance improvements.
- **0.21.1:** corrects local credential/password admission for non-loopback daemon listening addresses; this is why the candidate targets the patch release rather than 0.21.0.

## Validation — December 12, 2026

Completed against the full integration working tree:

- Fresh locked dependency installation, generated app dependencies and server build passed.
- Final workspace typecheck, lint (zero errors/warnings) and repository formatting check passed.
- Focused composer, pins, attachment, navigation, placement and link tests passed. Real-browser input/pill, pin rail and browser-preview unit tests passed (10 tests).
- Host placement, continuation serialization and stored-history regressions passed; client workspace move regression passed.
- CI workflow contracts passed (50 tests); fork release framework passed (15 tests); release metadata check passed. Fork release contracts replace upstream public npm publication expectations; all workspace packages remain private.
- Isolated browser end-to-end checks passed for continuation draft persistence and send, linking/cycle rejection/unlink, reopening the same agent on macOS/Linux bindings, Finder references, cross-project workspace moves and reload, moved-file-tab ownership, reasoning expansion and turn collapse, and editable rewind attachment replacement.
- Additional browser checks passed for tab cycling in both modes, host queue delivery, queued image editing/reload/exactly-once delivery, and staging/canceling/provider switching/rewind/reload (4 tests).
- A fresh real Codex audit end-to-end run passed: inline pill activation, preserved main draft, request and follow-up, partial-result consent and file handoff, without opening another tab. The parent agent explicitly used Auto-review.
- Final close-owner regression passed (21 tests), including saved terminal directory/name recovery and waiting for pane archives before reopening an agent.

Browser verification used installed Google Chrome through temporary configs because the pinned Playwright browser/video binaries were absent. Temporary configs are removed before committing. No full local suite was run; broader checks belong in CI. Mobile, Windows and a live-state upgrade were not exercised. The installed app and live daemon on port 6767 were untouched.

### Remaining gate and current blocker

The full merge is resolved in working-tree source but has not been committed or pushed. PR #20 still points to the earlier foundation. Desktop packaging, isolated packaged startup, CI on the final commit and a retained sidebar preview are required before landing.

Automatic approval review rejected the packaging attempt before execution because its access token could not refresh after an account change. This is an approval-service authentication failure, not a safety determination. Sign in again before retrying elevated packaging or Git operations; do not bypass review. The shared Git directory is outside the writable workspace, so staging and completing the merge also require functioning approval review. A Linear milestone/blocker comment was rejected by the same approval-service error and must be replayed; the Linear CLI also has no usable keyring credential. No Linear update was made for this milestone.

## Maintaining the fork

Keep `origin` pointed at `northmanrnd/KarmaanEO`, `upstream` at `getpaseo/paseo`, and `karmaaneo` as the product branch. Preserve shared history: integrate a pinned upstream release in a separate branch and worktree, resolve architectural changes coherently, then validate the fork behaviors above before landing. Never rebase published fork history or reset the product branch to upstream.

Use cherry-picks with `-x` for isolated fixes needed ahead of a release, recording the upstream commit and dependencies. Use a real merge for a coherent release upgrade so Git records the integrated ancestry; otherwise the ahead count keeps including already-ported work. A commit count alone is not a feature or risk measure. Review release notes and affected subsystems first. Keep fork changes focused and register extensions through upstream APIs where possible.

Use separate product and API versions. Keep upstream automatic app updates disabled; only ship a validated KarmaanEO build. Existing release PR #17 and usage PR #19 remain separate from this integration.

## Activation and rollback

This integration does not authorize rewriting live registry files or copying a development profile over existing state. Build and inspect the isolated candidate first. At installation, quit the packaged app, take a private backup of its profile and daemon state, and replace the bundle deliberately. The new host owns canonical history and queues; do not assume an older host understands every file written by the newer host. Roll back the app and the matching pre-upgrade state together while the daemon is stopped. A Git revert alone does not roll back runtime data.
