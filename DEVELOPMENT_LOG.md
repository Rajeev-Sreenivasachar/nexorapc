# Development log

## November 27, 2026

- Created the local `fbla-competition` branch from `main` at `5d4e77d`. Ran the baseline smoke and logic scripts directly after the shell failed to resolve `npm.cmd`. Both passed.
- AI assistance covered review of the existing app and implementation of stored-data validation, order transitions and write handling, quantity-aware compatibility, date/category/status reports, CSV and print support, local assistant fallback, and service-worker changes.
- After the Phase 1 automated checks passed, AI assistance covered updates to order-first copy, keyboard access, and report and checkout styling, plus drafts of the judging evidence map, test checklist, and credits.
- Browser validation is tracked in [TESTING.md](TESTING.md). Product assets and pricing research were retained. The team must verify actual contributions, asset permissions, and the current FBLA rating and AI rules.
- Browser testing caught delayed budget validation. An AI-assisted fix added validation as the customer types and rechecked the current amount at submission. The browser confirmed the fix and opened the cached cart after the preview server was stopped.
