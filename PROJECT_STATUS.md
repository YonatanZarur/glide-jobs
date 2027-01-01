# Glide autofill checkpoint

## 1.13.1 · Live retest, December 31, 2026

- Authorized test on Sony Music Greenhouse 8965993002 with synthetic answers, external writes blocked. Temporary Chrome setup stalled once and the harness restarted after an extension reload timeout. The retries stayed on the same posting. Both temporary browser profiles and the test account were removed. No uploads, submissions or personal Chrome access.
- First pass retained 13 of 14 attempted values, with Glide counting 11. Corrected verification of phone punctuation and the selected country indicator. The next run counted all 13. The remaining selector offered grouped dates. Added explicit term aliases and US school calendar windows for interior months only, leaving ambiguous dates for review.
- Final popup reported 14/14 in about 22 seconds including test wait. Independent comparisons before and after Tab confirmed 6 valid text inputs and 8 closed selectors, including the US indicator and Spring/Summer 2028 for May 12, 2028. First run used six local batches with 760 input tokens, zero paid calls. Final retry added no model calls. Evidence under /private/tmp/glide-live-next.NVDUah/ includes before-blur.json, report3.json, contact3.png, education3.png and popup.png.
- Limited to these browser values. No standalone state field, upload, email validation service, verification flow, server-side acceptance or final submission tested. Unknown or employer-specific answers remained blank. Post-fix checks in /private/tmp/glide-suite.KmXtFD passed 51 unit tests, browser control checks including changed digits and wrong or absent flags, 10 hybrid applications, 20 regression forms and 64+10 simulated batch jobs. No external batch requests or submissions. Compared all four changed runtime scripts byte-for-byte with the final test extension. Manifest version bumped afterward.
- Next reload Glide Autofill 1.13.1 at chrome://extensions and refresh the dashboard before personal use. Further live testing requires fresh permission. Keep local per user request.

## 1.13.0 local checkpoint · December 31, 2026

- React Select now opens the control and checks linked and newly mounted option lists before filtering. A retry can switch to keyboard selection or an alias. Glide still requires registration and checks after blur and rerender. Independent contact and school text fields go first. Location variants use the relevant address and education dates support month and year without guessing an academic term.
- Corrected a stale-list keyboard retry and a non-browser input event failure during testing. All ten final checks passed. Logs in /private/tmp/glide-suite.HnuWxK include 50 unit tests, controls, hybrid 10/10, diagnosis 10/10, regression 20/20, reload 10/10, 286 verified values in 28 simulated platform flows, 64+10 batch jobs with zero external requests or submissions, 15/15 known unfamiliar labels and semantic checks. The hybrid run used zero model calls on nine forms and five local calls (632 input tokens) on one. No paid model calls.
- The browser read the saved degree via FormData after blur, ignored a foreign list, stopped after two dead-menu attempts in 2.43 seconds, and confirmed email was filled before the delayed state search. Local checks do not establish live Greenhouse compatibility.
- Next wait for explicit permission for one live session. The temporary test harness /private/tmp/glide-live-next.NVDUah/run.mjs targets only the posting below with synthetic answers. Use Node 24 from the project directory in a TTY. Inspect retained chips, menu traces, timings and blocked requests, run check, then close. No real uploads or submissions. Reload unpacked 1.13.0 and refresh the dashboard before personal use. No push.

## One-time live check · December 31, 2026

- Tested local commit `2a08faa` on the live Sony Music Summer 2027 Los Angeles internship, Greenhouse posting 8965993002. The 1.12.0 popup ran in temporary Chrome for Testing with a synthetic profile, an isolated local server and site access restricted to the Greenhouse board. The temporary browser and account were removed. No real applicant data, uploads or submissions. Permission was for this test only.
- Result was 6 retained out of 14 attempted fields in about 114 seconds. First name, last name, email, phone and both school years survived blur. Phone country, city, school, degree, discipline, both months and anticipated graduation date failed. No standalone state control was available. The extension accurately reported six fills. The browser exposed no named contact or education entries through FormData, so this verifies browser values only.
- Glide had the school, degree, discipline and month answers but observed zero usable options. A month appeared during typing and was blank again afterward. Repeated searches often took 7.3 seconds each. Network controls blocked city autocomplete and email validation, so those services remain unverified. No separate blocked education requests were observed. Six local inference batches, 760 input tokens, no paid API usage.
- Temporary evidence in `/private/tmp/glide-live.aNVJkL/` includes `report.json`, `education.png`, `contact.png` and `popup.png`. Next reproduce the live menu behavior locally, instrument opening, option discovery and focus, and avoid repeating identical empty searches. Retest on a live page only with new authorization. Mock results below do not establish live compatibility.

## 1.12.0 local checkpoint · December 31, 2026

