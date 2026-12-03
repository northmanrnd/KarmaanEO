# KarmaanEO 0.3.0

Continue work across agents, inspect more artifacts inside KarmaanEO, and move through recent tabs and workspaces.

## Changes

- Continue with another agent using an editable prompt and locally retained history that survive draft reloads. The default prompt is now “Continue the work from the attached conversation history.” A subtle arrow identifies continuation tabs. Existing agents can be linked, unlinked, and navigated in both directions.
- Messages queued during compaction automatically send when compaction finishes.
- Right-click a local file link to reveal it in Finder, open it, or copy its path.
- See an agent’s browser activity in chat and pause or resume subsequent browser commands. Localhost links stay in the workspace browser.
- Preview PDF and spreadsheet files inside the app. Spreadsheet previews support worksheet selection, paging, and refresh; CSV/TSV keep their editable source view.
- Use the sidebar’s back and forward arrows to revisit tabs and workspaces during the current session.
- Keep the first submitted message in place as its draft becomes an agent, and preserve file preview choices and open pickers when resizing.
- Open visualization artifact links whose paths contain spaces, including output containing nested Markdown links, without leaking the raw visualization marker into chat.

## Compatibility and limitations

macOS Apple Silicon remains the supported desktop target. Product versions do not change the retained Paseo plugin API baseline of 0.15.1. Update the app and daemon together to use continuation support; this release preparation does not restart either.

Continuation history is limited to locally retained messages and tool summaries and may be shortened. Missing attachment bytes must be removed or reattached before sending. Provider account switching, automatic continuation-chain grouping and stale predecessor-error cleanup remain separate work.

PDF and binary workbook previews are read-only. Spreadsheet formulas show saved values, or formula text when no saved value exists; previews do not recalculate formulas. Pausing browser automation blocks subsequent commands; an action already in progress can finish. Browser activity and navigation history are session-local.

Workspace drag-and-drop (draft PR #8) and reopening closed tabs (conflicting PR #6) are excluded.

## Validation

Feature-specific unit, browser, typecheck and lint results are recorded in PRs #7 and #9–#12. Release preparation also verified all workspace typechecks, lint, 25 CI workflow contract checks, and four continuation/Finder browser checks after correcting portable screenshot paths and test setup ownership. Release metadata and release-tool tests are checked separately.

Complete CI results and any remaining blockers are recorded in release PR #13. This is a prepared source release candidate; no new desktop installer, signing/notarization result, installation, or publication is implied.
