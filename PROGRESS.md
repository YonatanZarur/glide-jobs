# Glide 1.7.0 development

Local working branch `glide/local-semantic-batch` starts at `origin/main` 72c46d0. Work initially started on 9771353, then was integrated onto the fetched main branch. The pre-integration stash is a backup. The pasted brief supplied requirements. The shared chat exposed only a preview.

## Implemented

- Retained the main dashboard, search, encrypted account vault, Google sign-in and existing approved submission flow. Added optional profile fields, repeated schools, jobs and country permits, and editable links from unfamiliar prompts to saved fields.
- Replaced external matching with rules, confirmed mappings, aliases, spelling checks and optional local quantized all-MiniLM-L6-v2 via ONNX Runtime. Verified the local files with `npm run model`. Cached vectors and predictions in memory. The model selects field names only. Confirmed mappings stay in the vault. Verified lookup strategies stay in extension storage.
- Added manual Apply tracking, new tabs, redirects, bounded step retries, validation and upload checks, 1–10 concurrent workers and recovery from My jobs. Autofill stops for review. Auto-apply remains a separate explicitly approved mode. New sites may require a Chrome permission.
- Fixed false dropdown success, stale mappings after profile edits, confusion between repeated sections, future enrollment and current enrollment, swapped eligibility options, stale tab IDs and one failure blocking other jobs.

## Verification

- Node 22.22.2 on this machine, project recommends 24+. All 30 tests passed including ambiguity, reversed eligibility, jurisdiction, consent and local inference. No incorrect sensitive answers observed in the tested cases.
- All four Chromium modes passed on 14 synthetic sites. Verified 60 values on 13 forms, two individually approved mock posts, 12 batch-approved mock receipts and one manual receipt. Refusal and fresh permissions passed with no submission. Includes simulated Workday, Greenhouse, Lever, Ashby and SmartRecruiters. ADP widget tested separately.
- Playwright 41-job review batch with six workers. Mean time from launch to first review, hold or failure was 2.87 seconds. First pass took 6.76 seconds and the full restart scenario took 24.75 seconds. Initial results were 32 ready, six waiting for information, two login/verification holds and one deliberate closed-tab failure. Verified IDs, file names, React/Vue/Angular state, SPA steps, same-origin frame, open shadow root, two applications using one newly linked answer, refresh and cold browser restart. Zero external requests and zero submissions.
- Live read-only form scans found 27 controls on [Appian](https://job-boards.greenhouse.io/appian/jobs/8041237), 32 on [Sony Music](https://job-boards.greenhouse.io/sonymusicinternshipsus/jobs/8965993002) and 10 on [Notion](https://jobs.ashbyhq.com/notion/939da8ac-3f55-4e23-8b13-ed4867a8f4e0/application). No live filling, login or submission.
- Offline question matching against 14 public Greenhouse internships, synthetic answers, 266 occurrences. Before tuning, 118/118 correct and 118/123 known covered (95.9%). After tuning, 121/121 correct and 121/123 covered (98.4%). Of 170 distinct prompts, 39/41 known covered. Two held for clarification or confirmation. Only seven answerable prompts had new wording/options, 2/7 before tuning and 5/7 after. These samples overlap and repeated labels use the first option set. This does not establish target performance on unseen sites.
- `node qa/score.mjs --audit` used 274 ms elapsed, 398 ms user CPU, 32 ms system CPU, 137 MiB peak RSS for the scoring process alone. Earlier development sets currently score 139/140, 139/140 and 128/130. Corrected the second set’s enrollment target at index 73 to reflect its explicit Yes profile answer. Scoring requires the four hash-checked local .data/qa-*.json snapshots. New captures need independent labeling.

## Next

Use the README test commands. Prioritize independent, blinded examples across more platforms and direct verification of custom calendars, cross-origin frames and ATS-specific steps. Live Workday, Lever, SmartRecruiters, iCIMS, Taleo and SuccessFactors completion is unverified. Login, CAPTCHA, restricted controls, unfamiliar actions and attestations may require manual work. Reopen last batch restores available listings without new attachments or submission approval. The employer controls server-side progress.