- Baseline 37d4de5 on `glide/local-semantic-batch`. Keep work local per the latest user request. No push or remote update.
- The local dashboard returned HTTP 200 and served the new school state field. The user's Chrome has not been opened or reloaded.
- Previous tests missed controlled dropdowns. The scanner treated nonempty sentinel values as complete, lost controls across replacement, and used home jurisdiction for different records. A typed query and visible label could survive without a valid form value.
- Dropdown handling now checks associated choices, selected labels, registered values, blur, validation and rerenders. Duplicate labels retain section and record identity. Explicit residence and university prompts override generic context. Ambiguous work preferences wait for a decision.
- Deterministic rules run first. The local quantized Xenova/all-MiniLM-L6-v2 encoder ranks unfamiliar questions in batches. The server validates candidates against saved evidence, context and available choices. Sponsorship requires confirmed answers and retains country and timing. See README for local configuration and diagnostics.
- Diagnostic menu previews are local to the open extension view. Exported events omit these values. ISO subdivision data regenerates with `node scripts/regions.mjs`.

## Completed features
- Preserved profiles, answer library, queued jobs, duplicate protections, login gates, review and explicit submission approval.
- Local matching supports region codes, degree levels, universities with a confirmed campus location, and additional contact and academic wording. Specific degrees outrank generic levels. MiniLM handles eligible unfamiliar questions.
- Dropdowns scroll virtualized rows, reacquire live options, try alternate search phrases or keyboard selection, and verify chips and backing values. Late resets and validation changes reopen review.
- Active dialogs pause unrelated edits. Supported interactions include exact ISO calendar days, unchanged complete address suggestions, and simple additional-information forms. Conflicting addresses, consent and unclear actions remain manual.
- A reloaded extension reconnects to an already-open dashboard. Single-tab mode follows delayed and appended sections. The queue checks review headings, action attributes and validation before navigating.
- Diagnostics supports local recording, JSON export, clear history and a one-click field report in the popup or queue. Storage is bounded to 300 events and approximately 1.5 million serialized characters. Unknown text and most option labels are masked. Reports omit typed values, URLs, document contents and credentials.

## Testing results and evidence

- All ten groups finished successfully in `/private/tmp/glide-suite.fweLx5` before resuming. The 28 platform replicas retained 286 of 286 expected values over four transitions each. The 64-job batch and 10-job follow-up passed including restart and cancellation in 41.9 seconds. No external requests or submissions in that batch.
- Hybrid fixtures improved from 2/10 at baseline through 8/10 and 9/10 to 10/10. Tests include React Select, Material UI, Angular, Vue, dependent country and state menus, a replaced search control, multiple skills and a blank hidden value. Retests used FormData and native validity.
- `/private/tmp/glide-resume.Asmfiw` confirms controls and 15/15 supported unfamiliar answers, zero incorrect answers and five intentional blanks. Rules alone matched 11. Cached repeat added zero embeddings.
- `/private/tmp/glide-locations.ykVNap` confirms 49/49 tests, 20 regression forms with 46 fields and eight transitions, 10/10 edge jobs and 10/10 hybrid jobs after the final location change. A later update to job 6 retained all three prior selections, set CO and MA, and held the two-location preference for input. Evidence includes DOM, screenshots and trace in the temporary directory named in the first line of the hybrid log.
- Nine of ten hybrid jobs needed zero model runs. The cold job used five local inference batches and 632 unpadded input tokens including prototypes. No paid API calls or billable tokens. No real applications submitted.
- Public Firefox inspection and disconnected synthetic replay in `/private/tmp/glide-replay112d.log` retained 19/19 basic fields across Lever, Greenhouse and Ashby. No live form received answers. Static replay cannot verify employer-side registration.

## Known limitations and unfinished work

- The Workday and SmartRecruiters public samples exposed zero form controls. The sampled iCIMS hostname did not resolve. Signed-in workflows including the original ADP application remain unverified. Cross-origin or closed controls, ambiguous options, login, verification and final review may need intervention.
- The optional second encoder was not configured. Model scores are similarity measures. Inference requires corroboration for midrange results. A missing model leaves deterministic rules available.
- Earlier stress runs had intermittent browser timing failures. Mock navigation waits were extended. Active session recovery and full reruns passed. Temporary evidence paths can disappear on cleanup.

## Exact next steps

1. Reload Glide Autofill at `chrome://extensions` in the user's Chrome, confirm 1.12.0 in Diagnostics and refresh the signed-in local dashboard. Personal Chrome remains outside the automated test scope.
2. For a remaining employer failure, enable Debug Mode before filling. Choose More → Report Failed Field, click the control and inspect the redacted export. Reproduce that structure in an isolated fixture before changing the handler.
3. Run Node 24 with native ONNX support. Run `node --test`, `node qa/semantic.mjs`, `node qa/controls.mjs`, then `node qa/batch.mjs` with no flags and separately with `--hybrid`, `--regression`, `--platforms`, `--unfamiliar`, `--diagnose` and `--edges --reload`. Restrict automated Chrome profiles to the mock hosts. Never submit real applications during testing.
