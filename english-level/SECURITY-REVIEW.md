# 300-question placement test — secure review branch (v2)
**Do not merge or deploy this branch yet.** The current GitHub Pages URL and production Firebase project remain unchanged.

The private server contains the unchanged 300-question bank, 100 historical questions and 50 tasks each for writing and speaking. The browser receives one answer-free 40-question form, then sends only the attempt ID and chosen option indices. Submission is transactional, one-time, ownership-checked. Anonymous Auth, App Check enforcement on deployed functions, a per-UID 10-attempt/day quota and least-recently-used questions are implemented. The first seven full attempts can be disjoint; a finite 300-question bank cannot avoid all repetitions indefinitely.

Firestore rules deny all browser writes, attempt/key/history access, foreign results and anonymous unauthenticated access. A verified Google account matching the owner configuration can read/export all results. Old records remain intact and are scored with their original version. Use the **private server package** for deployment, not this repository by itself. `config.js` is intentionally gated pending a separate test project, App Check registration and approval.

## Tests performed
- Firestore and Auth local emulators: ownership, browser write denial, private-bank denial, owner reads, scoring cases, per-user non-repetition and quota.
- 19/19 assertions groups passed with the Firestore/Auth emulators and a local HTTP harness executing actual callable handlers. The official Functions Emulator runtime could not execute requests in this environment (Unix socket EPERM), so that test remains outstanding.
- Profile thresholds, Arabic/English labels, audio event callbacks, DOM quiz flow and Excel workbook checked locally.
- Physical Android/iPhone, Google sign-in on actual project, App Check enforcement, real account export, live Firebase and data backup: not tested.
- Audio filenames renamed to opaque identifiers. Existing recordings retained; a private generated sample awaits listening and transcript verification. No completed full neural regeneration is claimed.

## Security limitations
The prior public commits and branches already contained the original bank and answers. Removing them from the current tree does not erase history, forks, downloads or caches. Do not treat the bank as secret until the owner has addressed this or commissioned a fresh private bank. Answer reviews intentionally reveal submitted questions after completion. Per-UID quotas are not a global anti-bot guarantee. Cloud Functions deployment requires a Blaze billing account; no billing or real deployment has been enabled.

This is a formative estimate, not an accredited examination. Human item review, audio verification, a 100–200 learner pilot, discrimination/difficulty analysis, external CEFR calibration, reliability and form equivalence remain necessary.
