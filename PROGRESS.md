# Glide 1.8.0 development

Branch `glide/local-semantic-batch` builds on d563f38 and includes main through 72c46d0. No live applications sent.

## Implemented

- Retained the main dashboard, search, encrypted account vault, Google sign-in and individually reviewed submission flow. Added optional profile fields, repeated schools, jobs and country permits, and editable links from unfamiliar prompts to saved fields.
- Replaced external matching with rules, confirmed mappings, aliases, spelling checks and optional local quantized all-MiniLM-L6-v2 via ONNX Runtime. Verified the local files with `npm run model`. Cached vectors and predictions in memory. The model selects field names only. Confirmed mappings stay in the vault. Verified lookup strategies stay in extension storage.
- Launched jobs move to My jobs and leave search. Autofill waits for Apply. Auto-apply follows supported Apply links. Both stop for individual review. Removed upfront authorization and per-job Pause, Retry and Resume. The attention filter shows blocked jobs. New sites may require a Chrome permission.
- Fixed false login holds from separate sign-in forms, hidden résumé pickers, duplicate parser inputs, same-page step replacements, next-step child tabs, stale tab IDs and ambiguous navigation. Added batched listing lookup and reduced repeated vault writes.
- Added optional trusted-change learning for basic fields and US sponsorship rules using explicit citizenship and saved sponsorship facts. A home address by itself cannot supply a work jurisdiction. Review eligibility before sending. Browser preferences persist for uploads and learning.

## Verification

- Node 22.22.2 on this machine, project recommends 24+. 32 Node tests passed. See README for setup. Use `node --test`, `npm run e2e` and the three browser commands for the current review-only flow.
- Playwright uses local synthetic profiles. The first batch exercises 64 applications with six workers, including controlled React, Angular and Vue inputs, delayed steps, manual navigation, credentials, real file controls, queue isolation, filter, cancellation and complete browser restart. The second batch covers ten more roles, US and non-US eligibility, privacy opt-outs, saved information and continued search. Both batches passed with zero external requests and submissions. The 64-job first pass took 8.44 seconds with mean launch-to-review, hold or failure of 4.51 seconds. Both batches including restart checks took 39.51 seconds.
- Separate 14-site scenarios cover simulated Workday, Greenhouse, Lever, Ashby, SmartRecruiters, dropdown rejection, same-origin frames, permission prompts and final review dismissal. ADP controls tested separately.
- Live read-only form scans found 27 controls on [Appian](https://job-boards.greenhouse.io/appian/jobs/8041237), 32 on [Sony Music](https://job-boards.greenhouse.io/sonymusicinternshipsus/jobs/8965993002) and 10 on [Notion](https://jobs.ashbyhq.com/notion/939da8ac-3f55-4e23-8b13-ed4867a8f4e0/application). No live filling, login or submission.
- Offline question matching against 14 public Greenhouse internships, synthetic answers, 266 occurrences. Before tuning, 118/118 correct and 118/123 known covered (95.9%). After tuning, 121/121 correct and 121/123 covered (98.4%). Of 170 distinct prompts, 39/41 known covered. Two held for clarification or confirmation. Only seven answerable prompts had new wording/options, 2/7 before tuning and 5/7 after. These samples overlap and repeated labels use the first option set. This does not establish target performance on unseen sites.
- `node qa/score.mjs --audit` used 423 ms elapsed, 594 ms user CPU, 45 ms system CPU, 137 MiB peak RSS for the scoring process alone. Earlier development sets currently score 139/140, 139/140 and 128/130. Corrected the second set’s enrollment target at index 73 to reflect its explicit Yes profile answer. Scoring requires the four hash-checked local .data/qa-*.json snapshots. New captures need independent labeling.

## Next

Use the README test commands. Prioritize independent, blinded examples across more platforms and direct verification of custom calendars, cross-origin frames and ATS-specific steps. Live Workday, Lever, SmartRecruiters, iCIMS, Taleo and SuccessFactors completion is unverified. Login, CAPTCHA, restricted controls, unfamiliar actions and attestations may require manual work. Reopen last batch restores available listings without new attachments or submission approval. The employer controls server-side progress.
