# KarmaanEO 0.4.0

# KarmaanEO 0.4.0

Recover closed tabs, navigate faster with the keyboard, and organize work across workspaces.

## Changes

- Reopen the most recently closed tab with Command-Shift-T on macOS (Control-Shift-T elsewhere). Agents recover their original conversation and draft; terminal tabs reopen a new process with their saved name and working directory, and browser tabs reopen their saved URL. Recent closed-tab history survives reloads.
- Cycle tabs forward with Control-Tab and backward with Control-Shift-Tab. In Settings → Shortcuts → Tab navigation, choose visual tab order or recent focus history.
- Keep clicked chat links in their originating workspace, including localhost links in the embedded browser.
- Drag supported tabs between workspaces on the same host, or onto New workspace. Move workspace rows between projects and save a manual workspace order. Agent moves retain identity and conversation; file tabs retain their original file and line.

## Compatibility and limitations

macOS Apple Silicon remains the supported desktop target. The retained Paseo plugin API baseline remains 0.15.1.

Closed terminal processes and browser sessions are recreated rather than resumed. Agent recovery requires the original agent to remain available and reports retryable failures. Closed-tab history retains up to 20 entries per workspace.

Workspace moves are limited to the same host. Running agents, attached families and linked continuation chains are protected from individual moves. Worktree-backed workspace reparenting and moving workspace-bound terminal/browser panels are not supported.

Message pins are not included in this release. PDF and spreadsheet preview limitations documented in 0.3.0 continue to apply.

This GitHub release records source, versions and notes. It does not include a new desktop installer or automatic update.

## Validation

Merged PRs #8, #15 and #16 passed CI. Tab recovery and keyboard navigation were also verified in browser tests and a packaged Apple Silicon app. Release metadata and the isolated release-tool test suite are checked for this version; release PR CI records the final version changes.
