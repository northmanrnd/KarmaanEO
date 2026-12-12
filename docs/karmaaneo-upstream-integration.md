# Paseo 0.21.1 integration plan

Tracking: [KAR-111](https://linear.app/karmaan/issue/KAR-111). Target upstream tag: `v0.21.1`, commit `f875f2c70fde210cd9ebd0e89cd81665f5983523`. Fork baseline: `d024206f24b1234ab586a0856c8e1516f6bfbffe` (KarmaanEO 0.3.0 plus merged custom work).

## Decisions

Adopt upstream security, reliability, performance, provider switching, persistent host queues and status improvements. Preserve configurable tab navigation, reopen-closed-tab behavior, message pins, workspace placement and order, originating-workspace links, browser/document previews, local attachments, Finder actions and visualization paths. Include Brian’s inline audit mini chats from PR #18 / OPS-5393. Preview sidebar redesign before deciding its final presentation. No live app or daemon replacement during development.

A trial full merge found 112 conflicted paths (see actual count in the inventory below). The common ancestor predates the original release branch; some conflicts are release-backport history, but many are genuine semantic changes. A conflict-free textual merge alone is insufficient. The trial was aborted; no upstream merge ancestry has been recorded in the candidate.

## Execution sequence

1. **Foundation candidate:** integrate Brian’s feature branch without modifying the open source branch; backport the isolated large-Claude-transcript import fix from upstream `3e83f433da29b87a73da2550e34898e070b9856a` (#8457). Validate existing custom submission and editor behavior. This stage is a reviewable partial integration, not a 0.21.1 upgrade.
2. **Host/runtime integration:** port placement and continuation graph invariants onto upstream lifecycle serialization; preserve stored-history handoffs using the new history APIs. Adopt canonical host history, persistent queues, provider switching, authentication and upload security as coherent changes. Remove local queue ownership only after compaction, reconnect, reload, Stop and cross-provider continuation tests establish equivalent behavior.
3. **Navigation/action integration:** register fork actions in upstream’s new action system (the old keyboard dispatcher and route-shortcut modules are deleted upstream). Port configurable tab cycling and reopen semantics, visited-workspace history, originating-workspace links and browser/pane restoration. Keep Ctrl+Tab configurable rather than replacing it with upstream’s workspace switcher.
4. **Composer and transcript integration:** port audit widgets, expansion, file spill, blocked/pending states, pins and rewind attachments onto the upstream composer and canonical timeline. Verify existing drafts and unsent mini-chat text, multiple pills, permission cards and partial-result consent.
5. **Sidebar and preview integration:** preserve cross-project placement wrappers and persistent workspace order around upstream sections, archive drawer, status and subagent metadata. Produce before/after screenshots for the sidebar decision. Preserve browser preview ownership, pause/resume automation, PDF and spreadsheet rendering, CSV editing and file context menus.
6. **Release candidate:** preserve independent KarmaanEO versions, private packages, plugin API baseline, fork destinations, profile directory and disabled upstream updater. Rebuild dependencies, run typecheck/lint and focused regressions, build macOS arm64 and check isolated app/daemon behavior. Open the integration PR with migration and rollback notes. Do not tag, publish or install until the reviewed candidate passes its gates.

## Tracked ports

- [KAR-112](https://linear.app/karmaan/issue/KAR-112): host lifecycle, history, queues, provider switching and security.
- [KAR-113](https://linear.app/karmaan/issue/KAR-113): replacement actions, tab navigation, placement and sidebar review.
- [KAR-114](https://linear.app/karmaan/issue/KAR-114): audit pills, pins, attachments and previews on the upstream composer/timeline.

## Foundation candidate verification — December 11, 2026

- Fresh locked dependency install: passed.
- App dependency and server builds: passed.
- Complete workspace typecheck: passed (including final commit hooks after packaging finished).
- Targeted lint: zero errors/warnings; formatting and diff checks passed.
- Composer submission: 16 tests passed.
- Real-browser text input and audit-pill editing: 8 tests passed using installed Google Chrome through a temporary config, removed after the run. The initial attempt could not launch because the pinned Chromium 1208 binary was missing.
- Claude session import titles: 14 tests passed, including the upstream large-transcript regressions.
- macOS arm64 desktop packaging: passed, local ad-hoc signature verified; packaged executable reported Electron 44.2.0 in Node mode.
- No installed-app interaction, daemon migration, fresh real-provider audit, full regression suite or sidebar redesign preview was performed for this candidate. Existing PR #18 evidence covers prior isolated real-provider and mini-chat runs; those results are not new verification of this build.
- A commit-hook typecheck overlapped the desktop build’s clean step and failed on missing generated declarations. Repeating the normal hook after the build finished passed; no checks were bypassed.

The full v0.21.1 integration remains unfinished. The foundation does not claim its API baseline or record its ancestry as merged. Existing release PR #17 and usage PR #19 remain separate.

## Verification gates

- Build generated workspace declarations before diagnosing types.
- Run targeted test files, not the entire local suite. Use existing CI for broader checks.
- Run audit submit unit and real-browser editor tests; check main-draft retention, inline activation, follow-up, result modes, no extra tabs and blocked Send/Queue.
- Check tab cycling, Cmd+Shift+T, pane restoration, visited-workspace history and cross-project moves.
- Check compaction queues, host restarts, reconnects, source-session preservation and provider switching with a temporary daemon only.
- Check Markdown spaces, Codex citations, visualization output, Finder drops, attachment rewind and document previews.
- Check pins and audit pills in the same chat, including collapsed turns and scrolling.
- Preserve live `~/.paseo` and port 6767. Record actual checks, failures and skipped coverage.

## Trial conflict inventory

Total: 112 paths. These are unresolved in the full-upgrade trial, not conflicts in the foundation candidate.

```text
.github/workflows/ci.yml
.github/workflows/desktop-release.yml
.github/workflows/nix-update-hash.yml
CHANGELOG.md
CHANGELOG.zh-CN.md
docs/agent-lifecycle.md
docs/data-model.md
docs/release.md
nix/npm-deps.hash
package-lock.json
package.json
packages/app/e2e/browser/agent-message-rewind.spec.ts
packages/app/e2e/browser/direct-terminal-shortcut-pane-placement.spec.ts
packages/app/e2e/browser/model-search-across-providers.spec.ts
packages/app/e2e/browser/plugin-file-panel-settings.spec.ts
packages/app/e2e/browser/provider-settings-refresh.spec.ts
packages/app/e2e/browser/settings-host-page.spec.ts
packages/app/e2e/support/helpers/plugin-provider-icons.ts
packages/app/package.json
packages/app/src/agent-stream/view.tsx
packages/app/src/app/_layout.tsx
packages/app/src/assistant-file-links/parse.ts
packages/app/src/assistant-file-links/provider.tsx
packages/app/src/assistant-file-links/use-file-link.ts
packages/app/src/attachments/service.ts
packages/app/src/components/floating-header/index.tsx
packages/app/src/components/left-sidebar.tsx
packages/app/src/components/markdown/renderers.web.tsx
packages/app/src/components/markdown/source.ts
packages/app/src/components/message.tsx
packages/app/src/components/rewind/composer-restore.tsx
packages/app/src/components/rewind/use-rewind-agent-mutation.ts
packages/app/src/components/sidebar-workspace-list.tsx
packages/app/src/components/terminal-emulator.tsx
packages/app/src/components/terminal-pane.tsx
packages/app/src/components/toast-host.tsx
packages/app/src/components/workspace-tab-drag-scope.web.tsx
packages/app/src/composer/dock/index.native.tsx
packages/app/src/composer/dock/overlay-placement.test.ts
packages/app/src/composer/draft/workspace-tab.tsx
packages/app/src/composer/index.tsx
packages/app/src/composer/submit.ts
packages/app/src/desktop/browser/automation/handler.test.ts
packages/app/src/hooks/use-keyboard-shortcuts.ts
packages/app/src/i18n/resources/ar.ts
packages/app/src/i18n/resources/en.ts
packages/app/src/i18n/resources/es.ts
packages/app/src/i18n/resources/fr.ts
packages/app/src/i18n/resources/ja.ts
packages/app/src/i18n/resources/ko.ts
packages/app/src/i18n/resources/pt-BR.ts
packages/app/src/i18n/resources/ru.ts
packages/app/src/i18n/resources/zh-CN.ts
packages/app/src/keyboard/actions.ts
packages/app/src/keyboard/internal/sources/electron-browser.test.ts
packages/app/src/keyboard/internal/sources/electron-browser.ts
packages/app/src/keyboard/keyboard-action-dispatcher.ts
packages/app/src/keyboard/keyboard-shortcuts.test.ts
packages/app/src/keyboard/keyboard-shortcuts.ts
packages/app/src/keyboard/route-shortcut.test.ts
packages/app/src/keyboard/route-shortcut.ts
packages/app/src/panels/agent-panel.tsx
packages/app/src/runtime/directory-sync/index.test.ts
packages/app/src/runtime/directory-sync/internal/agent-store.ts
packages/app/src/runtime/host-runtime.test.ts
packages/app/src/runtime/host-runtime.ts
packages/app/src/runtime/replica-cache/index.ts
packages/app/src/screens/settings/plugins-page.test.tsx
packages/app/src/screens/workspace/workspace-screen.tsx
packages/app/src/screens/workspace/workspace-tab-presentation.tsx
packages/app/src/stores/draft-store/state.ts
packages/app/src/stores/workspace-layout-storage.ts
packages/app/src/stores/workspace-layout-store.test.ts
packages/app/src/stores/workspace-layout-store.ts
packages/app/src/timeline/session-stream-reducers.ts
packages/app/src/utils/explorer-paths.ts
packages/app/src/utils/open-service-url.ts
packages/app/test-stubs/lucide-react-native.ts
packages/cli/package.json
packages/client/package.json
packages/client/src/daemon-client.test.ts
packages/client/src/daemon-client.ts
packages/desktop/bin/paseo
packages/desktop/electron-builder.yml
packages/desktop/package.json
packages/desktop/src/daemon/desktop-packaging.test.ts
packages/desktop/src/features/auto-updater.test.ts
packages/expo-two-way-audio/package.json
packages/highlight/package.json
packages/plugin/package.json
packages/protocol/package.json
packages/protocol/src/messages.ts
packages/protocol/src/plugin-requirements.test.ts
packages/relay/package.json
packages/server/package.json
packages/server/src/server/agent/agent-manager.test.ts
packages/server/src/server/agent/agent-manager.ts
packages/server/src/server/agent/providers/mock-load-test-agent.ts
packages/server/src/server/authorization/operation-permissions.ts
packages/server/src/server/bootstrap.ts
packages/server/src/server/plugins/runtime.posix.test.ts
packages/server/src/server/session.ts
packages/server/src/server/session.workspaces.test.ts
packages/server/src/server/test-utils/paseo-daemon.ts
packages/server/src/terminal/worker-terminal-manager.test.ts
packages/server/src/terminal/worker-terminal-manager.ts
packages/website/package.json
plugins/package.json
scripts/ci-workflow.test.mjs
scripts/push-current-release-tag.mjs
scripts/release-version-utils.test.mjs
scripts/set-release-version.mjs
```
