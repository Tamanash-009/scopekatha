# ScopeKatha

**Work agreed. Work delivered.** An offline-first workspace for independent web creators and Indian small-business website engagements.

ScopeKatha brings a brief, recorded external approvals, approved scope additions, an exact INR milestone plan, operator-entered receipt history and an explicit client-document export into one workflow. This is a functioning local-first engineering release, not a payment processor, contract signature tool, tax invoice system, or client portal.

**Release status:** source package and reproducible local static build; public GitHub repository and Vercel deployment are pending the normal account release queue. No live URL is implied.

![Actual desktop preview — fictional demo](docs/overview.png)

## Why this exists

Independent developers often agree to a website in one chat, discuss additions elsewhere, keep advance/final payment notes separately, then struggle to prove which scope and milestone were agreed at handoff. This app gives an independent creator a single local, versioned record. It is especially relevant to student freelancers working on small fixed-price website engagements, where a simple 70/30 proposal can be adjusted without replacing the agreed scope.

* **Before work:** write a clear goal, deliverables, acceptance criteria, exclusions, review link, fixed INR fee, configurable advance percentage and two due dates. Export a clearly labeled **draft proposal** for review.
* **At agreement:** record actual external client approval by a short private reference and explicit confirmation. The baseline becomes immutable in the app.
* **During delivery:** record scope additions as independent pending requests. Only confirmed approved additions contribute to the payment plan. Declined requests remain visible internally. The original agreement is never rewritten.
* **At payment:** record a manually confirmed partial or full receipt against one approved milestone. Overpayment, duplicate same-reference receipt and unverified entries are rejected; corrections void the old record while preserving history.
* **At handoff:** record delivery acceptance for the exact current revision. Approving another change invalidates current delivery acceptance, but preserves the earlier revision's record.
* **For sharing:** preview the exact document; explicitly download a standalone HTML file with approved scope and milestones only. Open locally and use the browser print/save-as-PDF dialog. Private notes, workspace label, raw approval/receipt references, receipt history, and pending/declined changes never enter that document. A separate manually entered receipt-style record excludes the private verification reference.

### Not another generic CRM

