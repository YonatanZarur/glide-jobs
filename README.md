# Glide

Glide is a local job search and application assistant. Explore live employer postings, save an encrypted profile, and fill supported forms after reviewing each answer. Glide never submits applications.

## Run locally

Use Node.js 24 or newer. No package installation or API key is required.

```sh
node server.mjs
```

On macOS you can also run `zsh "Start Glide.command"`. Keep the server running and open [Glide](http://127.0.0.1:4317/) in Chrome. The first refresh may take a few seconds. Run `node --test` to test against a disposable local account directory and a simulated application form.

## First application

1. Search for a role or field. Select an internship or full-time role and use Filters for location preferences, experience, salary, graduation year or sponsorship.
2. Create a profile with a unique password of at least 12 characters. Add up to ten employers, contact details, education, work eligibility, professional links and a PDF résumé of up to 5 MB. The login email identifies your local account. Your application email can be edited separately.
3. Choose required fields only or include LinkedIn, GitHub and portfolio links. Add reusable answers in My profile → Answer library.
4. Pick a result or use Apply by link. Only paste public HTTPS postings. Some Greenhouse postings expose questions for advance review. Other forms need the extension. Add a deadline if the listing lacks one.
5. In Chrome open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and select the **extension** folder in this project. Pin Glide Autofill. Keep the signed-in Glide tab open in the same Chrome profile.
6. Open an employer's application form. Click Glide Autofill, check the intended site, and review every proposed value. Enter any unknown answers or uncheck them to skip. Choose whether each answer belongs only to this job. Click **Save answers and fill**. A site may collect data the moment you fill a field. Only use this on sites you trust.
7. Review any remaining fields, submit on the employer site yourself, then **Mark applied** in My jobs. This locks that posting against future fills and removes it from results. The app cannot detect every external submission, another URL for the same job, or a repost with a new identifier. Removing a record deletes that protection and its job-specific answers.

## Scope and limitations

- Search refreshes a configured list of public [Greenhouse](https://docs.greenhouse.io/job-board.html) and [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) boards approximately every 30 minutes while the server is running. To change coverage, edit the board slugs in jobs.mjs. The suffix `:r` selects Ashby. Failed feeds can show cached data. Check the employer listing for current terms.
- Job type, seniority, work arrangement, graduation years, sponsorship, USD pay ranges and deadlines are inferred from employer metadata and English text. Unclassified regular roles default to full-time. Filters can miss or misclassify listings. The graduate preference boosts new-grad titles. Employers outside the configured boards can be tracked by link. Company groups and title overlap influence recommendations. There is no general web crawler.
- The bell checks for new matches, upcoming deadlines and missing information on sign-in and once per minute while open. Alerts are in-app only. Add deadlines manually when necessary.
- Standard visible HTML inputs, select menus, text areas, labeled radio groups and résumé inputs are supported. Reopen the extension on each step. Custom widgets, cross-origin frames, CAPTCHAs, consent, unlabeled inputs, checkboxes and other attachments can require manual work. Repeated labels are treated conservatively. The extension does not bypass login or submit forms. Check any application opened at a different URL against My jobs.
- Only profile aliases and saved answers with matching wording are considered. Review exact matches for changes in context. Use job-only answers for employer-specific questions. Do not store passwords, government identifiers or bank data.

## Privacy

The server binds to IPv4 loopback only. Accounts are local to this installation. Account files in `.data/users` are encrypted independently using AES-256-GCM with a password-derived key from scrypt (N=131072, r=8, p=1). The file name is a hash of the normalized email address. Forgotten passwords cannot be recovered. Sessions expire after eight hours or on server restart. Signing out removes the current session key. Sign out between users, especially on a shared machine.

The extension requests temporary access to the active page and loopback access for the signed-in app tab. It keeps no persistent copy of your answers. Employer links and application data are stored locally. Employer boards receive requests for public postings. The unencrypted job cache contains public listing data. No profile files or cache should be committed.

Use My profile to edit or remove data, replace a résumé, delete saved answers or delete the account. Account deletion removes the local vault and revokes its sessions. It cannot erase system backups or information already given to employers. The app does not protect against a compromised computer, privileged local users, or someone using an unlocked browser. It has not been audited for public hosting.
