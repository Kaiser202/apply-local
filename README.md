# Apply Local

A local job-search workspace for macOS, inspired by Simplify. The browser version and desktop app share the same private data folder.

## Quick start

Requires Node.js 22.12 or newer. Install the dependencies and start the local server:

```sh
npm ci
npm start
```

Open **http://127.0.0.1:4317**. A fresh checkout starts with an empty workspace. Gmail and local AI are optional and require your own setup below.

For the macOS desktop app, run `npm run desktop` after installing dependencies. Run `npm run desktop:build` to create `build/Apply Local.app`. Quitting the app stops the service it started; a separately started server remains running.

## What works

- Persistent application board and list: Saved, Applied, Interviewing, Offer, Rejected, Withdrawn; drag to change stage, search, notes, job links, salary, contacts, activity history, follow-up dates, and due follow-ups.
- Live company job boards using public Greenhouse and Lever APIs. Starter boards: Stripe, Figma, Anthropic. Add companies in Settings using their board identifiers. Keyword overlap is a transparent skill comparison, not an ATS score or hiring prediction.
- Resume/profile editor with PDF, DOCX, TXT, and Markdown import, resume versions, text download, and print-to-PDF. Scanned PDFs need pasted text; import does not perform OCR or automatically reconstruct styled layouts.
- AI tools using local Ollama/Qwen: resume tailoring, cover letters, role-fit assessment, interview coaching, application answers, networking drafts, job-search plans, and career chat. Generated drafts are saved locally. AI drafts require your review for accuracy.
- Gmail OAuth connection with read-only access, local email classification, a review queue, manual matching, and optional automatic status updates. Syncs every five minutes while the service runs, or on demand. Ambiguous updates stay in the review queue.
- Contact notes and networking drafts. Nothing is sent automatically.
- Recruiter outreach based on active submitted applications: company-specific public web and LinkedIn searches, editable drafts, duplicate-contact prevention, and manual Sent/Replied/Archived tracking. No Apollo account or directory subscription is needed. No personal recruiter list is included. Search links open the external search page; results are not automatically imported. Add a name and LinkedIn profile to save someone you find.
- Chrome companion extension: save a job from the current page and fill common name, email, phone, LinkedIn, portfolio, and location fields. Active-page access only when clicked; no automatic application submission.
- JSON export of workspace data and CSV application export. JSON import merges application records without replacing existing ones; it is not a full-workspace restore interface.

## Local AI and cost protection

AI is restricted to **Ollama → qwen3:8b**. AI requests use the local Ollama service; external AI provider configuration, API checks, and Codex sign-in are blocked on the server. If Ollama is unavailable, the app reports the problem and never falls back to a paid API. Settings allows changing the local model, not enabling a cloud provider.

Recruiter personalization runs locally and requires Ollama to be open. **Personalize with AI** saves a draft; **Copy message** and **Open LinkedIn profile** help you send it yourself. No LinkedIn credentials are stored and no messages are sent automatically. Add a resume in **Resume & profile** for experience-based personalization.

