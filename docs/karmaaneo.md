# KarmaanEO

KarmaanEO is a history-preserving fork of getpaseo/paseo. The default branch is `karmaaneo`; upstream `main` remains separate. The initial fork uses Paseo v0.15.1 (`c4dc362`) plus the original My Paseo commit (`a3107e6`). The current integration candidate targets Paseo v0.21.1; see the [integration decisions, validation and maintenance policy](karmaaneo-upstream-integration.md).

## Desktop identity and state

Product and executable: `KarmaanEO`. Bundle ID: `com.karmaan.karmaaneo`.
The runtime app/window name is KarmaanEO. Its Electron profile stays in the existing `Paseo` application-support directory to retain preferences, browser state and the single-instance lock. The `paseo` CLI, URL scheme, npm package scopes and `~/.paseo` state remain unchanged for compatibility. Run only one packaged app at a time. Development uses separate state and port 6768; the packaged app uses port 6767. See [development.md](development.md).

Automatic upstream app updates remain disabled so upstream releases cannot overwrite fork changes. KarmaanEO versions start at `0.1.0`, independently of upstream. Releases target macOS Apple Silicon only; see the [release runbook](release.md) for versioning, beta promotion, immutable tags and release notes. All workspace packages are private.

## Distribution and branding

KarmaanEO distributes the macOS Apple Silicon app. The repository retains the
upstream website, mobile apps, and other platform and publication configurations.
Pairing, relay, the plugin registry, and hosted Hub can still use upstream Paseo
services under their existing operators. See the [branding audit](whitelabel-audit.md)
for the asset inventory, inherited services, and pending visual checks.

## Validate and build

Use the Node version in `.tool-versions`, then:

```sh
npm ci --no-audit --no-fund
npm run test --workspace=@getpaseo/app -- src/assistant-file-links/parse.test.ts src/assistant-file-links/resolver.test.ts
node scripts/verify-local-markdown.cjs
KARMAANEO_ADHOC_TEST_BUILD=1 CSC_IDENTITY_AUTO_DISCOVERY=false npm run build:desktop -- --dir --mac --arm64 --publish never -c.forceCodeSigning=false -c.mac.identity=- -c.mac.hardenedRuntime=false -c.mac.notarize=false
```

Output: `packages/desktop/release/mac-arm64/KarmaanEO.app`. Local ad-hoc builds disable hardened runtime: enabling it without a Developer ID Team ID prevents Electron’s framework from loading, even when signature verification passes. Verify native startup with `ELECTRON_RUN_AS_NODE=1 packages/desktop/release/mac-arm64/KarmaanEO.app/Contents/MacOS/KarmaanEO -e 'console.log(process.versions.electron)'` before installation.
Do not copy this ad-hoc test bundle over `/Applications/KarmaanEO.app`: each rebuild can invalidate macOS privacy approval. For installed builds, follow [signed builds and verified upgrades](macos-upgrades.md). Keep test bundles and ordinary backups outside `/Applications`; use development mode with separate state for experiments. Building does not migrate or delete chat data.

## Composer drops

Finder drops into a chat on the built-in local daemon attach non-image files and folders by their absolute paths. The agent reads the original files in place; keep them at that location until the agent has used them. Local ZIPs bypass the upload size limit. Raster images retain the image attachment flow. Browser-only and remote-host file drops upload their bytes with the existing 50 MB limit. Upload errors remain visible beneath the composer; correct the input and drop it again to retry. Remote folders must be zipped before uploading.

## Placement moves

Requires a host advertising `placementMoves`; older hosts are rejected before sending a mutation.

```sh
paseo workspace move <workspace-id> --project <project-id> --json
paseo agent move <agent-id> --workspace <workspace-id> --json
```

Use exact IDs from `project ls`, `workspace ls` and `agent ls`. A workspace move changes its project grouping while retaining its directory. Worktree project moves are rejected. Agent moves retain the provider process, transcript and directory. Wait for the current turn to finish; attached parent/child families must be detached before moving. Archived or missing destinations are rejected. Repeating an agent move to the same destination is a no-op.

Updating the desktop bundle alone cannot add these server APIs to an already-running daemon. Activate the new daemon only during an approved restart; do not edit live registry files or restart port 6767 to apply a reorganization.

## Repository and Linear workflow

