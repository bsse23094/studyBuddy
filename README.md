# StudyBuddy — study workspace

[![Angular](https://img.shields.io/badge/Angular-19.2-DD0031?logo=angular)](https://angular.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?logo=cloudflare)](https://workers.cloudflare.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?logo=opensourceinitiative)](https://opensource.org/licenses/MIT)

StudyBuddy is a browser-based study workspace with optional online AI generation. Its frontend uses Angular and TypeScript; its Cloudflare Worker sends AI requests to Google's Gemini API.

**Live demo:** [StudyBuddy](https://bsse23094.github.io/studyBuddy/) (may run an earlier version than the source branch).

## What the current source supports

| Area | Implemented behavior |
|---|---|
| Today | Continue a saved focus timer or quiz, review due flashcards and open the source library; statistics use recorded local study activity. |
| Tutor | Chat with a general prompt or explicitly selected readable text note; local conversation history and error/retry states. |
| Quiz | AI-generated single-answer multiple-choice questions, difficulty and question count; local scoring, explanation, save/resume and recorded results. |
| Recall | Create decks and cards, save missed quiz questions as a source-linked recall deck; review all cards or cards due now using fixed 1/3/7-day rating intervals (not SM-2). |
| Library | Keep local notes, PDFs and images for reference; use readable text notes (up to 12,000 characters) for source-aware tutoring and quizzes. PDF/image extraction and vector search are not implemented in this workflow. |
| Focus | Running deadline-based timer continues when navigating away; pause freezes it. Confirm elapsed timer before logging a study block. Save subtopics locally. |
| Progress | Completed quiz accuracy, logged focus/quiz activity and actual recorded review dates. Historical reviews lacking dates cannot be assigned to the activity chart. |
| Routine, settings | Study planning and local preferences. Settings offers a partial JSON export, not complete backup or synchronization. |

There is no account sign-in, cross-device synchronization, offline AI inference or verified comprehensive security audit. Model answers can be inaccurate.

## Run locally

Use Node **22.24.0** (npm 10.9.9 was used to validate the lockfile). From a clean checkout:

```sh
npm ci
(cd worker && npm ci)
npm start
```

The frontend environment points at the configured deployed Cloudflare Worker. Opening the app and using local features does not require AI generation, but submitting AI requests uses the configured remote provider. For offline testing use the supplied browser tests, which intercept requests rather than calling that provider.

## Validation

```sh
node tests/study-continuity-contract.mjs
node tests/focus-continuity-contract.mjs
(cd worker && npm run typecheck)
node worker/tests/source-quiz-contract.mjs
npm run build -- --configuration development --progress=false
```

For browser tests install Python 3.12, Playwright 1.62.0 and Chromium (or point CHROME_BIN at an existing compatible browser):

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
export CHROME_BIN="$(python -c 'from playwright.sync_api import sync_playwright; p=sync_playwright().start(); print(p.chromium.executable_path); p.stop()')"
python tests/study-workspace-smoke.py
python tests/study-continuity-smoke.py
python tests/focus-continuity-smoke.py
npm run build:pages
python tests/pages-routing-smoke.py
```

The tests use synthetic data and mock or block external AI requests. They do not establish actual provider availability or model quality. The Pages build copies its built index to 404.html so direct links under /studyBuddy/ load the same app on static hosting; the HTTP fallback status remains 404 even when the route loads successfully.

## Privacy and data flow

Browser-local storage/IndexedDB hold local study records and materials; these records are not application-level encrypted or synced. Saved quiz and focus sessions, recall and progress viewing do not make AI requests. When you submit an AI request, relevant prompts/history/generation inputs and optional selected text excerpts are sent to the Cloudflare Worker over HTTPS, then to Google's Gemini API. Do not share sensitive study records, credentials or content you lack permission to share. Provider retention/training treatment is governed by provider policies and is not independently verified by this project. Hosting and external font/icon services may receive ordinary network metadata. Removing browser site data deletes local records and cannot undo prior external processing.

## Release checklist

See [Deployment & release readiness](DEPLOYMENT.md). Tests and deployment workflows are manual (deployments depend on required verification). Do not run deployment commands merely to build or test.

## Contributing

Use a feature branch, capture a repro for bugs, run the relevant contract and browser tests, and describe actual results and limitations.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👨‍💻 Author

**Ahmed Ayyan**
- GitHub: [@bsse23094](https://github.com/bsse23094)
- Email: ahmedayyan555@gmail.com

[View Demo](https://bsse23094.github.io/studyBuddy/) • [Report an issue](https://github.com/bsse23094/studyBuddy/issues)
