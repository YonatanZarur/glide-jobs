# Glide 1.9.0

## Reproduction and fixes

- Chromium on c2f8b49 cleared a three-second university query at ~2.0 s, moved to Degree, then retried University. The queue also showed Ready for Review with no recognized final action and blocked intermediate submit-type buttons. The reproduction did not show a false employer receipt.
- extension/state.js, batch.js, navigate.js, watch.js and submit.js now gate review and receipt transitions, observe same-URL changes, allow verified intermediate actions, retry once after repaired validation and check visible review summaries against saved verification hashes. Queue progress and recovery controls survive reloads. The server and dashboard support correcting an Applied record with duplicate-risk confirmation in the queue.
- extension/engine.js and form.js serialize tab interactions, wait for registered selections, recheck after blur and rerender, and bound retries. choices.js, answers.js, intent.js and profile.js add geographic, academic and optional-field handling. Prior explicit scope limits still apply. Local MiniLM recommends field names only.

## Verification

- Run node --test, npm run regression, npm run e2e and the three qa/browser.mjs modes in README. qa/reproduce.mjs isolates the search timing. Use temporary profiles and local mock employers only.
- 35/35 Node tests passed. Existing 64 + 10 queue fixtures passed including full browser restart. Both 14-site browser modes and permission checks passed with zero submissions.
- All 15 requested scenarios in the 20-job Playwright regression passed. 18 reached review automatically. Two stopped for missing answers or unclear navigation and resumed after intervention. The suite also checked pause across reload, status correction, duplicate protection and a conflicting final summary.
- Known fields 46/46, recognized optional fields 11/11, dropdowns 17/17, intermediate transitions 8/8 including one repaired validation retry. Incorrect matches 0/46. Zero premature reviews or completions, loops, external AI calls or submissions observed. Mean launch to first review or hold 4.18 s. Concurrent wall time to first checks 9.53 s. Search delays 100, 500, 1000, 3000 and 5000 ms plus randomized step and dependency delays. qa/controls.mjs covers portal keyboard selection, virtual scrolling, React-style chips, wrong IDs and cancellation.
- Five separate unfamiliar forms in qa/unfamiliar.mjs had 15 known and five intentionally unanswerable prompts. The previous matcher with MiniLM scored 8/15, current rules alone 7/15, current local model plus rules 12/15. Browser mean 1.58 s to clarification, zero incorrect answers. Cached public question audit 121/123 known across 266 occurrences, zero wrong. This audit overlaps earlier development data.

## Remaining limits and next step

Three unfamiliar questions still need clarification. New layouts, opaque widgets, cross-origin frames and unsupported review summaries require manual checks. The local model requires the optional files described in README. Current URLs and question labels are stored locally outside the encrypted vault. An employer may expire a session or discard progress. No live employer data entry, uploads, submission or receipt processing were exercised. Next, independently label more unfamiliar forms and test additional employer-specific controls using offline replicas.
