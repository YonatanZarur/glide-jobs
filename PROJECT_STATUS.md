# Glide autofill checkpoint

## Completed features
- Preserved profiles, answer library, queued jobs, duplicate protections, login gates, review and explicit submission approval.
- Local matching supports region codes, degree levels, universities with a confirmed campus location, and additional contact and academic wording. Specific degrees outrank generic levels. MiniLM handles eligible unfamiliar questions.
- Dropdowns scroll virtualized rows, reacquire live options, try alternate search phrases or keyboard selection, and verify chips and backing values. Late resets and validation changes reopen review.
- Active dialogs pause unrelated edits. Supported interactions include exact ISO calendar days, unchanged complete address suggestions, and simple additional-information forms. Conflicting addresses, consent and unclear actions remain manual.
- A reloaded extension reconnects to an already-open dashboard. Single-tab mode follows delayed and appended sections. The queue checks review headings, action attributes and validation before navigating.
- Diagnostics supports local recording, JSON export, clear history and a one-click field report in the popup or queue. Storage is bounded to 300 events and approximately 1.5 million serialized characters. Unknown text and most option labels are masked. Reports omit typed values, URLs, document contents and credentials.

## Current implementation
- Branch `glide/local-semantic-batch` based on `0ae433b`. Unpacked extension 1.11.0, no bundle step. Personal Chrome last observed at 1.10.0. It has not been opened or reloaded under the temporary test authorization.
- Current authorization covers automated temporary Chrome for Testing profiles with local jobs.test and other.test fixtures only. No personal Chrome, desktop control, monitoring or real submissions.

## Known limitations
- Public Greenhouse, Lever and Ashby forms were inspected read-only. The public Workday sample returned HTTP 429. No original failing authenticated site was replayed. Real employer compatibility is unverified.
- Cross-origin frames, inaccessible components, unsupported calendars, ambiguous choices and site decisions can require manual completion. Debug reports intentionally trade label detail for privacy.
- Large synthetic runs intermittently timed out during review correction or batch restoration. They passed on rerun with unchanged timeouts. Continuous DOM churn was separately reproduced and fixed. It has not been established as the cause of every prior timeout.

## Testing evidence
- Level 4, dashboard through extension to synthetic forms. The original 10-job diagnostic batch improved from 4/10 to 8/10 to 10/10. The new edge batch improved from 5/10 to 10/10. Both check form values and queue status. A late hidden value reset invalidates review, and continuous page mutations no longer suppress validation.
- Native reload in a temporary test profile reproduced a disconnected dashboard on 1.10.0. On 1.11.0 the open dashboard launched the queue and passed all 10 edge jobs after reload.
- A visible isolated run on the unmodified 1.11.0 directory passed the original 10 fixtures before the later edge and watcher refinements. Automated regressions use temporary copies with only mock hosts granted. The diagnostic and edge suites retain the original JavaScript. Older suites also substitute the isolated server port.
- Level 3 direct component tests include delayed and appended steps, keyboard-only menus, virtualized lists, mismatched IDs, cancellation and conflicting navigation labels. A newly appended section at 5.3 seconds failed before and passed after the watcher change.
- Level 2 includes 43 tests. The frozen question set has 15 known answers and 5 intentional blanks. Rules alone matched 10, local inference raised this to 15. The second classification pass added zero embeddings. The browser report showed a school match at 0.80059 and cached reuse. No paid AI calls.

## Unfinished work and next steps
1. After updating locally, reload Glide Autofill in Chrome Extensions. Check the version in Diagnostics. Keep the signed-in dashboard open.
2. For a remaining employer-specific failure enable Debug Mode before filling, choose More → Report Failed Field in the queue or use the extension popup, click the affected control within 30 seconds and export the JSON. Review before sharing. Reproduce that structure offline before changing the handler.
3. For future authorized tests use Node 24 with native ONNX support. Run `node --test`, `node qa/semantic.mjs`, `node qa/controls.mjs`, then `node qa/batch.mjs` separately with no flag, `--regression`, `--platforms`, `--unfamiliar`, `--diagnose` and `--edges --reload`. Inspect queue evidence on any timeout. Never submit real applications during testing.

## Final run
All nine groups passed in one run with unchanged assertions and timeouts. Temporary logs are in `/private/tmp/glide-final.h6Ukac`. The 28 synthetic platform workflows verified 286/286 expected values and four transitions per form. The separate 20-form suite verified 46 fields and eight transitions. The 64-job batch and 10-job follow-up completed in 40 seconds including restart, with zero external requests or submissions. Both 10-job diagnostic and edge batches passed, including native reload, field report export, redaction checks and validation recovery. The unfamiliar-question browser run filled 15/15 known answers with no wrong fills. Paid calls, billable tokens and estimated API cost per application were all zero. No real application was submitted.
The local server was restarted and returned HTTP 200 at http://127.0.0.1:4317/. Sign-in sessions were reset. The extension still needs a user-side reload in personal Chrome.