[Indy proposals](https://weareindy.com/tools/proposals), [Bonsai](https://www.hellobonsai.com/software/freelancing), [Clienter](https://clienter.co.in/docs/projects/freelance), [ClearWork](https://getclearwork.in/) and [ShareAll](https://shareall.in/) demonstrate that connected freelance management, proposals, invoices and portals already exist. ScopeKatha intentionally narrows the problem: **an offline, no-account, operator-controlled scope ledger and deterministic document boundaries**, designed for small Indian web engagements. It does not reproduce a hosted portal, integrations or billing automation, and makes no novelty, trademark, customer adoption or earnings claims. The preliminary exact-name search found no obvious ScopeKatha match; this is not trademark clearance.

Instead of an isolated quote calculator, payment tracker or handoff checklist, the end-to-end state machine connects approved scope → approved additions → milestones → receipt verification/corrections → current revision acceptance → export.

## Use the app

1. Start the development server and open the local URL.
2. Read the welcome guide. The first-run workspace is **fictional** and clearly labeled.
3. Inspect the example, or create a **new blank workspace** using the workspace selector. Existing projects remain in the local collection.
4. Save the draft and confirm the actual outside approval only after receiving it.
5. Record requests, receipts, and delivery acceptance as appropriate.
6. Preview a client document and review every public field before export. Export private backup periodically via **Guide & data**, especially before importing a backup.

![Actual milestone ledger](docs/milestones.png)

![Actual client preview](docs/client-preview.png)

<details><summary>Mobile and first-run views</summary>

![Actual mobile app](docs/mobile.png)

![Actual first-run onboarding](docs/onboarding.png)
</details>

## Run and verify

Requirements: Node.js 20+ and Python 3.11+. No npm runtime dependencies, API keys, subscription or database.

```bash
npm ci --ignore-scripts
npm test
npm run build
python3 -m http.server 8742 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8742. Production output is `dist/`, not an API server.

### Browser regression

```bash
# Use any compatible installed Chromium and Python Playwright.
# Installing test tooling is optional; the app itself has no dependencies.
CHROMIUM_BIN=/path/to/chromium python3 tests/browser.py
```

The browser suite creates an ephemeral local HTTP server, uses only synthetic records and actual DOM interactions, downloads and inspects real HTML documents/JSON, exercises stored state and offline local mutation, tests responsive widths and install-guide fallback. Test tooling is not included in the application cache. See `docs/browser-report.txt` and `docs/unit-report.txt` for actual output. The suite may regenerate screenshots in `docs/`. No other browser or physical PWA installation was independently verified.

For Vercel: import the repository later, use build command `npm run build`, output directory `dist`, and no framework preset. `vercel.json` includes static security headers. Deployment verification remains a separate step.

## Architecture

![ScopeKatha architecture diagram](docs/architecture.svg)

```mermaid
flowchart LR
    UI[Responsive browser interface] --> V[Pure domain functions and validation]
    V --> S[(LocalStorage schema 1)]
    V --> D[Deterministic INR schedule and ledger]
    V --> A[Allowlisted public DTO]
    A --> P[Explicit export review]
    P --> H[Escaped standalone HTML]
    S --> B[Private JSON backup / validated import]
    C[Service worker] --> F[Static shell cache]
    F --> UI
```

`model.mjs` implements exact money (safe integer paise), schema validation, constrained state transitions and document escaping. `app.mjs` owns explicit UI actions, local persistence, import confirmation, conflict checks and DOM rendering. `style.css`, icons and a web manifest form the static product shell. The service worker caches only same-origin application assets, not user documents. Offline data remains in browser local storage.

### State and privacy invariants

- Draft may change; approved baseline is locked by transition. Changes have separate IDs and statuses; only approved changes contribute to immutable milestone labels and fee amounts.
- INR is stored and summed in integer paise; rounding uses nearest paise for the advance, with the remainder allocated to final so totals stay exact. No currency conversion, GST calculation or bank connectivity. Due dates are calendar dates; no timezone-based reinterpretation.
- Receipt amount must not exceed the exact outstanding milestone. The outside evidence reference is private; a void record preserves original history and reopens the balance. This is an operator's record, not bank validation. Delivery acceptance is separate from receipt status.
- Every approved addition advances the revision. Acceptance is valid for its recorded revision only. A zero-fee approved change still advances scope revision, without generating zero-value payment rows.
- The client document is composed from an explicit allowlist. User-entered public fields may themselves contain sensitive text; the user must review them. Review URLs allow HTTPS only, without credentials, query or fragment; a path may still be private, so the editor must choose a suitable non-secret public link. Links are text, not executable content.
- All user text is escaped before HTML rendering and export; exported documents have no script, form, image or remote references. The app's CSP restricts execution to local assets. Backup schema canonicalization drops unknown fields; inconsistent states are rejected. Import replaces only the collection within this app after explicit confirmation.
- Local storage is plaintext and not tamper-proof, encrypted, synchronized, or a multi-user authentication/authorization system. Other scripts sharing the same origin/local profile could access this storage. Use a dedicated trusted origin/profile, avoid real sensitive evidence and secrets, and keep private backups private. No data or communications leave the browser through this app. Clear site data removes local storage; export first if needed.
- Cross-tab storage changes reject stale mutations/exports and require reload; this is a single-user local desk and is not an atomic multiwriter database.

## Release verification boundary

All sample names, amounts, approvals and payment records are fictional. Actual code/software behavior is verified against the documented local fixture; there is no real client, live payment or verified paid engagement. No tax/legal advice, e-signature, successful website delivery, revenues, public deployment, or production bank reconciliation is claimed.

No permission to deploy or contact anyone is implied. Publish only through the authorized repository account after its normal availability returns, review licensing/name clearance separately, verify live behavior and physical-device PWA installation before claiming those milestones.

## Files

- `index.html`, `style.css`, `app.mjs`, `model.mjs` — full local runtime.
- `manifest.webmanifest`, `sw.js`, `assets/` — original logo and cached application shell.
- `tests/model.test.mjs`, `tests/browser.py` — independent reproducible checks.
- `docs/` — actual interface screenshots, architecture and test evidence.
- `scripts/build.mjs`, `package*.json`, `vercel.json` — deterministic static build and future deployment setup.

### Exact acceptance scenario (QA extension)

An additional synthetic regression exercises a ₹12,000 baseline with the 70/30 split and a manually recorded ₹8,400 receipt. A +₹2,000 scope addition proposed with two extra working days remains invisible in the client export and does not change ₹3,600 outstanding while pending or declined. A separately approved replacement creates its own ₹1,400 / ₹600 milestones, preserves the original baseline, due date and receipt, and changes the total to ₹14,000 with ₹8,400 received and ₹5,600 outstanding. The original Friday 15 January due date and separate Tuesday 19 January date remain explicit; working-day offset is a human-agreed description, not a business-calendar calculator. Pending and declined changes and raw verification references stay excluded from the approved document.

Run the precise model regression via `npm test` and its separate browser acceptance check via `CHROMIUM_BIN=/path/to/chromium python3 tests/exact_case_browser.py`. See `docs/exact-case-report.txt` and actual screenshots below. Runtime source is unchanged from v1. The QA-extension archive is a newly saved package; the original v1 archive remains intact.

![Exact synthetic ledger after separate approved change](docs/exact-case-ledger.png)

![Exact synthetic approved scope preview](docs/exact-case-approved.png)