Google Workspace billing is separate. Keep the Google Cloud project on the **Standard tier**, which Google documents as no charge with throttling when quotas are exceeded. Apply Local's Gmail read-only OAuth scope cannot inspect or change the project's Cloud billing tier. Check it in the [Google Workspace dashboard](https://console.cloud.google.com/workspace-api/dashboard). Do not enroll in Scaled tier to satisfy an MCP requirement; Standard also supports MCP. See [Google's usage-tier documentation](https://developers.google.com/workspace/guides/quota-usage-tiers). The current Gmail integration uses REST with local rule-based matching; the February 2027 agentic-access requirements require a separate compatibility review.

## Analytics

The **Analytics** tab visualizes your saved applications with a flow chart, weekly submission activity, current-stage breakdown, and interview/offer counts. Filter by application period; expand **Chart data & counting notes** for exact counts and date fallbacks. Saved jobs and unreviewed Gmail suggestions are excluded. Waiting 30+ days is a tracking measure, not confirmation of ghosting. Charts support light and dark mode and run locally without an external chart service.

## Connect Gmail

This integration is built, but it cannot access your email until you provide Google OAuth credentials and approve access.

1. Open [Google Cloud](https://console.cloud.google.com/apis/library/gmail.googleapis.com), create/select a project, and enable **Gmail API**.
2. Configure **Google Auth Platform**. For a personal Gmail account use External and add your Gmail address as a test user.
3. Create an OAuth client with type **Desktop app**. Download its JSON file.
4. In Apply Local, open **Settings → Gmail → Import Google credentials**. Choose that JSON file.
5. Click **Connect Gmail**, choose your account, and consent to read-only Gmail access.
6. The app opens **Gmail updates** and scans your full email history automatically. Check each suggested company, job title, and stage, then click **Add to tracker**. Use **Find older applications** to repeat or resume a history scan.

Use **Needs review** to confirm a suggested stage and select an existing application to update. **Rejections** keeps rejection emails visible even after review; **Reviewed** provides the rest of the email history. Updating an existing application preserves its original application date and records the confirmed stage change.

The callback is `http://127.0.0.1:4317/oauth/google/callback`. Use Desktop app credentials; a Web application client is not accepted. PKCE, state validation, and short-lived authorization attempts protect sign-in. Refresh tokens are retained locally for later syncing. Google apps left in Testing may require reconnecting after seven days. If Google refuses access, check that your email is a configured test user and the Gmail API is enabled.

Automatic matching requires an already linked Gmail thread or a unique company/role text match, allowing punctuation and whitespace differences. Older email dates, status regressions, and changes to terminal stages are held for review. Classification is heuristic and can miss messages. Review the queue and customize the Gmail search if needed. Regular sync reads up to 500 matching messages and continues the pending page next time. Full-history scans continue through all matching pages, with progress shown in Gmail updates.

Applications opens as a compact list with stage tabs and counts. Search within a stage, or choose All to search everything. List and Spreadsheet views show 20 applications per page; CSV export includes all matching applications. Board remains available with scrolling columns.

Google documentation: [Desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app), [Gmail Node quickstart](https://developers.google.com/workspace/gmail/api/quickstart/nodejs).

## Install the autofill extension

1. In Chrome, open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and choose this project's `extension` folder.
3. In Apply Local Settings, generate a pairing code.
4. Open the extension popup and paste the code.
5. On a job page, review the detected company/title and click **Save this job**, or use **Autofill profile fields**.

This fills common blank text fields only. Custom dropdowns, date widgets, legal eligibility questions, demographic questions, file uploads, embedded cross-origin forms, and complex application sites may need manual entry. The extension never clicks Submit. Pairing codes grant access to your local profile; keep them private. Generating another code invalidates the old one.

## Local data and privacy

The local service listens only on `127.0.0.1:4317`, validates Host and Origin, and requires a random session token for normal API calls. Extension requests use a separate pairing token. Job content and AI text are rendered as text, not trusted HTML.

Data lives in `.local/`:

- `workspace.json`: applications, profile, drafts, contacts, email summaries, and settings.
- `credentials.enc`: encrypted Google configuration/tokens and extension pairing code.
- `secret.key`: local encryption key protected by user-only filesystem permissions.
- `desktop.log`: desktop service diagnostics.

The folder is restricted to the current Mac user. Encryption does not protect against another process already running as that user. Exports contain personal data and should be stored privately. Credentials are excluded from exports. To preserve a complete installation, back up the entire `.local` folder securely while the app is closed; keep its encryption key with its encrypted credentials.

Gmail disconnect removes local tokens and attempts to revoke Google's access. When offline, also revoke the app later from your Google account's third-party connections page.

## Scope

This is an independent local alternative, not Simplify's private service or code. It does not reproduce Simplify's proprietary job index, employer network, referral graph, managed recruiting service, universal site-specific autofill, or autonomous application submission. Job sources are public company boards that you configure. Live job search and Gmail need internet access; application tracking and profile editing work offline.

Gmail OAuth requires the account setup above. Automated tests use disposable records for review, matching, and stage updates; browser-extension setup still requires the steps above.

## Development

Requires Node 22.12+ (Node 24 was used).

```sh
npm install
node node_modules/electron/install.js
npm start
npm run desktop
npm test
node scripts/integration-check.mjs
node scripts/integration-check.mjs --live
npm run desktop:build
```

The `--live` check fetches jobs and uses one short local Ollama AI request. Regular tests cover stage/history behavior, input validation, ambiguous Gmail matching, update ordering, persistence, credential encryption, and skill overlap. Integration checks verify endpoint access controls, CRUD, profile, exports, and extension pairing. PDF import was verified with a disposable text PDF. Browser checks verified adding an application and preserving a stage change across reload.

The desktop build copies Electron, the local app, dependencies, and Node into a macOS app bundle and applies an ad-hoc local signature. It is intended for local use and is not a notarized public distribution. Rebuild after changing app source. Set `PORT` or `APPLY_LOCAL_DATA` when starting the browser service if needed; the extension and packaged desktop version use port 4317.

References: [Simplify feature overview](https://simplify.jobs/), [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html), [Lever postings API](https://github.com/lever/postings-api), [Electron](https://www.electronjs.org/docs/latest/tutorial/tutorial-first-app).

## Before committing or sharing

`.gitignore` excludes personal workspace data, credentials, environment files, local configuration, logs, exports, dependencies, built apps, and release archives. Keep downloaded Google credentials outside the source folders. Never force-add ignored files.

Run `npm run privacy:check` to inspect the **staged Git contents** for private files, common secret formats, personal email addresses, and user-specific paths. Enable the local commit check once per clone with `git config core.hooksPath .githooks`. The check does not replace a manual review and cannot detect every possible secret.

Only share reviewed source or a deliberately sanitized release. Your running app’s `.local/` folder is private and must never be uploaded. New users provide their own credentials through Settings; this repository includes no working keys or tokens.
