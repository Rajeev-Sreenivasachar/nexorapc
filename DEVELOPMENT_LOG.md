# Development log

## November 27, 2026

- Created the local `fbla-competition` branch from `main` at `5d4e77d`. Ran the baseline smoke and logic scripts directly after the shell failed to resolve `npm.cmd`. Both passed.
- Codex inspected the existing app and implemented stored-data validation, order transitions and write handling, quantity-aware compatibility, date/category/status reports, CSV and print support, local assistant fallback, and service-worker changes.
- After the Phase 1 automated checks passed, Codex updated order-first copy, keyboard access, and report and checkout styling, then drafted the judging evidence map, test checklist, and credits.
- Browser validation is tracked in [TESTING.md](TESTING.md). Product assets and pricing research were retained. The team must verify actual contributions, asset permissions, and the current FBLA rating and AI rules.
- Browser testing caught delayed budget validation. Codex changed the cart to validate as the customer types and read the current amount again at submission. The browser confirmed the fix and opened the cached cart after the preview server was stopped.
