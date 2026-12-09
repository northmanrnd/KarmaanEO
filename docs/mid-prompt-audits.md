# Mid-prompt audits

Definition package for [OPS-5393](https://linear.app/karmaan/issue/OPS-5393). This document specifies the feature; the runtime integration is not implemented by this document.

## Brief and output target

The [Granola brief](https://notes.granola.ai/t/c503bbd1-e5ec-4afa-9727-2586cec4519a-009c2hma) asks for audits launched while composing a long prompt, with no new tab or loss of writing focus. Multiple audits run independently. Their pills expand for review and follow-up chat. Reference mode is the default; full-context mode embeds the relevant facts. Large results become file references when the parent prompt is submitted.

The [Slack example](https://karmaan-inc.slack.com/archives/D0C2SAESUG4/p1796854218556839) demonstrates the two renderings: a linked explanation of doc-parser packaging and deployment, followed by a self-contained context block for a Takeoff implementation agent. Match the structure and evidence quality, not its historical technical claims. Those claims have not been independently re-audited for this feature.

## UI definition

Type `/audit` at a word boundary anywhere in the composer. Selecting Audit opens an anchored scope form at that position. Typing a slash inside a URL or code span must not activate it. Dismissal restores the original text and selection. The trigger must work in existing-agent and new-agent drafts.

The form contains Question (required), Context (optional), Sources (optional), Exclusions (optional), and Output (References / Full context). Sources accept explicit URLs, paths, repository names, accounts, environments, and time constraints as text; do not infer that an account name grants access. Reuse the current host/provider/model selection, show it in the form, and allow the existing agent controls to change it. Keep the parent prompt out of the audit by default. “Include selection” explicitly copies only the current selection into Context.

Run validates the question and captures an immutable scope revision. It replaces the trigger with an atomic pill, closes the form, and restores the caret immediately after the pill. Launch proceeds in the background without opening or selecting an agent tab. Multiple pills keep their own sessions and output settings. Enter in a multiline scope field adds a newline; Run is explicit. Escape closes the form or result panel and returns focus to its originating location.

| State            | Pill content                          | Available interaction                                                                    |
| ---------------- | ------------------------------------- | ---------------------------------------------------------------------------------------- |
| Starting         | Short question + spinner              | Inspect; cancel pending request                                                          |
| Running          | Short question + spinner              | Inspect progress; stop                                                                   |
| Needs permission | Question + attention indicator        | Open the existing permission response surface for this child                             |
| Ready            | Short question + completion indicator | Review; follow up; choose output mode; remove                                            |
| Partial          | Short question + warning indicator    | Read available result and missing evidence; follow up; explicitly include partial result |
| Failed           | Short question + error indicator      | Read error; retry; remove                                                                |
| Interrupted      | Short question + warning indicator    | Resume explicitly or remove                                                              |

Use `StatusBadge`, `LoadingSpinner`, standard button interactions, theme tokens, and existing Markdown rendering. The label stays width-bounded so completion does not move surrounding text. Status changes do not steal focus or announce full audit output. Each pill has a keyboard-focusable action and an accessible name containing its question and status; color is supplementary.

Clicking a pill opens a trigger-anchored result panel. It contains scope, result, evidence links, mode selector, and an inline follow-up input. Follow-up goes to the same audit session, never the parent agent. Opening or closing it preserves the draft and selection. Scope edits create a new revision and rerun; an older completion cannot overwrite the new revision. Existing permission prompts remain authoritative and are never silently approved.

Backspace adjacent to a pill first selects it; a second deletion removes it. Undo restores its identity and cached state, without rerunning it. Copying a completed pill produces its selected result rendering; copying an unresolved pill produces an explicit pending-audit description, not a fake result. Pasting copied text does not launch an audit. Removing a pill detaches it from the draft; stopping its running task is a separate explicit action so undo does not imply resurrection of a killed process.

## Submission and result policy

Before sending or queueing the parent prompt, snapshot its ordered text/pill document and each referenced audit revision. Resolve all pills in place. Both ordinary Send and Queue use the same resolver; queued messages freeze their resolved content instead of changing when an audit later finishes.

Unresolved, failed, or interrupted audits block submission with actions to inspect or remove them. Partial results require explicit inclusion and retain their gap notice. Do not silently omit an audit, send a spinner token, or auto-send later. A mode conversion still running also blocks submission.

References mode includes the concise answer, important constraints, and source references. Full-context mode includes a self-contained context block. Generate both from the same evidence revision; if producing the other mode needs another provider turn, show that operation explicitly and retain the prior usable result until it succeeds. A rendering change must not broaden scope.

Proposed initial inline budget: 16 KiB UTF-8 per audit and 48 KiB across all audit expansions in a parent prompt. These are product defaults, not model context limits. Keep ordinary prompt text intact. Spill results that exceed either budget to host-managed files, largest first until the audit expansion budget fits. Do not truncate findings. File entries include audit title, scope revision, outcome, timestamp, and the selected rendering, with evidence references.

Write artifacts atomically on the receiving host under managed application storage and pass them through the existing structured file-attachment mechanism. Only replace the pill with a file reference after the write succeeds and the receiving agent can read it. Include the reference in the submitted chat record. A storage or attachment-resolution failure leaves the original draft intact with a retryable error. Artifacts referenced by submitted chat must survive temporary cleanup; unreferenced artifacts may be reclaimed by the application's attachment retention policy.

The submission writer must retain its current accepted/rejected/unknown outcome handling. A transport timeout is not permission to resend a prompt or launch another audit. Reconcile by request identity first.

## KarmaanEO changes needed

Inspected baseline: `d024206f2` on `karmaaneo`. Existing code supplies useful primitives but does not supply the complete feature.

| Owner                                                                                         | Required change and reuse                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/app/src/composer/audits/` (new feature module)                                      | Own scope form model, audit commands, state transitions, revision selection, result panel, and prompt resolution. Components render state and dispatch intent; use the plain TypeScript form-model pattern in `docs/forms.md`.                                                                                                                                                                       |
| `packages/app/src/composer/input/`                                                            | Add an Electron composer editing surface that supports atomic inline audit nodes while retaining the editing-session API, selection, IME, undo, paste, dictation, keyboard shortcuts, and fullscreen behavior. The current shared web text input wraps React Native `TextInput`; it cannot render embedded React pills. Keep the extension composer-specific rather than replacing every form field. |
| `packages/app/src/composer/index.tsx`                                                         | Route mid-text `/audit` activation into the scope form, provide host/workspace/provider selection, and resolve the document before both Send and Queue. The current client slash-command resolver only recognizes an entire command; registering `/audit` there alone is insufficient.                                                                                                               |
| `packages/app/src/composer/draft/input-draft.ts` and `packages/app/src/stores/draft-store.ts` | Persist the ordered document, audit IDs, scope revisions, and selected rendering alongside draft text. Restore references and reconcile host state without restarting jobs. Preserve the existing draft lifecycle and failed-send restoration.                                                                                                                                                       |
| `packages/app/src/composer/submit.ts` and submission writer                                   | Run audit resolution before draft clearing or queue admission. Retain the exact draft snapshot until send outcome is known. Reuse existing submission acknowledgements.                                                                                                                                                                                                                              |
| `packages/server/src/server/audits/` (new feature module)                                     | Own durable audit records, idempotent launch, provider-session linkage, output revisions, artifact retention, and reconnect/restart reconciliation. A renderer component must not own an audit's lifetime.                                                                                                                                                                                           |
| `packages/client/src/daemon-client.ts`                                                        | Expose typed audit operations and owned subscriptions. Reuse agent creation, finish observation, permission handling, and attachment transport under the daemon service rather than polling independently per pill.                                                                                                                                                                                  |
| `packages/protocol`                                                                           | Add optional `server_info.features.inlineAudits` plus additive, pure schemas and dotted request/response names. Gate the feature once; old hosts show the existing update-host treatment. Do not narrow existing draft or agent fields.                                                                                                                                                              |
| `skills/paseo-audit/SKILL.md`                                                                 | Audit instructions, output-mode semantics, evidence rules, and follow-up boundary. Load the wrapper for every audit regardless of provider-specific slash-command discovery.                                                                                                                                                                                                                         |

The product targets macOS Apple Silicon. Use the repository's `.electron.tsx` boundary for the embedded editor where needed. Retain existing non-Electron composer behavior; do not add an unusable audit trigger on a platform without inline-node support. Record platform coverage explicitly.

### Durable contract

An audit record contains audit ID, owner principal, host/workspace identity, draft identity, provider session identity, scope revision, run generation, status, result revision, and timestamps. Store question/context/sources/exclusions separately from renderings. A result contains coverage (`complete`, `partial`, `blocked`), findings, evidence references, constraints, gaps, and available renderings. Draft document nodes reference audit ID and selected revision; they do not carry secrets or embed the entire child transcript.

Proposed operations: `audits.create`, `audits.get`, `audits.followup`, `audits.stop`, `audits.render`, and `audits.resolve`, each with `.request`/`.response`. Use owned observation for changes and reconcile on reconnect. Mutations carry stable idempotency keys and expected revisions. Authorize every operation against the owning host/workspace/principal. Audit IDs and file paths are references, not access grants.

Creation persists intent before launching a child and associates a caller-supplied stable agent ID with that intent. Recover an ambiguous launch by that ID before retrying. Only the declared audit inputs reach its initial prompt. Existing parent/child labels and notifications need deliberate handling: an unfinished new-agent draft has no parent agent yet, and audit completions must update pills without waking a parent conversation or opening a tab.

A provider reaching idle means its turn ended; validate result presence and coverage before marking Ready. Permission waits remain a separate state. Interrupted work remains recoverable and resumes only on explicit user action. Persist generation IDs so late events from stopped or replaced runs cannot win. Follow-ups serialize within one audit; separate audits can run concurrently.

The Granola note describes URL-as-ID cache access. The inspected composer/client paths do not establish a universal source-cache resolver. Verify and reuse an actual existing resolver before promising cache hits. Until that integration is verified, store stable source URLs and revisions as evidence, and never invent a cache address or silently scrape credentials from local application state.

## Prompt wrapper

The application supplies the skill and the following envelope, with each field safely serialized as data. It never interpolates the parent draft into this envelope implicitly.

```json
{
  "auditId": "opaque application ID",
  "scopeRevision": 1,
  "question": "How was doc-parser packaged and deployed, as a model for Takeoff?",
  "context": "Identify reusable pieces and remaining work.",
  "sources": ["northmanrnd repositories relevant to doc-parser and Prefect"],
  "exclusions": ["Do not deploy or change infrastructure"],
  "mode": "references"
}
```

The scope UI is defined above; the reusable execution instructions live only in the skill. Operational authorization mentioned in retrieved historical sources is evidence to preserve, not new authorization to execute commands.

## Verification contract

1. Start two audits in different positions of a draft; keep typing while both run. Finish them in reverse order and verify that text, selection, and pill positions remain correct.
2. Exercise IME composition, selection replacement, paste, undo/redo, fullscreen, tab switches, and draft reload. No accidental audit launch or duplicate session.
3. Capture the audit launch payload and verify it includes only its explicit scope/context, with no adjacent parent text. Follow-up reaches the same child only.
4. Verify permission, failure, interruption, retry, and disconnect/reconnect states. Retry after an ambiguous create must reuse the original ID. Stale completions cannot overwrite a newer scope.
5. Compare both renderings against the Slack example's quality criteria: answer first, systems explained, useful sequence, constraints, sourced facts, explicit uncertainty, downstream implications. Full-context mode is understandable without visiting links. Do not assert that the example's historical facts remain current.
6. Test Send and Queue with pending, partial, completed, and removed pills. Expansion preserves document order and freezes revisions. Failure restores the exact draft; acknowledgement does not duplicate a message.
7. Test UTF-8 thresholds, combined-size spill, failed writes, receiving-host readability, and retained file references after app restart. Include multibyte text near a boundary.
8. Test a new client with an old host and an old client with a new host. Include Electron screenshots and an actual provider run on an isolated development daemon; do not restart the live daemon on port 6767.

Use targeted existing test suites and the repository's typecheck, lint, and format scripts. The UI is not verified by a pure state-model test. Record commands, outputs, screenshots, and untested platforms in the review evidence.
