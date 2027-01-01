# Glide

Glide is a local job search and application assistant. Explore live employer postings, save an encrypted profile, and fill known answers on supported forms. Both queue modes stop for review. Compatible forms can be sent together after you review each one and confirm the final list.

## Run locally

Use Node.js 24 or newer. Core matching needs no API key or package installation. For local résumé text extraction and semantic matching, run these commands once in the project folder. The model installer uses curl and verifies the pinned files before saving them in `.data/minilm/`.

```sh
npm ci --ignore-scripts
npm run model
```

Start the local server after installation or an update.

```sh
node server.mjs
```

On macOS you can also run `zsh "Start Glide.command"`. Keep the server running and open [Glide](http://127.0.0.1:4317/) in Chrome. The first refresh may take a few seconds. Run `node --test` to test against a disposable local account directory and a simulated application form.

## First application

1. Search for a role or field. Select an internship or full-time role and use Filters for location preferences, experience, salary, graduation year or sponsorship.
2. Choose Continue with Google. Existing password users can still sign in locally or enter their original password once to convert their vault to Google sign-in. Conversion replaces password access. Add up to ten employers, contact details, education, work eligibility, professional links and a PDF résumé of up to 5 MB. The login email identifies your local account. Your application email can be edited separately.
3. Choose **Known fields, including optional questions** for automatic filling of recognized optional fields. Previously selected limits such as required fields only or required plus links are preserved. **All supported questions** also prompts for unknown optional fields. Add reusable answers in My profile → Answer library.
4. Pick a result or use Apply by link. Only paste public HTTPS postings. Some Greenhouse postings expose questions for advance review. Other forms need the extension. Add a deadline if the listing lacks one.
5. In Chrome open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and select the **extension** folder in this project. Pin Glide Autofill. Keep the signed-in Glide tab open in the same Chrome profile.
6. Click Glide Autofill only on a trusted employer application. This fills known answers immediately. A site can collect them as soon as fields change. Expand the filled answers to review them. Supply any missing information you want to save, then choose **Save and fill answers**. Blank entries stay empty. Review résumé uploads and sensitive questions separately.
7. On the same page, Glide watches for new fields after you click Next or Save and Continue for up to 30 minutes. The badge indicates outstanding questions. Reopen Glide after a page reload or route change. Submit on the employer site and mark the role applied in My jobs.

## Multiple applications

1. Choose roles in **Find jobs** or **Suggested**. Set concurrency and check attachments. A saved résumé is selected by default for a new batch. Clear the checkbox to disable it. Other documents require selection. Sites can collect data as soon as fields change.
2. Choose **Autofill** to click Apply yourself or **Auto-apply** to let Glide open supported Apply links. Selected roles move out of search and into **My jobs → In progress**. Keep Glide signed in and the separate queue open. Chrome may request access to a new employer domain.
3. Use **Show only jobs that need me**. Sign in or complete verification on the employer site when necessary. Glide watches for new fields, tabs and steps. If progress stalls, check the destination and choose **Continue filling**. **More** lets you pause, rescan, retry failed fields, restart a step, mark a job incomplete, cancel or check a receipt. Restarting a step resets its retry budget and preserves entered values. From **Applied**, choose **Correct status** and then **More → Mark as incomplete**. Confirm the duplicate risk only after checking the employer site.
4. With **Remember basic details I enter on forms** enabled, Glide saves committed edits to recognized basic fields such as minor or preferred name in your local answer library. It skips credentials, verification codes, sensitive questions, existing profile values and unrestricted free text. You can disable learning before opening a batch. Chrome remembers both the résumé and learning switches on this browser. Use the queue to explicitly save other answers or link a question to a profile field. Edit or remove saved answers in My profile.
5. **Review before sending.** Starting a batch never authorizes submission. On compatible final forms, check each reviewed application, choose **Submit reviewed applications** and confirm the list. Otherwise submit directly on site. Check uncertain receipts with the employer. Removing a job also removes its job-specific answers and returns an available listing to search.
6. After restarting, choose **My jobs → Reopen last batch**. This reopens available roles in review mode without new automatic attachments or site learning. Missing tabs may reopen at the posting. Verify previous steps and files on site.

Glide requires a confirmed answer for sponsorship. Citizenship alone cannot establish an answer. A saved No covering both now and the future can answer either time period. A combined Yes needs clarification for a narrower question. A generic question needs a clear US work location in the listing. Your home address alone does not establish the country of work. Review eligibility answers before sending.

**Shared questions** groups matching, reusable requests in the queue. Expand the company list before saving. Saved answers remain editable in My profile. The separate **Local interaction history** in the queue tracks component strategies and outcomes. Forget a strategy there or clear the history. A remembered strategy cannot approve an answer or submit a form.

Under **Suggested**, expand a match score to see which signals contributed and any requirements to check. Scores are ranking hints. Edit preferred roles, industries, title penalties and job history settings in My profile. For Best match, Glide reads up to six pages of a text-based résumé in a local worker. Image-only and unreadable files contribute no text. Extracted text stays in session memory. Autofill can also check for an explicit statement of a completed software engineering internship.

## Scope and limitations

- Search refreshes a configured list of public [Greenhouse](https://docs.greenhouse.io/job-board.html) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) boards approximately every 15 minutes while the server is running. To change coverage, edit the board slugs in jobs.mjs. The suffix `:r` selects Ashby. Failed feeds can show cached data. Check the employer listing for current terms.
- Job type, seniority, work arrangement, graduation years, sponsorship, USD pay ranges and deadlines are inferred from employer metadata and English text. Unclassified regular roles default to full-time. Filters can miss or misclassify listings. The graduate preference boosts new-grad titles. Employers outside the configured boards can be tracked by link. Company groups and title overlap influence recommendations. Additional postings come from [Simplify internships](https://github.com/SimplifyJobs/Summer2027-Internships) and [new graduate jobs](https://github.com/SimplifyJobs/New-Grad-Positions). Search starts after you type a title, keyword or company. The default is the past seven days, newest first. There is no general web crawler.
- The bell checks for new matches, upcoming deadlines and missing information on sign-in and once per minute while open. Alerts are in-app only. Add deadlines manually when necessary.
- Standard visible HTML inputs, select menus, text areas, labeled radio groups and résumé inputs are supported. Selected Workday and ADP controls, searchable fields, and linked dropdowns are supported. Custom widgets, cross-origin frames, CAPTCHAs, consent, unlabeled inputs, checkboxes and other attachments can require manual work. Repeated labels are treated conservatively. The extension does not bypass login. Check any application opened at a different URL against My jobs.
- Whole-label aliases and normalized saved questions are checked before any optional suggestions. Review exact matches for changes in context. Use job-only answers for employer-specific questions. Do not store passwords, government identifiers or bank data.

## Privacy

The server binds to IPv4 loopback only. Accounts are local to this installation. Account files in `.data/users` are encrypted independently using AES-256-GCM with a password-derived key from scrypt (N=131072, r=8, p=1). The file name is a hash of the normalized email address. Legacy passwords cannot be recovered. Google-linked profiles use a per-user key derived from a local installation secret and Firebase UID. Keep the entire private data directory safe, including google.key. Losing it prevents decryption. Google authentication requires internet access and the configured Firebase project. Removing local data does not remove the Firebase identity. Sessions expire after eight hours or on server restart. Signing out removes the current session key. Sign out between users, especially on a shared machine.

The extension requests temporary access to the active page and loopback access for the signed-in app tab. The queue requests optional HTTPS site access for selected hosts and attempts to revoke it after the last queue tab closes. The extension stores current application URLs, tab IDs, step names, field and question labels, verification hashes, queue status, errors and successful dropdown methods in local browser storage outside the encrypted vault. URLs can contain sensitive identifiers. Use a private browser profile. The encrypted account stores the most recent batch IDs. It retains a local hash of the account and posting ID after a submission attempt to prevent automatic retries, even if the outcome is unknown. Clearing extension data removes this protection. Employer links and application data are stored locally. Employer boards receive requests for public postings. The unencrypted job cache contains public listing data. No profile files or cache should be committed.

Use My profile to edit or remove data, replace a résumé, delete saved answers or delete the account. Account deletion removes the local vault and revokes its sessions. It cannot erase system backups or information already given to employers. The app does not protect against a compromised computer, privileged local users, or someone using an unlocked browser. It has not been audited for public hosting.


## Local matching and tests

Glide checks form context, rules, confirmed mappings, aliases and spelling locally. For unresolved eligible labels, the local server can compare embeddings against example questions with quantized all-MiniLM-L6-v2 via ONNX Runtime. The model identifies a possible profile field. Only saved data and explicit user input supply answers. In-memory caches are bounded and cleared on server restart. Missing model files leave rule-based matching available. The former external matcher is disabled. Older records may retain historical usage counts.

The server uses the local model installed by `npm run model`. No API key is needed. Set optional environment variables before starting Glide.

- `GLIDE_AI=off` disables local inference. `GLIDE_MODEL_DIR` overrides `.data/minilm`. A compatible directory contains `tokenizer.json`, `tokenizer_config.json` and `onnx/model_quantized.onnx`. `GLIDE_SECOND_MODEL_DIR` enables an optional compatible encoder for ambiguous cases.
- `GLIDE_VERIFY_THRESHOLD` defaults to 0.80. `GLIDE_AUTO_THRESHOLD` defaults to 0.95. Scores are similarity measures. In the middle band Glide requires corroborating wording, a relevant section or a unique exact choice. A match still requires a saved fact and an allowed option.
- Local runs count inference batches. Tokens count unpadded inputs, including example questions when the cache is cold. These carry no API fee.
- In the queue or extension popup, open **Diagnostics**, enable **Debug Mode** and run a fill. Expand **Show live menu answers on this device** to compare answers with the selected options. Live values stay in the open view. **Export Debug Report** saves redacted events. Inspect the export before sharing.

After updating the code, restart the server, reload the unpacked extension at `chrome://extensions` and refresh the Glide dashboard. For isolated testing, install the dependencies above and run the following commands. The tests launch a separate local server on a temporary port. Browser tests use temporary accounts and mock employer sites. They require OpenSSL and Playwright Chromium.

```sh
npx playwright install chromium
node --test
npm run e2e
npm run regression
npm run platforms
node qa/semantic.mjs
node qa/batch.mjs --hybrid
node qa/batch.mjs --edges --reload
node qa/browser.mjs
GLIDE_AUTO=1 node qa/browser.mjs
GLIDE_CHECK_PERMISSIONS=1 node qa/browser.mjs
```

The separate `node qa/public.mjs` check requires Playwright Firefox. It reads public pages and replays synthetic contact values in isolated copies with employer scripts and external requests blocked. Live forms receive no answers. See [PROJECT_STATUS.md](PROJECT_STATUS.md) for evidence and limitations.
