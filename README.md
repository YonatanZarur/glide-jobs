# Glide

Glide is a local job search and application assistant. Explore live employer postings, save an encrypted profile, and fill known answers on supported forms. In the application queue, compatible final forms can be submitted together after individual review or explicit batch approval.

## Run locally

Use Node.js 24 or newer. Core matching needs no API key or package installation. For local semantic matching, run these commands once in the project folder. The model installer uses curl and verifies the pinned files before saving them in `.data/minilm/`.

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
3. Choose required fields only, required plus links, or all supported questions. Add reusable answers in My profile → Answer library.
4. Pick a result or use Apply by link. Only paste public HTTPS postings. Some Greenhouse postings expose questions for advance review. Other forms need the extension. Add a deadline if the listing lacks one.
5. In Chrome open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and select the **extension** folder in this project. Pin Glide Autofill. Keep the signed-in Glide tab open in the same Chrome profile.
6. Click Glide Autofill only on a trusted employer application. This fills known answers immediately. A site can collect them as soon as fields change. Expand the filled answers to review them. Supply any missing information you want to save, then choose **Save and fill answers**. Blank entries stay empty. Review résumé uploads and sensitive questions separately.
7. On the same page, Glide watches for new fields after you click Next or Save and Continue for up to 30 minutes. The badge indicates outstanding questions. Reopen Glide after a page reload or route change. Submit on the employer site and mark the role applied in My jobs.

## Multiple applications

1. In **Find jobs** or **Suggested**, select roles individually or use **Select All**. Choose 1–10 concurrent jobs and the documents to attach. Sites can collect data when a field changes.
2. Choose **Autofill**. Allow Chrome access to the selected sites. Keep the signed-in Glide tab and application queue open. Click **Apply** on job descriptions when prompted. Glide follows the form into a new tab or redirect. A new domain may need another permission or a check of the destination.
3. Handle login or verification on the employer page. Use **Link to a profile field** or save an answer in the queue to resolve the same question elsewhere. Review employer-specific answers separately. Use **Autofill Current Tab** only after checking the destination.
4. Review before sending. Use **Pause**, **Resume**, **Retry** or **Cancel** per job. After restarting, sign back in and choose **My jobs → Reopen last batch**. This uses review mode without new attachments. Missing tabs may reopen at the listing. Check uploaded documents and steps again. Expired listings may be unavailable.
5. **Open Apply for me** enables supported automatic Apply clicks. The separate **Auto-apply** action can submit compatible final forms after explicit batch approval. Use **Stop automatic submission** to revoke outstanding approvals. Reloading the queue revokes them. Check uncertain receipts directly with the employer. Removing a record deletes its job-specific answers.

## Scope and limitations

- Search refreshes a configured list of public [Greenhouse](https://docs.greenhouse.io/job-board.html) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) boards approximately every 15 minutes while the server is running. To change coverage, edit the board slugs in jobs.mjs. The suffix `:r` selects Ashby. Failed feeds can show cached data. Check the employer listing for current terms.
- Job type, seniority, work arrangement, graduation years, sponsorship, USD pay ranges and deadlines are inferred from employer metadata and English text. Unclassified regular roles default to full-time. Filters can miss or misclassify listings. The graduate preference boosts new-grad titles. Employers outside the configured boards can be tracked by link. Company groups and title overlap influence recommendations. Additional postings come from [Simplify internships](https://github.com/SimplifyJobs/Summer2027-Internships) and [new graduate jobs](https://github.com/SimplifyJobs/New-Grad-Positions). Search starts after you type a title, keyword or company. The default is the past seven days, newest first. There is no general web crawler.
- The bell checks for new matches, upcoming deadlines and missing information on sign-in and once per minute while open. Alerts are in-app only. Add deadlines manually when necessary.
- Standard visible HTML inputs, select menus, text areas, labeled radio groups and résumé inputs are supported. Selected Workday and ADP controls, searchable fields, and linked dropdowns are supported. Custom widgets, cross-origin frames, CAPTCHAs, consent, unlabeled inputs, checkboxes and other attachments can require manual work. Repeated labels are treated conservatively. The extension does not bypass login. Check any application opened at a different URL against My jobs.
- Whole-label aliases and normalized saved questions are checked before any optional suggestions. Review exact matches for changes in context. Use job-only answers for employer-specific questions. Do not store passwords, government identifiers or bank data.

## Privacy

The server binds to IPv4 loopback only. Accounts are local to this installation. Account files in `.data/users` are encrypted independently using AES-256-GCM with a password-derived key from scrypt (N=131072, r=8, p=1). The file name is a hash of the normalized email address. Legacy passwords cannot be recovered. Google-linked profiles use a per-user key derived from a local installation secret and Firebase UID. Keep the entire private data directory safe, including google.key. Losing it prevents decryption. Google authentication requires internet access and the configured Firebase project. Removing local data does not remove the Firebase identity. Sessions expire after eight hours or on server restart. Signing out removes the current session key. Sign out between users, especially on a shared machine.

The extension requests temporary access to the active page and loopback access for the signed-in app tab. The queue requests optional HTTPS site access for selected hosts and attempts to revoke it after the last queue tab closes. The extension keeps queue progress, route hashes, host permissions and successful dropdown methods separately from answers. The encrypted account stores the most recent batch IDs. It retains a local hash of the account and posting ID after a submission attempt to prevent automatic retries, even if the outcome is unknown. Clearing extension data removes this protection. Employer links and application data are stored locally. Employer boards receive requests for public postings. The unencrypted job cache contains public listing data. No profile files or cache should be committed.

Use My profile to edit or remove data, replace a résumé, delete saved answers or delete the account. Account deletion removes the local vault and revokes its sessions. It cannot erase system backups or information already given to employers. The app does not protect against a compromised computer, privileged local users, or someone using an unlocked browser. It has not been audited for public hosting.


## Local matching and tests

Glide checks form context, rules, confirmed mappings, aliases and spelling locally. For unresolved eligible labels, the local server can compare embeddings against example questions with quantized all-MiniLM-L6-v2 via ONNX Runtime. The model identifies a possible profile field. Only saved data and explicit user input supply answers. In-memory caches are bounded and cleared on server restart. Missing model files leave rule-based matching available. The former external matcher is disabled. Older records may retain historical usage counts.

After updating the code, restart the server, reload the unpacked extension at `chrome://extensions` and refresh the Glide dashboard. For isolated testing, stop the regular server to free port 4317, install the dependencies above, then run the following commands. Browser tests use temporary accounts and mock employer sites. They require OpenSSL and Playwright Chromium.

```sh
npx playwright install chromium
node --test
npm run e2e
node qa/browser.mjs
GLIDE_AUTO=1 node qa/browser.mjs
GLIDE_DECLINE=1 node qa/browser.mjs
GLIDE_CHECK_PERMISSIONS=1 node qa/browser.mjs
```

The separate `node qa/public.mjs` smoke check reads public forms in a clean browser. It does not fill or submit them. See [PROGRESS.md](PROGRESS.md) for test scope and limitations.
