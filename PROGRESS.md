# Glide 1.10.0

## Changes

- Kept the v1.9 state machine, verification and approval flow. Added 13 declarative ATS adapters under extension/platforms with shared observation, form handling, navigation and fallback in watch.js, form.js and navigate.js. Preserve detection across same-page replacements, re-evaluate redirects and ignore chat widgets.
- engine.js, memory.js, shared.js and batch.js share concurrent profile reads, learn verified interaction methods separately from answers, consolidate reusable requests and show batch totals. Ambiguous questions and unrecognized actions pause for the applicant.
- match.mjs and advice.mjs share and cache local embeddings. The Mac launcher uses compatible Node when the app-signed runtime cannot load ONNX. recommend.mjs, resume-worker.mjs, jobs.mjs, server.mjs and public/app.js add local résumé matching, eligibility warnings, editable preferences and score explanations. Fixed score clicks opening job details.

## Local verification

Run the README test commands with Node 24 and the optional model installed. Browser tests use synthetic applicants. No real applications submitted.

- 42 Node tests. The 20-job regression verified 46/46 known values, 11/11 optional, 17/17 menus and 8/8 intermediate transitions. Zero wrong values, loops, premature reviews, external AI requests or submissions. Mean launch to review or hold was 4.29 s. The original three-second school lookup registered ID 42 before Degree.
- The 64 + 10 queue suite (4.52 s mean first check in the initial batch) covers isolated failures, restart, learning and duplicate prevention. Two 14-job browser modes and a permission test cover selection, match explanations, registered fields and approval dismissal. The controls suite checks rejection, keyboard selection, virtual menus, cancellation and contradictory actions.
- The same 15 answerable and five unanswerable frozen prompts scored 7/15 with rules, 8/15 with a trigram classifier and 12/15 with local MiniLM plus rules. No incorrect entries. Repeating the model test added zero embeddings. No paid tokens or external inference.
- npm run platforms exercises two variants per row, delayed school selection, degree, conditional major, state, employment, PDF, validation repair, pause and reload, resume, a shared relocation prompt, four transitions and final review. All 28 reached review and verified 286/286 values. A separate cold school menu needed two attempts and 7,656 ms. Reuse on a compatible employer took one attempt and 372 ms. The label comparison isolates three field mappings per row with adapters off and on (31/42 → 42/42, 85 → 81 ms total). The last column measures concurrent launch to review including the shared-answer barrier, not individual service time.

| Synthetic layout | Values | Labels out of 3 | Mean seconds |
|---|---:|---:|---:|
| workday | 26/26 | 3 → 3 | 48.6 |
| greenhouse | 20/20 | 3 → 3 | 48.7 |
| lever | 20/20 | 2 → 3 | 48.7 |
| ashby | 20/20 | 2 → 3 | 48.7 |
| smartrecruiters | 20/20 | 2 → 3 | 48.7 |
| icims | 20/20 | 2 → 3 | 48.7 |
| oracle | 20/20 | 2 → 3 | 48.7 |
| taleo | 20/20 | 2 → 3 | 48.9 |
| successfactors | 20/20 | 2 → 3 | 48.7 |
| bamboohr | 20/20 | 2 → 3 | 48.9 |
| jobvite | 20/20 | 2 → 3 | 49.1 |
| adp | 20/20 | 2 → 3 | 49.1 |
| recruitee | 20/20 | 2 → 3 | 49.8 |
| universal | 20/20 | 3 → 3 | 49.8 |

## Limits and next step

Read-only public scans reached Greenhouse (27 and 32 controls), Lever (9) and Ashby (10). Workday returned an empty shell and a rate limit. SmartRecruiters required verification. iCIMS hosts failed DNS. No SuccessFactors listing was available. The remaining samples yielded no usable application form. No live employer entry, upload, navigation or receipt was verified. Vendor-specific selectors are provisional, especially on custom domains. The old hash-pinned public scoring snapshots were unavailable locally.

Next, collect consented, sanitized layouts from additional employers and independently label more unfamiliar questions. Cross-origin restrictions, sign-in, CAPTCHA, opaque controls and unverifiable summaries still require manual checks. The browser stores queue URLs and labels outside the encrypted vault. Image-only résumés contribute no text.