Track work in the [KarmaanEO project](https://linear.app/karmaan/project/karmaaneo-15e9b8a2c1cb), KarmaanEO team (`KAR`). Assign issues to Wyler. Include the issue identifier in feature branch names and `Linear: KAR-123` in commit messages and PR bodies. Avoid automatic closing keywords. Use In Review where available; this team currently has no review state, so leave In Progress with a review comment while anything waits on review. Use Done only after verification and merge.

The Linear GitHub App must have access to northmanrnd/KarmaanEO for automatic PR linking. A project resource link alone does not enable this integration.

```sh
git remote add upstream https://github.com/getpaseo/paseo.git # if missing
git fetch upstream
git switch -c wyler/KAR-123-description karmaaneo
# Integrate selected upstream changes or merge upstream/main, then validate.
git push -u origin HEAD
```

Preserve the upstream Apache-2.0 license and attribution. Keep fork-specific changes focused to simplify future upstream merges.

### Reopening closed agent tabs

Command–Shift–T (Control–Shift–T off macOS) reopens the most recently closed
recoverable tab in the current workspace instead of opening a terminal. Agent tabs
reuse their original agent ID, conversation, title and saved composer draft. If closing
archived the agent, reopening waits for that operation and unarchives the same session.
As with History → Unarchive, the provider's saved transcript rebuilds the conversation;
Drafts, including their attachments, survive removal from the active directory; only
entity deletion clears them. Existing close confirmations and archive behavior still
apply; reopening cannot resume work canceled by archiving.

The last 20 recoverable tabs per workspace are saved across reloads. File, draft and
other passive tabs can also reopen. Terminals reopen a new shell in their saved directory
with their saved name; browsers reopen their saved URL. Empty launchers are excluded.
With no closed tab the shortcut does nothing.

Ctrl+Tab and Ctrl+Shift+Tab cycle forward and backward within the focused pane.
Settings → Keyboard shortcuts → Tab navigation selects tab order (default) or recent
focus history. In history mode, holding Ctrl walks a fixed recent-tab order; releasing
Ctrl commits the selection.

## Mid-prompt audits

The [mid-prompt audit feature](mid-prompt-audits.md) adds `/audit` in the Electron composer, followed by a blank chat input that submits with Enter: scoped background agents, inline pills, review and follow-up, references/full-context modes, and file handoff for large results. It reuses the existing daemon agent and upload APIs.

## Message attachments and link preferences

Branch drafts retain original image and structured attachment payloads available in the source chat's loaded history, up to the selected turn. Relative workspace file references resolve against the source agent directory before branching into another workspace. Provider transcripts often contain only rendered text: attachments absent from retained client history cannot be reconstructed. This includes unacknowledged prompts that the harness never recorded before a failed turn and that were discarded on reload. Local references continue to point to the original files, not a snapshot.

Returning to a message restores its available attachments into editable composer pills after the provider successfully rewinds the conversation. Existing draft text and attachments are preserved. Remove a pill to omit it, or use the normal picker/drop flow to add a replacement. Files-only rewind does not change the composer. Missing stored image bytes produce an error before rewind; sending also fails rather than silently omitting an image. Provider rewind capabilities remain authoritative; no native transcript is edited in place.

Settings → General → Open links in selects the built-in browser or the default OS browser for ordinary chat and document HTTP(S) links. Terminal web links use the same preference. Localhost, loopback IPv4/IPv6, and `.localhost` links open in the built-in workspace browser on desktop, including service links. This preference persists independently of script service URL choices. Where an in-app workspace browser is unavailable, links use the OS browser. Explicitly external actions keep their original destination. Copy file path on file tabs resolves relative paths against that workspace's directory.

## Browser and document previews

When an agent uses the built-in browser, its chat shows a preview of its latest tab.
The preview refreshes while expanded and visible without selecting the browser tab.
**Open tab** reveals that same tab. **Pause automation** blocks subsequent agent
commands for the tab until **Resume automation**; an action already in progress can
finish. Closing a tab removes its preview. Activity and pause state last for the current
app session. Browser tools still require the host opt-in described in
[Browser automation](../public-docs/browser.md).

PDFs open in the built-in document viewer without installing a plugin. Spreadsheet
previews support XLSX, XLS, XLSM, XLSB, ODS, CSV and TSV, with worksheet selection,
formatted cell values, virtualized rows and column paging for wide sheets. Previews
refresh when the file changes. Binary workbooks are read-only; CSV/TSV retain their
editable source alongside the grid preview. Formulas show their saved values,
or the formula text when no saved value exists. Macros are not executed. Existing file
panel associations can still select an installed alternative viewer.

## Continuing work in another agent

Use **Continue with another agent** above a conversation when a subscription is exhausted or you want to switch providers. This opens an unsent draft in the same workspace. Select the provider/model using the draft controls, review the attached history, and edit the handoff before sending. Nothing is created until the first send, and the source agent and its running turn remain unchanged. Provider authentication uses the host's configured accounts; this feature does not add account switching.

The draft saves its handoff, locally retained history and available attachment metadata across reloads. Click the **Chat history** pill to review the context. History is a text transfer of retained messages and tool summaries, may be shortened to the existing fork-context budget, and cannot recover data absent from local history. Missing image bytes cause send to fail visibly; remove or replace those attachments. File references still point to the original files. No source-provider call or automatic summarization is needed to prepare the handoff. A source with no locally retained history reports an error rather than creating an empty handoff.

After sending, **Continues from** and **Continued in** open the linked conversations. **Mark as continuation of…** links an existing agent to an earlier one in the same workspace; **Remove link** clears that relationship without changing either conversation. Multiple successors are supported; cycles and cross-workspace links are rejected. Remove links before moving an individual agent to another workspace. Archived agents retain their links. Deleting a source leaves its historical ID on successors; remove the link if it is no longer useful.

Links are stored in the daemon's durable agent metadata under `karmaaneo.continued-from-agent-id`, separate from delegated parent/child relationships. Hosts must advertise `agentContinuations`. Older hosts hide the controls and reject sending restored continuation drafts. Updating the bundle does not upgrade a running daemon; activation requires a daemon restart.

## Moving tabs and workspaces

On desktop, drag an agent tab onto a workspace row to move it into that workspace, including one in another project on the same host. Drop it onto a project's **+** / **New workspace** button to create an empty directory-backed workspace in that project and move the existing agent there. The agent keeps its ID, transcript and working directory. Draft and file tabs can also move; terminals, provider subagents and other workspace-bound panels remain in their original workspace.

Drag a workspace row onto another project's header to change its project, or onto a workspace row to position it above or below that row. Reordering selects **Manual** sort and saves the sidebar order on this device across reloads. Project and pinned-chat ordering keep their existing controls. Escape cancels an in-progress workspace drag.

Moves require the same host and a host advertising `placementMoves`. Running agent turns must finish first; detach agent families before moving individual agents. Linked continuation agents cannot yet move between workspaces as a chain. The host currently rejects moving worktree-backed workspaces between projects because it requires backing migration. Rejected moves show the reason and keep the original conversation. If an agent move fails after creating an empty destination, that empty workspace is archived; cleanup failures are reported explicitly. Moving a directory workspace changes project ownership without relocating files or changing any agent's working directory.

## Workspace navigation history

The arrows at the right of the sidebar's top row move backward and forward through focused tabs and visited workspaces. A new selection after going back replaces the forward branch. Closed tabs and removed workspaces are skipped. This is window-local navigation history (up to 200 visits), separate from browser-page history; it resets on app reload.

## Visualization output links

Hosted `visualize` output markers are displayed as local artifact links in KarmaanEO, rather than as raw metadata. Paths containing spaces remain one link. Existing transcripts whose path strings were split into matching Markdown label/destination links are repaired when that conversion is lossless. Code examples remain literal. This is an artifact-link fallback; it does not embed the hosted visualization UI.

## Pinned chat messages

On desktop and web, user-message actions and assistant messages have a pin control.
Each conversation can hold multiple pins. Pins save their message identity, timeline
position and a short preview locally on this device, keyed by host and agent; they do
not sync between devices. The right-side rail lists them in transcript order. Select a
preview to jump to its message, including loading an older history window or opening a
collapsed turn. A pin whose timeline has been replaced reports that it is unavailable
rather than jumping to a different message; it can still be removed.

The rail collapses to its pin count while a visible pane lies to the right, a workspace
sheet is open, or the chat is narrower than 900 px. It restores automatically when that
space is available again, unless the user collapsed it manually. Hidden retained panes
and panes on the left do not suppress it. With no pins, it takes no space. The existing
left-side conversation outline remains independent.

Verification: message-pins store, layout and jump tests cover persistence, host/chat
isolation, multiple pins, unpinning, folded/unloaded history, stale epochs and late
responses after a chat switch. The browser interaction fixture checks pin controls,
jump dispatch, auto-collapse/restore, manual-collapse preservation and removal.
