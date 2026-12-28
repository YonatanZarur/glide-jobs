# Glide

Glide is a local job search and application assistant. Explore live employer postings, save an encrypted profile, and fill known answers on supported forms. In the application queue, compatible final forms can be submitted together after you review and confirm them.

## Run locally

Use Node.js 24 or newer. No package installation or API key is required.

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

1. Open **Suggested** with a completed profile. Enter a title if your profile has no target role. Select individual postings across companies, or choose **Select visible**. Selection persists across filters and searches in this dashboard tab.
2. Choose **Autofill** to open the queue. Review the employers and sites. Opt in to attaching your saved résumé if desired. Choose **Fill selected applications** and grant Chrome access for those sites. The queue opens two roles at a time. Stop queue halts pending launches after current work. Close the queue when finished.
3. Each card reports progress independently. Some sites first require opening the application, signing in, or completing an extra step. Choose **View application**, then **Check again** after reaching the form. Redirection to another posting or an unapproved host requires separate review. Unanswered questions can be completed in the queue.
4. For a compatible single-page standard form with a unique Submit Application button, expand the final review and check each application you approve. **Submit reviewed applications** asks for confirmation before making any attempt. A changed form must be reviewed again. Other sites require submission on the employer page. A submission attempt does not prove acceptance. Check the employer confirmation and mark successful applications applied in My jobs.
5. Glide blocks jobs marked applied and guards against repeat queue submissions in this Chrome profile. It cannot identify every repost, external submission or alternate URL. Removing a record deletes its server-side lock and job-specific answers.

## Scope and limitations

- Search refreshes a configured list of public [Greenhouse](https://docs.greenhouse.io/job-board.html) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) boards approximately every 15 minutes while the server is running. To change coverage, edit the board slugs in jobs.mjs. The suffix `:r` selects Ashby. Failed feeds can show cached data. Check the employer listing for current terms.
- Job type, seniority, work arrangement, graduation years, sponsorship, USD pay ranges and deadlines are inferred from employer metadata and English text. Unclassified regular roles default to full-time. Filters can miss or misclassify listings. The graduate preference boosts new-grad titles. Employers outside the configured boards can be tracked by link. Company groups and title overlap influence recommendations. Additional postings come from [Simplify internships](https://github.com/SimplifyJobs/Summer2027-Internships) and [new graduate jobs](https://github.com/SimplifyJobs/New-Grad-Positions). Search starts after you type a title, keyword or company. The default is the past seven days, newest first. There is no general web crawler.
- The bell checks for new matches, upcoming deadlines and missing information on sign-in and once per minute while open. Alerts are in-app only. Add deadlines manually when necessary.
- Standard visible HTML inputs, select menus, text areas, labeled radio groups and résumé inputs are supported. Selected Workday and ADP controls, searchable fields, and linked dropdowns are supported. Custom widgets, cross-origin frames, CAPTCHAs, consent, unlabeled inputs, checkboxes and other attachments can require manual work. Repeated labels are treated conservatively. The extension does not bypass login. Check any application opened at a different URL against My jobs.
- Whole-label aliases and normalized saved questions are checked before any optional suggestions. Review exact matches for changes in context. Use job-only answers for employer-specific questions. Do not store passwords, government identifiers or bank data.

## Privacy

The server binds to IPv4 loopback only. Accounts are local to this installation. Account files in `.data/users` are encrypted independently using AES-256-GCM with a password-derived key from scrypt (N=131072, r=8, p=1). The file name is a hash of the normalized email address. Legacy passwords cannot be recovered. Google-linked profiles use a per-user key derived from a local installation secret and Firebase UID. Keep the entire private data directory safe, including google.key. Losing it prevents decryption. Google authentication requires internet access and the configured Firebase project. Removing local data does not remove the Firebase identity. Sessions expire after eight hours or on server restart. Signing out removes the current session key. Sign out between users, especially on a shared machine.

The extension requests temporary access to the active page and loopback access for the signed-in app tab. The queue requests optional HTTPS site access for selected hosts and attempts to revoke it after the last queue tab closes. The extension keeps no persistent copy of answers. It retains a local hash of the account and posting ID after a submission attempt to prevent automatic retries, even if the outcome is unknown. Clearing extension data removes this protection. Employer links and application data are stored locally. Employer boards receive requests for public postings. The unencrypted job cache contains public listing data. No profile files or cache should be committed.

Use My profile to edit or remove data, replace a résumé, delete saved answers or delete the account. Account deletion removes the local vault and revokes its sessions. It cannot erase system backups or information already given to employers. The app does not protect against a compromised computer, privileged local users, or someone using an unlocked browser. It has not been audited for public hosting.


## Autofill and token accounting

The extension uses ordinary JavaScript for scanning, choice selection, file handling, review and fill. The server resolves exact questions and curated aliases. Job-only answers are scoped to a posting. Explicitly mark any other contextual answers job-only. Only the queue can request submission, following final review and confirmation. After updates, reload Glide Autofill in Chrome’s extension manager.

AI is off by default. To opt in, set GLIDE_AI_URL to a trusted HTTPS Chat Completions endpoint or an HTTP endpoint on 127.0.0.1, GLIDE_AI_MODEL to the model identifier and GLIDE_AI_KEY if required. Supply GLIDE_INPUT_PER_MILLION and GLIDE_OUTPUT_PER_MILLION as USD prices per million tokens. Keep secrets in the server environment only.

Only pressing **Suggest match** for an unresolved required field attempts a model call. It sends the unknown label and up to 24 reusable question labels, which can themselves contain personal text. It does not send saved values or files. A model can only point to an existing value. Review the suggestion and explicitly choose it or enter an answer yourself. A newly approved reusable answer will match the same question locally in future.

My jobs and the extension show cumulative attempts and reported tokens per posting. Estimates use the configured flat rates and exclude special discounts. Failed calls with missing usage and unpriced calls are marked incomplete or unknown. Counts cover only Glide's optional matcher, not development or browser work.
