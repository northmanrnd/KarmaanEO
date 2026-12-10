# Mid-prompt audits

[OPS-5393](https://linear.app/karmaan/issue/OPS-5393) adds scoped background audits to the Electron composer. The implementation reuses existing background agents, permission cards, and file uploads; it introduces no daemon RPC or draft migration.

## Brief and output target

The [Granola brief](https://notes.granola.ai/t/c503bbd1-e5ec-4afa-9727-2586cec4519a-009c2hma) asks for audits while composing a long prompt: no new tab, independent parallel runs, inline review and follow-up, concise references by default, optional self-contained context, and files for large results.

The [Slack example](https://karmaan-inc.slack.com/archives/D0C2SAESUG4/p1796854218556839) shows a linked explanation of doc-parser packaging/deployment followed by a self-contained context block for a Takeoff agent. The skill follows its structure and evidence quality. Its historical claims are examples, not independently re-audited current facts.

## Interaction

1. Type `/audit` at a word boundary anywhere in a draft. Completing the command opens the mini chat immediately; Enter is not required to open it. URLs, Markdown code spans, fenced code, pasted text, and undo do not auto-activate it. Enter remains available to reopen an unchanged command after dismissal.
2. The anchored popover is an empty chat with focus in its message bar. There are no preset questions or separate scope fields. Write the request and any sources/boundaries in the message itself. It uses the current host, directory, provider, and model; surrounding parent-draft text is excluded. Closing before submission leaves the command intact and launches nothing.
3. Enter (or the send button) submits the audit message, replaces the trigger with an atomic pill, closes the mini chat, and restores the caret after the pill in the main draft. Shift+Enter adds a newline. The audit runs in a hidden background workspace at the same directory. It does not select a tab or send a completion message to the parent agent. Continue typing or start another audit.
4. Click a pill to open its mini chat in an anchored popover. References is the default. Full context switches to the other rendering from the same completed turn. Follow-up goes to that audit's existing session; the parent draft stays untouched.
5. Send or Queue replaces each pill at its original position with the chosen result. An oversized result becomes a file reference with a structured attachment.

The pill uses `Button`, `StatusBadge`, and `LoadingSpinner`. Both the empty audit entry and follow-up use the existing `MessageInput`; the mini chat reuses the existing `AgentStreamView` transcript and `MessageInput` composer, with `SegmentedControl` for output mode. The popover uses the existing anchored overlay, including Escape and focus ownership. Status is present in the accessible name and text, not just color. Labels truncate the question to 48 characters.

| State              | Behavior                                                                            |
| ------------------ | ----------------------------------------------------------------------------------- |
| Starting / running | Spinner; keep writing; inspect or stop the audit                                    |
| Permission         | Inspect to respond using the existing permission card; no automatic approval        |
| Complete           | Review either rendering or send a follow-up                                         |
| Partial / blocked  | Review the gap; explicitly include the qualified result before parent submission    |
| Error              | Read the error, check the existing session's status, or send a corrective follow-up |
| Interrupted        | Remains stopped; follow-up explicitly resumes work                                  |

Backspace immediately beside a pill selects it first; a second deletion removes it. Undo restores the same ID and cached result without launching another session. Removing a pill does not stop its task; Stop audit is separate. Copying a completed pill expands its selected rendering; copying an unresolved pill yields an explicit pending-audit description. Pasting ordinary copied text never starts an audit.

The entry and result popovers have a top-right close icon. Close, Escape, or an outside click returns to the parent draft. The audit stays in its background session; opening its popover never creates or selects a tab. Follow-up messages and answers remain in the mini-chat transcript, and an unsent follow-up survives closing and reopening. No automatic selection capture occurs: context and constraints must be written in the audit message. A changed scope can be supplied in a follow-up or a new `/audit` command.

## Submission and artifacts

Both Send and Queue resolve the ordered draft before dispatch. Queued content is frozen at admission. A successful parent Send or Queue explicitly dismisses any open audit popover; a blocked or failed dispatch does not dismiss it through the submission handler. The existing popover backdrop owns outside clicks: a click on the main Send area while it is open dismisses the popover first; it does not click through and submit. Close/Escape (or that outside click), then Send. Keyboard input is similarly owned by the open overlay. Unsent mini-chat text is not included in the parent handoff. Pending, missing, failed, interrupted, and permission-waiting audits block submission. Partial or blocked coverage requires explicit inclusion; the coverage label and gaps remain in the result. A follow-up makes the audit pending again until its new output validates. Main Send does not wait and auto-send later: finish the audit (or remove its pill), then send again. Closing a result popover never cancels the audit or discards its result.

References is a concise answer with sources and caveats; Full context is the relevant detailed answer, not the raw chat/tool transcript. The audit generates both during its own turn. Submission makes no summarization-model call: it hands off the latest selected rendering as a fixed snapshot, not a live child-agent reference. Later audit changes cannot modify an already submitted message. Include partial result permits handing over known gaps without upgrading the coverage status.

The budgets are 16 KiB UTF-8 per audit and 48 KiB across inline audit expansions. Results over either budget spill to files, largest first; repeated references to the same audit share one uploaded artifact. Ordinary parent text is preserved and results are never truncated. Each expansion includes the question, request timestamp, coverage, and selected rendering.

Files use the existing `uploadFile` transport and host-managed uploads directory. The submitted prompt includes the returned filename/path plus a `ComposerAttachment` file entry. Upload failure prevents dispatch. Existing submission acknowledgement and failure restoration remain responsible for the parent send; there is no automatic resend after a transport error. Uploaded files follow existing attachment retention behavior, with no audit-specific deletion job.

## Implementation map

| Location                                                          | Responsibility                                                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `packages/app/src/composer/audits/model.ts`                       | Zod scope/result/storage schemas; command detection; prompt wrapper; lifecycle generations; UTF-8 expansion planning           |
| `packages/app/src/composer/audits/panel.tsx`                      | Empty entry and mini chat built from the shared transcript/composer, result modes, partial consent, stop/check-status controls |
| `packages/app/src/composer/audits/runner.ts`                      | Adapter over existing agent create/wait/send/cancel methods                                                                    |
| `packages/app/src/composer/audits/runtime.ts`                     | Host-keyed AsyncStorage metadata and upload/expansion orchestration                                                            |
| `packages/app/src/composer/audits/use-audits.tsx`                 | Host/provider binding, reload reconciliation, inline permission UI                                                             |
| `packages/app/src/components/ui/composer-text-input.electron.tsx` | Composer-specific CodeMirror editor with atomic React pill widgets and the existing editing-handle API                         |
| `packages/app/src/composer/input/input.tsx`                       | Selects the composer editing surface; other form fields retain the existing text input                                         |
| `packages/app/src/composer/index.tsx`                             | Context/panel placement; resolves audit content for Send and Queue                                                             |
| `packages/app/src/agent-stream/view.tsx`                          | Exports the existing permission card for reuse                                                                                 |
| `skills/paseo-audit/SKILL.md`                                     | Evidence rules, scope boundaries, rendering quality, and follow-up contract                                                    |

Draft text stores stable `[[audit:ID]]` references. The Electron editor decorates these as atomic widgets. Metadata, mini-chat history, unsent follow-ups, and both renderings live in validated AsyncStorage under `composer-audits:<host>`, independent of the mounted composer. This preserves existing draft storage and undo behavior. Metadata is local to this app installation; it is not synchronized between devices. A reference without local metadata blocks submission with a recovery/removal message.

Creation persists intent before launching with the same ID as `agentId` and `idempotencyKey`. The child receives only the serialized scope, the audit instructions, and its normal provider environment/project instructions. It is an instruction-scoped read-only audit, not a new filesystem security sandbox. Existing provider access and approval boundaries apply.

The provider process and conversation live on the host, so closing a panel does not stop them. On app reload, starting/running records reattach through `waitForFinish`. Disconnect errors offer Check status against the original ID rather than blindly creating another agent. Mode changes persist locally. A follow-up increments the generation, so a late completion from an older run cannot replace it. Stop awaits cancellation before marking interrupted.

A finished provider turn is not sufficient: the response must validate as `{ coverage, references, fullContext }`. Markdown JSON fences and a leading transport separator are accepted. Malformed results stay in error with a corrective-follow-up message. Both renderings come from the same provider turn, so changing the display mode needs no extra run.

The capability gate uses the existing background-workspace feature. An unsupported host reports an update/connect error. Non-Electron platforms keep their existing text input and have no inline audit trigger. No protocol change is required for old clients.

The Granola note mentions URL-as-ID cache access. This implementation preserves source links and IDs, but does not introduce or promise a universal source-cache resolver.

## Prompt and skill

The runtime embeds the core instructions for every provider and asks it to read `paseo-audit` if available. This avoids depending on provider-specific skill discovery. For a newly typed audit, the entire message is serialized as the question and the legacy context/sources/exclusions fields stay empty. Existing saved audits retain those fields. For example:

```json
{
  "question": "How was doc-parser packaged and deployed, as a model for Takeoff? Use the relevant repositories and deployment records. Do not change infrastructure.",
  "context": "",
  "sources": "",
  "exclusions": ""
}
```

References must answer the question concisely with evidence beside claims and visible constraints/gaps. Full context must begin with `CONTEXT:` and contain the relevant systems, paths, commands, sequence, operational boundaries, uncertainty, and downstream implications without requiring the reader to open links. Both modes distinguish verified facts, historical reports, live observations, and inference. Historical authorization is evidence, not new permission to act.

## Verification

See [review evidence](qa-evidence/ops-5393.md) for actual commands, results, screenshot, and remaining platform coverage. Targeted tests cover model persistence, stale completions, scope command boundaries, result parsing, ordered expansion, coverage consent, UTF-8/combined budgets, and browser editing with pills. A real Codex audit, same-session follow-up, and host-readable file were exercised on an isolated development daemon. The installed app and live daemon were not changed. The mini-chat flow was also exercised through the full Electron-targeted app bundle in Chrome with an isolated real-provider daemon; see the review evidence and usage recording.
